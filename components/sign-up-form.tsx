"use client";

import { useActionState, useEffect } from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { signUp } from "@/app/auth/actions";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/components/ui/toast-provider";

const initialState = { error: null };

export function SignUpForm({ className, ...props }: React.ComponentPropsWithoutRef<"div">) {
  const [state, formAction, isPending] = useActionState(signUp, initialState);
  const { toast } = useToast();
  useEffect(() => { if (state.error) toast({ title: "Sign up failed", message: state.error, variant: "error" }); }, [state, toast]);

  return (
    <div className={cn("flex flex-col gap-6", className)} {...props}>
      <Card className="shadow-sm">
        <CardHeader>
          <CardTitle className="text-2xl">Create your workspace</CardTitle>
          <CardDescription>Start publishing for free. No card needed.</CardDescription>
        </CardHeader>
        <CardContent>
          <form action={formAction}>
            <div className="flex flex-col gap-5">
              <div className="grid gap-2"><Label htmlFor="displayName">Name</Label><Input id="displayName" name="displayName" placeholder="Your name" autoComplete="name" /></div>
              <div className="grid gap-2"><Label htmlFor="email">Email</Label><Input id="email" name="email" type="email" placeholder="m@example.com" autoComplete="email" required /></div>
              <div className="grid gap-2"><Label htmlFor="password">Password</Label><Input id="password" name="password" type="password" autoComplete="new-password" minLength={8} required /></div>
              <div className="grid gap-2"><Label htmlFor="repeat-password">Repeat Password</Label><Input id="repeat-password" name="repeatPassword" type="password" autoComplete="new-password" minLength={8} required /></div>
              <div className="rounded-2xl border border-primary/30 bg-primary/[0.05] p-4">
                <p className="font-semibold">Free plan</p>
                <p className="mt-1 text-xs leading-5 text-muted-foreground">10 posts every rolling month · 1 publishing user · 10 social accounts. Paid plans are coming soon.</p>
              </div>
              <Button type="submit" className="w-full" disabled={isPending}>{isPending ? "Creating workspace..." : "Create workspace"}</Button>
            </div>
            <div className="mt-4 text-center text-sm">Already have an account? <Link href="/auth/login" className="underline underline-offset-4">Login</Link></div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
