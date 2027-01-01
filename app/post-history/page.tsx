import Link from "next/link";
import { ChevronLeft, ChevronRight, CircleAlert, FileText } from "lucide-react";
import { redirect } from "next/navigation";

import { DeliveryTrail, PostStatus } from "@/components/common/delivery";
import { EmptyState } from "@/components/common/empty-state";
import { PageHeader } from "@/components/common/page-header";
import { HistoryFilters } from "@/components/post-history/history-filters";
import { PostActions } from "@/components/post-history/post-actions";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { loadDeliveries } from "@/lib/posts/deliveries";
import { formatDateTime } from "@/lib/scheduling/format-date-time";
import { createClient } from "@/lib/supabase/server";

export const instant = false;
export const metadata = { title: "Posts | OmniSocial" };

const PAGE_SIZE = 20;
const VALID_STATUSES = ["draft", "scheduled", "publishing", "published", "failed", "cancelled"] as const;

type SearchParams = Promise<{ q?: string; status?: string; page?: string }>;

function sanitizeSearch(value: string) {
  return value.replace(/[%_]/g, "").trim().slice(0, 120);
}

function pageHref(page: number, query: string, status: string) {
  const params = new URLSearchParams();
  if (query) params.set("q", query);
  if (status) params.set("status", status);
  if (page > 1) params.set("page", String(page));
  const search = params.toString();
  return search ? `/post-history?${search}` : "/post-history";
}

