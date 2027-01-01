import "server-only";

import { cache } from "react";

import { createAdminClient } from "@/lib/supabase/admin";

export type ActiveMembership = { workspaceId: string; ownerId: string; role: "owner" | "admin" | "member" | "viewer" };

/**
 * The workspace this person is working in. Someone who was removed from a team goes back to
 * their own workspace instead of being locked out.
 */
export const getActiveMembership = cache(async (userId: string): Promise<ActiveMembership | null> => {
  const admin = createAdminClient();
  const [{ data: profile, error: profileError }, { data: memberships, error: membershipError }] = await Promise.all([
    admin.from("socialmedia_profiles").select("workspace_id").eq("id", userId).maybeSingle(),
    admin.from("socialmedia_workspace_members").select("workspace_id, role").eq("profile_id", userId).eq("status", "active"),
  ]);
  if (profileError || membershipError) throw new Error("Your workspace could not be loaded.");

  const current = (memberships ?? []).find((row) => row.workspace_id === profile?.workspace_id);
  const membership = current ?? (memberships ?? []).find((row) => row.role === "owner");
  if (!membership) return null;
  if (!current) await admin.from("socialmedia_profiles").update({ workspace_id: membership.workspace_id }).eq("id", userId);

  const { data: workspace, error } = await admin.from("socialmedia_workspaces").select("owner_profile_id").eq("id", membership.workspace_id).maybeSingle();
  if (error || !workspace) throw new Error("Your workspace could not be loaded.");
  return { workspaceId: String(membership.workspace_id), ownerId: String(workspace.owner_profile_id), role: membership.role };
});

export async function isWorkspaceOwner(userId: string) {
  return (await getActiveMembership(userId))?.ownerId === userId;
}
