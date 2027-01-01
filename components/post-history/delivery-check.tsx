"use client";

import { useTransition } from "react";

import { answerDeliveryCheck } from "@/app/(app)/post-history/actions";
import { ConfirmDialog } from "@/components/common/confirm-dialog";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { useToast } from "@/components/ui/toast-provider";

export function DeliveryCheck({ postId, deliveryId, channel }: { postId: string; deliveryId: string; channel: string }) {
  const [pending, startTransition] = useTransition();
  const { toast } = useToast();

  function answer(value: "online" | "missing") {
    startTransition(async () => {
      const formData = new FormData();
      formData.set("postId", postId);
      formData.set("deliveryId", deliveryId);
      formData.set("answer", value);
      const result = await answerDeliveryCheck({ ok: false, message: "" }, formData);
      toast({ title: result.ok ? "Done" : "That did not work", message: result.message, variant: result.ok ? "success" : "error" });
    });
  }

  return (
    <div className="mt-3 flex flex-wrap items-center gap-2">
      <Button size="sm" variant="outline" disabled={pending} onClick={() => answer("online")}>It is online</Button>
      <ConfirmDialog
        trigger={<Button size="sm" variant="outline" disabled={pending}>Not there, send again</Button>}
        title={`Send this to ${channel} again?`}
        description="If the first one did arrive, the post will be there twice."
        confirmLabel="Send again"
        onConfirm={() => answer("missing")}
      />
      {pending && <Spinner />}
    </div>
  );
}
