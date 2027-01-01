import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";
import { getRetrySchedule } from "./retry";
import { getMediaPathsForPlatform } from "./media-capabilities";
import { buildIdempotencyKey } from "./idempotency";
import { resolveMedia } from "./media";
import { prepareMediaForPlatform } from "./media-preparation";
import { getUsableAccessToken } from "./refresh";
import { getPublisher } from "./providers";
import { isResultUnknown, LOOKUP_DELAY_MS, UNKNOWN_RESULT_MESSAGE } from "./delivery-safety";
import { getDeliveryLanes } from "./lanes";
import { lookUpUnknownResults, recoverStalePublishing } from "./recovery";
import { PublisherError, type PublishOptions } from "./providers/types";
import { youtubeOptionsSchema } from "./youtube-options";
import { getPublishingPostOutcome } from "./outcome";
import { enqueueNotification } from "@/lib/notifications";
import { getPostTitle } from "@/lib/notifications/email";
import type { PublisherAccount } from "./providers/types";

const BATCH_SIZE = 10;

type WorkerRow = {
  profileId: string;
  id: string;
  post_id: string;
  social_account_id: string;
  status: string;
  platform_post_id: string | null;
  retry_count: number;
  max_retries: number;
  account: PublisherAccount;
  content: string;
  mediaPaths: string[];
};

// Loaded separately from the main post query so publishing for every platform
// keeps working if the publish_options migration has not been applied yet.
async function loadPublishOptions(
  supabase: ReturnType<typeof createAdminClient>,
  postId: string,
): Promise<PublishOptions> {
  const { data, error } = await supabase
    .from("socialmedia_posts")
    .select("publish_options")
    .eq("id", postId)
    .maybeSingle();

  if (error) {
    if (error.code === "42703") return {};
    throw new PublisherError("Unable to load the post's publishing options.", {
      retryable: true,
      code: "publish_options_lookup_failed",
    });
  }

  const youtube = (data?.publish_options as { youtube?: unknown } | null)?.youtube;
  if (!youtube) return {};
  const parsed = youtubeOptionsSchema.safeParse(youtube);
  // Never fall back silently: that could publish a private video publicly.
  if (!parsed.success) {
    throw new PublisherError("The post's YouTube options are invalid.", { code: "invalid_youtube_options" });
  }
  return { youtube: parsed.data };
}

async function requeueDueRetries(
  supabase: ReturnType<typeof createAdminClient>,
  now: string,
) {
  const { data: retryRows } = await supabase
    .from("socialmedia_post_platforms")
    .select("id,post_id")
    .eq("status", "failed")
    .eq("needs_check", false)
    .not("next_retry_at", "is", null)
    .lte("next_retry_at", now)
    .limit(BATCH_SIZE * 5);

  const postIds = [...new Set((retryRows ?? []).map((row) => row.post_id))];
  if (!postIds.length) return;

  const { data: posts } = await supabase
    .from("socialmedia_posts")
    .select("id,status")
    .in("id", postIds);

  const eligiblePostIds = new Set(
    (posts ?? [])
      .filter((post) => post.status === "failed" || post.status === "scheduled")
      .map((post) => post.id),
  );

  for (const row of retryRows ?? []) {
    if (!eligiblePostIds.has(row.post_id)) continue;

    await supabase
      .from("socialmedia_post_platforms")
      .update({ status: "scheduled", next_retry_at: null })
      .eq("id", row.id)
      .eq("status", "failed")
      .not("next_retry_at", "is", null)
      .lte("next_retry_at", now);

    await supabase
      .from("socialmedia_posts")
      .update({ status: "scheduled", scheduled_at: now })
      .eq("id", row.post_id)
      .eq("status", "failed");
  }
}

