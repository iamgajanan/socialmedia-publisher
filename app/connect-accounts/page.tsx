import { ArrowUpRight, Plus } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";

import { PageHeader } from "@/components/common/page-header";
import { PlatformTile } from "@/components/common/platform-icon";
import { UserSwitcher } from "@/components/common/user-switcher";
import { AccountsManager, type AccountRow } from "@/components/connect-accounts/accounts-manager";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { ToastMessage } from "@/components/ui/toast-provider";
import { getProviderConfig } from "@/lib/social/oauth";
import { platformName } from "@/lib/social/platforms";
import { getLoginState } from "@/lib/social/token-lifecycle";
import { connectHref } from "@/lib/social/youtube-connect";
import { getCurrentWorkspace } from "@/lib/workspace/server";

export const instant = false;
export const metadata = { title: "Accounts | OmniSocial" };

const channels = [
  ["facebook", "Pages you manage"],
  ["instagram", "Professional accounts"],
  ["threads", "Personal and brand profiles"],
  ["linkedin", "Your profile and Company Pages"],
  ["youtube", "Videos and Shorts"],
] as const;

const errors: Record<string, string> = { state: "The OAuth security check failed. Please start the connection again.", denied: "The provider authorization was cancelled or denied.", token: "The provider did not return a usable access token.", profile: "The provider account profile could not be loaded.", youtube_channel: "This Google account has no YouTube channel. Create one on YouTube, then connect again.", save: "The account could not be saved securely.", already_connected: "This social account is already connected to another publishing user in this workspace. Choose a different provider account or switch to the publishing user that owns it.", disconnect: "The account could not be disconnected.", refresh: "The token could not be refreshed. Reconnect the account if the provider grant has expired.", unsupported: "That social platform is not supported.", setup: "This provider is not configured on the server yet or its API access is not enabled.", account_limit: "Your plan has reached its connected social-account limit.", workspace: "The workspace could not be loaded.", user_required: "Select a publishing user before connecting an account." };
export default async function ConnectAccountsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams; const error = typeof params.error === "string" ? params.error : null; const platform = typeof params.platform === "string" ? params.platform : null; const connected = params.connected === "1"; const disconnected = params.disconnected === "1"; const requestedUser = typeof params.user === "string" ? params.user : null; const context = await getCurrentWorkspace();
  const { data: users, error: usersError } = await context.supabase.from("socialmedia_users").select("id, name").eq("workspace_id", context.workspace.id).order("created_at", { ascending: true });
  if (usersError) throw new Error(usersError.message); if (!users?.length) redirect("/users"); const activeUserId = users.some((user) => user.id === requestedUser) ? requestedUser! : users[0].id; const activeUser = users.find((user) => user.id === activeUserId) ?? users[0];
  const { data } = await context.supabase.from("socialmedia_social_accounts").select("id, platform, account_name, username, avatar_url, status, token_expires_at, provider_account_url, socialmedia_user_id").eq("profile_id", context.profileId).eq("socialmedia_user_id", activeUserId).order("created_at", { ascending: false }); const accounts = (data ?? []) as AccountRow[]; const isUsable = (account: AccountRow) => account.status === "connected" && getLoginState(account.platform, account.token_expires_at) !== "expired"; const connectedCount = accounts.filter(isUsable).length;
  const usedPlatforms = new Set(accounts.map((account) => account.platform));
  const open = channels.filter(([id]) => !usedPlatforms.has(id));

  return (
    <div className="space-y-6">
      {connected && <ToastMessage title="Channel connected" message={`${platform ? platformName(platform) : "The account"} is ready for ${activeUser.name}.`} variant="success" />}
      {disconnected && <ToastMessage title="Channel disconnected" message={params.access === "kept" ? "The account was removed from OmniSocial, but Google did not confirm that access was cancelled. Remove OmniSocial in your Google Account security settings." : "Its past posts stay in your history."} variant={params.access === "kept" ? "error" : "success"} />}
      {error && <ToastMessage title={error === "already_connected" ? "Already connected" : "Not connected"} message={`${errors[error] ?? "Something went wrong."}${platform ? ` Channel: ${platformName(platform)}.` : ""}`} variant="error" />}

      <PageHeader title="Accounts" description={`${connectedCount} ready to post as ${activeUser.name}. Your ${context.plan.name} plan allows ${context.plan.max_social_accounts} in the workspace.`}><UserSwitcher users={users} activeId={activeUserId} /></PageHeader>

      {accounts.length > 0 && <AccountsManager accounts={accounts} />}

      {open.length > 0 && (
        <Card className="gap-0 py-0">
          <CardHeader className="flex min-h-14 items-center justify-between gap-3 border-b py-2 *:data-[slot=card-action]:self-center [.border-b]:pb-2"><CardTitle>Add a channel for {activeUser.name}</CardTitle></CardHeader>
          <ul className="divide-y">
            {open.map(([id, description]) => (
              <li key={id} className="flex items-center gap-3 px-5 py-3">
                <PlatformTile platform={id} />
                <span className="min-w-0 flex-1"><span className="block text-sm font-medium">{platformName(id)}</span><span className="block text-sm text-muted-foreground">{description}</span></span>
                {getProviderConfig(id) ? <Button asChild size="sm"><a href={connectHref(id, activeUserId)} aria-label={`Connect ${platformName(id)}`}><Plus />Connect</a></Button> : <span className="max-w-40 text-right text-xs text-muted-foreground">This copy of the site has no {platformName(id)} keys</span>}
              </li>
            ))}
          </ul>
        </Card>
      )}

      <p className="text-sm text-muted-foreground">Posting for someone else? <Link href="/users" className="inline-flex items-center gap-1 text-foreground underline underline-offset-4">Add a publishing user<ArrowUpRight className="size-3.5" /></Link></p>
    </div>
  );
}
