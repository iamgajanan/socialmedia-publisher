import { Suspense } from "react";
import Link from "next/link";
import { Link2 } from "lucide-react";
import { redirect } from "next/navigation";

import { EmptyState } from "@/components/common/empty-state";
import { PageHeader } from "@/components/common/page-header";
import { UserSwitcher } from "@/components/common/user-switcher";
import { PostComposer } from "@/components/create-post/post-composer";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { isPlatformAvailable } from "@/lib/social/availability";
import { platformName } from "@/lib/social/platforms";
import { loadBestTimes } from "@/lib/analytics/load-best-time";
import { createClient } from "@/lib/supabase/server";
import { getLoginState } from "@/lib/social/token-lifecycle";
import { connectHref } from "@/lib/social/youtube-connect";

// "Publish now" keeps working after the page has answered; videos need the time.
export const maxDuration = 300;

type CreatePostPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default function CreatePostPage({ searchParams }: CreatePostPageProps) {
  return (
    <Suspense
      fallback={
        <div className="space-y-6" role="status" aria-label="Loading"><Skeleton className="h-9 w-40" /><Skeleton className="h-96 w-full rounded-xl" /></div>
      }
    >
      <CreatePostContent searchParams={searchParams} />
    </Suspense>
  );
}

async function CreatePostContent({ searchParams }: CreatePostPageProps) {
  const params = await searchParams;
  const requestedUser = typeof params.user === "string" ? params.user : null;

  const supabase = await createClient();
  const { data: claims, error: claimsError } = await supabase.auth.getClaims();
  if (claimsError || !claims?.claims?.sub) redirect("/auth/login");
  const profileId = String(claims.claims.sub);

  const { data: profile } = await supabase.from("socialmedia_profiles").select("timezone, workspace_id").eq("id", profileId).maybeSingle();
  if (!profile?.workspace_id) redirect("/users");

  const { data: users, error: usersError } = await supabase
    .from("socialmedia_users")
    .select("id, name")
    .eq("workspace_id", profile.workspace_id)
    .order("created_at", { ascending: true });
  if (usersError) throw new Error(usersError.message);
  if (!users?.length) redirect("/users");

  const activeUser = users.find((user) => user.id === requestedUser) ?? users[0];
  const timezone = profile.timezone || "Asia/Kolkata";

  const [{ data: accounts }, { data: attentionAccounts }, bestTimes] = await Promise.all([
    supabase
      .from("socialmedia_social_accounts")
      .select("id, platform, account_name, username, avatar_url, status, token_expires_at")
      .eq("profile_id", profileId)
      .eq("socialmedia_user_id", activeUser.id)
      .eq("status", "connected")
      .order("created_at", { ascending: false }),
    supabase
      .from("socialmedia_social_accounts")
      .select("id, platform, account_name, username, avatar_url, status, token_expires_at")
      .eq("profile_id", profileId)
      .eq("socialmedia_user_id", activeUser.id)
      .neq("status", "connected")
      .order("created_at", { ascending: false }),
    loadBestTimes(supabase, profileId, timezone),
  ]);

  const isExpired = (account: { platform: string; token_expires_at: string | null }) => getLoginState(account.platform, account.token_expires_at) === "expired";
  const connectedAccounts = (accounts ?? []).filter((account) => !isExpired(account));
  const attention = [...(accounts ?? []).filter(isExpired), ...(attentionAccounts ?? [])];

  return (
    <div className="space-y-6">
      <PageHeader title="New post"><UserSwitcher users={users} activeId={activeUser.id} /></PageHeader>

      {connectedAccounts.length > 0 ? (
        <PostComposer key={activeUser.id} accounts={connectedAccounts} timezone={timezone} bestTimes={bestTimes} />
      ) : attention.length > 0 ? (
        <EmptyState icon={Link2} title={`Log in again for ${activeUser.name}`} description="The logins for these channels have run out, so posts cannot reach them">
          {attention.filter((account) => isPlatformAvailable(account.platform)).map((account, index) => <Button key={account.id} asChild variant={index === 0 ? "default" : "outline"}><a href={connectHref(account.platform, activeUser.id)}>Reconnect {platformName(account.platform)}</a></Button>)}
        </EmptyState>
      ) : (
        <EmptyState icon={Link2} title={`Connect a channel for ${activeUser.name}`} description="You need at least one place to send the post"><Button asChild><Link href={`/connect-accounts?user=${encodeURIComponent(activeUser.id)}`}>Connect a channel</Link></Button></EmptyState>
      )}
    </div>
  );
}
