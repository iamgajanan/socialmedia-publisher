"use client";

import { useActionState, useEffect } from "react";

import { updatePassword } from "@/app/auth/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";
import { useToast } from "@/components/ui/toast-provider";

const initialState = { error: null };

export function UpdatePasswordForm() {
  const [state, formAction, isPending] = useActionState(updatePassword, initialState);
  const { toast } = useToast();
  useEffect(() => {
    if (state.error) toast({ title: "Password not changed", message: state.error, variant: "error" });
  }, [state, toast]);

  return (
    <div>
      <form action={formAction} className="space-y-5">
        <div className="space-y-2"><Label htmlFor="password">New password</Label><Input id="password" name="password" type="password" autoComplete="new-password" minLength={8} aria-describedby="password-help" required className="h-10" /><p id="password-help" className="text-xs text-muted-foreground">At least 8 characters. Common passwords that appeared in data leaks are not accepted.</p>{state.error && !isPending && <p role="alert" className="text-sm text-destructive">{state.error}</p>}</div>
        <Button type="submit" className="h-10 w-full" disabled={isPending}>{isPending && <Spinner />}Save password</Button>
      </form>
    </div>
  );
}
