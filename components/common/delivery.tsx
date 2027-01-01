import { PlatformIcon } from "@/components/common/platform-icon";
import { platformName } from "@/lib/social/platforms";
import { cn } from "@/lib/utils";

/*
 * The dot that leaves the OmniSocial mark is how the app shows delivery everywhere:
 * hollow = waiting, amber = on its way, green = arrived, red = needs attention.
 */
const DOTS: Record<string, { label: string; dot: string }> = {
  draft: { label: "Draft", dot: "border-[1.5px] border-muted-foreground/60 bg-transparent" },
  pending: { label: "Waiting", dot: "border-[1.5px] border-muted-foreground/60 bg-transparent" },
  scheduled: { label: "Scheduled", dot: "border-[1.5px] border-ring bg-transparent" },
  publishing: { label: "Publishing", dot: "bg-primary" },
  published: { label: "Published", dot: "bg-success" },
  failed: { label: "Failed", dot: "bg-destructive" },
  unconfirmed: { label: "Needs your check", dot: "border-[1.5px] border-destructive bg-transparent" },
  cancelled: { label: "Cancelled", dot: "bg-muted-foreground/40" },
  skipped: { label: "Skipped", dot: "bg-muted-foreground/40" },
};

export function statusLabel(status: string) {
  return DOTS[status]?.label ?? status.replace(/_/g, " ");
}

export function StatusDot({ status, className }: { status: string; className?: string }) {
  return <span aria-hidden className={cn("inline-block size-2 shrink-0 rounded-full", DOTS[status]?.dot ?? "bg-muted-foreground/40", className)} />;
}

export function PostStatus({ status, className }: { status: string; className?: string }) {
  return <span className={cn("inline-flex items-center gap-2 text-sm whitespace-nowrap", (status === "failed" || status === "unconfirmed") && "text-destructive", className)}><StatusDot status={status} />{statusLabel(status)}</span>;
}

export type Delivery = { platform: string | null; status: string; account?: string | null };

/** One small tile per destination, each with its own dot. */
export function DeliveryTrail({ deliveries, max = 6, className }: { deliveries: Delivery[]; max?: number; className?: string }) {
  if (!deliveries.length) return <span className={cn("text-xs text-muted-foreground", className)}>No channels</span>;
  const hidden = deliveries.length - max;
  return (
    <ul className={cn("flex items-center gap-1.5", className)}>
      {deliveries.slice(0, max).map((delivery, index) => {
        const label = `${platformName(delivery.platform)}${delivery.account ? `, ${delivery.account}` : ""}: ${statusLabel(delivery.status)}`;
        return (
          <li key={index} title={label} className="relative flex size-7 items-center justify-center rounded-md bg-muted text-foreground/75">
            <PlatformIcon platform={delivery.platform} className="size-3.5" />
            <span className="absolute -right-0.5 -bottom-0.5 flex rounded-full bg-card p-[1.5px]"><StatusDot status={delivery.status} /></span>
            <span className="sr-only">{label}</span>
          </li>
        );
      })}
      {hidden > 0 && <li className="text-xs text-muted-foreground tabular-nums">+{hidden}</li>}
    </ul>
  );
}
