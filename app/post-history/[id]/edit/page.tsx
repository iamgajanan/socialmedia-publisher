import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";

import { PostComposer } from "@/components/create-post/post-composer";
import { PageHeader } from "@/components/common/page-header";
import { Button } from "@/components/ui/button";
import { getLoginState } from "@/lib/social/token-lifecycle";
import { loadBestTimes } from "@/lib/analytics/load-best-time";
import { normalizeTimeZone } from "@/lib/scheduling/timezone";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export const instant = false;
export const maxDuration = 300;

export default async function EditPostPage({ params }: { params: Promise<{ id: string }> }) {
 const { id } = await params;
 const supabase=await createClient();
 const {data:claims,error:claimsError}=await supabase.auth.getClaims();
 if(claimsError||!claims?.claims?.sub) redirect("/auth/login");
 const userId=String(claims.claims.sub);
 const [{data:post},{data:accounts},{data:profile},{data:links}]=await Promise.all([
   supabase.from("socialmedia_posts").select("id,content,status,scheduled_at,media_urls,socialmedia_user_id").eq("id",id).eq("profile_id",userId).maybeSingle(),
   supabase.from("socialmedia_social_accounts").select("id,platform,account_name,username,avatar_url,token_expires_at,socialmedia_user_id").eq("profile_id",userId).eq("status","connected").order("created_at",{ascending:false}),
   supabase.from("socialmedia_profiles").select("timezone").eq("id",userId).maybeSingle(),
   supabase.from("socialmedia_post_platforms").select("social_account_id,status,needs_check,content_override").eq("post_id",id),
 ]);
 if(!post||post.status==="published"||post.status==="publishing") redirect(`/post-history/${id}`);
 const sentIds=new Set((links??[]).filter(x=>x.status==="published"||x.needs_check).map(x=>x.social_account_id));
 const accountIds=(links??[]).filter(x=>!sentIds.has(x.social_account_id)).map(x=>x.social_account_id).filter((x):x is string=>Boolean(x));
 // A post belongs to one publishing user, so only that user's accounts can be its destinations.
 const linkedUsers=[...new Set((accounts??[]).filter(a=>accountIds.includes(a.id)||sentIds.has(a.id)).map(a=>a.socialmedia_user_id))];
 const postUser=post.socialmedia_user_id??(linkedUsers.length===1?linkedUsers[0]:null);
 const editableAccounts=(accounts??[]).filter(a=>!sentIds.has(a.id)&&(!postUser||a.socialmedia_user_id===postUser)&&getLoginState(a.platform,a.token_expires_at)!=="expired");
 const platformById=new Map((accounts??[]).map(a=>[a.id,a.platform]));
 const channelTexts=Object.fromEntries((links??[]).filter(x=>x.content_override&&!sentIds.has(x.social_account_id)&&platformById.has(x.social_account_id)).map(x=>[platformById.get(x.social_account_id) as string,String(x.content_override)]));
 const bestTimes=await loadBestTimes(supabase,userId,normalizeTimeZone(profile?.timezone));
 const mediaPaths=Array.isArray(post.media_urls)?post.media_urls.filter((x):x is string=>typeof x==="string"):[];
 // This post was fetched with profile_id=userId. Only inspect objects under the same
 // user prefix, using the admin client because signed uploads are created server-side
 // and may not have an owner_id visible to the authenticated Storage SELECT policy.
 const ownedPaths=mediaPaths.filter((path)=>path.startsWith(`${userId}/`)&&!path.includes(".."));
 const admin=createAdminClient();
 const {data:storedMedia,error:storageError}=ownedPaths.length
   ? await admin.storage.from("social-media-assets").list(userId,{limit:1000,sortBy:{column:"created_at",order:"desc"}})
   : {data:[],error:null};
 const storageListing=storageError?[]:(storedMedia??[]);
 const media=mediaPaths.map((path)=>{
   const isOwned=ownedPaths.includes(path);
   const storageName=isOwned?path.slice(userId.length+1):"";
   const file=storageListing.find((item)=>item.name===storageName);
   const available=Boolean(isOwned&&file?.name);
   return {path,name:file?.name?.replace(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}-/i,"")??(storageName||path.split("/").pop()||path),size:Number(file?.metadata?.size??0),type:String(file?.metadata?.mimetype??""),available};
 });
 return (
  <div className="space-y-6">
   <Button asChild variant="ghost" size="sm" className="-ml-2.5 text-muted-foreground"><Link href={`/post-history/${id}`}><ArrowLeft/>Post</Link></Button>
   <PageHeader title="Edit post" description={sentIds.size?"Channels that already have this post are left out, so nothing is sent twice.":undefined}/>
   <PostComposer bestTimes={bestTimes} accounts={editableAccounts} timezone={profile?.timezone??"Asia/Kolkata"} initialPost={{id:post.id,content:post.content,channelTexts,accountIds,mediaPaths,media,mode:post.status==="scheduled"?"schedule":"draft",scheduledAt:post.scheduled_at}}/>
  </div>
 );
}
