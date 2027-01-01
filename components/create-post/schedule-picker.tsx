"use client";

import { useState } from "react";
import { CalendarClock } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { suggestTimes, type BestTimes } from "@/lib/analytics/best-time";
import { formatDay } from "@/lib/scheduling/calendar";
import { toLocalInput } from "@/lib/scheduling/local-input";

function toDate(key: string) {
  const [year, month, day] = key.split("-").map(Number);
  return new Date(year, month - 1, day);
}

function toKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

/** Works in workspace time, whatever time zone the browser is in. */
export function SchedulePicker({ value, timezone, bestTimes, disabled, pending, onSchedule }: { value: string; timezone: string; bestTimes?: BestTimes | null; disabled?: boolean; pending?: boolean; onSchedule: (local: string) => void }) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [now, setNow] = useState("");
  const [day, time] = [draft.slice(0, 10), draft.slice(11)];
  const suggestions = bestTimes && now ? suggestTimes(bestTimes, now) : [];
  const inPast = Boolean(draft) && draft <= now;

  function change(next: boolean) {
    setOpen(next);
    if (!next) return;
    const current = toLocalInput(new Date(), timezone);
    const nextHour = toLocalInput(new Date(Date.now() + 60 * 60_000), timezone);
    setNow(current);
    setDraft(value > current ? value : `${nextHour.slice(0, 13)}:00`);
  }

  return (
    <Popover open={open} onOpenChange={change}>
      <PopoverTrigger asChild><Button type="button" variant="outline" disabled={disabled || pending}><CalendarClock />Schedule</Button></PopoverTrigger>
      <PopoverContent align="end" className="w-auto p-0">
        {day && <Calendar mode="single" required weekStartsOn={1} selected={toDate(day)} defaultMonth={toDate(day)} disabled={{ before: toDate(now.slice(0, 10)) }} onSelect={(date) => date && setDraft(`${toKey(date)}T${time}`)} />}
        <div className="space-y-3 border-t p-3">
          {suggestions.length > 0 && (
            <div>
              <p className="text-sm font-medium">Your posts do well at</p>
              <div className="mt-2 flex max-w-64 flex-wrap gap-1.5">{suggestions.map((time) => <Button key={time} type="button" size="xs" variant={draft === time ? "secondary" : "outline"} aria-pressed={draft === time} onClick={() => setDraft(time)} className="tabular-nums">{formatDay(time.slice(0, 10), { weekday: "short", day: "numeric", month: "short" })}, {time.slice(11)}</Button>)}</div>
            </div>
          )}
          <div className="flex items-center justify-between gap-3"><Label htmlFor="schedule-time">Time</Label><Input id="schedule-time" type="time" value={time} onChange={(event) => event.target.value && setDraft(`${day}T${event.target.value}`)} className="w-32" /></div>
          <p className={inPast ? "text-xs text-destructive" : "text-xs text-muted-foreground"}>{inPast ? "Choose a time in the future" : `${timezone.replace(/_/g, " ")} time`}</p>
          <Button type="button" className="w-full" disabled={!draft || inPast || pending} onClick={() => { setOpen(false); onSchedule(draft); }}>Schedule post</Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