/** The post is online now, so losing this update would make it look unsent. */
async function savePublished(supabase: ReturnType<typeof createAdminClient>, linkId: string, platformPostId: string) {
  for (let attempt = 1; ; attempt += 1) {
    const { error } = await supabase
      .from("socialmedia_post_platforms")
      .update({
        status: "published",
        platform_post_id: platformPostId,
        published_at: new Date().toISOString(),
        error_message: null,
        next_retry_at: null,
      })
      .eq("id", linkId)
      .eq("status", "publishing");
    if (!error) return;
    if (attempt === 3) throw new Error(`The delivery result could not be saved: ${error.message}`);
    await new Promise((resolve) => setTimeout(resolve, attempt * 1000));
  }
}

export type PublishingWorkerResult = {
  scanned: number;
  deferred: number;
  claimed: number;
  published: number;
  failed: number;
};

export async function runPublishingWorker(): Promise<PublishingWorkerResult> {
  const supabase = createAdminClient();
  const now = new Date().toISOString();

  // Recover abandoned provider attempts before processing new work. A provider
  // request can succeed while the worker is terminated before the response is
  // persisted, so never leave a destination stuck in `publishing` forever.
  await recoverStalePublishing(supabase, now);
  await lookUpUnknownResults(supabase, now);
  await requeueDueRetries(supabase, now);

  const { data: duePosts, error } = await supabase
    .from("socialmedia_posts")
    .select("id,profile_id,content,media_urls,scheduled_at")
    .eq("status", "scheduled")
    .not("scheduled_at", "is", null)
    .lte("scheduled_at", now)
    .order("scheduled_at", { ascending: true })
    .limit(BATCH_SIZE);

  if (error) throw new Error(`Unable to load scheduled posts: ${error.message}`);

  let claimed = 0;
  let deferred = 0;
  let published = 0;
  let failed = 0;

  for (const post of duePosts ?? []) {
    if (!post.scheduled_at) continue;

    const { data: claimedPost } = await supabase
      .from("socialmedia_posts")
      .update({ status: "publishing" })
      .eq("id", post.id)
      .eq("status", "scheduled")
      .eq("scheduled_at", post.scheduled_at)
      .select("id")
      .maybeSingle();

    if (!claimedPost) continue;
    claimed += 1;

    const { data: links, error: linksError } = await supabase
      .from("socialmedia_post_platforms")
      .select("id,post_id,social_account_id,status,platform_post_id,retry_count,max_retries,content_override")
      .eq("post_id", post.id);

    if (linksError || !links?.length) {
      await supabase
        .from("socialmedia_posts")
        .update({ status: "failed" })
        .eq("id", post.id)
        .eq("status", "publishing");
      failed += 1;
      continue;
    }

    const rows: WorkerRow[] = [];
    for (const link of links) {
      // Finished deliveries whose account was disconnected have no account id any more.
      if (link.status === "skipped" || !link.social_account_id) continue;

      const { data: account } = await supabase
        .from("socialmedia_social_accounts")
        .select("id,platform,external_account_id,account_name,username,metadata,token_expires_at")
        .eq("id", link.social_account_id)
        .maybeSingle();

      if (!account) {
        await supabase
          .from("socialmedia_post_platforms")
          .update({
            status: "failed",
            error_message: "Connected social account was not found.",
            last_attempt_at: now,
          })
          .eq("id", link.id)
          .eq("status", "scheduled");
        failed += 1;
        continue;
      }

      rows.push({
        profileId: String((post as { profile_id?: string }).profile_id ?? ""),
        id: link.id,
        post_id: link.post_id,
        social_account_id: link.social_account_id,
        status: link.status,
        platform_post_id: link.platform_post_id,
        retry_count: link.retry_count ?? 0,
        max_retries: link.max_retries ?? 3,
        account: account as PublisherAccount,
        content: String(link.content_override ?? post.content ?? ""),
        mediaPaths: Array.isArray(post.media_urls)
          ? post.media_urls.filter((v: unknown): v is string => typeof v === "string")
          : [],
      });
    }

    const deliver = async (row: WorkerRow) => {
      const idempotencyKey = buildIdempotencyKey(row.post_id, row.social_account_id);
      const { data: claimedLink } = await supabase
        .from("socialmedia_post_platforms")
        .update({
          status: "publishing",
          last_attempt_at: new Date().toISOString(),
          sent_at: null,
          idempotency_key: idempotencyKey,
        })
        .eq("id", row.id)
        .eq("status", "scheduled")
        .select("id")
        .maybeSingle();

      if (!claimedLink) return;

      if (row.platform_post_id) {
        await supabase
          .from("socialmedia_post_platforms")
          .update({ status: "published", published_at: now, error_message: null })
          .eq("id", row.id)
          .eq("status", "publishing");
        published += 1;
        return;
      }

      let sent = false;
      let canLookUp = false;
      // From here on the post may be online, whatever happens next. If this cannot be
      // written down, nothing is sent.
      const beforeSend = async () => {
        const { data: marked } = await supabase
          .from("socialmedia_post_platforms")
          .update({ sent_at: new Date().toISOString() })
          .eq("id", row.id)
          .eq("status", "publishing")
          .select("id")
          .maybeSingle();
        if (!marked) throw new PublisherError("The post could not be prepared for sending.", { retryable: true, code: "send_not_recorded" });
        sent = true;
      };

      try {
        const publisher = getPublisher(row.account.platform);
        canLookUp = Boolean(publisher.listRecent);
        const selectedMediaPaths = getMediaPathsForPlatform(row.account.platform, row.mediaPaths);
        const media = await resolveMedia(selectedMediaPaths);
        const platformMedia = row.account.platform === "linkedin"
          ? (media.some((asset) => asset.mimeType === "application/pdf") ? media.filter((asset) => asset.mimeType === "application/pdf") : media)
          : media.filter((asset) => asset.mimeType !== "application/pdf");
        const preparedMedia = await prepareMediaForPlatform(row.account.platform, platformMedia);
        const input = {
          account: row.account,
          content: row.content,
          media: preparedMedia,
          idempotencyKey,
          beforeSend,
          options: row.account.platform === "youtube"
            ? await loadPublishOptions(supabase, row.post_id)
            : undefined,
        };
        publisher.validate(input);
        const token = await getUsableAccessToken(row.account);
        if (!publisher.marksSend) await beforeSend();
        const result = await publisher.publish(input, token);
        await savePublished(supabase, row.id, result.platformPostId);
        published += 1;
      } catch (error) {
        const providerError = error instanceof PublisherError
          ? error
          : new PublisherError(error instanceof Error ? error.message : "Publishing failed.");

        console.error("[publishing] destination failed", {
          platform: row.account.platform,
          accountId: row.social_account_id,
          postId: row.post_id,
          code: providerError.code,
          message: providerError.message,
        });

        const next = getRetrySchedule(
          row.retry_count + 1,
          row.max_retries,
          new Date(),
          providerError.retryAfterSeconds,
        );

        // A lost reply after sending is not a failure we may repeat: that is how posts go out twice.
        const unknown = sent && (!(error instanceof PublisherError) || isResultUnknown(providerError.code ?? "", sent));

        await supabase
          .from("socialmedia_post_platforms")
          .update(unknown
            ? {
                status: "failed",
                needs_check: true,
                error_message: UNKNOWN_RESULT_MESSAGE,
                next_retry_at: canLookUp ? new Date(Date.now() + LOOKUP_DELAY_MS).toISOString() : null,
              }
            : {
                status: "failed",
                error_message: providerError.message.slice(0, 1000),
                retry_count: row.retry_count + 1,
                next_retry_at: next.canRetry && providerError.retryable ? next.nextRetryAt : null,
              })
          .eq("id", row.id)
          .eq("status", "publishing");

        if (
          providerError.code === "http_401" ||
          providerError.code === "http_403" ||
          providerError.code === "token_refresh_failed"
        ) {
          await supabase
            .from("socialmedia_social_accounts")
            .update({ status: "error" })
            .eq("id", row.social_account_id);
          await enqueueNotification({
            profileId: row.profileId,
            eventType: "token_expired",
            dedupeKey: `token_expired:${row.social_account_id}`,
            socialAccountId: row.social_account_id,
            payload: { platform: row.account.platform, account: row.account.account_name },
          });
        }
        failed += 1;
      }
    };

    // Channels do not wait for each other. A failure stays with its own channel.
    const lanes = getDeliveryLanes(rows.filter((item) => item.status === "scheduled"));
    await Promise.all(lanes.map(async (lane) => {
      for (const row of lane) {
        await deliver(row).catch((error) => console.error("[publishing] delivery could not be finished", { postId: row.post_id, linkId: row.id, message: error instanceof Error ? error.message : "Unknown error" }));
      }
    }));

    const { data: finalLinks } = await supabase
      .from("socialmedia_post_platforms")
      .select("status,next_retry_at,needs_check,social_account_id,platform")
      .eq("post_id", post.id);

    const destinationRows = (finalLinks ?? []).map((link) => ({
      status: link.status,
      nextRetryAt: link.next_retry_at,
    }));

    const destinationAccountIds = [
      ...new Set(
        (finalLinks ?? [])
          .map((link) => link.social_account_id)
          .filter((id): id is string => Boolean(id)),
      ),
    ];

    const { data: destinationAccounts } = destinationAccountIds.length
      ? await supabase
          .from("socialmedia_social_accounts")
          .select("id,platform")
          .in("id", destinationAccountIds)
      : { data: [] };

    const platformByAccountId = new Map(
      (destinationAccounts ?? []).map((account) => [account.id, account.platform]),
    );

    const publishedPlatforms = (finalLinks ?? [])
      .filter((link) => link.status === "published")
      .map((link) => link.platform ?? platformByAccountId.get(link.social_account_id))
      .filter((platform): platform is string => Boolean(platform));

    const failedPlatforms = (finalLinks ?? [])
      .filter((link) => link.status === "failed" && !link.next_retry_at)
      .map((link) => link.platform ?? platformByAccountId.get(link.social_account_id))
      .filter((platform): platform is string => Boolean(platform));

    const outcome = getPublishingPostOutcome(destinationRows);
    const { data: notificationProfile } = await supabase
      .from("socialmedia_profiles")
      .select("timezone")
      .eq("id", String((post as { profile_id?: string }).profile_id ?? ""))
      .maybeSingle();
    const notificationTimeZone = notificationProfile?.timezone || "Asia/Kolkata";

    if (outcome === "published") {
      await supabase
        .from("socialmedia_posts")
        .update({ status: "published", published_at: now, scheduled_at: null })
        .eq("id", post.id)
        .eq("status", "publishing");
      await enqueueNotification({
        profileId: String((post as { profile_id?: string }).profile_id ?? ""),
        eventType: "post_published",
        dedupeKey: `post_published:${post.id}`,
        postId: post.id,
        payload: {
          postId: post.id,
          postTitle: getPostTitle(post.content),
          platforms: [...new Set(publishedPlatforms)],
          publishedAt: now,
          timezone: notificationTimeZone,
        },
      });
    } else if (outcome === "failed") {
      await supabase
        .from("socialmedia_posts")
        .update({ status: "failed" })
        .eq("id", post.id)
        .eq("status", "publishing");
      await enqueueNotification({
        profileId: String((post as { profile_id?: string }).profile_id ?? ""),
        eventType: "post_failed",
        dedupeKey: `post_failed:${post.id}`,
        postId: post.id,
        payload: {
          postId: post.id,
          postTitle: getPostTitle(post.content),
          platforms: [...new Set(publishedPlatforms)],
          failedPlatforms: [...new Set(failedPlatforms)],
          uncertain: (finalLinks ?? []).some((link) => link.needs_check),
          publishedAt: now,
          timezone: "UTC",
        },
      });
    } else {
      // Wait until the next attempt is due, so the post does not wake the worker every minute.
      const nextAttempt = (finalLinks ?? []).map((link) => link.next_retry_at).filter((at): at is string => Boolean(at)).sort()[0];
      await supabase
        .from("socialmedia_posts")
        .update({ status: "scheduled", scheduled_at: nextAttempt ?? now })
        .eq("id", post.id)
        .eq("status", "publishing");
      deferred += 1;
    }
  }

  return { scanned: duePosts?.length ?? 0, deferred, claimed, published, failed };
}
