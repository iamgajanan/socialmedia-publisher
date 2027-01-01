import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { HOUR_BLOCK, MIN_POSTS, type BestTimes, type TimeSlot } from "@/lib/analytics/best-time";

// 3 January 2027 was a Sunday.
const weekday = (value: number) => new Intl.DateTimeFormat("en-IN", { weekday: "long", timeZone: "UTC" }).format(new Date(Date.UTC(2027, 0, 3 + value)));
const hour = (value: number) => `${value % 12 || 12} ${value % 24 < 12 ? "am" : "pm"}`;
const hours = (value: number) => `${hour(value)} to ${hour(value + HOUR_BLOCK)}`;

export function BestTime({ best }: { best: BestTimes }) {
  const rows: [TimeSlot, string][] = [...best.hours.map((slot): [TimeSlot, string] => [slot, hours(slot.value)]), ...best.weekdays.map((slot): [TimeSlot, string] => [slot, weekday(slot.value)])];
  return (
    <Card>
      <CardHeader><CardTitle>Best time to post</CardTitle></CardHeader>
      <CardContent>
        {rows.length ? (
          <>
            <ul className="divide-y">
              {rows.map(([slot, label]) => <li key={label} className="flex items-baseline gap-3 py-2.5 text-sm first:pt-0"><span>{label}</span><span className="ml-auto text-muted-foreground tabular-nums">{Math.round((slot.lift - 1) * 100)}% more views, {slot.posts} posts</span></li>)}
            </ul>
            <p className="mt-3 text-xs leading-5 text-muted-foreground">Compared with your average, from {best.posts} deliveries in the last 90 days. A guide, not a promise.</p>
          </>
        ) : best.posts < MIN_POSTS
          ? <p className="text-sm leading-6 text-muted-foreground">This needs at least {MIN_POSTS} deliveries with views that are two days old or more. You have {best.posts} so far.</p>
          : <p className="text-sm leading-6 text-muted-foreground">No time stands out yet across {best.posts} deliveries. Try posting at different hours to learn what works.</p>}
      </CardContent>
    </Card>
  );
}
