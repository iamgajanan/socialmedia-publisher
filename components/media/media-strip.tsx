"use client";

import { useEffect, useState } from "react";
import { FileText, ImageOff } from "lucide-react";

import { Skeleton } from "@/components/ui/skeleton";
import { getPreviewUrl } from "@/lib/media/preview-urls";
import { mediaTypeFromPath } from "@/lib/publishing/media-capabilities";
import { cn } from "@/lib/utils";

/** Media files are private, so each one needs a short-lived link before it can be shown. */
export function PrivateMedia({ path, type, alt = "", controls = false, className }: { path: string; type?: string; alt?: string; controls?: boolean; className?: string }) {
  const [url, setUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const mediaType = type || mediaTypeFromPath(path);
  const isDocument = mediaType === "application/pdf";

  useEffect(() => {
    if (isDocument) return;
    let active = true;
    getPreviewUrl(path).then((link) => { if (active) setUrl(link); }).catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [path, isDocument]);

  if (isDocument) return <span className={cn("flex items-center justify-center bg-muted text-muted-foreground", className)}><FileText strokeWidth={1.5} /><span className="sr-only">PDF document</span></span>;
  if (failed) return <span className={cn("flex items-center justify-center bg-muted text-muted-foreground", className)}><ImageOff strokeWidth={1.5} /><span className="sr-only">This file could not be shown</span></span>;
  if (!url) return <Skeleton className={cn("rounded-none", className)} />;
  if (mediaType.startsWith("video/")) return <video src={url} muted={!controls} controls={controls} playsInline preload="metadata" className={className} />;
  // eslint-disable-next-line @next/next/no-img-element -- signed links expire, so they cannot be optimised or cached
  return <img src={url} alt={alt} loading="lazy" decoding="async" onError={() => setFailed(true)} className={className} />;
}

export function MediaStrip({ paths, className }: { paths: string[]; className?: string }) {
  return (
    <ul className={cn("flex flex-wrap gap-2", className)}>
      {paths.map((path, index) => <li key={path} className="overflow-hidden rounded-lg border"><PrivateMedia path={path} alt={`Attached file ${index + 1}`} controls={paths.length === 1} className={paths.length === 1 ? "max-h-96 min-h-40 min-w-40 max-w-full" : "size-32 object-cover"} /></li>)}
    </ul>
  );
}
