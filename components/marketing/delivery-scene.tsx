import { LogoMark } from "@/components/brand/logo-mark";
import { StatusDot } from "@/components/common/delivery";
import { PlatformIcon } from "@/components/common/platform-icon";
import { platformName } from "@/lib/social/platforms";
import { cn } from "@/lib/utils";

const STOPS = [
  { platform: "instagram", status: "published", note: "Arrived 9:30 am" },
  { platform: "threads", status: "published", note: "Arrived 9:30 am" },
  { platform: "facebook", status: "published", note: "Arrived 9:31 am" },
  { platform: "linkedin", status: "publishing", note: "On its way" },
  { platform: "youtube", status: "scheduled", note: "Today, 6:00 pm" },
];

/** A posted letter: one message, a stamp, and the route to each channel. */
export function DeliveryScene({ className, compact = false }: { className?: string; compact?: boolean }) {
  return (
    <figure className={cn("relative", className)} aria-label="Example: one post sent to five channels">
      <div className="relative rounded-xl border bg-card p-5 shadow-[0_8px_24px_rgb(0_0_0/0.06)] sm:p-6">
        <div className="flex items-start justify-between gap-6">
          <div className="min-w-0 pt-1">
            <p className="text-sm text-muted-foreground">Saffron Table</p>
            <p className={cn("mt-3 leading-snug font-medium text-balance", compact ? "text-lg" : "text-lg sm:text-xl")}>The winter menu opens on Saturday. Six courses, twelve seats a night. Book by Thursday.</p>
          </div>
          <Stamp postmark={!compact} />
        </div>
      </div>
      <ol className="relative ml-7 sm:ml-10">
        {STOPS.map((stop, index) => (
          <li key={stop.platform} className="relative pt-2.5 pl-9 sm:pl-12">
            <span aria-hidden className={cn("absolute top-0 left-0 w-6 rounded-bl-xl border-b-2 border-l-2 border-primary sm:w-9", "h-[2.3rem]")} />
            {index < STOPS.length - 1 && <span aria-hidden className="absolute top-0 left-0 h-full border-l-2 border-primary" />}
            <span aria-hidden className="absolute top-[1.86rem] left-5 size-3 rounded-full border-2 border-paper bg-primary sm:left-8" />
            <span className="flex h-13 items-center gap-3 rounded-lg border bg-card px-3.5">
              <PlatformIcon platform={stop.platform} className="text-foreground/70" />
              <span className="text-sm">{platformName(stop.platform)}</span>
              <span className="ml-auto flex items-center gap-2 text-sm text-muted-foreground tabular-nums"><StatusDot status={stop.status} />{stop.note}</span>
            </span>
          </li>
        ))}
      </ol>
    </figure>
  );
}

function Stamp({ postmark }: { postmark: boolean }) {
  return (
    <div aria-hidden className="relative -mt-1 -mr-1 shrink-0 rotate-3">
      <div className="bg-primary p-2 text-primary-foreground" style={{ maskImage: "radial-gradient(circle at center, transparent 2.6px, #000 3px)", maskSize: "8px 8px", maskPosition: "-4px -4px", maskComposite: "exclude" }}>
        <div className="h-20 w-16" />
      </div>
      <div className="absolute inset-[5px] flex items-center justify-center bg-primary text-primary-foreground"><LogoMark className="size-10" /></div>
      {postmark && <svg viewBox="0 0 120 60" className="absolute top-12 -left-14 hidden w-28 -rotate-12 sm:block text-foreground/45" fill="none" stroke="currentColor" strokeWidth="1.4">
        <circle cx="30" cy="30" r="25" /><circle cx="30" cy="30" r="19" />
        <text x="30" y="28" textAnchor="middle" fontSize="8" fill="currentColor" stroke="none">SAT</text><text x="30" y="38" textAnchor="middle" fontSize="8" fill="currentColor" stroke="none">9:30</text>
        {[18, 26, 34, 42].map((y) => <path key={y} d={`M56 ${y}q8 -6 16 0t16 0t16 0t14 0`} />)}
      </svg>}
    </div>
  );
}
