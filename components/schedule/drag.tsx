"use client";

import Link from "next/link";
import { createContext, useContext, useState, useTransition } from "react";

import { reschedulePost } from "@/app/(app)/schedule/actions";
import { useToast } from "@/components/ui/toast-provider";
import { cn } from "@/lib/utils";

const TYPE = "application/x-omnisocial-post";

type Move = { id: string; day: string; time: string };
const DragContext = createContext<{ dragged: Move | null; movingId: string | null; setDragged: (post: Move | null) => void; drop: (day: string) => void }>({ dragged: null, movingId: null, setDragged: () => {}, drop: () => {} });

/** Lets people drag a scheduled post to another day. The post keeps its time of day. */
export function CalendarDrag({ children }: { children: React.ReactNode }) {
  const [dragged, setDragged] = useState<Move | null>(null);
  const [movingId, setMovingId] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const { toast } = useToast();

  function drop(day: string) {
    const post = dragged;
    setDragged(null);
    if (!post || post.day === day) return;
    setMovingId(post.id);
    startTransition(async () => {
      const formData = new FormData();
      formData.set("postId", post.id);
      formData.set("scheduledAtLocal", `${day}T${post.time}`);
      try {
        const result = await reschedulePost({ ok: false, message: "" }, formData);
        toast({ title: result.ok ? "Post moved" : "Post not moved", message: result.message, variant: result.ok ? "scheduled" : "error" });
      } catch {
        toast({ title: "Post not moved", message: "Check your connection and try again.", variant: "error" });
      } finally {
        setMovingId(null);
      }
    });
  }

  return <DragContext value={{ dragged, movingId, setDragged, drop }}>{children}</DragContext>;
}

export function CalendarDay({ day, accepts, className, children }: { day: string; accepts: boolean; className?: string; children: React.ReactNode }) {
  const { dragged, drop } = useContext(DragContext);
  const [over, setOver] = useState(false);
  const open = accepts && dragged !== null && dragged.day !== day;
  return (
    <li
      data-day={day}
      onDragOver={(event) => { if (open) { event.preventDefault(); event.dataTransfer.dropEffect = "move"; setOver(true); } }}
      onDragLeave={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setOver(false); }}
      onDrop={(event) => { setOver(false); if (open) { event.preventDefault(); drop(day); } }}
      className={cn(className, dragged && !accepts && "opacity-50", over && open && "bg-brand-soft ring-2 ring-ring ring-inset")}
    >
      {children}
    </li>
  );
}

/** Link to a post. With `move` it can also be dragged to another day. */
export function CalendarPostLink({ href, title, move, className, children }: { href: string; title: string; move: Move | null; className?: string; children: React.ReactNode }) {
  const { dragged, movingId, setDragged } = useContext(DragContext);
  const faded = move !== null && (dragged?.id === move.id || movingId === move.id);
  return (
    <Link
      href={href}
      title={title}
      draggable={move !== null}
      onDragStart={(event) => { if (!move) return; event.dataTransfer.effectAllowed = "move"; event.dataTransfer.setData(TYPE, move.id); setDragged(move); }}
      onDragEnd={() => setDragged(null)}
      className={cn(className, move && "cursor-grab active:cursor-grabbing", faded && "opacity-50")}
    >
      {children}
    </Link>
  );
}
