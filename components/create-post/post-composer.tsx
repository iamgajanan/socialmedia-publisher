"use client";

import { useActionState, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Send } from "lucide-react";

import { saveDraft, type SaveDraftState } from "@/app/(app)/create-post/actions";
import { ConfirmDialog } from "@/components/common/confirm-dialog";
import { PlatformIcon } from "@/components/common/platform-icon";
import { MediaUploader, type UploadedMedia } from "@/components/create-post/media-uploader";
import { PostPreview } from "@/components/create-post/post-preview";
import { SchedulePicker } from "@/components/create-post/schedule-picker";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Spinner } from "@/components/ui/spinner";
import { useToast } from "@/components/ui/toast-provider";
import { getPlatformMediaIssues, getUploadMediaCapability, mediaTypeFromPath } from "@/lib/publishing/media-capabilities";
import type { BestTimes } from "@/lib/analytics/best-time";
import { toLocalInput } from "@/lib/scheduling/local-input";
import { isPlatformAvailable } from "@/lib/social/availability";
import { formatHandle } from "@/lib/social/handle";
import { platformName, withPlatformName } from "@/lib/social/platforms";
import { cn } from "@/lib/utils";

type Account = { id: string; platform: string; account_name: string; username: string | null; avatar_url: string | null };
const LIMITS: Record<string, number> = { facebook: 63206, instagram: 2200, linkedin: 3000, youtube: 5000, threads: 500, x: 280, tiktok: 2200, pinterest: 800, bluesky: 300, google_business_profile: 1500, reddit: 40000 };
// Only a hint for channels not listed above; the channel itself has the final word.
const limitFor = (platform: string) => LIMITS[platform] ?? 5000;

const initialState: SaveDraftState = { ok: false, message: "" };

