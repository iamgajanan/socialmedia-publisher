"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { buildIdempotencyKey } from "@/lib/publishing/idempotency";
import { enqueueNotification } from "@/lib/notifications";
import { getActor, VIEW_ONLY } from "@/lib/workspace/actor";

const postIdSchema = z.object({ postId: z.string().uuid() });

async function getUser() {
  const { supabase, profileId, canEdit } = await getActor();
  return { supabase, userId: profileId, canEdit };
}

export type PostActionState = { ok: boolean; message: string; kind?: "success" | "error" | "scheduled" };

export async function deletePost(_previous: PostActionState, formData: FormData): Promise<PostActionState> {
  const parsed = postIdSchema.safeParse({ postId: formData.get("postId") });
  if (!parsed.success) return { ok: false, message: "Invalid post." };
  const { supabase, userId, canEdit } = await getUser();
  if (!canEdit) return { ok: false, message: VIEW_ONLY };
  const { data: post } = await supabase.from("socialmedia_posts").select("id,status").eq("id", parsed.data.postId).eq("profile_id", userId).maybeSingle();
  if (!post) return { ok: false, message: "Post not found." };
  if (post.status === "publishing" || post.status === "published") return { ok: false, message: "Published or currently publishing posts cannot be deleted." };
  const { error } = await supabase.from("socialmedia_posts").delete().eq("id", post.id).eq("profile_id", userId);
  if (error) return { ok: false, message: "The post could not be deleted." };
  revalidatePath("/post-history");
  revalidatePath("/dashboard");
  revalidatePath("/schedule");
  return { ok: true, kind: "success", message: "Post deleted." };
}

export async function duplicatePost(_previous: PostActionState, formData: FormData): Promise<PostActionState> {
  const parsed = postIdSchema.safeParse({ postId: formData.get("postId") });
  if (!parsed.success) return { ok: false, message: "Invalid post." };
  const { supabase, userId, canEdit } = await getUser();
  if (!canEdit) return { ok: false, message: VIEW_ONLY };
  const { data: post } = await supabase.from("socialmedia_posts").select("id,content,media_urls,workspace_id,socialmedia_user_id").eq("id", parsed.data.postId).eq("profile_id", userId).maybeSingle();
  if (!post) return { ok: false, message: "Post not found." };
  const { data: links, error: linksError } = await supabase.from("socialmedia_post_platforms").select("social_account_id,content_override").eq("post_id", post.id).not("social_account_id", "is", null);
  if (linksError) return { ok: false, message: "The post destinations could not be loaded." };
  if (!links?.length) return { ok: false, message: "The accounts this post went to are no longer connected, so it cannot be duplicated." };
  const { data: linkedAccounts, error: accountsError } = await supabase.from("socialmedia_social_accounts").select("id,socialmedia_user_id").in("id", links.map((link) => link.social_account_id)).eq("profile_id", userId);
  if (accountsError) return { ok: false, message: "The post destinations could not be loaded." };
  // Without a publishing user the copy could not be edited or published.
  const linkedUsers = [...new Set((linkedAccounts ?? []).map((account) => account.socialmedia_user_id))];
  const publishingUserId = (linkedUsers.length === 1 ? linkedUsers[0] : null) ?? post.socialmedia_user_id;
  const { data: copy, error: copyError } = await supabase.from("socialmedia_posts").insert({
    profile_id: userId, workspace_id: post.workspace_id, socialmedia_user_id: publishingUserId, content: post.content, media_urls: post.media_urls, status: "draft", scheduled_at: null,
  }).select("id").single();
  if (copyError?.message === "POST_LIMIT_REACHED") return { ok: false, message: "Your Free plan allows 10 posts per rolling month, so this post cannot be duplicated yet." };
  if (copyError || !copy) return { ok: false, message: "The post could not be duplicated." };
  const { error: destinationError } = await supabase.from("socialmedia_post_platforms").insert(
    links.map((link) => ({
      post_id: copy.id, workspace_id: post.workspace_id, socialmedia_user_id: publishingUserId, social_account_id: link.social_account_id, content_override: link.content_override, status: "pending",
      scheduled_at: null, idempotency_key: buildIdempotencyKey(copy.id, link.social_account_id),
      retry_count: 0, next_retry_at: null, last_attempt_at: null,
    })),
  );
  if (destinationError) {
    await supabase.from("socialmedia_posts").delete().eq("id", copy.id).eq("profile_id", userId);
    return { ok: false, message: "The duplicate was not fully created." };
  }
  revalidatePath("/post-history");
  revalidatePath("/dashboard");
  return { ok: true, kind: "success", message: "Post duplicated as a draft." };
}

