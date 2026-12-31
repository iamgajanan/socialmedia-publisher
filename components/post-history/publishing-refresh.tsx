"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";

const REFRESH_MS = 4_000;
const STOP_AFTER_MS = 10 * 60_000;

/** Rendered only while a post is going out, so it stops by itself when the post is done. */
export function PublishingRefresh() {
  const router = useRouter();
  useEffect(() => {
    const startedAt = Date.now();
    const timer = setInterval(() => {
      if (Date.now() - startedAt > STOP_AFTER_MS) clearInterval(timer);
      else router.refresh();
    }, REFRESH_MS);
    return () => clearInterval(timer);
  }, [router]);

  return <div role="status" className="flex items-center gap-3 rounded-2xl border border-primary/25 bg-primary/5 p-4 text-sm"><Loader2 className="size-4 shrink-0 animate-spin" /><p>Publishing now. Videos can take a few minutes. You can leave this page, and the result for each account will appear below.</p></div>;
}
