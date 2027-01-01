import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

const PAGE = 1000;

/** The media list of every post. Throws rather than returning part of it, because deletions depend on it. */
export async function loadPostMedia(supabase: SupabaseClient, profileId: string): Promise<unknown[]> {
  const lists: unknown[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabase.from("socialmedia_posts").select("media_urls").eq("profile_id", profileId).order("id").range(from, from + PAGE - 1);
    if (error) throw new Error("Your posts could not be checked.");
    lists.push(...(data ?? []).map((post) => post.media_urls));
    if ((data?.length ?? 0) < PAGE) return lists;
  }
}
