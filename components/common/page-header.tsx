import { cn } from "@/lib/utils";

export function PageHeader({ title, description, children, className }: { title: React.ReactNode; description?: React.ReactNode; children?: React.ReactNode; className?: string }) {
  return (
    <header className={cn("flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between", className)}>
      <div className="min-w-0">
        <h1 className="text-[1.75rem] leading-tight font-medium">{title}</h1>
        {description && <p className="mt-1.5 max-w-2xl text-sm leading-6 text-muted-foreground">{description}</p>}
      </div>
      {children && <div className="flex shrink-0 flex-wrap items-center gap-2">{children}</div>}
    </header>
  );
}

/** A figure with its label. Numbers only, on purpose. */
export function Stat({ label, value, note, className }: { label: string; value: React.ReactNode; note?: React.ReactNode; className?: string }) {
  return (
    <div className={cn("min-w-0 p-5", className)}>
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="mt-2 text-[1.75rem] leading-none font-medium tabular-nums">{value}</dd>
      {note && <dd className="mt-2 text-xs text-muted-foreground">{note}</dd>}
    </div>
  );
}

export function StatRow({ children, className }: { children: React.ReactNode; className?: string }) {
  return <dl className={cn("grid grid-cols-2 overflow-hidden rounded-xl border bg-border gap-px shadow-xs *:bg-card lg:grid-cols-4", className)}>{children}</dl>;
}
