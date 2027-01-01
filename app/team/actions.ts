"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { consumeRateLimit } from "@/lib/security/rate-limit";
import { createAdminClient } from "@/lib/supabase/admin";
import { getActor } from "@/lib/workspace/actor";
import { forgetInvite, rememberInvite } from "@/lib/workspace/invite-cookie";
import { createInviteToken, hashInviteToken, INVITE_DAYS, INVITE_ROLES, isInviteRole, isInviteToken } from "@/lib/workspace/invites";
import { requireWorkspaceAdmin } from "@/lib/workspace/server";

export type TeamResult = { ok: boolean; message: string; link?: string };

const id = z.string().uuid();
const failed = (message: string): TeamResult => ({ ok: false, message });

export async function createInvite(role: string, label: string): Promise<TeamResult> {
  const context = await requireWorkspaceAdmin();
  const name = String(label ?? "").trim();
  if (!isInviteRole(role) || name.length > 80) return failed("Check the name and the role.");
  if (!(await consumeRateLimit(`team-invite:${context.profileId}`, 20, 3600))) return failed("That is a lot of invites. Try again in an hour.");

  const admin = createAdminClient();
  const [members, invites] = await Promise.all([
    admin.from("socialmedia_workspace_members").select("id", { count: "exact", head: true }).eq("workspace_id", context.workspace.id).eq("status", "active"),
    admin.from("socialmedia_team_invites").select("id", { count: "exact", head: true }).eq("workspace_id", context.workspace.id).is("accepted_at", null).gt("expires_at", new Date().toISOString()),
  ]);
  if (members.error || invites.error) return failed("Your team could not be checked. Try again in a moment.");
  const seats = context.plan.max_team_members;
  if ((members.count ?? 0) + (invites.count ?? 0) >= seats) {
    return failed(`Your ${context.plan.name} plan has room for ${seats} ${seats === 1 ? "person" : "people"}, open invites included.`);
  }

  const token = createInviteToken();
  const { error } = await admin.from("socialmedia_team_invites").insert({
    workspace_id: context.workspace.id,
    role,
    label: name,
    token_hash: hashInviteToken(token),
    expires_at: new Date(Date.now() + INVITE_DAYS * 86_400_000).toISOString(),
  });
  if (error) return failed("The invite could not be created. Try again in a moment.");
  revalidatePath("/team");
  const site = (process.env.SITE_URL ?? "http://localhost:3000").trim().replace(/\/$/, "");
  return { ok: true, message: "Invite ready.", link: `${site}/team/join/${token}` };
}

export async function cancelInvite(inviteId: string): Promise<TeamResult> {
  const context = await requireWorkspaceAdmin();
  if (!id.safeParse(inviteId).success) return failed("Invalid invite.");
  const { error } = await createAdminClient().from("socialmedia_team_invites").delete().eq("id", inviteId).eq("workspace_id", context.workspace.id).is("accepted_at", null);
  if (error) return failed("The invite could not be cancelled.");
  revalidatePath("/team");
  return { ok: true, message: "The link no longer works." };
}

export async function changeRole(memberId: string, role: string): Promise<TeamResult> {
  const context = await requireWorkspaceAdmin();
  if (!id.safeParse(memberId).success || !isInviteRole(role)) return failed("Invalid role.");
  const { data, error } = await createAdminClient().from("socialmedia_workspace_members").update({ role }).eq("id", memberId).eq("workspace_id", context.workspace.id).neq("role", "owner").select("id").maybeSingle();
  if (error || !data) return failed("The role could not be changed.");
  revalidatePath("/team");
  return { ok: true, message: `This person is now ${INVITE_ROLES[role] === "Editor" ? "an editor" : "a viewer"}.` };
}

export async function removeMember(memberId: string): Promise<TeamResult> {
  const context = await requireWorkspaceAdmin();
  if (!id.safeParse(memberId).success) return failed("Invalid member.");
  const { data, error } = await createAdminClient().from("socialmedia_workspace_members").delete().eq("id", memberId).eq("workspace_id", context.workspace.id).neq("role", "owner").select("id").maybeSingle();
  if (error || !data) return failed("This person could not be removed.");
  revalidatePath("/team");
  return { ok: true, message: "Their access ended right away." };
}

export async function leaveTeam(): Promise<TeamResult> {
  const { userId, workspaceId, isOwner } = await getActor();
  if (isOwner) return failed("The owner cannot leave their own workspace.");
  const { error } = await createAdminClient().from("socialmedia_workspace_members").delete().eq("workspace_id", workspaceId).eq("profile_id", userId).neq("role", "owner");
  if (error) return failed("You could not be removed. Try again in a moment.");
  revalidatePath("/", "layout");
  redirect("/dashboard");
}

/** For someone who opens an invite without being logged in. */
export async function continueWithInvite(formData: FormData) {
  const token = formData.get("token");
  if (isInviteToken(token)) await rememberInvite(token);
  redirect(formData.get("to") === "sign-up" ? "/auth/sign-up" : "/auth/login");
}

const ANSWERS: Record<string, string> = {
  invalid: "This invite was already used, cancelled or is too old. Ask for a new one.",
  owner: "This is your own workspace.",
  member: "You are already in this team. Choose it from the workspace menu.",
  full: "This team has no free place. Ask the owner to make room.",
};

export async function acceptInvite(_previous: TeamResult, formData: FormData): Promise<TeamResult> {
  const { userId } = await getActor();
  const token = formData.get("token");
  if (!isInviteToken(token)) return failed(ANSWERS.invalid);
  if (!(await consumeRateLimit(`team-join:${userId}`, 20, 3600))) return failed("Too many tries. Wait an hour.");
  const { data, error } = await createAdminClient().rpc("socialmedia_accept_team_invite", { p_token_hash: hashInviteToken(token), p_profile_id: userId });
  if (error) return failed("The invite could not be used. Try again in a moment.");
  await forgetInvite();
  if (data !== "joined") return failed(ANSWERS[String(data)] ?? ANSWERS.invalid);
  revalidatePath("/", "layout");
  redirect("/dashboard");
}
