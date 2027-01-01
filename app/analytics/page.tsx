import Link from "next/link";
import { ArrowRight, BarChart3 } from "lucide-react";
import { redirect } from "next/navigation";

import { AnalyticsSyncButton } from "@/components/analytics-sync-button";
import { BestTime } from "@/components/analytics/best-time";
import { TrendChart } from "@/components/analytics/trend-chart";
import { EmptyState } from "@/components/common/empty-state";
import { PageHeader, Stat, StatRow } from "@/components/common/page-header";
import { PlatformIcon } from "@/components/common/platform-icon";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { dailyTotals, interactionsOf, latestPerDelivery, viewsOf } from "@/lib/analytics/daily";
import { loadBestTimes } from "@/lib/analytics/load-best-time";
import { formatMetric } from "@/lib/analytics/format";
import { addDays, dayKey } from "@/lib/scheduling/calendar";
import { formatDateTime } from "@/lib/scheduling/format-date-time";
import { normalizeTimeZone } from "@/lib/scheduling/timezone";
import { platformName } from "@/lib/social/platforms";
import { createClient } from "@/lib/supabase/server";

export const instant = false;
export const metadata = { title: "Analytics | OmniSocial" };

const COLUMNS = "id,post_id,post_platform_id,platform,impressions,reach,likes,comments,shares,saves,clicks,video_views,captured_at,period_end";

export default async function AnalyticsPage() {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims?.sub) redirect("/auth/login");

  const profileId = String(claims.claims.sub);
  const { data: profile } = await supabase.from("socialmedia_profiles").select("timezone").eq("id", profileId).maybeSingle();
  const timeZone = normalizeTimeZone(profile?.timezone);
  const from = new Date(Date.now() - 30 * 86_400_000).toISOString();
  const today = dayKey(new Date(), timeZone);
  const days = Array.from({ length: 30 }, (_, index) => addDays(today, index - 29));

  const [readings, lastRun, published, bestTimes] = await Promise.all([
    supabase.from("socialmedia_post_analytics").select(COLUMNS).eq("profile_id", profileId).gte("period_end", from).order("captured_at", { ascending: false }).limit(2000),
    supabase.from("socialmedia_analytics_sync_runs").select("status,finished_at,accounts_failed").eq("profile_id", profileId).order("requested_at", { ascending: false }).limit(1).maybeSingle(),
    supabase.from("socialmedia_posts").select("id", { count: "exact", head: true }).eq("profile_id", profileId).eq("status", "published").gte("published_at", from),
    loadBestTimes(supabase, profileId, timeZone),
  ]);

  const rows = readings.data ?? [];
  const latest = latestPerDelivery(rows);
  const views = latest.reduce((total, row) => total + viewsOf(row), 0);
  const interactions = latest.reduce((total, row) => total + interactionsOf(row), 0);
  const channels = [...new Set(latest.map((row) => row.platform))].map((platform) => {
    const own = latest.filter((row) => row.platform === platform);
    return { platform, views: own.reduce((total, row) => total + viewsOf(row), 0), interactions: own.reduce((total, row) => total + interactionsOf(row), 0), posts: own.length };
  }).sort((a, b) => b.views - a.views);
  const mostViews = Math.max(1, ...channels.map((channel) => channel.views));

  const top = [...latest].sort((a, b) => viewsOf(b) - viewsOf(a)).slice(0, 5);
  const { data: topPosts } = top.length ? await supabase.from("socialmedia_posts").select("id,content").in("id", [...new Set(top.map((row) => row.post_id))]) : { data: [] };
  const textById = new Map((topPosts ?? []).map((post) => [post.id, post.content]));
  const updated = lastRun.data?.finished_at ? `Updated ${formatDateTime(lastRun.data.finished_at, timeZone)}` : rows[0] ? `Updated ${formatDateTime(rows[0].captured_at, timeZone)}` : "Not updated yet";

  return (
    <div className="space-y-6">
      <PageHeader title="Analytics" description={`Last 30 days. ${updated}${Number(lastRun.data?.accounts_failed ?? 0) > 0 ? `, ${lastRun.data!.accounts_failed} accounts could not be read` : ""}`}><AnalyticsSyncButton /></PageHeader>

      {latest.length === 0 ? (
        <EmptyState icon={BarChart3} title="No numbers yet" description="Publish a post, then update the numbers. They also update by themselves once a day."><Button asChild><Link href="/create-post">Write a post</Link></Button></EmptyState>
      ) : (
        <>
          <StatRow>
            <Stat label="Views" value={formatMetric(views)} note={`Across ${latest.length} ${latest.length === 1 ? "delivery" : "deliveries"}`} />
            <Stat label="Interactions" value={formatMetric(interactions)} note="Likes, comments, shares and saves" />
            <Stat label="Interaction rate" value={views ? `${((interactions / views) * 100).toFixed(1)}%` : "–"} note="Interactions for every 100 views" />
            <Stat label="Posts published" value={published.count ?? 0} note="Last 30 days" />
          </StatRow>

          <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
            <Card>
              <CardHeader><CardTitle>How your posts add up</CardTitle></CardHeader>
              <CardContent><TrendChart points={dailyTotals(rows, days, (value) => dayKey(value, timeZone))} /></CardContent>
            </Card>
            <div className="space-y-6">
            <Card>
              <CardHeader><CardTitle>Views by channel</CardTitle></CardHeader>
              <CardContent>
                <ul className="space-y-4">
                  {channels.map((channel, index) => (
                    <li key={channel.platform}>
                      <p className="flex items-center gap-2 text-sm"><PlatformIcon platform={channel.platform} className="text-muted-foreground" />{platformName(channel.platform)}<span className="ml-auto tabular-nums">{formatMetric(channel.views)}</span></p>
                      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted"><div className={index === 0 ? "h-full rounded-full bg-chart-1" : "h-full rounded-full bg-chart-2"} style={{ width: `${(channel.views / mostViews) * 100}%` }} /></div>
                      <p className="mt-1.5 text-xs text-muted-foreground tabular-nums">{channel.posts} {channel.posts === 1 ? "post" : "posts"}, {formatMetric(channel.interactions)} interactions</p>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
            {bestTimes && <BestTime best={bestTimes} />}
            </div>
          </div>

          <Card className="gap-0 py-0">
            <CardHeader className="flex min-h-14 items-center justify-between gap-3 border-b py-2 *:data-[slot=card-action]:self-center [.border-b]:pb-2"><CardTitle>Most viewed</CardTitle><CardAction><Button asChild variant="ghost" size="sm"><Link href="/analytics/posts">All posts<ArrowRight /></Link></Button></CardAction></CardHeader>
            <ol className="divide-y">
              {top.map((row) => (
                <li key={row.id}><Link href={`/post-history/${row.post_id}`} className="flex items-center gap-4 px-5 py-3 transition-colors outline-none hover:bg-muted/60 focus-visible:bg-muted"><PlatformIcon platform={row.platform} className="text-muted-foreground" /><span className="min-w-0 flex-1 truncate text-sm">{textById.get(row.post_id)?.trim() || "Untitled post"}</span><span className="hidden w-32 text-right text-sm text-muted-foreground tabular-nums sm:block">{formatMetric(interactionsOf(row))} interactions</span><span className="w-20 text-right text-sm tabular-nums">{formatMetric(viewsOf(row))} views</span></Link></li>
              ))}
            </ol>
          </Card>
        </>
      )}
    </div>
  );
}
