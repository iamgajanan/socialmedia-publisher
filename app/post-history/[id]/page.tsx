import Link from "next/link";
import { ArrowLeft, ExternalLink } from "lucide-react";
import { notFound, redirect } from "next/navigation";

import { PostStatus } from "@/components/common/delivery";
import { PageHeader } from "@/components/common/page-header";
import { PlatformTile } from "@/components/common/platform-icon";
import { MediaStrip } from "@/components/media/media-strip";
import { DeliveryCheck } from "@/components/post-history/delivery-check";
import { PostActions } from "@/components/post-history/post-actions";
import { PublishingRefresh } from "@/components/post-history/publishing-refresh";
import { RescheduleForm } from "@/components/schedule/reschedule-form";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDateTime } from "@/lib/scheduling/format-date-time";
import { formatHandle } from "@/lib/social/handle";
import { platformName } from "@/lib/social/platforms";
import { createClient } from "@/lib/supabase/server";

export const instant = false;
export const metadata = { title: "Post | OmniSocial" };

export default async function PostDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: claims, error: claimsError } = await supabase.auth.getClaims();
  if (claimsError || !claims?.claims?.sub) redirect("/auth/login");
  const userId = String(claims.claims.sub);
  const { data: post } = await supabase.from("socialmedia_posts").select("id,content,status,scheduled_at,published_at,created_at,updated_at,media_urls").eq("id",id).eq("profile_id",userId).maybeSingle();
  if (!post) notFound();
  const { data: links } = await supabase.from("socialmedia_post_platforms").select("id,status,platform_post_id,error_message,scheduled_at,published_at,social_account_id,retry_count,max_retries,next_retry_at,last_attempt_at,idempotency_key,needs_check,content_override,platform,account_platform,account_label").eq("post_id",id).order("created_at");
  const accountIds=(links??[]).map((x)=>x.social_account_id).filter((x):x is string=>Boolean(x));
  const { data: accounts } = accountIds.length ? await supabase.from("socialmedia_social_accounts").select("id,platform,account_name,username,provider_account_url").in("id",accountIds).eq("profile_id",userId) : {data:[]};
  const accountMap=new Map((accounts??[]).map((a)=>[a.id,a]));
  const timezone=(await supabase.from("socialmedia_profiles").select("timezone").eq("id",userId).maybeSingle()).data?.timezone ?? "Asia/Kolkata";
  const isPublishing=post.status==="publishing"||(post.status==="scheduled"&&Boolean(post.scheduled_at)&&new Date(post.scheduled_at).getTime()<=Date.now());
  const destinations = links ?? [];
  const times = [
    ["Created", post.created_at],
    ["Scheduled", post.scheduled_at],
    ["Published", post.published_at],
  ].filter((row): row is [string, string] => Boolean(row[1]));

  return (
    <div className="space-y-6">
      <Button asChild variant="ghost" size="sm" className="-ml-2.5 text-muted-foreground"><Link href="/post-history"><ArrowLeft />Posts</Link></Button>
      <PageHeader title="Post" description={<PostStatus status={post.status} />}><PostActions postId={id} status={post.status} destinations={destinations.length} leaveOnDelete /></PageHeader>
      {isPublishing && <PublishingRefresh />}

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_24rem]">
        <Card>
          <CardContent>
            <p className="max-w-prose text-[0.9375rem] leading-7 break-words whitespace-pre-wrap">{post.content}</p>
            {Array.isArray(post.media_urls) && post.media_urls.length > 0 && <MediaStrip paths={post.media_urls.filter((path: unknown): path is string => typeof path === "string")} className="mt-5" />}
          </CardContent>
        </Card>

        <div className="space-y-6">
          <Card className="gap-0 py-0">
            <CardHeader className="flex min-h-14 items-center justify-between gap-3 border-b py-2 *:data-[slot=card-action]:self-center [.border-b]:pb-2"><CardTitle>Delivery</CardTitle></CardHeader>
            <ul className="divide-y">
              {destinations.map((link) => {
                const account = accountMap.get(link.social_account_id);
                const platform = account?.platform ?? link.platform ?? link.account_platform;
                return (
                  <li key={link.id} className="flex gap-3 px-5 py-4">
                    <PlatformTile platform={platform} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0"><p className="truncate text-sm font-medium">{account?.account_name ?? link.account_label ?? "Disconnected account"}</p><p className="truncate text-xs text-muted-foreground">{platformName(platform)}{account?.username ? `, ${formatHandle(account.username)}` : ""}</p></div>
                        <PostStatus status={link.needs_check ? "unconfirmed" : link.status} className="text-xs" />
                      </div>
                      {link.content_override && <details className="mt-2 text-sm"><summary className="cursor-pointer text-xs text-muted-foreground">Own text for this channel</summary><p className="mt-1.5 leading-6 break-words whitespace-pre-wrap">{link.content_override}</p></details>}
                      {link.error_message && link.status !== "published" && <p className="mt-2 text-sm leading-5 break-words text-destructive">{link.error_message}</p>}
                      {link.needs_check && !link.next_retry_at && <DeliveryCheck postId={id} deliveryId={link.id} channel={account?.account_name ?? platformName(platform)} />}
                      {link.needs_check && link.next_retry_at && <p className="mt-1.5 text-xs text-muted-foreground tabular-nums">Looking on the channel {formatDateTime(link.next_retry_at, timezone)}</p>}
                      {link.next_retry_at && !link.needs_check && <p className="mt-1.5 text-xs text-muted-foreground tabular-nums">Trying again {formatDateTime(link.next_retry_at, timezone)}, attempt {Number(link.retry_count) + 1} of {link.max_retries}</p>}
                      {link.status === "published" && link.published_at && <p className="mt-1.5 text-xs text-muted-foreground tabular-nums">{formatDateTime(link.published_at, timezone)}</p>}
                      {link.status === "published" && platform === "youtube" && link.platform_post_id && <a href={`https://www.youtube.com/watch?v=${encodeURIComponent(link.platform_post_id)}`} target="_blank" rel="noreferrer" className="mt-1.5 inline-flex items-center gap-1 text-xs underline underline-offset-4">Open on YouTube<ExternalLink className="size-3" /></a>}
                    </div>
                  </li>
                );
              })}
              {!destinations.length && <li className="px-5 py-4 text-sm text-muted-foreground">The accounts for this post are no longer connected</li>}
            </ul>
          </Card>

          <Card className="gap-4">
            <CardHeader><CardTitle>Times</CardTitle></CardHeader>
            <CardContent>
              <dl className="space-y-2 text-sm">{times.map(([label, value]) => <div key={label} className="flex justify-between gap-4"><dt className="text-muted-foreground">{label}</dt><dd className="tabular-nums">{formatDateTime(value, timezone)}</dd></div>)}</dl>
              {post.status === "scheduled" && post.scheduled_at && <div className="mt-5 border-t pt-5"><RescheduleForm postId={post.id} scheduledAt={post.scheduled_at} timezone={timezone} /></div>}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
