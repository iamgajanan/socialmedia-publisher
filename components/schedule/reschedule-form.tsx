"use client";

import { useActionState, useEffect } from "react";

import { reschedulePost, type RescheduleState } from "@/app/(app)/schedule/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";
import { useToast } from "@/components/ui/toast-provider";
import { toLocalInput } from "@/lib/scheduling/local-input";

const initialState: RescheduleState = { ok: false, message: "" };

export function RescheduleForm({ postId, scheduledAt, timezone }: { postId: string; scheduledAt: string; timezone: string }) {
  const [state, formAction, pending] = useActionState(reschedulePost, initialState);
  const { toast } = useToast();

  useEffect(() => {
    if (!state.message) return;
    toast({ title: state.ok ? "Post moved" : "Post not moved", message: state.message, variant: state.ok ? "scheduled" : "error" });
  }, [state, toast]);

  return (
    <form action={formAction} className="space-y-2">
      <input type="hidden" name="postId" value={postId} />
      <Label htmlFor={`when-${postId}`}>New date and time</Label>
      <div className="flex gap-2">
        <Input id={`when-${postId}`} type="datetime-local" name="scheduledAtLocal" defaultValue={toLocalInput(scheduledAt, timezone)} required className="min-w-0" />
        <Button type="submit" variant="outline" disabled={pending}>{pending && <Spinner />}Move</Button>
      </div>
      <p className="text-xs text-muted-foreground">Time zone: {timezone}</p>
    </form>
  );
}
