import Link from "next/link";
import { Link2 } from "lucide-react";
import { redirect } from "next/navigation";

import { AnalyticsSyncButton } from "@/components/analytics-sync-button";
import { EmptyState } from "@/components/common/empty-state";
import { PageHeader } from "@/components/common/page-header";
import { PlatformIcon } from "@/components/common/platform-icon";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { interactionsOf, viewsOf } from "@/lib/analytics/daily";
import { formatMetric } from "@/lib/analytics/format";
import { formatDateTime } from "@/lib/scheduling/format-date-time";
import { platformName } from "@/lib/social/platforms";
import { createClient } from "@/lib/supabase/server";

export const instant = false;
export const metadata = { title: "Account analytics | OmniSocial" };

export default async function AnalyticsAccountsPage() {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims?.sub) redirect("/auth/login");

  const profileId = String(claims.claims.sub);
  const timezone = (await supabase.from("socialmedia_profiles").select("timezone").eq("id", profileId).maybeSingle()).data?.timezone;
  const { data: connectedAccounts } = await supabase
    .from("socialmedia_social_accounts")
    .select("id,platform,account_name,username,status,avatar_url,provider_account_url,external_account_id")
    .eq("profile_id", profileId)
    .eq("status", "connected")
    .order("created_at", { ascending: true });

  const uniqueAccounts = [...new Map(
    (connectedAccounts ?? []).map((account) => [
      `${account.platform}:${account.external_account_id}`,
      account,
    ]),
  ).values()];

  const accountIds = uniqueAccounts.map((account) => account.id);
  const snapshotResult = accountIds.length
    ? await supabase
      .from("socialmedia_account_analytics")
      .select("id,social_account_id,platform,follower_count,impressions,reach,likes,comments,shares,saves,clicks,video_views,captured_at")
      .in("social_account_id", accountIds)
      .order("captured_at", { ascending: false })
      .limit(Math.max(100, accountIds.length * 30))
    : null;
  const snapshots = snapshotResult?.data ?? [];

  const latestByAccount = new Map<string, typeof snapshots[number]>();
  for (const snapshot of snapshots) {
    if (!latestByAccount.has(snapshot.social_account_id)) latestByAccount.set(snapshot.social_account_id, snapshot);
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Account analytics" description="Followers and reach for each connected account. A dash means the network does not share that number."><AnalyticsSyncButton /></PageHeader>
      {uniqueAccounts.length ? (
        <Card className="overflow-hidden py-0">
          <Table>
            <TableHeader><TableRow><TableHead className="h-11 pl-5">Account</TableHead><TableHead className="text-right">Followers</TableHead><TableHead className="text-right">Views</TableHead><TableHead className="text-right">Reach</TableHead><TableHead className="text-right">Interactions</TableHead><TableHead className="pr-5 text-right">Read at</TableHead></TableRow></TableHeader>
            <TableBody>
              {uniqueAccounts.map((account) => {
                const row = latestByAccount.get(account.id);
                return (
                  <TableRow key={account.id}>
                    <TableCell className="py-3 pl-5"><span className="flex items-center gap-3"><PlatformIcon platform={account.platform} className="text-muted-foreground" /><span><span className="block font-medium">{account.account_name}</span><span className="block text-xs text-muted-foreground">{platformName(account.platform)}</span></span></span></TableCell>
                    <TableCell className="text-right tabular-nums">{formatMetric(row?.follower_count)}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatMetric(!row || (row.impressions === null && row.video_views === null) ? null : viewsOf(row))}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatMetric(row?.reach)}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatMetric(row ? interactionsOf(row) : null)}</TableCell>
                    <TableCell className="pr-5 text-right text-muted-foreground tabular-nums">{row ? formatDateTime(row.captured_at, timezone) : "Not yet"}</TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </Card>
      ) : <EmptyState icon={Link2} title="No accounts connected" description="Connect an account to see its followers and reach"><Button asChild><Link href="/connect-accounts">Connect an account</Link></Button></EmptyState>}
    </div>
  );
}
