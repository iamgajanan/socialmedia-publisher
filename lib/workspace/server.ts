import { cache } from "react";
import { redirect } from "next/navigation";

import { getSession } from "@/lib/supabase/session";
import { loadMemberships } from "@/lib/workspace/membership";
import { normalizeWorkspaceBranding } from "@/lib/workspace/branding-core";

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

export const getCurrentWorkspace = cache(async () => {
  const { supabase, userId, email } = await getSession();
  if (!userId) redirect("/auth/login");
  const { profile, memberships, active } = await loadMemberships(userId);
  if (!profile || !active) throw new Error("Your workspace has not been initialized yet.");
  const { socialmedia_plans: plan, slug, logo_url, primary_color, accent_color, custom_domain, ...workspace } = active.socialmedia_workspaces;

  return {
    supabase,
    profileId: userId,
    email,
    profileName: profile.display_name ?? "",
    avatarUrl: profile.avatar_url,
    workspace: { ...workspace, ...normalizeWorkspaceBranding({ slug, logo_url, primary_color, accent_color, custom_domain }) },
    workspaces: memberships.map((row) => ({ id: row.workspace_id, name: row.socialmedia_workspaces.name, role: row.role as string })),
    plan: plan as WorkspacePlan,
    membership: { id: active.id, role: active.role as WorkspaceRole, status: active.status },
  };
});

export async function requireWorkspaceAdmin() {
  const context = await getCurrentWorkspace();
  if (context.workspace.owner_profile_id !== context.profileId) redirect("/settings");
  return context;
}
