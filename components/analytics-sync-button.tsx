"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { RefreshCw } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { useToast } from "@/components/ui/toast-provider";

export function AnalyticsSyncButton() {
  const [pending, startTransition] = useTransition();
  const { toast } = useToast();
  const router = useRouter();

  function sync() {
    startTransition(async () => {
      try {
        const response = await fetch("/api/analytics/sync", { method: "POST" });
        const body = (await response.json().catch(() => ({}))) as { ok?: boolean; error?: string };
        if (!response.ok || !body.ok) throw new Error(body.error ?? "Try again in a moment.");
        toast({ title: "Numbers updated", variant: "success" });
        router.refresh();
      } catch (error) {
        toast({ title: "Numbers not updated", message: error instanceof Error ? error.message : "Try again in a moment.", variant: "error" });
      }
    });
  }

  return <Button onClick={sync} disabled={pending} variant="outline" size="sm">{pending ? <Spinner /> : <RefreshCw />}Update numbers</Button>;
}
