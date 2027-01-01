"use client";

import { useEffect, useState } from "react";
import { ListChecks } from "lucide-react";

import { EmptyState } from "@/components/common/empty-state";
import { PlatformIcon } from "@/components/common/platform-icon";
import { Alert, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { platformName } from "@/lib/social/platforms";

type Variant = { id: string; platform: string; variation: number; title: string | null; caption: string; hashtags: string[]; cta: string | null; approval_status: string; character_count: number; character_limit: number };
type Approval = { id: string; master_content: string; requested_platforms: string[]; model: string; status: string; requires_approval: boolean; approved_at: string | null; created_at: string; variants: Variant[] };

export function ApprovalQueue() {
  const [items, setItems] = useState<Approval[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");

  async function load() {
    setLoading(true); setError("");
    try { const response = await fetch("/api/ai/approvals", { cache: "no-store" }); const data = await response.json(); if (!response.ok) throw new Error(data.error || "Unable to load approvals."); setItems(data.approvals ?? []); }
    catch (e) { setError(e instanceof Error ? e.message : "Unable to load approvals."); }
    finally { setLoading(false); }
  }
  useEffect(() => { void load(); }, []);

  const isPendingApproval = (item: Approval) => item.requires_approval && item.variants.some((variant) => variant.approval_status === "pending");

  async function resolve(generationId: string, action: "approve" | "reject") {
    setBusy(`${generationId}:${action}`); setError("");
    try { const response = await fetch("/api/ai/approvals", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ generation_id: generationId, action }) }); const data = await response.json(); if (!response.ok) throw new Error(data.error || "Unable to update approval."); await load(); }
    catch (e) { setError(e instanceof Error ? e.message : "Unable to update approval."); }
    finally { setBusy(null); }
  }

  if (loading && !items.length) return <Skeleton className="h-56 w-full rounded-xl" />;
  return (
    <div className="space-y-4">
      {error && <Alert variant="destructive"><AlertTitle>{error}</AlertTitle></Alert>}
      {!items.length ? <EmptyState icon={ListChecks} title="Nothing to approve" description="Turn on “Ask for approval first” in the writing assistant to send drafts here" /> : items.map((item) => {
        const waiting = isPendingApproval(item);
        return (
          <Card key={item.id}>
            <CardHeader>
              <CardTitle className="line-clamp-2">{item.master_content}</CardTitle>
              <CardAction>{waiting ? <div className="flex gap-2"><Button variant="ghost" size="sm" onClick={() => resolve(item.id, "reject")} disabled={Boolean(busy)}>{busy === `${item.id}:reject` && <Spinner />}Reject</Button><Button size="sm" onClick={() => resolve(item.id, "approve")} disabled={Boolean(busy)}>{busy === `${item.id}:approve` && <Spinner />}Approve</Button></div> : <span className="text-sm text-muted-foreground capitalize">{item.variants[0]?.approval_status ?? item.status}</span>}</CardAction>
            </CardHeader>
            <CardContent>
              <ul className="grid gap-px overflow-hidden rounded-lg border bg-border *:bg-card lg:grid-cols-2">{item.variants.map((variant) => <li key={variant.id} className="p-4"><p className="flex items-center gap-2 text-sm font-medium"><PlatformIcon platform={variant.platform} />{platformName(variant.platform)}<span className="ml-auto text-xs font-normal text-muted-foreground tabular-nums">{variant.character_count} of {variant.character_limit}</span></p><p className="mt-3 text-sm leading-6 whitespace-pre-wrap">{[variant.caption, variant.hashtags?.join(" "), variant.cta].filter(Boolean).join("\n\n")}</p></li>)}</ul>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
