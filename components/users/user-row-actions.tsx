"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { Ellipsis, PenLine, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";

type Action = (formData: FormData) => Promise<void>;

export function UserRowActions({ user, channelCount, canDelete, rename, remove }: { user: { id: string; name: string }; channelCount: number; canDelete: boolean; rename: Action; remove: Action }) {
  const [dialog, setDialog] = useState<"rename" | "delete" | null>(null);
  const [name, setName] = useState(user.name);
  const [pending, startTransition] = useTransition();

  function run(action: Action) {
    const formData = new FormData();
    formData.set("id", user.id);
    formData.set("name", name.trim());
    setDialog(null);
    startTransition(() => action(formData));
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild><Button size="icon-sm" variant="ghost" aria-label={`More for ${user.name}`} disabled={pending}>{pending ? <Spinner /> : <Ellipsis />}</Button></DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onSelect={() => { setName(user.name); setDialog("rename"); }}><PenLine />Rename</DropdownMenuItem>
          {canDelete && <DropdownMenuItem variant="destructive" onSelect={() => setDialog("delete")}><Trash2 />Delete</DropdownMenuItem>}
        </DropdownMenuContent>
      </DropdownMenu>
      <Dialog open={dialog !== null} onOpenChange={(open) => !open && setDialog(null)}>
        <DialogContent>
          {dialog === "delete" && channelCount > 0 ? (
            <>
              <DialogHeader><DialogTitle>Disconnect the channels first</DialogTitle><DialogDescription>{user.name} still has {channelCount} connected {channelCount === 1 ? "channel" : "channels"}. Disconnect {channelCount === 1 ? "it" : "them"}, then delete the user.</DialogDescription></DialogHeader>
              <DialogFooter><Button asChild><Link href={`/connect-accounts?user=${encodeURIComponent(user.id)}`}>Open channels</Link></Button></DialogFooter>
            </>
          ) : dialog === "delete" ? (
            <>
              <DialogHeader><DialogTitle>Delete {user.name}?</DialogTitle><DialogDescription>This cannot be undone. Posts already published stay online and in your history.</DialogDescription></DialogHeader>
              <DialogFooter><Button variant="outline" onClick={() => setDialog(null)}>Cancel</Button><Button variant="destructive" onClick={() => run(remove)}>Delete user</Button></DialogFooter>
            </>
          ) : (
            <form onSubmit={(event) => { event.preventDefault(); if (name.trim()) run(rename); }} className="space-y-5">
              <DialogHeader><DialogTitle>Rename publishing user</DialogTitle><DialogDescription className="sr-only">Choose a new name</DialogDescription></DialogHeader>
              <div className="space-y-2"><Label htmlFor="rename-user">Name</Label><Input id="rename-user" value={name} maxLength={80} onChange={(event) => setName(event.target.value)} required /></div>
              <DialogFooter><Button type="button" variant="outline" onClick={() => setDialog(null)}>Cancel</Button><Button type="submit">Save</Button></DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
