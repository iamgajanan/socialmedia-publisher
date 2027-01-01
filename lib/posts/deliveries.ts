import type { Delivery } from "@/components/common/delivery";
import type { createClient } from "@/lib/supabase/server";

type Client = Awaited<ReturnType<typeof createClient>>;

/** Where each post goes and how far it got, also for accounts that were disconnected later. */
export async function loadDeliveries(supabase: Client, profileId: string, postIds: string[]) {
  const byPost = new Map<string, Delivery[]>();
  if (!postIds.length) return byPost;
  const { data: links } = await supabase.from("socialmedia_post_platforms").select("post_id,status,needs_check,social_account_id,platform,account_platform,account_label").in("post_id", postIds);
  const accountIds = [...new Set((links ?? []).map((link) => link.social_account_id).filter((id): id is string => Boolean(id)))];
  const { data: accounts } = accountIds.length
    ? await supabase.from("socialmedia_social_accounts").select("id,platform,account_name").in("id", accountIds).eq("profile_id", profileId)
    : { data: [] };
  const accountById = new Map((accounts ?? []).map((account) => [account.id, account]));
  for (const link of links ?? []) {
    const account = accountById.get(link.social_account_id);
    const delivery = { platform: account?.platform ?? link.platform ?? link.account_platform ?? null, status: link.needs_check ? "unconfirmed" : link.status, account: account?.account_name ?? link.account_label ?? null };
    byPost.set(link.post_id, [...(byPost.get(link.post_id) ?? []), delivery]);
  }
  return byPost;
}

export type CalendarPost = { id: string; content: string; status: string; at: string; deliveries: Delivery[] };

/** Scheduled and published posts between two moments, oldest first. */
export async function loadCalendarPosts(supabase: Client, profileId: string, from: string, to: string): Promise<CalendarPost[]> {
  const columns = "id,content,status,scheduled_at,published_at";
  const [published, planned] = await Promise.all([
    supabase.from("socialmedia_posts").select(columns).eq("profile_id", profileId).gte("published_at", from).lt("published_at", to).limit(500),
    supabase.from("socialmedia_posts").select(columns).eq("profile_id", profileId).is("published_at", null).in("status", ["scheduled", "publishing", "failed"]).gte("scheduled_at", from).lt("scheduled_at", to).limit(500),
  ]);
  if (published.error || planned.error) throw new Error((published.error ?? planned.error)!.message);
  const posts = [...(published.data ?? []), ...(planned.data ?? [])];
  const deliveries = await loadDeliveries(supabase, profileId, posts.map((post) => post.id));
  return posts
    .map((post) => ({ id: post.id, content: post.content?.trim() || "Untitled post", status: post.status, at: (post.published_at ?? post.scheduled_at) as string, deliveries: deliveries.get(post.id) ?? [] }))
    .sort((a, b) => a.at.localeCompare(b.at));
}
