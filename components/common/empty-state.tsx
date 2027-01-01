import type { LucideIcon } from "lucide-react";

import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { cn } from "@/lib/utils";

export function EmptyState({ icon: Icon, title, description, children, className }: { icon?: LucideIcon; title: string; description?: React.ReactNode; children?: React.ReactNode; className?: string }) {
  return (
    <Empty className={cn("rounded-xl border border-dashed", className)}>
      <EmptyHeader>
        {Icon && <EmptyMedia variant="icon"><Icon strokeWidth={1.5} /></EmptyMedia>}
        <EmptyTitle>{title}</EmptyTitle>
        {description && <EmptyDescription>{description}</EmptyDescription>}
      </EmptyHeader>
      {children && <EmptyContent><div className="flex flex-wrap justify-center gap-2">{children}</div></EmptyContent>}
    </Empty>
  );
}
