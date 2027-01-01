"use client";

import { useActionState, useEffect } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { useToast } from "@/components/ui/toast-provider";

type State = { error: string | null; success: string | null };

const initialState: State = { error: null, success: null };

function useSettingsToast(state: State) {
  const { toast } = useToast();

  useEffect(() => {
    if (state.error) toast({ title: "Not saved", message: state.error, variant: "error" });
    if (state.success) toast({ title: "Saved", message: state.success, variant: "success" });
  }, [state, toast]);
}

export function ProfileForm({
  action,
  displayName,
}: {
  action: (state: State, formData: FormData) => Promise<State>;
  displayName: string;
}) {
  const [state, formAction, pending] = useActionState(action, initialState);
  useSettingsToast(state);

  return (
    <form action={formAction} className="space-y-5">
      <div className="space-y-2">
        <Label htmlFor="displayName">Display name</Label>
        <Input id="displayName" name="displayName" defaultValue={displayName} maxLength={80} required />
      </div>
      <Button type="submit" variant="outline" disabled={pending}>{pending && <Spinner />}Save profile</Button>
    </form>
  );
}

export function WorkspaceForm({
  action,
  workspaceName,
  timezone,
  autoSaveDrafts,
  defaultStatus,
}: {
  action: (state: State, formData: FormData) => Promise<State>;
  workspaceName: string;
  timezone: string;
  autoSaveDrafts: boolean;
  defaultStatus: "draft" | "scheduled";
}) {
  const [state, formAction, pending] = useActionState(action, initialState);
  useSettingsToast(state);
  const zones = ["Asia/Kolkata", "Asia/Dubai", "Asia/Singapore", "Europe/London", "Europe/Berlin", "America/New_York", "America/Los_Angeles", "UTC"];
  const options = zones.includes(timezone) ? zones : [timezone, ...zones];

  return (
    <form action={formAction} className="space-y-5">
      <input type="hidden" name="defaultStatus" value={defaultStatus} />
      {autoSaveDrafts && <input type="hidden" name="autoSaveDrafts" value="on" />}
      <div className="grid gap-5 sm:grid-cols-2">
        <div className="space-y-2"><Label htmlFor="workspaceName">Workspace name</Label><Input id="workspaceName" name="workspaceName" defaultValue={workspaceName} maxLength={80} required /></div>
        <div className="space-y-2">
          <Label htmlFor="timezone">Time zone</Label>
          <Select name="timezone" defaultValue={timezone}>
            <SelectTrigger id="timezone" className="w-full"><SelectValue /></SelectTrigger>
            <SelectContent>{options.map((zone) => <SelectItem key={zone} value={zone}>{zone.replace(/_/g, " ")}</SelectItem>)}</SelectContent>
          </Select>
        </div>
      </div>
      <Button type="submit" variant="outline" disabled={pending}>{pending && <Spinner />}Save workspace</Button>
    </form>
  );
}

export function AccountSecurityForm({
  action,
  currentEmail,
}: {
  action: (state: State, formData: FormData) => Promise<State>;
  currentEmail: string;
}) {
  const [state, formAction, pending] = useActionState(action, initialState);
  useSettingsToast(state);

  return (
    <form action={formAction} className="space-y-5">
      <div className="space-y-2">
        <Label htmlFor="email">Email address</Label>
        <Input id="email" name="email" type="email" defaultValue={currentEmail} required />
        <p className="text-xs text-muted-foreground">We send a link to the new address to confirm it</p>
      </div>
      <Button type="submit" variant="outline" disabled={pending}>{pending && <Spinner />}Change email</Button>
    </form>
  );
}

export function PasswordForm({
  action,
}: {
  action: (state: State, formData: FormData) => Promise<State>;
}) {
  const [state, formAction, pending] = useActionState(action, initialState);
  useSettingsToast(state);

  return (
    <form action={formAction} className="space-y-5">
      <div className="grid gap-5 md:grid-cols-2">
        <div className="space-y-2"><Label htmlFor="password">New password</Label><Input id="password" name="password" type="password" minLength={8} required /></div>
        <div className="space-y-2"><Label htmlFor="repeatPassword">Confirm password</Label><Input id="repeatPassword" name="repeatPassword" type="password" minLength={8} required /></div>
      </div>
      <Button type="submit" variant="outline" disabled={pending}>{pending && <Spinner />}Change password</Button>
    </form>
  );
}

export function DeleteAccountForm({
  action,
}: {
  action: (state: State, formData: FormData) => Promise<State>;
}) {
  const [state, formAction, pending] = useActionState(action, initialState);
  useSettingsToast(state);

  return (
    <form action={formAction} className="space-y-4">
      <p className="text-sm leading-6 text-muted-foreground">This cannot be undone. Posts already on your channels stay online.</p>
      <div className="space-y-2"><Label htmlFor="confirmation">Type DELETE to confirm</Label><Input id="confirmation" name="confirmation" autoComplete="off" required className="max-w-48" /></div>
      <Button type="submit" variant="destructive" disabled={pending}>{pending && <Spinner />}Delete my account</Button>
    </form>
  );
}
