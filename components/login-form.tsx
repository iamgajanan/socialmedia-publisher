"use client";

import { useActionState, useEffect } from "react";
import Link from "next/link";

import { login } from "@/app/auth/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";
import { useToast } from "@/components/ui/toast-provider";

const initialState = { error: null };

export function LoginForm() {
  const [state, formAction, isPending] = useActionState(login, initialState);
  const { toast } = useToast();
  useEffect(() => {
    if (state.error) toast({ title: "Not logged in", message: state.error, variant: "error" });
  }, [state, toast]);

  return (
    <div>
      <form action={formAction} className="space-y-5">
        <div className="space-y-2"><Label htmlFor="email">Email</Label><Input id="email" name="email" type="email" autoComplete="email" required className="h-10" /></div>
        <div className="space-y-2"><div className="flex justify-between"><Label htmlFor="password">Password</Label><Link href="/auth/forgot-password" className="text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">Forgot it?</Link></div><Input id="password" name="password" type="password" autoComplete="current-password" required className="h-10" /></div>
        <Button type="submit" className="h-10 w-full" disabled={isPending}>{isPending && <Spinner />}Log in</Button>
      </form>
      <p className="mt-6 text-sm text-muted-foreground">New here? <Link href="/auth/sign-up" className="text-foreground underline underline-offset-4">Create a workspace</Link></p>
    </div>
  );
}