export function PostComposer({ accounts, timezone = "Asia/Kolkata", bestTimes, initialPost }: { accounts: Account[]; timezone?: string; bestTimes?: BestTimes | null; initialPost?: { id: string; content: string; channelTexts?: Record<string, string>; accountIds: string[]; mediaPaths: string[]; media?: UploadedMedia[]; mode: "draft" | "schedule"; scheduledAt: string | null } }) {
  const [content, setContent] = useState(initialPost?.content ?? "");
  // Texts that differ from the main one, by platform.
  const [channelTexts, setChannelTexts] = useState<Record<string, string>>(initialPost?.channelTexts ?? {});
  const [editing, setEditing] = useState<string | null>(null);
  const [selected, setSelected] = useState<string[]>(() => {
    const availableAccountIds = accounts.filter((account) => isPlatformAvailable(account.platform)).map((account) => account.id);
    return (initialPost?.accountIds ?? availableAccountIds).filter((id) => availableAccountIds.includes(id));
  });
  const [media, setMedia] = useState<UploadedMedia[]>(initialPost?.media ?? initialPost?.mediaPaths.map((path) => ({ path, name: path.split("/").pop() ?? path, size: 0, type: "", available: true })) ?? []);
  const [scheduledAtLocal, setScheduledAtLocal] = useState(() => initialPost?.scheduledAt ? toLocalInput(initialPost.scheduledAt, timezone) : "");
  const formRef = useRef<HTMLFormElement>(null);
  const intentRef = useRef<HTMLInputElement>(null);
  const scheduledRef = useRef<HTMLInputElement>(null);
  const [state, formAction, pending] = useActionState(saveDraft, initialState);
  const [previewPlatform, setPreviewPlatform] = useState<string | null>(accounts[0]?.platform ?? null);
  const { toast } = useToast();
  const router = useRouter();

  useEffect(() => {
    if (!state.message) return;
    const scheduled = state.ok && state.kind === "scheduled";
    toast({
      title: state.ok ? (scheduled ? "Post scheduled" : state.kind === "publishing" ? "Going out now" : "Draft saved") : "Post not saved",
      message: state.message,
      variant: state.ok ? (scheduled ? "scheduled" : "success") : "error",
    });
    if (state.kind === "publishing" && state.postId) {
      router.push(`/post-history/${state.postId}`);
      return;
    }
    if (state.ok) {
      setContent("");
      setChannelTexts({});
      setEditing(null);
      setMedia([]);
      setScheduledAtLocal("");
    }
  }, [state, toast, router]);

  const selectedAccounts = accounts.filter((account) => selected.includes(account.id));
  const selectedPlatforms = useMemo(() => [...new Set(selectedAccounts.map((account) => account.platform))], [selectedAccounts]);
  const uploadCapability = useMemo(() => getUploadMediaCapability(selectedPlatforms), [selectedPlatforms]);
  const mediaTypes = useMemo(() => media.map((item) => item.type || mediaTypeFromPath(item.path)).filter(Boolean), [media]);
  const mediaIssues = useMemo(() => getPlatformMediaIssues(selectedPlatforms, mediaTypes), [selectedPlatforms, mediaTypes]);
  const previewAccount = selectedAccounts.find((account) => account.platform === previewPlatform) ?? selectedAccounts[0];
  const editedPlatform = editing && selectedPlatforms.includes(editing) ? editing : null;
  const textFor = (platform: string) => channelTexts[platform]?.trim() ? channelTexts[platform] : content;
  const sentTexts = Object.fromEntries(selectedPlatforms.filter((platform) => textFor(platform) !== content).map((platform) => [platform, textFor(platform)]));
  const overLimit = selectedPlatforms.some((platform) => textFor(platform).length > limitFor(platform));
  const canSave = content.trim().length > 0 && selected.length > 0 && !overLimit;
  const canPublish = canSave && mediaIssues.length === 0;

  function editText(platform: string | null) {
    setEditing(platform);
    if (platform) setPreviewPlatform(platform);
  }

  function resetText(platform: string) {
    setChannelTexts((current) => Object.fromEntries(Object.entries(current).filter(([key]) => key !== platform)));
  }

  function toggleAccount(id: string) {
    setSelected((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id]);
  }

  function removePlatform(platform: string) {
    setSelected((current) => current.filter((id) => accounts.find((account) => account.id === id)?.platform !== platform));
  }

  function submit(intent: "draft" | "schedule" | "publish", when = "") {
    if (!formRef.current || !intentRef.current || !scheduledRef.current) return;
    intentRef.current.value = intent;
    scheduledRef.current.value = when;
    setScheduledAtLocal(when);
    formRef.current.requestSubmit();
  }

  const destinationSummary = `${selected.length} ${selected.length === 1 ? "channel" : "channels"}`;

  return (
    <form ref={formRef} action={formAction} className="grid min-w-0 items-start gap-6 xl:grid-cols-[minmax(0,1fr)_24rem]">
      {selected.map((id) => <input key={id} type="hidden" name="accountIds" value={id} />)}
      {media.map((item) => <input key={item.path} type="hidden" name="mediaPaths" value={item.path} />)}
      {initialPost?.id && <input type="hidden" name="postId" value={initialPost.id} />}
      <input type="hidden" name="content" value={content} />
      <input type="hidden" name="channelTexts" value={JSON.stringify(sentTexts)} />
      <input type="hidden" name="timezone" value={timezone} />
      <input ref={intentRef} type="hidden" name="intent" defaultValue="draft" />
      <input ref={scheduledRef} type="hidden" name="scheduledAtLocal" defaultValue="" />

      <Card className="min-w-0 gap-0 py-0">
        <fieldset className="border-b p-4 sm:p-5">
          <legend className="float-left mb-3 text-sm font-medium">Send to</legend>
          <div className="clear-both flex flex-wrap gap-2">
            {accounts.map((account) => {
              const active = selected.includes(account.id);
              const paused = !isPlatformAvailable(account.platform);
              return (
                <button key={account.id} type="button" aria-pressed={active} disabled={paused} onClick={() => toggleAccount(account.id)} className={cn(
                  "flex max-w-full min-w-0 items-center gap-2.5 rounded-lg border py-1.5 pr-3 pl-2 text-left transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50",
                  active ? "border-foreground/70 bg-card" : "border-dashed text-muted-foreground hover:bg-muted",
                )}>
                  <span className={cn("relative flex size-8 shrink-0 items-center justify-center rounded-md bg-muted", active && "text-foreground")}>
                    <PlatformIcon platform={account.platform} />
                    {active && <span className="absolute -right-1 -bottom-1 flex size-4 items-center justify-center rounded-full border-2 border-card bg-primary text-primary-foreground"><Check className="size-2.5" strokeWidth={3} /></span>}
                  </span>
                  <span className="min-w-0"><span className="block truncate text-sm leading-5">{account.account_name}</span><span className="block truncate text-xs text-muted-foreground">{platformName(account.platform)}{paused ? ", paused" : account.username && formatHandle(account.username) !== account.account_name ? `, ${formatHandle(account.username)}` : ""}</span></span>
                </button>
              );
            })}
          </div>
        </fieldset>

        <div className="p-4 sm:p-5">
          {selectedPlatforms.length > 1 && (
            <div className="mb-3 flex flex-wrap items-center gap-1" role="group" aria-label="Which text to edit">
              {[null, ...selectedPlatforms].map((platform) => (
                <button key={platform ?? "all"} type="button" aria-pressed={platform === editedPlatform} onClick={() => editText(platform)} className={cn("flex h-8 items-center gap-1.5 rounded-md px-2.5 text-sm text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring", platform === editedPlatform && "bg-muted text-foreground")}>
                  {platform ? <><PlatformIcon platform={platform} className="size-3.5" /><span className="max-sm:sr-only">{platformName(platform)}</span>{sentTexts[platform] !== undefined && <span className="size-1.5 rounded-full bg-primary"><span className="sr-only">, own text</span></span>}</> : "All channels"}
                </button>
              ))}
            </div>
          )}
          <textarea value={editedPlatform ? channelTexts[editedPlatform] ?? content : content} onChange={(event) => { const text = event.target.value; if (editedPlatform) setChannelTexts((current) => ({ ...current, [editedPlatform]: text })); else setContent(text); }} spellCheck placeholder={editedPlatform ? content || `What do you want to share on ${platformName(editedPlatform)}?` : "What do you want to share?"} aria-label={editedPlatform ? `Text for ${platformName(editedPlatform)}` : "Post text"} className="field-sizing-content min-h-52 w-full resize-none bg-transparent text-base leading-7 outline-none placeholder:text-muted-foreground" />
          {editedPlatform && (
            <p className="mt-1 flex flex-wrap items-center gap-x-3 text-sm text-muted-foreground">
              {sentTexts[editedPlatform] === undefined ? `Same as all channels. Type here to change it only on ${platformName(editedPlatform)}.` : <>Only on {platformName(editedPlatform)}<Button type="button" variant="ghost" size="sm" onClick={() => resetText(editedPlatform)}>Use the main text</Button></>}
            </p>
          )}
          {selectedPlatforms.length > 0 && (
            <ul aria-label="Characters left" className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 text-xs text-muted-foreground tabular-nums">
              {selectedPlatforms.map((platform) => {
                const left = limitFor(platform) - textFor(platform).length;
                return <li key={platform} title={`${platformName(platform)} allows ${limitFor(platform).toLocaleString("en-IN")} characters`} className={cn("flex items-center gap-1.5", left < 0 && "font-medium text-destructive")}><PlatformIcon platform={platform} className="size-3.5" /><span className="sr-only">{platformName(platform)}: </span>{left < 0 ? `${Math.abs(left).toLocaleString("en-IN")} over` : left.toLocaleString("en-IN")}</li>;
              })}
            </ul>
          )}
        </div>

        <div className="space-y-4 border-t p-4 sm:p-5">
          <MediaUploader uploaded={media} onUploaded={setMedia} allowedTypes={[...uploadCapability.imageTypes, ...uploadCapability.videoTypes]} maxFiles={uploadCapability.maxFiles} />
          {mediaIssues.length > 0 && content.trim().length > 0 && (
            <ul role="status" className="divide-y rounded-lg border bg-brand-soft/60">
              {mediaIssues.map((issue) => (
                <li key={`${issue.platform}:${issue.message}`} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-3 py-2 text-sm">
                  <span className="flex min-w-0 items-start gap-2"><PlatformIcon platform={issue.platform} className="mt-0.5" /><span>{withPlatformName(issue.platform, issue.message)}</span></span>
                  <Button type="button" size="sm" variant="ghost" onClick={() => removePlatform(issue.platform)}>Skip {platformName(issue.platform)}</Button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="sticky bottom-0 z-10 flex items-center justify-end gap-2 rounded-b-xl border-t bg-card p-3 max-sm:*:flex-1 max-sm:*:px-2 max-sm:[&>button>svg]:hidden sm:px-5">
          <p className="mr-auto hidden text-sm text-muted-foreground sm:block" role="status">{pending ? "Saving" : selected.length ? destinationSummary : "Choose at least one channel"}</p>
          <Button type="button" variant="ghost" disabled={!canSave || pending} onClick={() => submit("draft")}>{pending && <Spinner />}Save draft</Button>
          <SchedulePicker bestTimes={bestTimes} value={scheduledAtLocal} timezone={timezone} disabled={!canPublish} pending={pending} onSchedule={(when) => submit("schedule", when)} />
          <ConfirmDialog
            trigger={<Button type="button" disabled={!canPublish || pending}><Send />Publish now</Button>}
            title={`Publish to ${destinationSummary}?`}
            description="The post becomes public on each of these as soon as it arrives."
            confirmLabel="Publish now"
            onConfirm={() => submit("publish")}
          >
            <ul className="space-y-2 text-sm">{selectedAccounts.map((account) => <li key={account.id} className="flex min-w-0 items-center gap-2.5"><PlatformIcon platform={account.platform} /><span className="truncate">{account.account_name}</span><span className="text-muted-foreground">{platformName(account.platform)}</span></li>)}</ul>
          </ConfirmDialog>
        </div>
      </Card>

      <PostPreview accounts={selectedAccounts} active={previewAccount} onSelect={setPreviewPlatform} content={previewAccount ? textFor(previewAccount.platform) : content} media={media} />
    </form>
  );
}
