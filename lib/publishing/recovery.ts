import "server-only";

import type { createAdminClient } from "@/lib/supabase/admin";
import { findSentPost, UNKNOWN_RESULT_MESSAGE } from "./delivery-safety";
import { getPublisher } from "./providers";
import type { PublisherAccount } from "./providers/types";
import { getUsableAccessToken } from "./refresh";
import { getRetrySchedule } from "./retry";

type Admin = ReturnType<typeof createAdminClient>;

// Longer than any worker can live, so a delivery this old has no worker any more.
const STALE_AFTER_MS = 15 * 60 * 1000;
const LIMIT = 50;

/** Picks up posts whose worker was cut off halfway. */
export async function recoverStalePublishing(supabase: Admin, now: string) {
  const cutoff = new Date(Date.parse(now) - STALE_AFTER_MS).toISOString();
  const { data: links } = await supabase
    .from("socialmedia_post_platforms")
    .select("id,sent_at,retry_count,max_retries")
    .eq("status", "publishing")
    .lte("last_attempt_at", cutoff)
    .limit(LIMIT);

  for (const link of links ?? []) {
    const retryCount = (link.retry_count ?? 0) + 1;
    const mayRetry = getRetrySchedule(retryCount, link.max_retries ?? 3).canRetry;
    await supabase
      .from("socialmedia_post_platforms")
      .update(link.sent_at
        ? { status: "failed", needs_check: true, error_message: UNKNOWN_RESULT_MESSAGE, next_retry_at: now }
        : { status: "failed", retry_count: retryCount, error_message: "Sending stopped before anything went out.", next_retry_at: mayRetry ? now : null })
      .eq("id", link.id)
      .eq("status", "publishing")
      .lte("last_attempt_at", cutoff);
  }

  const { data: posts } = await supabase
    .from("socialmedia_posts")
    .select("id")
    .eq("status", "publishing")
    .lte("updated_at", cutoff)
    .limit(LIMIT);

  for (const post of posts ?? []) {
    const { count, error } = await supabase
      .from("socialmedia_post_platforms")
      .select("id", { count: "exact", head: true })
      .eq("post_id", post.id)
      .eq("status", "publishing");
    if (error || count) continue;
    // Back in the queue: the worker sends what is still waiting and then settles the post.
    await supabase
      .from("socialmedia_posts")
      .update({ status: "scheduled", scheduled_at: now })
      .eq("id", post.id)
      .eq("status", "publishing")
      .lte("updated_at", cutoff);
  }
}

/** Asks the network whether a post with an unknown result arrived. Never sends anything. */
export async function lookUpUnknownResults(supabase: Admin, now: string) {
  const { data: links } = await supabase
    .from("socialmedia_post_platforms")
    .select("id,post_id,social_account_id,sent_at,content_override")
    .eq("status", "failed")
    .eq("needs_check", true)
    .lte("next_retry_at", now)
    .limit(LIMIT);

  for (const link of links ?? []) {
    const foundId = link.social_account_id && link.sent_at
      ? await findOnNetwork(supabase, link.post_id, link.social_account_id, link.sent_at, link.content_override).catch((error) => {
          console.error("[publishing] could not look up an unknown result", { linkId: link.id, message: error instanceof Error ? error.message : "Unknown error" });
          return null;
        })
      : null;
    // Not finding it proves nothing (networks change texts and lists lag), so then a person decides.
    await supabase
      .from("socialmedia_post_platforms")
      .update(foundId
        ? { status: "published", platform_post_id: foundId, published_at: link.sent_at, needs_check: false, error_message: null, next_retry_at: null }
        : { next_retry_at: null })
      .eq("id", link.id)
      .eq("status", "failed")
      .eq("needs_check", true);
  }
}

async function findOnNetwork(supabase: Admin, postId: string, accountId: string, sentAt: string, ownText: string | null) {
  const [{ data: post }, { data: account }, { data: known }] = await Promise.all([
    supabase.from("socialmedia_posts").select("content,publish_options").eq("id", postId).maybeSingle(),
    supabase.from("socialmedia_social_accounts").select("id,platform,external_account_id,account_name,username,metadata,token_expires_at").eq("id", accountId).maybeSingle(),
    supabase.from("socialmedia_post_platforms").select("platform_post_id").eq("social_account_id", accountId).not("platform_post_id", "is", null).order("created_at", { ascending: false }).limit(100),
  ]);
  if (!post || !account) return null;
  const publisher = getPublisher(account.platform);
  if (!publisher.listRecent) return null;
  const target = account as PublisherAccount;
  const recent = await publisher.listRecent(target, await getUsableAccessToken(target));
  const youtube = account.platform === "youtube" ? (post.publish_options as { youtube?: { description?: string } } | null)?.youtube : undefined;
  return findSentPost(recent, youtube?.description ?? ownText ?? String(post.content ?? ""), sentAt, new Set((known ?? []).map((row) => String(row.platform_post_id))));
}
