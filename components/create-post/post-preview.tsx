"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useState } from "react";

import { PlatformIcon } from "@/components/common/platform-icon";
import type { UploadedMedia } from "@/components/create-post/media-uploader";
import { PrivateMedia } from "@/components/media/media-strip";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { mediaTypeFromPath } from "@/lib/publishing/media-capabilities";
import { formatHandle } from "@/lib/social/handle";
import { platformName } from "@/lib/social/platforms";
import { cn } from "@/lib/utils";

type PreviewAccount = { id: string; platform: string; account_name: string; username: string | null; avatar_url: string | null };

// Where each feed cuts the text and shows "more".
const FOLD: Record<string, number> = { instagram: 125, linkedin: 210, facebook: 480, youtube: 100 };
const VISUAL_FIRST = new Set(["instagram", "youtube"]);

export function PostPreview({ accounts, active, onSelect, content, media }: { accounts: PreviewAccount[]; active?: PreviewAccount; onSelect: (platform: string) => void; content: string; media: UploadedMedia[] }) {
  const platforms = [...new Set(accounts.map((account) => account.platform))];
  return (
    <section aria-label="Preview" className="min-w-0 space-y-3 xl:sticky xl:top-20">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-sm font-medium">Preview{active ? ` on ${platformName(active.platform)}` : ""}</h2>
        {platforms.length > 1 && (
          <div className="flex rounded-lg border bg-muted p-0.5">
            {platforms.map((platform) => <button key={platform} type="button" aria-label={platformName(platform)} aria-pressed={platform === active?.platform} onClick={() => onSelect(platform)} className={cn("flex h-7 w-8 items-center justify-center rounded-md text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring", platform === active?.platform && "bg-card text-foreground shadow-xs")}><PlatformIcon platform={platform} /></button>)}
          </div>
        )}
      </div>
      {active ? <Feed key={active.platform} account={active} content={content} media={media} /> : <p className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">Choose a channel to see the post</p>}
      <p className="text-xs leading-5 text-muted-foreground">A close guide. Each network decides the final crop and line breaks.</p>
    </section>
  );
}

function Feed({ account, content, media }: { account: PreviewAccount; content: string; media: UploadedMedia[] }) {
  const [open, setOpen] = useState(false);
  const fold = FOLD[account.platform];
  const cut = Boolean(fold) && !open && content.length > fold;
  const visible = media.filter((item) => item.available !== false && (account.platform === "linkedin" || (item.type || mediaTypeFromPath(item.path)) !== "application/pdf"));
  const text = content
    ? <p className="text-sm leading-6 break-words whitespace-pre-wrap">{cut ? content.slice(0, fold).trimEnd() : content}{cut && <button type="button" onClick={() => setOpen(true)} className="text-muted-foreground">… more</button>}</p>
    : <p className="text-sm text-muted-foreground">Your text appears here</p>;
  const gallery = visible.length > 0 && <Gallery media={visible} tall={account.platform === "instagram"} />;
  return (
    <Card className="gap-0 overflow-hidden py-0">
      <div className="flex items-center gap-3 px-4 py-3">
        <Avatar className="size-9"><AvatarImage src={account.avatar_url ?? undefined} alt="" /><AvatarFallback className="text-xs">{account.account_name.replace(/^@/, "").slice(0, 2).toUpperCase()}</AvatarFallback></Avatar>
        <div className="min-w-0"><p className="truncate text-sm font-medium">{account.account_name}</p><p className="truncate text-xs text-muted-foreground">{account.username && !account.username.includes("@", 1) ? formatHandle(account.username) : platformName(account.platform)}</p></div>
        <PlatformIcon platform={account.platform} className="ml-auto text-muted-foreground" />
      </div>
      {VISUAL_FIRST.has(account.platform) ? <>{gallery}<div className="px-4 py-3">{text}</div></> : <><div className="px-4 pb-4">{text}</div>{gallery}</>}
    </Card>
  );
}

function Gallery({ media, tall }: { media: UploadedMedia[]; tall: boolean }) {
  const [position, setPosition] = useState(0);
  const index = Math.min(position, media.length - 1);
  const item = media[index];
  return (
    <div className="relative border-y bg-muted">
      <PrivateMedia key={item.path} path={item.path} type={item.type} alt={item.name} controls className={cn("w-full object-cover", tall ? "aspect-[4/5]" : "aspect-video", "max-h-[26rem]")} />
      {media.length > 1 && (
        <div className="absolute inset-x-2 top-2 flex items-center justify-between">
          <Button type="button" size="icon-xs" variant="secondary" aria-label="Previous file" disabled={index === 0} onClick={() => setPosition(index - 1)}><ChevronLeft /></Button>
          <span className="rounded-md bg-secondary px-2 py-0.5 text-xs tabular-nums">{index + 1} of {media.length}</span>
          <Button type="button" size="icon-xs" variant="secondary" aria-label="Next file" disabled={index === media.length - 1} onClick={() => setPosition(index + 1)}><ChevronRight /></Button>
        </div>
      )}
    </div>
  );
}
