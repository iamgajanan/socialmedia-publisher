"use client";

import { useMemo, useState } from "react";
import { Image as ImageIcon, Play, Search } from "lucide-react";

import { deleteMediaFile, deleteUnusedMedia } from "@/app/(app)/media/actions";
import { CanEdit } from "@/components/dashboard/access";
import { ConfirmDialog } from "@/components/common/confirm-dialog";
import { EmptyState } from "@/components/common/empty-state";
import { PrivateMedia } from "@/components/media/media-strip";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { useToast } from "@/components/ui/toast-provider";

type MediaFile = { path: string; name: string; size: number; type: string; createdAt: string | null; updatedAt: string | null };
type SortMode = "newest" | "oldest" | "name";

const PAGE = 24;

// Uploads are stored as "<uuid>-<original name>".
function cleanName(name: string) {
  return name.replace(/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}-/i, "");
}

function size(n: number) {
  if (!n) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  const index = Math.min(Math.floor(Math.log(n) / Math.log(1024)), 3);
  return (n / 1024 ** index).toFixed(index ? 1 : 0) + " " + units[index];
}

function date(value: string | null) {
  return value ? new Intl.DateTimeFormat("en-IN", { dateStyle: "medium" }).format(new Date(value)) : "Unknown date";
}

export function MediaLibrary({ initialFiles, unusedPaths = [] }: { initialFiles: MediaFile[]; unusedPaths?: string[] }) {
  const [files, setFiles] = useState(initialFiles);
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<SortMode>("newest");
  const [selected, setSelected] = useState<MediaFile | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [shown, setShown] = useState(PAGE);
  const [show, setShow] = useState<"all" | "unused">("all");
  const unused = useMemo(() => new Set(unusedPaths), [unusedPaths]);
  const { toast } = useToast();

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return [...files]
      .filter((file) => show === "all" || unused.has(file.path))
      .filter((file) => !q || cleanName(file.name).toLowerCase().includes(q) || file.type.toLowerCase().includes(q))
      .sort((a, b) => sort === "name" ? cleanName(a.name).localeCompare(cleanName(b.name)) : (sort === "newest" ? -1 : 1) * (new Date(a.createdAt ?? a.updatedAt ?? 0).getTime() - new Date(b.createdAt ?? b.updatedAt ?? 0).getTime()));
  }, [files, query, sort, show, unused]);

  async function remove(file: MediaFile) {
    setBusy(file.path);
    try {
      await deleteMediaFile(file.path);
      setFiles((current) => current.filter((item) => item.path !== file.path));
      setSelected(null);
      toast({ title: "File deleted", message: cleanName(file.name), variant: "success" });
    } catch (error) {
      toast({ title: "File not deleted", message: error instanceof Error ? error.message : "Try again in a moment.", variant: "error" });
    } finally {
      setBusy(null);
    }
  }

  async function removeUnused(targets: MediaFile[]) {
    setBusy("unused");
    try {
      const { deleted } = await deleteUnusedMedia(targets.map((file) => file.path));
      const gone = new Set(deleted);
      setFiles((current) => current.filter((file) => !gone.has(file.path)));
      toast({ title: deleted.length === 1 ? "1 file deleted" : `${deleted.length} files deleted`, message: "Files used in a post were kept.", variant: "success" });
    } catch (error) {
      toast({ title: "Files not deleted", message: error instanceof Error ? error.message : "Try again in a moment.", variant: "error" });
    } finally {
      setBusy(null);
    }
  }

  const total = files.reduce((sum, file) => sum + file.size, 0);

  if (!files.length) return <EmptyState icon={ImageIcon} title="No media yet" description="Images and videos you add to a post are kept here to use again" />;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative w-full min-w-0 sm:w-auto sm:max-w-sm sm:flex-1"><Search aria-hidden className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" strokeWidth={1.6} /><Input type="search" value={query} onChange={(event) => { setQuery(event.target.value); setShown(PAGE); }} placeholder="Search" aria-label="Search media by name or type" className="bg-card pl-9" /></div>
        <Select value={sort} onValueChange={(value) => setSort(value as SortMode)}><SelectTrigger aria-label="Sort" className="w-36 bg-card"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="newest">Newest first</SelectItem><SelectItem value="oldest">Oldest first</SelectItem><SelectItem value="name">By name</SelectItem></SelectContent></Select>
        <Select value={show} onValueChange={(value) => { setShow(value as "all" | "unused"); setShown(PAGE); }}><SelectTrigger aria-label="Show" className="w-36 bg-card"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">All files</SelectItem><SelectItem value="unused">Unused files</SelectItem></SelectContent></Select>
        <p className="w-full text-sm text-muted-foreground tabular-nums sm:ml-auto sm:w-auto">{files.length} {files.length === 1 ? "file" : "files"}, {size(total)}</p>
      </div>

      {show === "unused" && filtered.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card px-4 py-3">
          <p className="text-sm text-muted-foreground tabular-nums">{filtered.length} {filtered.length === 1 ? "file is" : "files are"} not in any post, {size(filtered.reduce((sum, file) => sum + file.size, 0))}</p>
          <CanEdit><ConfirmDialog trigger={<Button variant="outline" size="sm" disabled={busy !== null}>{busy === "unused" && <Spinner />}Delete these files</Button>} title={filtered.length === 1 ? "Delete 1 unused file?" : `Delete ${filtered.length} unused files?`} description="They are removed for good. Files used in a draft, scheduled or published post are kept." confirmLabel="Delete files" destructive onConfirm={() => void removeUnused(filtered)} /></CanEdit>
        </div>
      )}

      {filtered.length ? (
        <ul className="grid grid-cols-2 gap-x-4 gap-y-5 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-6">
          {filtered.slice(0, shown).map((file) => (
            <li key={file.path} className="min-w-0">
              <button type="button" onClick={() => setSelected(file)} className="group block w-full text-left outline-none">
                <span className="relative block aspect-square overflow-hidden rounded-xl border bg-muted group-focus-visible:ring-2 group-focus-visible:ring-ring">
                  <PrivateMedia path={file.path} type={file.type} className="size-full object-cover transition-opacity group-hover:opacity-90" />
                  {file.type.startsWith("video/") && <span className="absolute bottom-2 left-2 flex size-6 items-center justify-center rounded-md bg-black/65 text-white"><Play className="size-3 fill-current" /></span>}
                </span>
                <span className="mt-2 block truncate text-sm">{cleanName(file.name)}</span>
                <span className="block text-xs text-muted-foreground tabular-nums">{date(file.createdAt)}, {size(file.size)}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : (show === "unused" && !query ? <EmptyState icon={ImageIcon} title="No unused files" description="Every file older than a day is part of a post" /> : <EmptyState icon={Search} title="No files match" description="Try another name or a type such as video" />)}
      {filtered.length > shown && <div className="flex justify-center"><Button variant="outline" onClick={() => setShown((count) => count + PAGE)}>Show more</Button></div>}

      <Dialog open={selected !== null} onOpenChange={(open) => !open && setSelected(null)}>
        <DialogContent className="sm:max-w-3xl">
          {selected && (
            <>
              <DialogHeader className="min-w-0 pr-8"><DialogTitle className="truncate">{cleanName(selected.name)}</DialogTitle><DialogDescription>{date(selected.createdAt)}, {size(selected.size)}</DialogDescription></DialogHeader>
              <div className="flex justify-center overflow-hidden rounded-lg bg-muted"><PrivateMedia key={selected.path} path={selected.path} type={selected.type} alt={cleanName(selected.name)} controls className="max-h-[60vh] min-h-48 max-w-full min-w-48 object-contain" /></div>
              <div className="flex justify-end">
                <CanEdit><ConfirmDialog trigger={<Button variant="outline" size="sm" disabled={busy !== null}>{busy && <Spinner />}Delete file</Button>} title="Delete this file?" description="It is removed for good. Drafts and scheduled posts that use it can no longer send it." confirmLabel="Delete file" destructive onConfirm={() => void remove(selected)} /></CanEdit>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
