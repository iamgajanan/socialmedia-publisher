import { Suspense } from "react";
import Link from "next/link";

import { continueWithInvite } from "@/app/team/actions";
import { AuthShell } from "@/components/auth/auth-shell";
import { JoinForm } from "@/components/team/join-form";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { hashInviteToken, isInviteToken } from "@/lib/workspace/invites";

export const metadata = { title: "Join a team | OmniSocial", robots: { index: false }, referrer: "no-referrer" as const };

export default function JoinPage({ params }: { params: Promise<{ token: string }> }) {
  return <Suspense fallback={<AuthShell title="Join a team"><Skeleton className="h-10 w-full" /></AuthShell>}><Join params={params} /></Suspense>;
}

async function Join({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const email = typeof claims?.claims?.email === "string" ? claims.claims.email : null;
  const { data: invite } = isInviteToken(token)
    ? await createAdminClient().from("socialmedia_team_invites").select("role, socialmedia_workspaces(name)").eq("token_hash", hashInviteToken(token)).is("accepted_at", null).gt("expires_at", new Date().toISOString()).maybeSingle()
    : { data: null };
  const workspace = Array.isArray(invite?.socialmedia_workspaces) ? invite.socialmedia_workspaces[0] : invite?.socialmedia_workspaces as { name: string } | undefined;

  if (!invite || !workspace) {
    return <AuthShell title="This invite does not work" description="It was already used, cancelled or is too old. Ask the person who sent it for a new one."><Button asChild variant="outline"><Link href="/">Go to OmniSocial</Link></Button></AuthShell>;
  }
  const can = invite.role === "viewer" ? "You can see its posts, calendar and numbers, and change nothing." : "You can write, schedule and publish its posts.";
  if (!claims?.claims?.sub) {
    return (
      <AuthShell title={`Join ${workspace.name}`} description={`${can} Log in or make an account first, and we bring you back here.`}>
        <form action={continueWithInvite} className="space-y-3">
          <input type="hidden" name="token" value={token} />
          <Button type="submit" name="to" value="sign-up" className="h-10 w-full">Create an account</Button>
          <Button type="submit" name="to" value="login" variant="outline" className="h-10 w-full">Log in</Button>
        </form>
      </AuthShell>
    );
  }
  return (
    <AuthShell title={`Join ${workspace.name}`} description={`${can} Your own workspace stays as it is, and you can switch between them.`}>
      <JoinForm token={token} />
      <p className="mt-4 text-sm text-muted-foreground">Logged in as {email ?? "your account"}. <Link href="/dashboard" className="underline underline-offset-4">Not now</Link></p>
    </AuthShell>
  );
}
