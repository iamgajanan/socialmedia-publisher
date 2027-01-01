import { PageHeader, Stat, StatRow } from "@/components/common/page-header";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { formatDay } from "@/lib/scheduling/calendar";
import { getCurrentWorkspace } from "@/lib/workspace/server";

export const instant = false;
export const metadata = { title: "Usage | OmniSocial" };

function monthStart() {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString().slice(0, 10);
}

function Limit({ label, used, limit }: { label: string; used: number; limit: number | null }) {
  const percent = limit === null ? 0 : Math.min(100, (used / Math.max(1, limit)) * 100);
  return (
    <li>
      <p className="flex justify-between gap-4 text-sm"><span>{label}</span><span className="text-muted-foreground tabular-nums">{used.toLocaleString("en-IN")} {limit === null ? "used, no limit" : `of ${limit.toLocaleString("en-IN")}`}</span></p>
      {limit !== null && <Progress value={percent} aria-label={label} className="mt-2 h-1.5" />}
    </li>
  );
}

export default async function UsagePage() {
  const context = await getCurrentWorkspace();
  const periodStart = monthStart();
  const [{ data: usage, error: usageError }, { count: userCount }, { count: accountCount }] = await Promise.all([
    context.supabase.rpc("socialmedia_workspace_usage", { target_workspace_id: context.workspace.id, target_period_start: periodStart }),
    context.supabase.from("socialmedia_users").select("id", { count: "exact", head: true }).eq("workspace_id", context.workspace.id),
    context.supabase.from("socialmedia_social_accounts").select("id", { count: "exact", head: true }).eq("workspace_id", context.workspace.id).eq("status", "connected"),
  ]);

  const row = Array.isArray(usage) ? usage[0] : usage;
  const usageUnavailable = Boolean(usageError);
  const postsCreated = Number(row?.posts_created ?? 0);
  const postsPublished = Number(row?.posts_published ?? 0);
  const aiGenerations = Number(row?.ai_generations ?? 0);
  const apiRequests = Number(row?.api_requests ?? 0);

  return (
    <div className="space-y-6">
      <PageHeader title="Usage" description={`${formatDay(periodStart, { month: "long", year: "numeric" })}, on the ${context.plan.name} plan`} />
      {usageUnavailable && <Alert variant="destructive"><AlertTitle>Some counters could not be loaded</AlertTitle><AlertDescription>Your limits still apply. Refresh to try again.</AlertDescription></Alert>}
      <StatRow>
        <Stat label="Posts written" value={postsCreated.toLocaleString("en-IN")} />
        <Stat label="Posts published" value={postsPublished.toLocaleString("en-IN")} />
        <Stat label="Assistant drafts" value={aiGenerations.toLocaleString("en-IN")} />
        <Stat label="API requests" value={apiRequests.toLocaleString("en-IN")} />
      </StatRow>
      <Card className="max-w-2xl">
        <CardHeader><CardTitle>Plan limits</CardTitle></CardHeader>
        <CardContent>
          <ul className="space-y-5">
            <Limit label="Posts this month" used={postsCreated} limit={context.plan.unlimited_publishing ? null : context.plan.monthly_post_limit} />
            <Limit label="Publishing users" used={userCount ?? 0} limit={context.plan.max_users} />
            <Limit label="Connected accounts" used={accountCount ?? 0} limit={context.plan.max_social_accounts} />
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}
