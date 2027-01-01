"use client";

import { Copy, KeyRound, Trash2, Webhook as WebhookIcon } from "lucide-react";
import { useCallback, useEffect, useState } from "react";

import { ConfirmDialog } from "@/components/common/confirm-dialog";
import { StatusDot } from "@/components/common/delivery";
import { EmptyState } from "@/components/common/empty-state";
import { PageHeader } from "@/components/common/page-header";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { useToast } from "@/components/ui/toast-provider";

const EVENT_LABELS: Record<string, string> = { "post.created": "Post created", "post.updated": "Post updated", "post.scheduled": "Post scheduled", "post.publishing": "Post publishing", "post.published": "Post published", "post.failed": "Post failed", "post.cancelled": "Post cancelled", "account.connected": "Account connected", "account.disconnected": "Account disconnected", "media.uploaded": "Media uploaded" };
type Webhook = { id: string; url: string; description: string | null; events: string[]; status: string; failure_count?: number; last_delivery_at?: string | null; last_success_at?: string | null; created_at: string };

export default function WebhooksManager() {
  const [webhooks, setWebhooks] = useState<Webhook[]>([]); const [supportedEvents, setSupportedEvents] = useState<string[]>([]); const [url, setUrl] = useState(""); const [description, setDescription] = useState(""); const [events, setEvents] = useState<string[]>([]); const [secret, setSecret] = useState<string | null>(null); const [loading, setLoading] = useState(true); const [creating, setCreating] = useState(false); const [busyId, setBusyId] = useState<string | null>(null); const { toast } = useToast();
  const load = useCallback(async () => { setLoading(true); try { const response = await fetch("/api/v1/webhooks", { cache: "no-store" }); const body = await response.json().catch(() => ({})); if (!response.ok) throw new Error(body.error ?? "Unable to load webhooks."); setWebhooks(body.webhooks ?? []); setSupportedEvents(body.supported_events ?? []); if (!events.length) setEvents(body.supported_events ?? []); } catch (error) { toast({ title: "Webhooks could not be loaded", message: error instanceof Error ? error.message : "Unable to load webhooks.", variant: "error" }); } finally { setLoading(false); } }, [events.length, toast]);
  useEffect(() => { void load(); }, [load]);
  async function createWebhook(event: React.FormEvent) { event.preventDefault(); setCreating(true); setSecret(null); try { const response = await fetch("/api/v1/webhooks", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ url, description, events }) }); const body = await response.json().catch(() => ({})); if (!response.ok) throw new Error(body.error ?? "Unable to create webhook."); setSecret(body.secret); setUrl(""); setDescription(""); await load(); toast({ title: "Webhook created", message: "Copy the signing secret before leaving this page.", variant: "success" }); } catch (error) { toast({ title: "Webhook creation failed", message: error instanceof Error ? error.message : "Unable to create webhook.", variant: "error" }); } finally { setCreating(false); } }
  async function testWebhook(id: string) { setBusyId(id); try { const response = await fetch(`/api/v1/webhooks/${id}/test`, { method: "POST" }); const body = await response.json().catch(() => ({})); if (!response.ok) throw new Error(body.error ?? "Unable to queue test webhook."); toast({ title: "Test event queued", message: "The webhook worker will deliver it shortly.", variant: "success" }); } catch (error) { toast({ title: "Webhook test failed", message: error instanceof Error ? error.message : "Unable to queue test webhook.", variant: "error" }); } finally { setBusyId(null); } }
  async function removeWebhook(id: string) { setBusyId(id); try { const response = await fetch(`/api/v1/webhooks/${id}`, { method: "DELETE" }); if (!response.ok) throw new Error("Unable to delete webhook."); await load(); toast({ title: "Webhook deleted", message: "The endpoint will no longer receive events.", variant: "success" }); } catch (error) { toast({ title: "Delete failed", message: error instanceof Error ? error.message : "Unable to delete webhook.", variant: "error" }); } finally { setBusyId(null); } }
  async function copySecret() { if (!secret) return; await navigator.clipboard.writeText(secret); toast({ title: "Signing secret copied", message: "Keep it private and verify the X-OmniSocial-Signature header on delivery.", variant: "success" }); }
  return (
    <div className="space-y-6">
      <PageHeader title="Webhooks" description="OmniSocial calls your address when a post or an account changes. Each call is signed, and failed calls are tried again." />

      {secret && (
        <Alert className="bg-brand-soft">
          <KeyRound />
          <AlertTitle>Copy your signing secret now</AlertTitle>
          <AlertDescription className="text-foreground/80">
            <p>It is shown only once. Use it with HMAC-SHA256 to check the X-OmniSocial-Signature header.</p>
            <div className="mt-2 flex w-full max-w-xl gap-2"><Input readOnly value={secret} aria-label="Signing secret" className="bg-card font-mono text-xs text-foreground" onFocus={(event) => event.target.select()} /><Button type="button" variant="outline" onClick={() => void copySecret()}><Copy />Copy</Button></div>
          </AlertDescription>
        </Alert>
      )}

      {loading ? <Skeleton className="h-32 w-full rounded-xl" /> : webhooks.length === 0 ? <EmptyState icon={WebhookIcon} title="No webhooks" description="Add an address below to start receiving events" /> : (
        <Card className="gap-0 overflow-hidden py-0">
          <ul className="divide-y">
            {webhooks.map((webhook) => (
              <li key={webhook.id} className="flex flex-wrap items-center gap-x-6 gap-y-2 px-5 py-3.5">
                <div className="min-w-0 flex-1 basis-56"><p className="truncate font-mono text-[0.8125rem]">{webhook.url}</p><p className="truncate text-sm text-muted-foreground">{webhook.description ? `${webhook.description}, ` : ""}{webhook.events.length} {webhook.events.length === 1 ? "event" : "events"}{webhook.failure_count ? `, ${webhook.failure_count} failed calls` : ""}</p></div>
                <p className="flex items-center gap-2 text-sm capitalize"><StatusDot status={webhook.status === "active" ? "published" : "failed"} />{webhook.status}</p>
                <div className="flex gap-1"><Button type="button" variant="outline" size="sm" disabled={busyId === webhook.id} onClick={() => void testWebhook(webhook.id)}>{busyId === webhook.id && <Spinner />}Send test</Button><ConfirmDialog trigger={<Button type="button" variant="ghost" size="icon-sm" disabled={busyId === webhook.id} aria-label={`Delete webhook for ${webhook.url}`}><Trash2 /></Button>} title="Delete this webhook?" description="Your address stops receiving events, and its call history is removed." confirmLabel="Delete webhook" destructive onConfirm={() => void removeWebhook(webhook.id)} /></div>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <Card>
        <CardHeader><CardTitle>Add a webhook</CardTitle></CardHeader>
        <CardContent>
          <form onSubmit={createWebhook} className="space-y-5">
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2"><Label htmlFor="webhook-url">Address</Label><Input id="webhook-url" type="url" value={url} onChange={(event) => setUrl(event.target.value)} placeholder="https://api.example.com/omnisocial" required /></div>
              <div className="space-y-2"><Label htmlFor="webhook-description">Note</Label><Input id="webhook-description" value={description} onChange={(event) => setDescription(event.target.value)} maxLength={160} /></div>
            </div>
            <fieldset>
              <legend className="mb-3 text-sm font-medium">Events</legend>
              <div className="grid gap-x-6 gap-y-2.5 sm:grid-cols-2 lg:grid-cols-4">{supportedEvents.map((eventName) => <Label key={eventName} className="font-normal"><Checkbox checked={events.includes(eventName)} onCheckedChange={(checked) => setEvents((current) => checked ? [...current, eventName] : current.filter((item) => item !== eventName))} />{EVENT_LABELS[eventName] ?? eventName}</Label>)}</div>
            </fieldset>
            <Button type="submit" disabled={creating || !url || !events.length}>{creating && <Spinner />}Add webhook</Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
