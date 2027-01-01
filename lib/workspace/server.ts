import { redirect } from "next/navigation";

import { createClient } from "@/lib/supabase/server";
import { getActiveMembership } from "@/lib/workspace/membership";
import { isMissingWorkspaceBrandingColumn, normalizeWorkspaceBranding } from "@/lib/workspace/branding-core";

export type WorkspaceRole = "owner" | "admin" | "member" | "viewer";
export type WorkspacePlan = {
  id: string;
  code: "free" | "starter" | "pro" | "premium";
  name: string;
  monthly_price_inr: number;
  monthly_price_usd: number;
  max_team_members: number;
  max_users: number;
  max_social_accounts: number;
  monthly_post_limit: number;
  unlimited_publishing: boolean;
};

export async function getCurrentWorkspace() {
  const supabase = await createClient();
  const { data: claims, error: claimsError } = await supabase.auth.getClaims();
  if (claimsError || !claims?.claims?.sub) redirect("/auth/login");

  const profileId = String(claims.claims.sub);
  const { data: profile, error: profileError } = await supabase
    .from("socialmedia_profiles")
    .select("workspace_id, display_name")
    .eq("id", profileId)
    .maybeSingle();
  if (profileError) throw new Error(profileError.message);
  // Moves someone who left a team back to their own workspace.
  const active = await getActiveMembership(profileId);
  if (active && profile) profile.workspace_id = active.workspaceId;
  if (!profile?.workspace_id) throw new Error("Your workspace has not been initialized yet.");

  const { data: membership, error: membershipError } = await supabase
    .from("socialmedia_workspace_members")
    .select("id, role, status")
    .eq("workspace_id", profile.workspace_id)
    .eq("profile_id", profileId)
    .eq("status", "active")
    .maybeSingle();
  if (membershipError) throw new Error(membershipError.message);
  if (!membership) throw new Error("You are not an active member of this workspace.");

  // Keep the core workspace read compatible with production databases while the Phase 32 schema migration is being rolled out.
  const { data: workspace, error: workspaceError } = await supabase
    .from("socialmedia_workspaces")
    .select("id, name, timezone, owner_profile_id, plan_id, subscription_status, stripe_customer_id, stripe_subscription_id, stripe_price_id, stripe_billing_currency, stripe_current_period_end")
    .eq("id", profile.workspace_id)
    .single();
  if (workspaceError) throw new Error(workspaceError.message);

  // Read white-label fields separately so the app remains usable while older
  // production databases are still missing the additive Phase 32 branding columns.
  const { data: branding, error: brandingError } = await supabase
    .from("socialmedia_workspaces")
    .select("slug, logo_url, primary_color, accent_color, custom_domain")
    .eq("id", profile.workspace_id)
    .maybeSingle();

  if (brandingError && !isMissingWorkspaceBrandingColumn(brandingError)) {
    throw new Error(brandingError.message);
  }

  const workspaceWithBranding = {
    ...workspace,
    ...normalizeWorkspaceBranding(brandingError ? null : branding),
  };

  const { data: plan, error: planError } = await supabase
    .from("socialmedia_plans")
    .select("id, code, name, monthly_price_inr, monthly_price_usd, max_team_members, max_users, max_social_accounts, monthly_post_limit, unlimited_publishing")
    .eq("id", workspace.plan_id)
    .single();
  if (planError) throw new Error(planError.message);

  return {
    supabase,
    profileId,
    profileName: profile.display_name ?? "",
    workspace: workspaceWithBranding,
    plan: plan as WorkspacePlan,
    membership: membership as { id: string; role: WorkspaceRole; status: string },
  };
}

export async function requireWorkspaceAdmin() {
  const context = await getCurrentWorkspace();
  if (context.workspace.owner_profile_id !== context.profileId) redirect("/settings");
  return context;
}
