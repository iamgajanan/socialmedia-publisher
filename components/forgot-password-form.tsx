"use client";

import { useActionState, useEffect } from "react";
import Link from "next/link";

import { requestPasswordReset } from "@/app/auth/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";
import { useToast } from "@/components/ui/toast-provider";

const initialState: { error: string | null; sent?: boolean } = { error: null };

export function ForgotPasswordForm() {
  const [state, formAction, isPending] = useActionState(requestPasswordReset, initialState);
  const { toast } = useToast();
  useEffect(() => {
    if (state.error) toast({ title: "Link not sent", message: state.error, variant: "error" });
  }, [state, toast]);

  return (
    <div>
      <form action={formAction} className="space-y-5">
        <div className="space-y-2"><Label htmlFor="email">Email</Label><Input id="email" name="email" type="email" autoComplete="email" required className="h-10" /></div>
        <Button type="submit" className="h-10 w-full" disabled={isPending}>{isPending && <Spinner />}Send link</Button>
        {state.sent && !isPending && <p role="status" className="text-sm text-muted-foreground">If this address has an account, the link is on its way. Look in spam if it is not there in a few minutes.</p>}
      </form>
      <p className="mt-6 text-sm text-muted-foreground">Remembered it? <Link href="/auth/login" className="text-foreground underline underline-offset-4">Log in</Link></p>
    </div>
  );
}
