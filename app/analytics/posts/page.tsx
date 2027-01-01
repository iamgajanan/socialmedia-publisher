import Link from "next/link";
import { BarChart3 } from "lucide-react";
import { redirect } from "next/navigation";

import { AnalyticsSyncButton } from "@/components/analytics-sync-button";
import { EmptyState } from "@/components/common/empty-state";
import { PageHeader } from "@/components/common/page-header";
import { PlatformIcon } from "@/components/common/platform-icon";
import { Card } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { viewsOf } from "@/lib/analytics/daily";
import { formatMetric } from "@/lib/analytics/format";
import { formatDateTime } from "@/lib/scheduling/format-date-time";
import { platformName } from "@/lib/social/platforms";
import { createClient } from "@/lib/supabase/server";

export const instant = false;
export const metadata = { title: "Post analytics | OmniSocial" };

const METRICS = ["reach", "likes", "comments", "shares", "clicks"] as const;

export default async function AnalyticsPostsPage() {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims?.sub) redirect("/auth/login");

  const profileId = String(claims.claims.sub);
  const timezone = (await supabase.from("socialmedia_profiles").select("timezone").eq("id", profileId).maybeSingle()).data?.timezone;
  const { data: snapshots } = await supabase
    .from("socialmedia_post_analytics")
    .select("id,post_id,post_platform_id,platform,platform_post_id,impressions,reach,likes,comments,shares,saves,clicks,video_views,captured_at")
    .eq("profile_id", profileId)
    .order("captured_at", { ascending: false })
    .limit(1000);

  const latestByDestination = new Map<string, NonNullable<typeof snapshots>[number]>();
  for (const row of snapshots ?? []) {
    if (!latestByDestination.has(row.post_platform_id)) latestByDestination.set(row.post_platform_id, row);
  }
  const rows = [...latestByDestination.values()];
  const postIds = [...new Set(rows.map((row) => row.post_id))];

  const { data: posts } = postIds.length
    ? await supabase.from("socialmedia_posts").select("id,content,status,published_at").in("id", postIds)
    : { data: [] };
  const postMap = new Map((posts ?? []).map((post) => [post.id, post]));

  return (
    <div className="space-y-6">
      <PageHeader title="Post analytics" description="The newest numbers for every place a post went. A dash means the network does not share that number."><AnalyticsSyncButton /></PageHeader>
      {rows.length ? (
        <Card className="overflow-hidden py-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="h-11 pl-5">Post</TableHead>
                <TableHead>Channel</TableHead>
                <TableHead className="text-right">Views</TableHead>
                {METRICS.map((metric) => <TableHead key={metric} className="text-right capitalize">{metric}</TableHead>)}
                <TableHead className="pr-5 text-right">Read at</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.id}>
                  <TableCell className="max-w-44 py-3 pl-5 sm:max-w-72"><Link href={`/post-history/${row.post_id}`} className="block truncate underline-offset-4 hover:underline">{postMap.get(row.post_id)?.content?.trim() || "Untitled post"}</Link></TableCell>
                  <TableCell><span className="flex items-center gap-2"><PlatformIcon platform={row.platform} className="text-muted-foreground" />{platformName(row.platform)}</span></TableCell>
                  <TableCell className="text-right tabular-nums">{formatMetric(row.impressions === null && row.video_views === null ? null : viewsOf(row))}</TableCell>
                  {METRICS.map((metric) => <TableCell key={metric} className="text-right tabular-nums">{formatMetric(row[metric])}</TableCell>)}
                  <TableCell className="pr-5 text-right text-muted-foreground tabular-nums">{formatDateTime(row.captured_at, timezone)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      ) : <EmptyState icon={BarChart3} title="No numbers yet" description="Publish a post, then update the numbers" />}
    </div>
  );
}
