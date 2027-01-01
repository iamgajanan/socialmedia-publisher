"use client";

import { useState, useTransition } from "react";
import { Copy, UserMinus, X } from "lucide-react";

import { cancelInvite, changeRole, createInvite, leaveTeam, removeMember, type TeamResult } from "@/app/team/actions";
import { ConfirmDialog } from "@/components/common/confirm-dialog";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { useToast } from "@/components/ui/toast-provider";

function useTeamAction() {
  const [pending, startTransition] = useTransition();
  const { toast } = useToast();
  function run(action: () => Promise<TeamResult>, done?: (result: TeamResult) => void) {
    startTransition(async () => {
      const result = await action();
      if (!result) return;
      toast({ title: result.ok ? "Done" : "That did not work", message: result.message, variant: result.ok ? "success" : "error" });
      if (result.ok) done?.(result);
    });
  }
  return { pending, run };
}

export function InviteForm({ full }: { full: boolean }) {
  const { pending, run } = useTeamAction();
  const { toast } = useToast();
  const [label, setLabel] = useState("");
  const [role, setRole] = useState("member");
  const [link, setLink] = useState("");

  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      toast({ title: "Link copied", variant: "success" });
    } catch {
      toast({ title: "Not copied", message: "Select the link and copy it yourself.", variant: "error" });
    }
  }

  if (link) {
    return (
      <div className="space-y-3">
        <p className="text-sm leading-6">Send this link to {label || "the person"}. It works once, for 7 days. You will not see it again here.</p>
        <Input readOnly value={link} aria-label="Invite link" onFocus={(event) => event.target.select()} className="text-xs" />
        <div className="flex flex-wrap gap-2"><Button type="button" size="sm" onClick={() => void copy()}><Copy />Copy link</Button><Button type="button" size="sm" variant="ghost" onClick={() => { setLink(""); setLabel(""); }}>Done</Button></div>
      </div>
    );
  }
  return (
    <form className="space-y-4" onSubmit={(event) => { event.preventDefault(); run(() => createInvite(role, label), (result) => setLink(result.link ?? "")); }}>
      <div className="space-y-2"><Label htmlFor="invite-name">Who is it for?</Label><Input id="invite-name" value={label} maxLength={80} onChange={(event) => setLabel(event.target.value)} placeholder="Name" autoComplete="off" /></div>
      <div className="space-y-2"><Label htmlFor="invite-role">Role</Label><Select value={role} onValueChange={setRole}><SelectTrigger id="invite-role" className="w-full"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="member">Editor</SelectItem><SelectItem value="viewer">Viewer</SelectItem></SelectContent></Select></div>
      <Button type="submit" className="w-full" disabled={pending || full}>{pending && <Spinner />}{full ? "No places left" : "Create invite link"}</Button>
    </form>
  );
}

export function MemberRow({ person, roleLabel, manage }: { person: { id: string; name: string; email: string; role: string; isYou: boolean }; roleLabel: string; manage: boolean }) {
  const { pending, run } = useTeamAction();
  return (
    <li className="flex flex-wrap items-center gap-3 px-4 py-3.5 sm:px-5">
      <Avatar className="size-10"><AvatarFallback className="text-xs">{person.name.slice(0, 2).toUpperCase()}</AvatarFallback></Avatar>
      <div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{person.name}{person.isYou && " (you)"}</p>{person.email && <p className="truncate text-xs text-muted-foreground">{person.email}</p>}</div>
      {manage ? (
        <div className="flex items-center gap-1">
          <Select value={person.role === "viewer" ? "viewer" : "member"} disabled={pending} onValueChange={(role) => run(() => changeRole(person.id, role))}><SelectTrigger aria-label={`Role of ${person.name}`} size="sm" className="w-28"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="member">Editor</SelectItem><SelectItem value="viewer">Viewer</SelectItem></SelectContent></Select>
          <ConfirmDialog trigger={<Button type="button" variant="ghost" size="icon-sm" disabled={pending} aria-label={`Remove ${person.name}`}><UserMinus /></Button>} title={`Remove ${person.name}?`} description="They lose access to your posts right away. Posts they wrote stay." confirmLabel="Remove" destructive onConfirm={() => run(() => removeMember(person.id))} />
        </div>
      ) : <p className="text-sm text-muted-foreground">{roleLabel}</p>}
    </li>
  );
}

export function InviteRow({ id, label, detail }: { id: string; label: string; detail: string }) {
  const { pending, run } = useTeamAction();
  return (
    <li className="flex items-center gap-3 px-4 py-3 sm:px-5">
      <div className="min-w-0 flex-1"><p className="truncate text-sm">{label}</p><p className="text-xs text-muted-foreground">{detail}</p></div>
      <ConfirmDialog trigger={<Button type="button" variant="ghost" size="sm" disabled={pending}><X />Cancel</Button>} title="Cancel this invite?" description="The link stops working. You can create a new one." confirmLabel="Cancel invite" destructive onConfirm={() => run(() => cancelInvite(id))} />
    </li>
  );
}

export function LeaveTeam({ name }: { name: string }) {
  const { pending, run } = useTeamAction();
  return <ConfirmDialog trigger={<Button type="button" variant="outline" size="sm" disabled={pending}>Leave team</Button>} title={`Leave ${name}?`} description="You go back to your own workspace. You need a new invite to return." confirmLabel="Leave" destructive onConfirm={() => run(leaveTeam)} />;
}
