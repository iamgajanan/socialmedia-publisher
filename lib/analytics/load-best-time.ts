import "server-only";

import type { createClient } from "@/lib/supabase/server";
import { toLocalInput } from "@/lib/scheduling/local-input";
import { findBestTimes, type BestTimes, type TimedResult } from "./best-time";
import { latestPerDelivery, viewsOf } from "./daily";

const PAGE = 1000;
const MAX_PAGES = 5;
const DAY = 86_400_000;

type Row = { post_id: string; post_platform_id: string; social_account_id: string; impressions: number | null; video_views: number | null };

/** When this workspace's posts of the last 90 days did best. Null if the numbers cannot be read. */
export async function loadBestTimes(supabase: Awaited<ReturnType<typeof createClient>>, profileId: string, timeZone: string): Promise<BestTimes | null> {
  const now = Date.now();
  // Posts younger than two days are still collecting views and would look weak.
  const { data: posts, error } = await supabase
    .from("socialmedia_posts")
    .select("id,published_at")
    .eq("profile_id", profileId)
    .eq("status", "published")
    .gte("published_at", new Date(now - 90 * DAY).toISOString())
    .lte("published_at", new Date(now - 2 * DAY).toISOString())
    .order("published_at", { ascending: false })
    .limit(500);
  if (error) return null;
  const publishedAt = new Map((posts ?? []).map((post) => [post.id as string, post.published_at as string]));
  if (!publishedAt.size) return { posts: 0, hours: [], weekdays: [] };

  const rows: Row[] = [];
  for (let page = 0; page < MAX_PAGES; page += 1) {
    const { data, error: readError } = await supabase
      .from("socialmedia_post_analytics")
      .select("post_id,post_platform_id,social_account_id,impressions,video_views")
      .eq("profile_id", profileId)
      .gte("captured_at", new Date(now - 90 * DAY).toISOString())
      .order("captured_at", { ascending: false })
      .order("id")
      .range(page * PAGE, page * PAGE + PAGE - 1);
    if (readError) return null;
    rows.push(...(data ?? []) as Row[]);
    if ((data?.length ?? 0) < PAGE) break;
  }

  const results: TimedResult[] = latestPerDelivery(rows).flatMap((row) => {
    const at = publishedAt.get(row.post_id);
    return at && row.social_account_id ? [{ accountId: row.social_account_id, publishedAt: at, views: viewsOf(row) }] : [];
  });
  return findBestTimes(results, (at) => {
    const local = toLocalInput(at, timeZone);
    return { weekday: new Date(`${local.slice(0, 10)}T00:00:00Z`).getUTCDay(), hour: Number(local.slice(11, 13)) };
  });
}
