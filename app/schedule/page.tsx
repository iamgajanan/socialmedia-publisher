import Link from "next/link";
import { CalendarDays, ChevronLeft, ChevronRight, CircleAlert } from "lucide-react";
import { redirect } from "next/navigation";

import { DeliveryTrail, StatusDot, statusLabel } from "@/components/common/delivery";
import { EmptyState } from "@/components/common/empty-state";
import { PageHeader } from "@/components/common/page-header";
import { CalendarDay, CalendarDrag, CalendarPostLink } from "@/components/schedule/drag";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { loadCalendarPosts, type CalendarPost } from "@/lib/posts/deliveries";
import { addDays, dayKey, formatDay, formatTime, monthDays, parseMonth, shiftMonth, startOfDay } from "@/lib/scheduling/calendar";
import { toLocalInput } from "@/lib/scheduling/local-input";
import { normalizeTimeZone } from "@/lib/scheduling/timezone";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

export const instant = false;
export const metadata = { title: "Calendar | OmniSocial" };

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const MAX_PER_DAY = 3;

export default async function SchedulePage({ searchParams }: { searchParams: Promise<{ month?: string; day?: string }> }) {
  const supabase = await createClient();
  const { data: claims, error: claimsError } = await supabase.auth.getClaims();
  if (claimsError || !claims?.claims?.sub) redirect("/auth/login");

  const userId = String(claims.claims.sub);
  const params = await searchParams;
  const { data: profile } = await supabase.from("socialmedia_profiles").select("timezone").eq("id", userId).maybeSingle();
  const timeZone = normalizeTimeZone(profile?.timezone);
  const today = dayKey(new Date(), timeZone);
  const month = parseMonth(params.month, today);
  const days = monthDays(month);
  const posts = await loadCalendarPosts(supabase, userId, startOfDay(days[0], timeZone), startOfDay(addDays(days[days.length - 1], 1), timeZone)).catch(() => null);
  const byDay = new Map<string, CalendarPost[]>();
  for (const post of posts ?? []) {
    const key = dayKey(post.at, timeZone);
    byDay.set(key, [...(byDay.get(key) ?? []), post]);
  }
  const openDay = days.includes(params.day ?? "") ? params.day! : null;
  const inMonth = [...byDay.entries()].filter(([day]) => day.startsWith(month));

  return (
    <div className="space-y-6">
      <PageHeader title={formatDay(`${month}-01`, { month: "long", year: "numeric" })} description={`Scheduled and published posts, shown in ${timeZone.replace(/_/g, " ")} time`}>
        {month !== today.slice(0, 7) && <Button asChild variant="ghost" size="sm"><Link href="/schedule">Today</Link></Button>}
        <Button asChild variant="outline" size="icon-sm"><Link href={`/schedule?month=${shiftMonth(month, -1)}`} aria-label="Previous month"><ChevronLeft /></Link></Button>
        <Button asChild variant="outline" size="icon-sm"><Link href={`/schedule?month=${shiftMonth(month, 1)}`} aria-label="Next month"><ChevronRight /></Link></Button>
      </PageHeader>

      {posts === null ? <EmptyState icon={CircleAlert} title="The calendar could not be loaded" description="Refresh the page to try again" /> : (
        <>
          <Card className="hidden gap-0 overflow-hidden py-0 md:block">
            <div className="grid grid-cols-7 border-b text-sm text-muted-foreground">{WEEKDAYS.map((name) => <div key={name} className="px-3 py-2.5">{name}</div>)}</div>
            <CalendarDrag><ol className="-mr-px -mb-px grid grid-cols-7">
              {days.map((day) => {
                const dayPosts = byDay.get(day) ?? [];
                const shown = openDay === day ? dayPosts : dayPosts.slice(0, MAX_PER_DAY);
                const outside = !day.startsWith(month);
                return (
                  <CalendarDay key={day} day={day} accepts={day >= today} className={cn("min-h-32 min-w-0 border-r border-b p-2", outside && "bg-muted/50")}>
                    <span className={cn("inline-flex h-6 min-w-6 items-center justify-center rounded-md px-1 text-sm tabular-nums", day === today ? "bg-primary font-medium text-primary-foreground" : outside && "text-muted-foreground")}><span className="sr-only">{formatDay(day, { weekday: "long", month: "long" })} </span>{Number(day.slice(8))}</span>
                    <div className="mt-1 space-y-1">
                      {shown.map((post) => (
                        <CalendarPostLink key={post.id} href={`/post-history/${post.id}`} move={post.status === "scheduled" ? { id: post.id, day, time: toLocalInput(post.at, timeZone).slice(11) } : null} title={`${post.content.slice(0, 140)} (${statusLabel(post.status)})`} className="flex min-w-0 items-center gap-1.5 rounded-md bg-muted px-1.5 py-1 text-xs transition-colors outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring">
                          <StatusDot status={post.status} /><span className="shrink-0 text-muted-foreground tabular-nums">{formatTime(post.at, timeZone)}</span><span className="truncate">{post.content}</span>
                        </CalendarPostLink>
                      ))}
                      {dayPosts.length > shown.length && <Link href={`/schedule?month=${month}&day=${day}`} scroll={false} className="block px-1.5 text-xs text-muted-foreground underline-offset-4 hover:underline">{dayPosts.length - shown.length} more</Link>}
                    </div>
                  </CalendarDay>
                );
              })}
            </ol></CalendarDrag>
          </Card>

          <div className="space-y-5 md:hidden">
            {inMonth.map(([day, dayPosts]) => (
              <section key={day}>
                <h2 className={cn("mb-2 text-sm", day === today ? "font-medium" : "text-muted-foreground")}>{day === today ? "Today, " : ""}{formatDay(day, { weekday: "long", day: "numeric", month: "long" })}</h2>
                <ul className="divide-y rounded-xl border bg-card">
                  {dayPosts.map((post) => <li key={post.id}><Link href={`/post-history/${post.id}`} className="block p-4"><span className="flex items-center gap-2 text-xs text-muted-foreground tabular-nums"><StatusDot status={post.status} />{formatTime(post.at, timeZone)}, {statusLabel(post.status).toLowerCase()}</span><span className="mt-1.5 line-clamp-2 text-sm leading-5">{post.content}</span><DeliveryTrail deliveries={post.deliveries} className="mt-3" /></Link></li>)}
                </ul>
              </section>
            ))}
            {!inMonth.length && <EmptyState icon={CalendarDays} title="Nothing this month" description="Schedule a post and it appears on its day"><Button asChild><Link href="/create-post">Write a post</Link></Button></EmptyState>}
          </div>
          <p className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-muted-foreground">{["scheduled", "publishing", "published", "failed"].map((status) => <span key={status} className="flex items-center gap-2"><StatusDot status={status} />{statusLabel(status)}</span>)}<span className="ml-auto hidden md:block">Drag a scheduled post to move it to another day</span></p>
        </>
      )}
    </div>
  );
}
