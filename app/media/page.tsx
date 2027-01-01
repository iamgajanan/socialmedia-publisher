import { CircleAlert } from "lucide-react";
import { redirect } from "next/navigation";
import { EmptyState } from "@/components/common/empty-state";
import { PageHeader } from "@/components/common/page-header";
import { MediaLibrary } from "@/components/media/media-library";
import { loadPostMedia } from "@/lib/media/post-media";
import { findUnusedPaths } from "@/lib/media/unused";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
export const instant = false;
export const metadata = { title: "Media | OmniSocial" };
export default async function MediaPage() {
 const supabase=await createClient(); const {data:claims,error:claimsError}=await supabase.auth.getClaims(); if(claimsError||!claims?.claims?.sub) redirect("/auth/login");
 // Uploads through a signed link have no owner, so the signed-in client cannot list them.
 // The folder is the signed-in user's own id.
 const userId=String(claims.claims.sub); const {data:files,error}=await createAdminClient().storage.from("social-media-assets").list(userId,{limit:1000,sortBy:{column:"created_at",order:"desc"}});
 const initialFiles=(files??[]).filter(f=>f.id&&f.name).map(f=>({path:userId+"/"+f.name,name:f.name,size:f.metadata?.size??0,type:f.metadata?.mimetype??"application/octet-stream",createdAt:f.created_at??null,updatedAt:f.updated_at??null}));
 const postMedia=error?null:await loadPostMedia(supabase,userId).catch(()=>null);
 const unusedPaths=postMedia?findUnusedPaths(initialFiles,postMedia):[];
 return (
  <div className="space-y-6">
   <PageHeader title="Media" description="Every file you have added to a post. Only you can see them until you publish."/>
   {error?<EmptyState icon={CircleAlert} title="Your media could not be loaded" description="Refresh the page to try again"/>:<MediaLibrary initialFiles={initialFiles} unusedPaths={unusedPaths}/>}
  </div>
 );
}
