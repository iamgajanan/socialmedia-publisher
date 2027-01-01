"use client";

import { useState } from "react";
import { Check, Images } from "lucide-react";

import { listMedia } from "@/app/(app)/media/actions";
import type { UploadedMedia } from "@/components/create-post/media-uploader";
import { PrivateMedia } from "@/components/media/media-strip";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

const PAGE = 18;

export function MediaPicker({ disabled, allowedTypes, onPick }: { disabled?: boolean; allowedTypes?: string[]; onPick: (files: UploadedMedia[]) => void }) {
  const [open, setOpen] = useState(false);
  const [files, setFiles] = useState<UploadedMedia[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);
  const [shown, setShown] = useState(PAGE);
  const usable = (files ?? []).filter((file) => !allowedTypes?.length || allowedTypes.includes(file.type));

  function change(next: boolean) {
    setOpen(next);
    if (!next) return;
    setPicked([]);
    setShown(PAGE);
    setFiles(null);
    setFailed(false);
    listMedia().then(setFiles).catch(() => setFailed(true));
  }

  return (
    <Dialog open={open} onOpenChange={change}>
      <DialogTrigger asChild><Button type="button" variant="ghost" size="sm" disabled={disabled}><Images />From library</Button></DialogTrigger>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader><DialogTitle>Your media</DialogTitle><DialogDescription>Only files that your chosen channels accept are shown</DialogDescription></DialogHeader>
        {failed ? <p role="alert" className="py-10 text-center text-sm text-destructive">Your media could not be loaded. Close this and try again.</p>
          : files === null ? <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">{Array.from({ length: 10 }, (_, index) => <Skeleton key={index} className="aspect-square" />)}</div>
          : usable.length === 0 ? <p className="py-10 text-center text-sm text-muted-foreground">No files here yet. Files you upload to a post are kept here.</p>
          : (
            <div className="max-h-[55vh] overflow-y-auto p-0.5">
              <ul className="grid grid-cols-3 gap-2 sm:grid-cols-5">
                {usable.slice(0, shown).map((file) => {
                  const active = picked.includes(file.path);
                  return (
                    <li key={file.path}>
                      <button type="button" aria-pressed={active} title={file.name} onClick={() => setPicked((current) => active ? current.filter((path) => path !== file.path) : [...current, file.path])} className={cn("relative block aspect-square w-full overflow-hidden rounded-lg border outline-none focus-visible:ring-2 focus-visible:ring-ring", active && "ring-2 ring-foreground")}>
                        <PrivateMedia path={file.path} type={file.type} alt={file.name} className="size-full object-cover" />
                        {active && <span className="absolute top-1 right-1 flex size-5 items-center justify-center rounded-md bg-foreground text-background"><Check className="size-3.5" /></span>}
                      </button>
                    </li>
                  );
                })}
              </ul>
              {usable.length > shown && <Button type="button" variant="ghost" size="sm" className="mt-3 w-full" onClick={() => setShown((count) => count + PAGE)}>Show more</Button>}
            </div>
          )}
        <DialogFooter><Button type="button" disabled={!picked.length} onClick={() => { onPick(usable.filter((file) => picked.includes(file.path))); setOpen(false); }}>Add {picked.length || ""} {picked.length === 1 ? "file" : "files"}</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
