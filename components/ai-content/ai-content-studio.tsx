"use client";

import { useEffect, useState } from "react";
import { Check, Copy } from "lucide-react";

import { PostStatus } from "@/components/common/delivery";
import { PlatformIcon } from "@/components/common/platform-icon";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { platformName } from "@/lib/social/platforms";
import { cn } from "@/lib/utils";

const platforms = ["instagram", "linkedin", "facebook", "threads", "youtube"] as const;
type Variant = { id?: string; platform: string; variation: number; title: string | null; caption: string; hashtags: string[]; cta: string | null; media_recommendations: string[]; validation: { character_count: number; character_limit: number; within_limit: boolean; warnings: string[] }; approval_status?: string };

export function AiContentStudio() {
  const [masterContent, setMasterContent] = useState("");
  const [brandVoice, setBrandVoice] = useState("");
  const [instructions, setInstructions] = useState("");
  const [selected, setSelected] = useState<string[]>(["instagram", "linkedin"]);
  const [variations, setVariations] = useState(1);
  const [approval, setApproval] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [variants, setVariants] = useState<Variant[]>([]);
  const [copied, setCopied] = useState<string | null>(null);
  const [history, setHistory] = useState<Array<{ id: string; master_content: string; requested_platforms: string[]; model: string; status: string; requires_approval: boolean; approved_at: string | null; created_at: string }>>([]);

  async function loadHistory() { const response = await fetch("/api/ai/content", { cache: "no-store" }); const data = await response.json(); if (response.ok) setHistory(data.generations ?? []); }
  useEffect(() => { void loadHistory(); }, []);

  function toggle(platform: string) { setSelected((current) => current.includes(platform) ? current.filter((item) => item !== platform) : [...current, platform]); }
  async function generate() {
    setError(""); setVariants([]);
    if (!masterContent.trim() || !selected.length) { setError("Write your message and choose at least one channel."); return; }
    setLoading(true);
    try {
      const response = await fetch("/api/ai/content", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ master_content: masterContent, brand_voice: brandVoice, instructions, platforms: selected, variations, require_approval: approval }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "The assistant could not write this. Try again in a moment.");
      setVariants((data.variants ?? []).map((variant: Variant) => ({ ...variant, approval_status: approval ? "pending" : "approved" }))); void loadHistory();
    } catch (generationError) { setError(generationError instanceof Error ? generationError.message : "The assistant could not write this. Try again in a moment."); }
    finally { setLoading(false); }
  }
  async function copy(value: string, id: string) { await navigator.clipboard.writeText(value); setCopied(id); window.setTimeout(() => setCopied(null), 1500); }

  const fullText = (variant: Variant) => [variant.title, variant.caption, variant.hashtags.join(" "), variant.cta].filter(Boolean).join("\n\n");

  return (
    <div className="space-y-6">
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_24rem]">
        <Card>
          <CardContent className="space-y-5">
            <div className="space-y-2"><Label htmlFor="message">What do you want to say?</Label><Textarea id="message" value={masterContent} onChange={(event) => setMasterContent(event.target.value)} maxLength={10000} placeholder="An idea, an announcement or a rough draft" className="min-h-40" /></div>
            <fieldset><legend className="mb-2 text-sm font-medium">Write it for</legend><div className="flex flex-wrap gap-2">{platforms.map((platform) => { const active = selected.includes(platform); return <button key={platform} type="button" aria-pressed={active} onClick={() => toggle(platform)} className={cn("flex h-9 items-center gap-2 rounded-lg border px-3 text-sm transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring", active ? "border-foreground/70" : "border-dashed text-muted-foreground hover:bg-muted")}><PlatformIcon platform={platform} />{platformName(platform)}{active && <Check className="size-3.5" />}</button>; })}</div></fieldset>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="space-y-5">
            <div className="space-y-2"><Label htmlFor="voice">Tone</Label><Input id="voice" value={brandVoice} onChange={(event) => setBrandVoice(event.target.value)} placeholder="Warm and direct" /></div>
            <div className="space-y-2"><Label htmlFor="instructions">Anything to include or avoid</Label><Input id="instructions" value={instructions} onChange={(event) => setInstructions(event.target.value)} /></div>
            <div className="space-y-2"><Label htmlFor="versions">Versions for each channel</Label><Select value={String(variations)} onValueChange={(value) => setVariations(Number(value))}><SelectTrigger id="versions" className="w-full"><SelectValue /></SelectTrigger><SelectContent>{[1, 2, 3].map((count) => <SelectItem key={count} value={String(count)}>{count}</SelectItem>)}</SelectContent></Select></div>
            <div className="flex items-center justify-between gap-4"><Label htmlFor="approval" className="font-normal">Ask for approval first</Label><Switch id="approval" checked={approval} onCheckedChange={setApproval} /></div>
            <Button onClick={generate} disabled={loading || !masterContent.trim() || !selected.length} className="w-full">{loading && <Spinner />}{loading ? "Writing" : "Write drafts"}</Button>
            {error && <p role="alert" className="text-sm leading-6 text-destructive">{error}</p>}
          </CardContent>
        </Card>
      </div>

      {variants.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-base font-medium">Drafts</h2>
          <div className="grid gap-4 lg:grid-cols-2">
            {variants.map((variant) => {
              const key = `${variant.platform}-${variant.variation}`;
              return (
                <Card key={key} className="gap-4">
                  <CardHeader><CardTitle className="flex items-center gap-2"><PlatformIcon platform={variant.platform} />{platformName(variant.platform)}{variations > 1 ? `, version ${variant.variation}` : ""}</CardTitle><CardAction><Button variant="outline" size="sm" onClick={() => copy(fullText(variant), key)}>{copied === key ? <Check /> : <Copy />}{copied === key ? "Copied" : "Copy"}</Button></CardAction></CardHeader>
                  <CardContent>
                    <p className="text-sm leading-6 whitespace-pre-wrap">{fullText(variant)}</p>
                    <p className={cn("mt-4 text-xs tabular-nums", variant.validation.within_limit ? "text-muted-foreground" : "text-destructive")}>{variant.validation.character_count.toLocaleString("en-IN")} of {variant.validation.character_limit.toLocaleString("en-IN")} characters{variant.approval_status === "pending" ? ", waiting for approval" : ""}</p>
                    {variant.media_recommendations.length > 0 && <div className="mt-4 border-t pt-4"><p className="text-sm font-medium">Media ideas</p><ul className="mt-1.5 space-y-1 text-sm text-muted-foreground">{variant.media_recommendations.map((item) => <li key={item}>{item}</li>)}</ul></div>}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </section>
      )}

      {history.length > 0 && (
        <Card className="gap-0 py-0">
          <CardHeader className="flex min-h-14 items-center justify-between gap-3 border-b py-2 *:data-[slot=card-action]:self-center [.border-b]:pb-2"><CardTitle>Earlier drafts</CardTitle></CardHeader>
          <ul className="divide-y">{history.map((item) => <li key={item.id} className="flex items-center gap-4 px-5 py-3"><span className="min-w-0 flex-1"><span className="block truncate text-sm">{item.master_content}</span><span className="block truncate text-xs text-muted-foreground">{item.requested_platforms.map(platformName).join(", ")}</span></span>{item.requires_approval && !item.approved_at ? <PostStatus status="pending" /> : item.status === "failed" ? <PostStatus status="failed" /> : null}</li>)}</ul>
        </Card>
      )}
    </div>
  );
}