export default async function PostHistoryPage({ searchParams }: { searchParams: SearchParams }) {
  const supabase = await createClient();
  const { data: claims, error: claimsError } = await supabase.auth.getClaims();
  if (claimsError || !claims?.claims?.sub) redirect("/auth/login");

  const userId = String(claims.claims.sub);
  const params = await searchParams;
  const query = sanitizeSearch(params.q ?? "");
  const status = params.status ?? "";
  const safeStatus = VALID_STATUSES.includes(status as (typeof VALID_STATUSES)[number]) ? status : "";
  const requestedPage = Number.parseInt(params.page ?? "1", 10);
  const page = Number.isFinite(requestedPage) && requestedPage > 0 ? requestedPage : 1;

  let matchingPostIds: string[] | null = null;
  if (query) {
    const [contentResult, accountResult] = await Promise.all([
      supabase.from("socialmedia_posts").select("id").eq("profile_id", userId).ilike("content", `%${query}%`).limit(5000),
      supabase.from("socialmedia_social_accounts").select("id").eq("profile_id", userId).or(`platform.ilike.%${query}%,account_name.ilike.%${query}%,username.ilike.%${query}%`).limit(5000),
    ]);
    const matchingIds = new Set((contentResult.data ?? []).map((row) => row.id));
    const accountIds = (accountResult.data ?? []).map((row) => row.id);
    if (accountIds.length) {
      const { data: platformLinks } = await supabase.from("socialmedia_post_platforms").select("post_id").in("social_account_id", accountIds).limit(5000);
      for (const row of platformLinks ?? []) matchingIds.add(row.post_id);
    }
    const platformQuery = query.toLowerCase().replace(/[^a-z_]/g, "") || "none";
    const { data: platformNameLinks } = await supabase.from("socialmedia_post_platforms").select("post_id").or(`platform.eq.${platformQuery},account_platform.eq.${platformQuery}`).limit(5000);
    for (const row of platformNameLinks ?? []) matchingIds.add(row.post_id);
    matchingPostIds = [...matchingIds];
  }

  const offset = (page - 1) * PAGE_SIZE;
  let postQuery = supabase
    .from("socialmedia_posts")
    .select("id,content,status,scheduled_at,published_at,created_at,socialmedia_user_id", { count: "exact" })
    .eq("profile_id", userId)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false });
  if (safeStatus) postQuery = postQuery.eq("status", safeStatus);
  if (matchingPostIds) {
    if (!matchingPostIds.length) postQuery = postQuery.eq("id", "00000000-0000-0000-0000-000000000000");
    else postQuery = postQuery.in("id", matchingPostIds);
  }
  const { data: posts, error, count } = await postQuery.range(offset, offset + PAGE_SIZE - 1);

  const rows = posts ?? [];
  const userIds = [...new Set(rows.map((post) => post.socialmedia_user_id).filter((id): id is string => Boolean(id)))];
  const [deliveries, publishingUsers, profile] = await Promise.all([
    loadDeliveries(supabase, userId, rows.map((post) => post.id)),
    userIds.length ? supabase.from("socialmedia_users").select("id,name").in("id", userIds) : { data: [] },
    supabase.from("socialmedia_profiles").select("timezone").eq("id", userId).maybeSingle(),
  ]);
  const userNames = new Map((publishingUsers.data ?? []).map((user) => [user.id, user.name]));
  const timezone = profile.data?.timezone;
  const totalPages = Math.max(1, Math.ceil((count ?? 0) / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const filtered = Boolean(query || safeStatus);

  function when(post: (typeof rows)[number]) {
    if (post.published_at) return `Published ${formatDateTime(post.published_at, timezone)}`;
    if (post.status === "scheduled" && post.scheduled_at) return `Goes out ${formatDateTime(post.scheduled_at, timezone)}`;
    return `Created ${formatDateTime(post.created_at, timezone)}`;
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Posts" description="Everything you have written, and how far each post got" />
      <HistoryFilters query={query} status={safeStatus} />
      {error ? (
        <EmptyState icon={CircleAlert} title="Your posts could not be loaded" description="Refresh the page to try again" />
      ) : rows.length ? (
        <>
          <Card className="gap-0 overflow-hidden py-0">
            <ul className="divide-y">
              {rows.map((post) => (
                <li key={post.id} className="relative flex items-start gap-3 px-4 py-4 transition-colors hover:bg-muted/50 sm:px-5 lg:items-center lg:gap-6">
                  <div className="min-w-0 flex-1 lg:flex lg:items-center lg:gap-6">
                    <div className="min-w-0 flex-1">
                      <Link href={`/post-history/${post.id}`} className="line-clamp-2 text-sm leading-5 outline-none after:absolute after:inset-0 focus-visible:underline">{post.content?.trim() || "Untitled post"}</Link>
                      <p className="mt-1 text-xs text-muted-foreground tabular-nums">{when(post)}{userNames.has(post.socialmedia_user_id ?? "") ? `, as ${userNames.get(post.socialmedia_user_id ?? "")}` : ""}</p>
                    </div>
                    <div className="mt-3 flex items-center justify-between gap-4 lg:mt-0 lg:w-80">
                      <DeliveryTrail deliveries={deliveries.get(post.id) ?? []} max={5} />
                      <PostStatus status={post.status} className="lg:w-24" />
                    </div>
                  </div>
                  <div className="relative z-10 -my-1"><PostActions postId={post.id} status={post.status} destinations={deliveries.get(post.id)?.length ?? 0} /></div>
                </li>
              ))}
            </ul>
          </Card>
          {totalPages > 1 && (
            <nav aria-label="Pages" className="flex items-center justify-between gap-3">
              <p className="text-sm text-muted-foreground tabular-nums">Page {currentPage} of {totalPages}, {count ?? 0} posts</p>
              <div className="flex gap-2">
                {currentPage > 1 ? <Button asChild variant="outline" size="sm"><Link href={pageHref(currentPage - 1, query, safeStatus)}><ChevronLeft />Previous</Link></Button> : <Button variant="outline" size="sm" disabled><ChevronLeft />Previous</Button>}
                {currentPage < totalPages ? <Button asChild variant="outline" size="sm"><Link href={pageHref(currentPage + 1, query, safeStatus)}>Next<ChevronRight /></Link></Button> : <Button variant="outline" size="sm" disabled>Next<ChevronRight /></Button>}
              </div>
            </nav>
          )}
        </>
      ) : filtered ? (
        <EmptyState icon={FileText} title="No posts match" description="Try other words or another status"><Button asChild variant="outline"><Link href="/post-history">Clear filters</Link></Button></EmptyState>
      ) : (
        <EmptyState icon={FileText} title="No posts yet" description="Write one and choose where it goes"><Button asChild><Link href="/create-post">Write a post</Link></Button></EmptyState>
      )}
    </div>
  );
}
