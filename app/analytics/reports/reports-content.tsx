import { FileText } from "lucide-react";
import { redirect } from "next/navigation";

import { ReportDownload } from "@/components/analytics/report-download";
import { EmptyState } from "@/components/common/empty-state";
import { PageHeader } from "@/components/common/page-header";
import { Card } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { dailyTotals } from "@/lib/analytics/daily";
import { formatMetric } from "@/lib/analytics/format";
import { addDays, dayKey, formatDay } from "@/lib/scheduling/calendar";
import { normalizeTimeZone } from "@/lib/scheduling/timezone";
import { createClient } from "@/lib/supabase/server";

export default async function ReportsContent() {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims?.sub) redirect("/auth/login");

  const profileId = String(claims.claims.sub);
  const { data: profile } = await supabase.from("socialmedia_profiles").select("timezone").eq("id", profileId).maybeSingle();
  const timeZone = normalizeTimeZone(profile?.timezone);
  const today = dayKey(new Date(), timeZone);
  const { data: rows } = await supabase
    .from("socialmedia_post_analytics")
    .select("post_platform_id,platform,impressions,reach,likes,comments,shares,saves,clicks,video_views,captured_at,period_end")
    .eq("profile_id", profileId)
    .gte("period_end", new Date(Date.now() - 30 * 86_400_000).toISOString())
    .order("captured_at", { ascending: false })
    .limit(2000);
  const points = dailyTotals(rows ?? [], Array.from({ length: 30 }, (_, index) => addDays(today, index - 29)), (value) => dayKey(value, timeZone));
  const started = points.findIndex((point) => point.views || point.interactions || point.reach);
  const shown = started < 0 ? [] : points.slice(started).reverse();

  return (
    <div className="space-y-6">
      <PageHeader title="Reports" description="Running totals at the end of each day, for the last 30 days">{shown.length > 0 && <ReportDownload rows={shown} />}</PageHeader>
      {shown.length ? (
        <Card className="overflow-hidden py-0">
          <Table>
            <TableHeader><TableRow><TableHead className="h-11 pl-5">Day</TableHead><TableHead className="text-right">Views</TableHead><TableHead className="text-right">Reach</TableHead><TableHead className="text-right">Interactions</TableHead><TableHead className="pr-5 text-right">Clicks</TableHead></TableRow></TableHeader>
            <TableBody>{shown.map((point) => <TableRow key={point.day}><TableCell className="py-2.5 pl-5">{formatDay(point.day, { day: "numeric", month: "short", year: "numeric" })}</TableCell><TableCell className="text-right tabular-nums">{formatMetric(point.views)}</TableCell><TableCell className="text-right tabular-nums">{formatMetric(point.reach)}</TableCell><TableCell className="text-right tabular-nums">{formatMetric(point.interactions)}</TableCell><TableCell className="pr-5 text-right tabular-nums">{formatMetric(point.clicks)}</TableCell></TableRow>)}</TableBody>
          </Table>
        </Card>
      ) : <EmptyState icon={FileText} title="Nothing to report yet" description="Daily totals appear once a published post has numbers" />}
    </div>
  );
}
