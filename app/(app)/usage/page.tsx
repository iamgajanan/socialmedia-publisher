import { PageHeader, Stat, StatRow } from "@/components/common/page-header";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { dayKey, formatDay, shiftMonth, startOfDay } from "@/lib/scheduling/calendar";
import { createAdminClient } from "@/lib/supabase/admin";
import { getActor } from "@/lib/workspace/actor";
import { getCurrentWorkspace } from "@/lib/workspace/server";

export const instant = false;
export const metadata = { title: "Usage | OmniSocial" };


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
  const { timezone } = await getActor();
  // Posts are counted in the workspace's own month. API calls are stored per UTC month.
  const month = dayKey(new Date(), timezone).slice(0, 7);
  const periodStart = `${month}-01`;
  const from = startOfDay(periodStart, timezone);
  const to = startOfDay(`${shiftMonth(month, 1)}-01`, timezone);
  // Membership is checked by getCurrentWorkspace. Assistant drafts and API calls are only readable by the server.
  const admin = createAdminClient();
  const workspaceId = context.workspace.id;
  const count = (table: string) => admin.from(table).select("id", { count: "exact", head: true }).eq("workspace_id", workspaceId);
  const [created, published, drafts, requests, users, accounts] = await Promise.all([
    count("socialmedia_posts").gte("created_at", from).lt("created_at", to),
    count("socialmedia_posts").eq("status", "published").gte("published_at", from).lt("published_at", to),
    count("socialmedia_ai_generations").gte("created_at", from).lt("created_at", to),
    admin.from("socialmedia_workspace_usage_monthly").select("api_requests").eq("workspace_id", workspaceId).eq("period_start", periodStart).maybeSingle(),
    count("socialmedia_users"),
    count("socialmedia_social_accounts").eq("status", "connected"),
  ]);
  const usageUnavailable = [created, published, drafts, requests, users, accounts].some((result) => result.error);
  const postsCreated = created.count ?? 0;
  const postsPublished = published.count ?? 0;
  const aiGenerations = drafts.count ?? 0;
  const apiRequests = Number(requests.data?.api_requests ?? 0);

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
            <Limit label="Publishing users" used={users.count ?? 0} limit={context.plan.max_users} />
            <Limit label="Connected accounts" used={accounts.count ?? 0} limit={context.plan.max_social_accounts} />
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}
