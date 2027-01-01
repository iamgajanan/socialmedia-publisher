import Link from "next/link";

import { PageHeader } from "@/components/common/page-header";
import { PlatformIcon } from "@/components/common/platform-icon";
import { CreateUserForm } from "@/components/users/create-user-form";
import { UserRowActions } from "@/components/users/user-row-actions";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { isPlatformAvailable } from "@/lib/social/availability";
import { platformName } from "@/lib/social/platforms";
import { requireWorkspaceAdmin } from "@/lib/workspace/server";
import { createPublishingUser, deletePublishingUser, renamePublishingUser } from "./actions";

export const instant = false;
export const metadata = { title: "Publishing users | OmniSocial" };

export default async function UsersPage() {
  const context = await requireWorkspaceAdmin();
  const [{ data: users, error }, { data: accounts }] = await Promise.all([
    context.supabase.from("socialmedia_users").select("id, name, created_at").eq("workspace_id", context.workspace.id).order("created_at", { ascending: true }),
    context.supabase.from("socialmedia_social_accounts").select("id, platform, socialmedia_user_id").eq("profile_id", context.profileId),
  ]);
  if (error) throw new Error(error.message);
  const count = users?.length ?? 0;
  const limit = context.plan.max_users;

  return (
    <div className="space-y-6">
      <PageHeader title="Publishing users" description="A publishing user is a person, brand or client you post as. Each one has its own channels, and you manage them all from this login." />
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <Card className="order-2 gap-0 overflow-hidden py-0 xl:order-1">
          {count ? (
            <ul className="divide-y">
              {users!.map((user) => {
                const platforms = [...new Set((accounts ?? []).filter((account) => account.socialmedia_user_id === user.id && isPlatformAvailable(account.platform)).map((account) => account.platform))];
                return (
                  <li key={user.id} className="flex items-center gap-3 px-4 py-3.5 sm:px-5">
                    <Avatar className="size-10"><AvatarFallback className="text-xs">{user.name.slice(0, 2).toUpperCase()}</AvatarFallback></Avatar>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{user.name}</p>
                      {platforms.length ? <ul className="mt-1 flex gap-2 text-muted-foreground">{platforms.map((platform) => <li key={platform} title={platformName(platform)}><PlatformIcon platform={platform} className="size-3.5" /><span className="sr-only">{platformName(platform)}</span></li>)}</ul> : <p className="text-sm text-muted-foreground">No channels yet</p>}
                    </div>
                    <Button asChild size="sm" variant="outline"><Link href={`/connect-accounts?user=${encodeURIComponent(user.id)}`}>{platforms.length ? "Channels" : "Connect"}</Link></Button>
                    <UserRowActions user={{ id: user.id, name: user.name }} channelCount={(accounts ?? []).filter((account) => account.socialmedia_user_id === user.id).length} canDelete={count > 1} rename={renamePublishingUser} remove={deletePublishingUser} />
                  </li>
                );
              })}
            </ul>
          ) : <p className="p-8 text-center text-sm text-muted-foreground">Add your first publishing user to start connecting channels</p>}
        </Card>

        <Card className="order-1 xl:order-2">
          <CardHeader><CardTitle>Add a publishing user</CardTitle></CardHeader>
          <CardContent className="space-y-5">
            <CreateUserForm action={createPublishingUser} />
            <div className="border-t pt-4">
              <p className="flex justify-between gap-3 text-sm"><span className="text-muted-foreground">Used on {context.plan.name}</span><span className="tabular-nums">{count} of {limit}</span></p>
              <Progress value={Math.min(100, (count / Math.max(1, limit)) * 100)} aria-label="Publishing users used" className="mt-2 h-1.5" />
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
