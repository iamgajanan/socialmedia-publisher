"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Copy, Ellipsis, PenLine, RotateCcw, Send, Trash2 } from "lucide-react";

import { deletePost, duplicatePost, queuePublishNow, retryPost, type PostActionState } from "@/app/(app)/post-history/actions";
import { useAccess } from "@/components/dashboard/access";
import { AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Spinner } from "@/components/ui/spinner";
import { useToast } from "@/components/ui/toast-provider";

type ServerAction = (state: PostActionState, formData: FormData) => Promise<PostActionState>;
type Confirm = "publish" | "delete" | null;

export function PostActions({ postId, status, destinations, leaveOnDelete = false }: { postId: string; status: string; destinations: number; leaveOnDelete?: boolean }) {
  const [pending, startTransition] = useTransition();
  const [confirm, setConfirm] = useState<Confirm>(null);
  const { toast } = useToast();
  const router = useRouter();
  const { canEdit } = useAccess();
  const editable = status !== "published" && status !== "publishing";

  function run(action: ServerAction, done?: () => void) {
    setConfirm(null);
    startTransition(async () => {
      const formData = new FormData();
      formData.set("postId", postId);
      const result = await action({ ok: false, message: "" }, formData);
      toast({ title: result.ok ? "Done" : "That did not work", message: result.message, variant: result.ok ? (result.kind === "scheduled" ? "scheduled" : "success") : "error" });
      if (result.ok) done?.();
    });
  }

  if (!canEdit) return null;

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild><Button variant="ghost" size="icon-sm" aria-label="Post actions" disabled={pending}>{pending ? <Spinner /> : <Ellipsis />}</Button></DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-44">
          {editable && <DropdownMenuItem onSelect={() => router.push(`/post-history/${postId}/edit`)}><PenLine />Edit</DropdownMenuItem>}
          <DropdownMenuItem onSelect={() => run(duplicatePost)}><Copy />Duplicate</DropdownMenuItem>
          {status === "failed" && <DropdownMenuItem onSelect={() => run(retryPost)}><RotateCcw />Retry failed channels</DropdownMenuItem>}
          {(status === "draft" || status === "scheduled") && <DropdownMenuItem onSelect={() => setConfirm("publish")}><Send />Publish now</DropdownMenuItem>}
          {editable && <><DropdownMenuSeparator /><DropdownMenuItem variant="destructive" onSelect={() => setConfirm("delete")}><Trash2 />Delete</DropdownMenuItem></>}
        </DropdownMenuContent>
      </DropdownMenu>
      <AlertDialog open={confirm !== null} onOpenChange={(open) => !open && setConfirm(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{confirm === "delete" ? "Delete this post?" : "Publish this post now?"}</AlertDialogTitle>
            <AlertDialogDescription>{confirm === "delete" ? "It is removed from OmniSocial and cannot be brought back. Nothing already on your channels is deleted." : `It goes out to ${destinations} ${destinations === 1 ? "channel" : "channels"} within a minute and becomes public there.`}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            {confirm === "delete"
              ? <Button variant="destructive" onClick={() => run(deletePost, () => { if (leaveOnDelete) router.push("/post-history"); })}>Delete post</Button>
              : <Button onClick={() => run(queuePublishNow)}>Publish now</Button>}
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
