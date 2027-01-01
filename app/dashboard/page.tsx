import Link from "next/link";
import { ArrowRight, Check, CircleAlert, FileText } from "lucide-react";
import { redirect } from "next/navigation";

import { DeliveryTrail, PostStatus, StatusDot } from "@/components/common/delivery";
import { EmptyState } from "@/components/common/empty-state";
import { PageHeader, Stat, StatRow } from "@/components/common/page-header";
import { PlatformTile } from "@/components/common/platform-icon";
import { WeekBoard } from "@/components/schedule/week-board";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { loadCalendarPosts, loadDeliveries } from "@/lib/posts/deliveries";
import { addDays, dayKey, formatDay, startOfDay, weekStart } from "@/lib/scheduling/calendar";
import { formatDateTime } from "@/lib/scheduling/format-date-time";
import { normalizeTimeZone } from "@/lib/scheduling/timezone";
import { isPlatformAvailable } from "@/lib/social/availability";
import { platformName } from "@/lib/social/platforms";
import { getLoginState } from "@/lib/social/token-lifecycle";
import { createClient } from "@/lib/supabase/server";

export const instant = false;
export const metadata = { title: "Overview | OmniSocial" };

export default async function DashboardPage() {
  const supabase = await createClient();
  const { data: claims, error: claimsError } = await supabase.auth.getClaims();
  if (claimsError || !claims?.claims?.sub) redirect("/auth/login");

  const profileId = String(claims.claims.sub);
  const { data: profile } = await supabase.from("socialmedia_profiles").select("workspace_id, timezone").eq("id", profileId).maybeSingle();
  const timeZone = normalizeTimeZone(profile?.timezone);
  const now = new Date();
  const today = dayKey(now, timeZone);
  const monday = weekStart(today);
  const monthAgo = new Date(now.getTime() - 30 * 86_400_000).toISOString();
  const countPosts = (status: string) => supabase.from("socialmedia_posts").select("id", { count: "exact", head: true }).eq("profile_id", profileId).eq("status", status);

  const [accounts, drafts, scheduled, published, publishedMonth, failed, recent, users, week] = await Promise.all([
    supabase.from("socialmedia_social_accounts").select("id, platform, account_name, status, token_expires_at, socialmedia_user_id").eq("profile_id", profileId).order("created_at", { ascending: false }),
    countPosts("draft"),
    countPosts("scheduled"),
    countPosts("published"),
    countPosts("published").gte("published_at", monthAgo),
    countPosts("failed"),
    supabase.from("socialmedia_posts").select("id, content, status, scheduled_at, published_at, created_at").eq("profile_id", profileId).order("created_at", { ascending: false }).limit(6),
    supabase.from("socialmedia_users").select("id", { count: "exact", head: true }).eq("workspace_id", profile?.workspace_id ?? ""),
    loadCalendarPosts(supabase, profileId, startOfDay(monday, timeZone), startOfDay(addDays(monday, 7), timeZone)).catch(() => null),
  ]);
  const hasDataError = week === null || [accounts, drafts, scheduled, published, publishedMonth, failed, recent, users].some((result) => result.error);
  const deliveries = await loadDeliveries(supabase, profileId, (recent.data ?? []).map((post) => post.id));

  const channels = (accounts.data ?? []).filter((account) => isPlatformAvailable(account.platform)).map((account) => ({
    ...account,
    needsLogin: account.status !== "connected" || getLoginState(account.platform, account.token_expires_at) === "expired",
  })).sort((a, b) => Number(b.needsLogin) - Number(a.needsLogin));
  const needsLogin = channels.filter((channel) => channel.needsLogin);
  const steps = [
    { done: (users.count ?? 0) > 0, title: "Add a publishing user", text: "The person or brand you post as", href: "/users", action: "Add user" },
    { done: channels.some((channel) => !channel.needsLogin), title: "Connect a channel", text: "Facebook, Instagram, Threads, LinkedIn or YouTube", href: "/connect-accounts", action: "Connect" },
    { done: (published.count ?? 0) > 0, title: "Publish a post", text: "Write it once and choose where it goes", href: "/create-post", action: "Write" },
  ];

  return (
    <div className="space-y-6">
      <PageHeader title="Overview" description={formatDay(today, { weekday: "long", day: "numeric", month: "long", year: "numeric" })} />

      {hasDataError && <Alert variant="destructive"><CircleAlert /><AlertTitle>Some of this page could not be loaded</AlertTitle><AlertDescription>Refresh to try again. Your posts are not affected.</AlertDescription></Alert>}

      {needsLogin.length > 0 && (
        <Alert>
          <CircleAlert />
          <AlertTitle>{needsLogin.length === 1 ? `${platformName(needsLogin[0].platform)} needs a new login` : `${needsLogin.length} channels need a new login`}</AlertTitle>
          <AlertDescription className="flex flex-wrap items-center gap-x-4 gap-y-2"><span>Posts cannot reach {needsLogin.slice(0, 3).map((channel) => channel.account_name).join(", ")}{needsLogin.length > 3 ? ` and ${needsLogin.length - 3} more` : ""} until you connect again.</span><Link href="/connect-accounts" className="font-medium text-foreground underline underline-offset-4">Open accounts</Link></AlertDescription>
        </Alert>
      )}

      {!hasDataError && steps.some((step) => !step.done) && (
        <Card>
          <CardHeader><CardTitle>Get your first post out</CardTitle></CardHeader>
          <CardContent>
            <ol className="divide-y rounded-lg border">
              {steps.map((step, index) => (
                <li key={step.title} className="flex items-center gap-3 p-3">
                  <span className={step.done ? "flex size-7 shrink-0 items-center justify-center rounded-md bg-success/12 text-success" : "flex size-7 shrink-0 items-center justify-center rounded-md bg-muted text-sm tabular-nums"}>{step.done ? <Check className="size-4" aria-label="Done" /> : index + 1}</span>
                  <span className="min-w-0 flex-1"><span className="block text-sm font-medium">{step.title}</span><span className="block text-sm text-muted-foreground">{step.text}</span></span>
                  {!step.done && <Button asChild size="sm" variant={steps.findIndex((item) => !item.done) === index ? "default" : "outline"}><Link href={step.href}>{step.action}</Link></Button>}
                </li>
              ))}
            </ol>
          </CardContent>
        </Card>
      )}

      <StatRow>
        <Stat label="Published" value={publishedMonth.count ?? 0} note={`Last 30 days, ${published.count ?? 0} in total`} />
        <Stat label="Scheduled" value={scheduled.count ?? 0} note="Waiting for their time" />
        <Stat label="Drafts" value={drafts.count ?? 0} note="Not sent yet" />
        <Stat label="Failed" value={failed.count ?? 0} note={(failed.count ?? 0) > 0 ? <Link href="/post-history?status=failed" className="underline underline-offset-4">See what went wrong</Link> : "Nothing to fix"} />
      </StatRow>

      <Card className="gap-0 overflow-hidden py-0">
        <CardHeader className="flex min-h-14 items-center justify-between gap-3 border-b py-2 *:data-[slot=card-action]:self-center [.border-b]:pb-2">
          <CardTitle>This week</CardTitle>
          <CardAction><Button asChild variant="ghost" size="sm"><Link href="/schedule">Calendar<ArrowRight /></Link></Button></CardAction>
        </CardHeader>
        <WeekBoard start={monday} today={today} posts={week ?? []} timeZone={timeZone} />
      </Card>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <Card className="gap-0 py-0">
          <CardHeader className="flex min-h-14 items-center justify-between gap-3 border-b py-2 *:data-[slot=card-action]:self-center [.border-b]:pb-2"><CardTitle>Recent posts</CardTitle><CardAction><Button asChild variant="ghost" size="sm"><Link href="/post-history">All posts<ArrowRight /></Link></Button></CardAction></CardHeader>
          {recent.data?.length ? (
            <ul className="divide-y">
              {recent.data.map((post) => (
                <li key={post.id}>
                  <Link href={`/post-history/${post.id}`} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 px-5 py-3 transition-colors outline-none hover:bg-muted/60 focus-visible:bg-muted sm:grid-cols-[minmax(0,1fr)_auto_7rem]">
                    <span className="min-w-0"><span className="block truncate text-sm">{post.content?.trim() || "Untitled post"}</span><span className="text-xs text-muted-foreground tabular-nums">{formatDateTime(post.published_at ?? post.scheduled_at ?? post.created_at, timeZone)}</span></span>
                    <DeliveryTrail deliveries={deliveries.get(post.id) ?? []} max={4} className="hidden sm:flex" />
                    <PostStatus status={post.status} />
                  </Link>
                </li>
              ))}
            </ul>
          ) : <div className="p-5"><EmptyState icon={FileText} title="No posts yet" description="Everything you write shows up here, with the result for each channel"><Button asChild><Link href="/create-post">Write a post</Link></Button></EmptyState></div>}
        </Card>

        <Card className="gap-0 self-start py-0">
          <CardHeader className="flex min-h-14 items-center justify-between gap-3 border-b py-2 *:data-[slot=card-action]:self-center [.border-b]:pb-2"><CardTitle>Channels</CardTitle><CardAction><Button asChild variant="ghost" size="sm"><Link href="/connect-accounts">Manage</Link></Button></CardAction></CardHeader>
          {channels.length ? (
            <ul className="divide-y">
              {channels.slice(0, 7).map((channel) => (
                <li key={channel.id} className="flex items-center gap-3 px-5 py-2.5">
                  <PlatformTile platform={channel.platform} className="size-8" />
                  <span className="min-w-0 flex-1"><span className="block truncate text-sm">{channel.account_name}</span><span className="block text-xs text-muted-foreground">{platformName(channel.platform)}</span></span>
                  <span className="flex items-center gap-2 text-xs text-muted-foreground"><StatusDot status={channel.needsLogin ? "failed" : "published"} />{channel.needsLogin ? "Needs login" : "Ready"}</span>
                </li>
              ))}
            </ul>
          ) : <p className="p-5 text-sm text-muted-foreground">No channels connected yet</p>}
        </Card>
      </div>
    </div>
  );
}