export async function retryPost(_previous: PostActionState, formData: FormData): Promise<PostActionState> {
  const parsed = postIdSchema.safeParse({ postId: formData.get("postId") });
  if (!parsed.success) return { ok: false, message: "Invalid post." };
  const { supabase, userId, canEdit } = await getUser();
  if (!canEdit) return { ok: false, message: VIEW_ONLY };
  const { data: post } = await supabase.from("socialmedia_posts").select("id,status").eq("id", parsed.data.postId).eq("profile_id", userId).maybeSingle();
  if (!post || post.status !== "failed") return { ok: false, message: "Only failed posts can be retried." };
  const { data: failedLinks } = await supabase.from("socialmedia_post_platforms").select("id,status").eq("post_id", post.id).eq("status", "failed").eq("needs_check", false).not("social_account_id", "is", null);
  if (!failedLinks?.length) return { ok: false, message: "There is nothing to retry. Either the account was disconnected, or the post may already be online and needs your check first." };
  const scheduledAt = new Date(Date.now() + 60_000).toISOString();
  const { error: postError } = await supabase.from("socialmedia_posts").update({ status: "scheduled", scheduled_at: scheduledAt }).eq("id", post.id).eq("profile_id", userId).eq("status", "failed");
  if (postError) return { ok: false, message: "The post could not be queued for retry." };
  const { error } = await supabase.from("socialmedia_post_platforms").update({
    status: "scheduled", scheduled_at: scheduledAt, error_message: null, next_retry_at: null, last_attempt_at: null,
  }).eq("post_id", post.id).eq("status", "failed").eq("needs_check", false).not("social_account_id", "is", null);
  if (error) return { ok: false, message: "The failed destinations could not be queued." };
  revalidatePath("/post-history");
  revalidatePath("/schedule");
  revalidatePath("/dashboard");
  return { ok: true, kind: "scheduled", message: "Failed destinations queued for retry." };
}

export async function queuePublishNow(_previous: PostActionState, formData: FormData): Promise<PostActionState> {
  const parsed = postIdSchema.safeParse({ postId: formData.get("postId") });
  if (!parsed.success) return { ok: false, message: "Invalid post." };
  const { supabase, userId, canEdit } = await getUser();
  if (!canEdit) return { ok: false, message: VIEW_ONLY };
  const { data: post } = await supabase.from("socialmedia_posts").select("id,status").eq("id", parsed.data.postId).eq("profile_id", userId).maybeSingle();
  if (!post || !["draft", "scheduled"].includes(post.status)) return { ok: false, message: "Only drafts and scheduled posts can be queued." };
  const scheduledAt = new Date(Date.now() + 60_000).toISOString();
  const { error: postError } = await supabase.from("socialmedia_posts").update({ status: "scheduled", scheduled_at: scheduledAt }).eq("id", post.id).eq("profile_id", userId).in("status", ["draft", "scheduled"]);
  if (postError) return { ok: false, message: "The post could not be queued." };
  const { error } = await supabase.from("socialmedia_post_platforms").update({ status: "scheduled", scheduled_at: scheduledAt }).eq("post_id", post.id).in("status", ["pending", "scheduled"]);
  if (!error) await enqueueNotification({ profileId: userId, eventType: "post_scheduled", dedupeKey: `post_scheduled:${post.id}:${scheduledAt}`, postId: post.id, payload: { scheduledAt } });
  if (error) return { ok: false, message: "The post time changed, but destinations could not be queued." };
  revalidatePath("/post-history");
  revalidatePath("/schedule");
  revalidatePath("/dashboard");
  return { ok: true, kind: "scheduled", message: "Your post is queued and will publish soon." };
}

const checkSchema = z.object({ postId: z.string().uuid(), deliveryId: z.string().uuid(), answer: z.enum(["online", "missing"]) });

/** The person looked at the channel and tells us whether the post with an unknown result is there. */
export async function answerDeliveryCheck(_previous: PostActionState, formData: FormData): Promise<PostActionState> {
  const parsed = checkSchema.safeParse({ postId: formData.get("postId"), deliveryId: formData.get("deliveryId"), answer: formData.get("answer") });
  if (!parsed.success) return { ok: false, message: "Invalid post." };
  const { supabase, userId, canEdit } = await getUser();
  if (!canEdit) return { ok: false, message: VIEW_ONLY };
  const { postId, deliveryId, answer } = parsed.data;
  const { data: post } = await supabase.from("socialmedia_posts").select("id,status").eq("id", postId).eq("profile_id", userId).maybeSingle();
  if (!post || post.status === "publishing") return { ok: false, message: "This post is being sent right now. Try again in a minute." };

  const now = new Date().toISOString();
  const { data: delivery, error } = await supabase
    .from("socialmedia_post_platforms")
    .update(answer === "online"
      ? { status: "published", published_at: now, needs_check: false, error_message: null, next_retry_at: null }
      : { status: "scheduled", scheduled_at: now, needs_check: false, sent_at: null, error_message: null, next_retry_at: null, last_attempt_at: null, retry_count: 0 })
    .eq("id", deliveryId).eq("post_id", postId).eq("status", "failed").eq("needs_check", true)
    .select("id").maybeSingle();
  if (error || !delivery) return { ok: false, message: "This was already answered. Refresh the page." };

  const { data: links } = await supabase.from("socialmedia_post_platforms").select("status,published_at").eq("post_id", postId);
  const active = (links ?? []).filter((link) => link.status !== "skipped");
  if (answer === "missing") {
    await supabase.from("socialmedia_posts").update({ status: "scheduled", scheduled_at: now }).eq("id", postId).eq("profile_id", userId);
  } else if (post.status === "failed" && active.every((link) => link.status === "published")) {
    await supabase.from("socialmedia_posts").update({ status: "published", published_at: now, scheduled_at: null }).eq("id", postId).eq("profile_id", userId).eq("status", "failed");
  }
  revalidatePath("/post-history");
  revalidatePath("/dashboard");
  revalidatePath("/schedule");
  return answer === "online"
    ? { ok: true, kind: "success", message: "Marked as published." }
    : { ok: true, kind: "scheduled", message: "Sending it again within a minute." };
}
