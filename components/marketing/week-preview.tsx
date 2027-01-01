import { DeliveryTrail } from "@/components/common/delivery";
import { cn } from "@/lib/utils";

type Item = { time: string; text: string; to: [string, string][] };
const WEEK: { day: string; date: number; items: Item[] }[] = [
  { day: "Mon", date: 11, items: [{ time: "10:00 am", text: "Meet Farhan, who bakes our bread at 4 am", to: [["instagram", "published"], ["facebook", "published"]] }] },
  { day: "Tue", date: 12, items: [{ time: "1:15 pm", text: "Lunch thali, now with jowar roti", to: [["instagram", "published"], ["threads", "published"]] }, { time: "7:00 pm", text: "Inside the tandoor, one minute video", to: [["youtube", "published"], ["facebook", "failed"]] }] },
  { day: "Wed", date: 13, items: [{ time: "9:30 am", text: "We are hiring two line cooks", to: [["linkedin", "publishing"], ["facebook", "publishing"]] }] },
  { day: "Thu", date: 14, items: [{ time: "5:00 pm", text: "Last call for Saturday's tables", to: [["threads", "scheduled"], ["instagram", "scheduled"]] }] },
  { day: "Fri", date: 15, items: [] },
  { day: "Sat", date: 16, items: [{ time: "9:30 am", text: "The winter menu opens tonight", to: [["instagram", "scheduled"], ["threads", "scheduled"], ["facebook", "scheduled"]] }] },
  { day: "Sun", date: 17, items: [{ time: "11:00 am", text: "Your photos from opening night", to: [["instagram", "scheduled"], ["facebook", "scheduled"]] }] },
];

export function WeekPreview() {
  return (
    <figure aria-label="Example: a week of posts in the OmniSocial calendar" className="overflow-hidden rounded-t-2xl border border-b-0 bg-card shadow-[0_8px_24px_rgb(0_0_0/0.06)]">
      <figcaption className="flex items-center justify-between border-b px-5 py-3.5 text-sm"><span className="font-medium">This week</span><span className="text-muted-foreground">Saffron Table</span></figcaption>
      <ol className="grid divide-y md:min-h-72 md:grid-cols-7 md:divide-x md:divide-y-0">
        {WEEK.map((day) => (
          <li key={day.day} className={cn("flex min-w-0 gap-4 p-3 md:flex-col md:gap-3", day.date < 13 && "bg-muted/40", !day.items.length && "hidden md:flex")}>
            <p className={cn("flex w-12 shrink-0 items-baseline gap-1.5 text-sm md:w-auto", day.date !== 13 && "text-muted-foreground")}>{day.day}<span className={cn("tabular-nums", day.date === 13 && "rounded-md bg-primary px-1.5 font-medium text-primary-foreground")}>{day.date}</span></p>
            <div className="min-w-0 flex-1 space-y-2">{day.items.map((item) => <div key={item.time} className="rounded-lg border bg-card p-2.5"><p className="text-xs text-muted-foreground tabular-nums">{item.time}</p><p className="mt-1 text-sm leading-5">{item.text}</p><DeliveryTrail className="mt-2.5" deliveries={item.to.map(([platform, status]) => ({ platform, status }))} /></div>)}</div>
          </li>
        ))}
      </ol>
    </figure>
  );
}
