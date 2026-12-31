import Link from "next/link";
import { redirect } from "next/navigation";
import { ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getProviderConfig } from "@/lib/social/oauth";
import { GOOGLE_APP_VERIFIED, GOOGLE_WARNING_APP_NAME } from "@/lib/social/youtube-connect";
import { getCurrentWorkspace } from "@/lib/workspace/server";

export const instant = false;
export const metadata = { title: "Connect YouTube | OmniSocial" };

export default async function ConnectYoutubePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const requestedUser = typeof params.user === "string" ? params.user : "";
  const context = await getCurrentWorkspace();
  const { data: users, error } = await context.supabase.from("socialmedia_users").select("id, name").eq("workspace_id", context.workspace.id);
  if (error) throw new Error(error.message);
  const user = users?.find((item) => item.id === requestedUser);
  if (!user) redirect("/connect-accounts?error=user_required");

  const back = `/connect-accounts?user=${encodeURIComponent(user.id)}`;
  const start = `/api/social/oauth/start/youtube?user=${encodeURIComponent(user.id)}`;
  if (!getProviderConfig("youtube")) redirect(`${back}&error=setup&platform=youtube`);
  if (GOOGLE_APP_VERIFIED) redirect(start);

  return (
    <div className="mx-auto max-w-2xl">
      <Card className="shadow-sm">
        <CardHeader>
          <CardTitle className="text-2xl">Before you connect YouTube</CardTitle>
          <CardDescription className="leading-6">Google has not verified OmniSocial yet, so it shows a warning page. Continue only if you trust OmniSocial with this YouTube channel.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <ol className="list-decimal space-y-3 pl-5 text-sm leading-6">
            <li>Choose the Google account that owns your YouTube channel. The account must already have a channel.</li>
            <li>On the page <strong>Google hasn&apos;t verified this app</strong>, select the small link <strong>Go to {GOOGLE_WARNING_APP_NAME} (unsafe)</strong>. If you don&apos;t see it, select <strong>Advanced</strong> first.</li>
            <li>Allow the YouTube permissions, then select <strong>Continue</strong>.</li>
          </ol>
          <p className="rounded-xl border bg-muted/40 p-4 text-sm leading-6">The large <strong>Back to safety</strong> button cancels the connection. You can use it if you change your mind.</p>
          <p className="text-sm leading-6 text-muted-foreground">OmniSocial uses this access to upload videos you choose to publish and to read your channel details and statistics. See our <Link href="/privacy" className="underline underline-offset-4">Privacy Policy</Link>.</p>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Button asChild><a href={start}><ExternalLink />Continue to Google</a></Button>
            <Button asChild variant="outline"><Link href={back}>Cancel</Link></Button>
          </div>
          <p className="text-xs text-muted-foreground">Connecting for {user.name}</p>
        </CardContent>
      </Card>
    </div>
  );
}
