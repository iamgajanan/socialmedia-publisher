import { redirect } from "next/navigation";

import { PageHeader } from "@/components/common/page-header";
import { BrandingForm } from "@/components/settings/branding-form";
import { getCurrentWorkspace } from "@/lib/workspace/server";

export const instant = false;

export default async function BrandingPage() {
  const context = await getCurrentWorkspace();
  if (context.membership.role !== "owner" && context.membership.role !== "admin") redirect("/settings");

  return (
    <div className="space-y-6">
      <PageHeader title="Branding" description="The name, logo and colour at the top of the sidebar" />
      <BrandingForm values={{
        name: context.workspace.name,
        logoUrl: context.workspace.logo_url,
        primaryColor: context.workspace.primary_color,
        accentColor: context.workspace.accent_color,
        customDomain: context.workspace.custom_domain,
      }} />
    </div>
  );
}
