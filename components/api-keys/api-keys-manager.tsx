"use client";

import { Check, Copy, KeyRound } from "lucide-react";
import { useCallback, useEffect, useState } from "react";

import { ConfirmDialog } from "@/components/common/confirm-dialog";
import { StatusDot } from "@/components/common/delivery";
import { EmptyState } from "@/components/common/empty-state";
import { PageHeader } from "@/components/common/page-header";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { useToast } from "@/components/ui/toast-provider";

type ApiKey = {
  id: string;
  name: string;
  tokenPrefix: string;
  createdAt: string;
  lastUsedAt: string | null;
  revokedAt: string | null;
};

type CreatedApiKey = ApiKey & { token: string };

function formatDate(value: string | null) {
  if (!value) return "Never";
  return new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
}

export default function ApiKeysManager() {
  const [keys, setKeys] = useState<ApiKey[]>([]);
  const [name, setName] = useState("");
  const [createdToken, setCreatedToken] = useState<CreatedApiKey | null>(null);
  const [copied, setCopied] = useState(false);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [revokingId, setRevokingId] = useState<string | null>(null);
  const { toast } = useToast();

  const loadKeys = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch("/api/v1/api-keys", { cache: "no-store" });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(body.error ?? "Unable to load API keys.");
      setKeys(body.apiKeys ?? []);
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "Unable to load API keys.";
      toast({ title: "API keys could not be loaded", message, variant: "error" });
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    void loadKeys();
  }, [loadKeys]);

  async function createKey(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) return;

    setCreating(true);
    setCreatedToken(null);
    setCopied(false);
    try {
      const response = await fetch("/api/v1/api-keys", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: trimmedName }),
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(body.error ?? "Unable to create API key.");
      setCreatedToken(body.apiKey);
      setName("");
      await loadKeys();
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "Unable to create API key.";
      toast({ title: "API key creation failed", message, variant: "error" });
    } finally {
      setCreating(false);
    }
  }

  async function revokeKey(id: string) {
    setRevokingId(id);
    try {
      const response = await fetch(`/api/v1/api-keys/${id}`, { method: "DELETE" });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(body.error ?? "Unable to revoke API key.");
      await loadKeys();
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "Unable to revoke API key.";
      toast({ title: "API key revocation failed", message, variant: "error" });
    } finally {
      setRevokingId(null);
    }
  }

  async function copyToken() {
    if (!createdToken) return;
    await navigator.clipboard.writeText(createdToken.token);
    setCopied(true);
    toast({ title: "API key copied", message: "Store it somewhere secure.", variant: "success" });
    window.setTimeout(() => setCopied(false), 1800);
  }

  return (
    <div className="space-y-6">
      <PageHeader title="API keys" description={<>Let n8n or your own code post through OmniSocial. Send the key as <code className="font-mono text-[0.8125rem]">Authorization: Bearer KEY</code>.</>}>
        <form onSubmit={createKey} className="flex gap-2"><Input value={name} onChange={(event) => setName(event.target.value)} placeholder="Key name" maxLength={80} aria-label="Name for the new key" className="w-44 bg-card" /><Button type="submit" disabled={creating || !name.trim()}>{creating && <Spinner />}Create key</Button></form>
      </PageHeader>

      {createdToken && (
        <Alert className="bg-brand-soft">
          <KeyRound />
          <AlertTitle>Copy your new key now</AlertTitle>
          <AlertDescription className="text-foreground/80">
            <p>It is shown only once. Keep it somewhere safe.</p>
            <div className="mt-2 flex w-full max-w-xl gap-2"><Input readOnly value={createdToken.token} aria-label="New API key" className="bg-card font-mono text-xs text-foreground" onFocus={(event) => event.target.select()} /><Button type="button" variant="outline" onClick={() => void copyToken()}>{copied ? <Check /> : <Copy />}{copied ? "Copied" : "Copy"}</Button></div>
          </AlertDescription>
        </Alert>
      )}

      {loading ? <Skeleton className="h-40 w-full rounded-xl" /> : keys.length === 0 ? <EmptyState icon={KeyRound} title="No API keys" description="Name a key above to create your first one" /> : (
        <Card className="gap-0 overflow-hidden py-0">
          <ul className="divide-y">
            {keys.map((apiKey) => (
              <li key={apiKey.id} className="flex flex-wrap items-center gap-x-6 gap-y-2 px-5 py-3.5">
                <div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{apiKey.name}</p><p className="font-mono text-xs text-muted-foreground">{apiKey.tokenPrefix}…</p></div>
                <p className="order-last w-full text-sm text-muted-foreground tabular-nums sm:order-none sm:w-auto">{apiKey.lastUsedAt ? `Last used ${formatDate(apiKey.lastUsedAt)}` : "Never used"}</p>
                <p className="flex w-20 items-center gap-2 text-sm"><StatusDot status={apiKey.revokedAt ? "cancelled" : "published"} />{apiKey.revokedAt ? "Revoked" : "Active"}</p>
                {apiKey.revokedAt ? <span className="hidden w-20 sm:block" /> : <ConfirmDialog trigger={<Button type="button" variant="ghost" size="sm" disabled={revokingId === apiKey.id} className="w-20">{revokingId === apiKey.id && <Spinner />}Revoke</Button>} title={`Revoke ${apiKey.name}?`} description="Anything that uses this key stops working straight away. You cannot turn it back on." confirmLabel="Revoke key" destructive onConfirm={() => void revokeKey(apiKey.id)} />}
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
