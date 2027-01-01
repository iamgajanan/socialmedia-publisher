import { redirect } from "next/navigation";

import { PageHeader } from "@/components/common/page-header";
import { AiContentStudio } from "@/components/ai-content/ai-content-studio";
import { createClient } from "@/lib/supabase/server";

export const instant = false;
export const metadata = { title: "Writing assistant | OmniSocial" };

export default async function AiContentPage() {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims?.sub) redirect("/auth/login");
  return <div className="space-y-6"><PageHeader title="Writing assistant" description="Give it one message and it drafts a version for each channel, within the length each one allows" /><AiContentStudio /></div>;
}
