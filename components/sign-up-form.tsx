"use client";

import { useActionState, useEffect } from "react";
import Link from "next/link";

import { signUp } from "@/app/auth/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";
import { useToast } from "@/components/ui/toast-provider";

const initialState = { error: null };

export function SignUpForm() {
  const [state, formAction, isPending] = useActionState(signUp, initialState);
  const { toast } = useToast();
  useEffect(() => {
    if (state.error) toast({ title: "Workspace not created", message: state.error, variant: "error" });
  }, [state, toast]);

  return (
    <div>
      <form action={formAction} className="space-y-5">
        <div className="space-y-2"><Label htmlFor="displayName">Name</Label><Input id="displayName" name="displayName" autoComplete="name" className="h-10" /></div>
        <div className="space-y-2"><Label htmlFor="email">Email</Label><Input id="email" name="email" type="email" autoComplete="email" required className="h-10" /></div>
        <div className="space-y-2"><Label htmlFor="password">Password</Label><Input id="password" name="password" type="password" autoComplete="new-password" minLength={8} aria-describedby="password-help" required className="h-10" /><p id="password-help" className="text-xs text-muted-foreground">At least 8 characters. Common passwords that appeared in data leaks are not accepted.</p></div>
        <div className="space-y-2"><Label htmlFor="repeat-password">Password again</Label><Input id="repeat-password" name="repeatPassword" type="password" autoComplete="new-password" minLength={8} required className="h-10" /></div>
        <Button type="submit" className="h-10 w-full" disabled={isPending}>{isPending && <Spinner />}Create workspace</Button>
        <p className="text-xs leading-5 text-muted-foreground">By creating a workspace you agree to the <Link href="/terms" className="underline underline-offset-4">Terms</Link> and <Link href="/privacy" className="underline underline-offset-4">Privacy Policy</Link>.</p>
      </form>
      <p className="mt-6 text-sm text-muted-foreground">Already have one? <Link href="/auth/login" className="text-foreground underline underline-offset-4">Log in</Link></p>
    </div>
  );
}
