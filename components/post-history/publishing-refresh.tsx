"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Spinner } from "@/components/ui/spinner";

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

  return (
    <Alert role="status">
      <Spinner />
      <AlertTitle>Going out now</AlertTitle>
      <AlertDescription>Videos can take a few minutes. You can leave this page; each channel updates below when it is done.</AlertDescription>
    </Alert>
  );
}
