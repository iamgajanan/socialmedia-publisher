"use client";

import { useActionState } from "react";

import { acceptInvite } from "@/app/team/actions";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";

export function JoinForm({ token }: { token: string }) {
  const [state, action, pending] = useActionState(acceptInvite, { ok: false, message: "" });
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="token" value={token} />
      {state.message && <p role="alert" className="text-sm leading-6 text-destructive">{state.message}</p>}
      <Button type="submit" className="h-10 w-full" disabled={pending}>{pending && <Spinner />}Join</Button>
    </form>
  );
}
