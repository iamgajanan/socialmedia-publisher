import { redirect } from "next/navigation";

import { PageHeader } from "@/components/common/page-header";
import { createClient } from "@/lib/supabase/server";
import { ApprovalQueue } from "@/components/ai-content/approval-queue";

export const instant = false;
export const metadata = { title: "Approvals | OmniSocial" };

export default async function ApprovalPage() {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims?.sub) redirect("/auth/login");
  return <div className="space-y-6"><PageHeader title="Approvals" description="Drafts from the writing assistant that wait for a yes" /><ApprovalQueue /></div>;
}
