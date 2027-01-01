import { AtSign, Facebook, Globe, Instagram, Linkedin, Youtube, type LucideIcon } from "lucide-react";

import { cn } from "@/lib/utils";

const ICONS: Record<string, LucideIcon> = { facebook: Facebook, instagram: Instagram, threads: AtSign, linkedin: Linkedin, youtube: Youtube };

export function PlatformIcon({ platform, className }: { platform: string | null | undefined; className?: string }) {
  const Icon = ICONS[platform ?? ""] ?? Globe;
  return <Icon aria-hidden strokeWidth={1.6} className={cn("size-4 shrink-0", className)} />;
}

export function PlatformTile({ platform, className }: { platform: string | null | undefined; className?: string }) {
  return <span className={cn("flex size-9 shrink-0 items-center justify-center rounded-lg border bg-muted text-foreground/80", className)}><PlatformIcon platform={platform} className="size-[18px]" /></span>;
}
