import "server-only";

import { cache } from "react";

import { createAdminClient } from "@/lib/supabase/admin";

type Role = "owner" | "admin" | "member" | "viewer";
type PlanRow = { id: string; code: string; name: string; monthly_price_inr: number; monthly_price_usd: number; max_team_members: number; max_users: number; max_social_accounts: number; monthly_post_limit: number; unlimited_publishing: boolean };
type WorkspaceRow = { id: string; name: string; timezone: string | null; owner_profile_id: string; plan_id: string; subscription_status: string; stripe_customer_id: string | null; stripe_subscription_id: string | null; stripe_price_id: string | null; stripe_billing_currency: string | null; stripe_current_period_end: string | null; slug: string | null; logo_url: string | null; primary_color: string | null; accent_color: string | null; custom_domain: string | null; socialmedia_plans: PlanRow };
type MembershipRow = { id: string; workspace_id: string; role: Role; status: string; socialmedia_workspaces: WorkspaceRow };
type ProfileRow = { workspace_id: string | null; display_name: string | null; avatar_url: string | null; timezone: string | null };

export type ActiveMembership = { workspaceId: string; ownerId: string; role: Role };

const WORKSPACE = "id, name, timezone, owner_profile_id, plan_id, subscription_status, stripe_customer_id, stripe_subscription_id, stripe_price_id, stripe_billing_currency, stripe_current_period_end, slug, logo_url, primary_color, accent_color, custom_domain";
const PLAN = "id, code, name, monthly_price_inr, monthly_price_usd, max_team_members, max_users, max_social_accounts, monthly_post_limit, unlimited_publishing";

/**
 * Everything a page needs to know about the person and their workspace, in one trip to the
 * database. Uses the server key, so `userId` must come from a verified session.
 */
export const loadMemberships = cache(async (userId: string) => {
  const admin = createAdminClient();
  const [profileResult, membershipResult] = await Promise.all([
    admin.from("socialmedia_profiles").select("workspace_id, display_name, avatar_url, timezone").eq("id", userId).maybeSingle(),
    admin.from("socialmedia_workspace_members").select(`id, workspace_id, role, status, socialmedia_workspaces!inner(${WORKSPACE}, socialmedia_plans!inner(${PLAN}))`).eq("profile_id", userId).eq("status", "active"),
  ]);
  if (profileResult.error || membershipResult.error) throw new Error("Your workspace could not be loaded.");
  const profile = profileResult.data as ProfileRow | null;
  const memberships = (membershipResult.data ?? []) as unknown as MembershipRow[];

  // Someone who was removed from a team goes back to their own workspace instead of being locked out.
  const current = memberships.find((row) => row.workspace_id === profile?.workspace_id);
  const active = current ?? memberships.find((row) => row.role === "owner") ?? null;
  if (active && !current) await admin.from("socialmedia_profiles").update({ workspace_id: active.workspace_id }).eq("id", userId);
  return { profile, memberships, active };
});

export async function getActiveMembership(userId: string): Promise<ActiveMembership | null> {
  const { active } = await loadMemberships(userId);
  return active && { workspaceId: active.workspace_id, ownerId: active.socialmedia_workspaces.owner_profile_id, role: active.role };
}

export async function isWorkspaceOwner(userId: string) {
  return (await getActiveMembership(userId))?.ownerId === userId;
}
