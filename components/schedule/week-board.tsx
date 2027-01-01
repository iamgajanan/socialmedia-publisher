import Link from "next/link";

import { DeliveryTrail, statusLabel } from "@/components/common/delivery";
import type { CalendarPost } from "@/lib/posts/deliveries";
import { addDays, dayKey, formatDay, formatTime } from "@/lib/scheduling/calendar";
import { cn } from "@/lib/utils";

/** Seven days side by side on a wide screen, one day per row on a phone. */
export function WeekBoard({ start, today, posts, timeZone }: { start: string; today: string; posts: CalendarPost[]; timeZone: string }) {
  const days = Array.from({ length: 7 }, (_, index) => addDays(start, index));
  return (
    <ol className="grid divide-y lg:min-h-72 lg:grid-cols-7 lg:divide-x lg:divide-y-0">
      {days.map((day) => {
        const dayPosts = posts.filter((post) => dayKey(post.at, timeZone) === day);
        const isToday = day === today;
        return (
          <li key={day} className={cn("flex min-w-0 gap-4 p-3 lg:flex-col lg:gap-3", day < today && "bg-muted/40")}>
            <p className={cn("flex w-12 shrink-0 items-baseline gap-1.5 text-sm lg:w-auto", !isToday && "text-muted-foreground")}>
              <span>{formatDay(day, { weekday: "short" })}</span>
              <span className={cn("tabular-nums", isToday && "rounded-md bg-primary px-1.5 font-medium text-primary-foreground")}>{Number(day.slice(8))}</span>
            </p>
            <div className="min-w-0 flex-1 space-y-2">
              {dayPosts.length === 0 && <p className="text-sm text-muted-foreground lg:sr-only">Nothing planned</p>}
              {dayPosts.slice(0, 4).map((post) => (
                <Link key={post.id} href={`/post-history/${post.id}`} className="block rounded-lg border bg-card p-2.5 transition-colors outline-none hover:border-foreground/25 focus-visible:ring-2 focus-visible:ring-ring">
                  <span className="text-xs text-muted-foreground tabular-nums">{formatTime(post.at, timeZone)}<span className="sr-only">, {statusLabel(post.status)}</span></span>
                  <span className="mt-1 line-clamp-2 text-sm leading-5 break-words">{post.content}</span>
                  <DeliveryTrail deliveries={post.deliveries} max={3} className="mt-2.5" />
                </Link>
              ))}
              {dayPosts.length > 4 && <Link href={`/schedule?month=${day.slice(0, 7)}`} className="block text-xs text-muted-foreground underline underline-offset-4">{dayPosts.length - 4} more</Link>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
