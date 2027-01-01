"use client";

import { useTransition } from "react";
import { Ellipsis, ExternalLink, RefreshCw, Unplug } from "lucide-react";

import { disconnectAccount, refreshAccount } from "@/app/(app)/connect-accounts/actions";
import { ConfirmDialog } from "@/components/common/confirm-dialog";
import { StatusDot } from "@/components/common/delivery";
import { PlatformIcon } from "@/components/common/platform-icon";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { isPlatformAvailable } from "@/lib/social/availability";
import { formatHandle } from "@/lib/social/handle";
import { platformName } from "@/lib/social/platforms";
import { canRenewLogin, getLoginState } from "@/lib/social/token-lifecycle";
import { connectHref } from "@/lib/social/youtube-connect";

export type AccountRow = { id: string; platform: string; account_name: string; username: string | null; avatar_url: string | null; status: "connected" | "disconnected" | "error"; token_expires_at: string | null; provider_account_url: string | null; socialmedia_user_id?: string | null };

function describe(account: AccountRow) {
  const login = getLoginState(account.platform, account.token_expires_at);
  const available = isPlatformAvailable(account.platform);
  const usable = account.status === "connected" && login !== "expired";
  const expiring = usable && login === "expiring";
  if (!available) return { available, usable, expiring, dot: "skipped", label: "Paused" };
  if (!usable) return { available, usable, expiring, dot: "failed", label: login === "expired" ? "Login ran out" : "Needs attention" };
  if (expiring) return { available, usable, expiring, dot: "scheduled", label: "Login ends soon" };
  return { available, usable, expiring, dot: "published", label: "Ready" };
}

export function AccountsManager({ accounts }: { accounts: AccountRow[] }) {
  const [pending, startTransition] = useTransition();
  const linkedin = accounts.find((account) => account.platform === "linkedin" && account.status === "connected" && account.socialmedia_user_id);

  return (
    <Card className="gap-0 overflow-hidden py-0">
      <ul className="divide-y">
        {accounts.map((account) => {
          const state = describe(account);
          const canRenew = state.usable && state.expiring && canRenewLogin(account.platform);
          const canReconnect = state.available && !canRenew && (!state.usable || state.expiring) && account.socialmedia_user_id;
          const kind = account.platform === "linkedin" ? (account.provider_account_url?.includes("/company/") ? " Company Page" : " profile") : "";
          return (
            <li key={account.id} className="flex flex-wrap items-center gap-x-4 gap-y-3 px-4 py-3.5 sm:px-5">
              <span className="relative shrink-0">
                <Avatar className="size-10"><AvatarImage src={account.avatar_url ?? undefined} alt="" /><AvatarFallback className="text-xs">{account.account_name.replace(/^@/, "").slice(0, 2).toUpperCase()}</AvatarFallback></Avatar>
                <span className="absolute -right-1.5 -bottom-1 flex size-5 items-center justify-center rounded-md border bg-card"><PlatformIcon platform={account.platform} className="size-3" /></span>
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{account.account_name}</p>
                <p className="truncate text-sm text-muted-foreground">{platformName(account.platform)}{kind}{account.username && formatHandle(account.username) !== account.account_name ? `, ${formatHandle(account.username)}` : ""}</p>
              </div>
              <p className="order-last flex w-full items-center gap-2 pl-14 text-sm sm:order-none sm:w-36 sm:pl-0"><StatusDot status={state.dot} />{state.label}</p>
              <div className="flex items-center justify-end gap-1 sm:min-w-48">
                {canRenew && <Button size="sm" variant="outline" disabled={pending} onClick={() => startTransition(() => refreshAccount(account.id))}><RefreshCw />Renew</Button>}
                {canReconnect && <Button asChild size="sm" variant={state.usable ? "outline" : "default"}><a href={connectHref(account.platform, account.socialmedia_user_id!)}>Log in again</a></Button>}
                {account.provider_account_url && (
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild><Button size="icon-sm" variant="ghost" aria-label={`More for ${account.account_name}`}><Ellipsis /></Button></DropdownMenuTrigger>
                    <DropdownMenuContent align="end"><DropdownMenuItem asChild><a href={account.provider_account_url} target="_blank" rel="noreferrer"><ExternalLink />Open on {platformName(account.platform)}</a></DropdownMenuItem></DropdownMenuContent>
                  </DropdownMenu>
                )}
                <ConfirmDialog
                  trigger={<Button size="icon-sm" variant="ghost" disabled={pending} aria-label={`Disconnect ${account.account_name}`} title="Disconnect"><Unplug /></Button>}
                  title={`Disconnect ${account.account_name}?`}
                  description={`OmniSocial deletes this login and its analytics. Posts still waiting for ${platformName(account.platform)} will not go there. Anything already published stays online.`}
                  confirmLabel="Disconnect"
                  destructive
                  onConfirm={() => startTransition(() => disconnectAccount(account.id))}
                />
              </div>
            </li>
          );
        })}
      </ul>
      {linkedin && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t bg-muted/50 px-5 py-3">
          <p className="text-sm text-muted-foreground">Manage a LinkedIn Company Page? Add it as its own channel.</p>
          <Button asChild size="sm" variant="outline"><a href={`/api/social/linkedin/organizations?user=${encodeURIComponent(linkedin.socialmedia_user_id!)}`}>Find my pages</a></Button>
        </div>
      )}
    </Card>
  );
}
