"use client";

import Link from "next/link";
import { useActionState } from "react";

import type { CreatePublishingUserState } from "@/app/(app)/users/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";

const initialState: CreatePublishingUserState = {};

export function CreateUserForm({ action }: { action: (previousState: CreatePublishingUserState, formData: FormData) => Promise<CreatePublishingUserState> }) {
  const [state, formAction, pending] = useActionState(action, initialState);
  return (
    <form action={formAction} className="space-y-3">
      <div className="space-y-2"><Label htmlFor="new-user">Name</Label><Input id="new-user" name="name" required maxLength={80} placeholder="Client or brand name" autoComplete="organization" /></div>
      <Button type="submit" disabled={pending} className="w-full">{pending && <Spinner />}Add user</Button>
      {state.error && <p role="alert" className="text-sm leading-6 text-destructive">{state.error} {state.limitReached && <Link href="/billing" className="underline underline-offset-4">See plans</Link>}</p>}
    </form>
  );
}
