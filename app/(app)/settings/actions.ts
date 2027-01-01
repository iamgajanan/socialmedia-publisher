"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { revokeYoutubeAccess } from "@/lib/social/google-revoke";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { isWorkspaceOwner } from "@/lib/workspace/membership";
import { isLeakedPassword, LEAKED_PASSWORD } from "@/lib/security/leaked-password";
import { stopCharging } from "@/lib/billing/razorpay";
import { deleteUserFiles } from "@/lib/media/delete-user-files";
import { consumeRateLimit } from "@/lib/security/rate-limit";

type SettingsState = { error: string | null; success: string | null };

const profileSchema = z.object({ displayName: z.string().trim().min(1, "Name is required.").max(80) });
const workspaceSchema = z.object({ workspaceName: z.string().trim().min(1, "Workspace name is required.").max(80), timezone: z.string().trim().min(1), autoSaveDrafts: z.boolean(), defaultStatus: z.enum(["draft", "scheduled"]) });

async function requireUser() {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  if (error || !data?.claims?.sub) redirect("/auth/login");
  return { supabase, userId: String(data.claims.sub) };
}

export async function updateProfile(_previous: SettingsState, formData: FormData): Promise<SettingsState> {
  const parsed = profileSchema.safeParse({ displayName: formData.get("displayName") });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid name.", success: null };
  const { supabase, userId } = await requireUser();
  const { error } = await supabase.from("socialmedia_profiles").update({ display_name: parsed.data.displayName }).eq("id", userId);
  if (error) return { error: error.message, success: null };
  revalidatePath("/", "layout");
  return { error: null, success: "Profile updated successfully." };
}

export async function updateWorkspace(_previous: SettingsState, formData: FormData): Promise<SettingsState> {
  const parsed = workspaceSchema.safeParse({
    workspaceName: formData.get("workspaceName"),
    timezone: formData.get("timezone"),
    autoSaveDrafts: formData.get("autoSaveDrafts") === "on",
    defaultStatus: formData.get("defaultStatus"),
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid workspace settings.", success: null };

  const { supabase, userId } = await requireUser();
  const { data: profile, error: profileReadError } = await supabase.from("socialmedia_profiles").select("workspace_id").eq("id", userId).single();
  if (!(await isWorkspaceOwner(userId))) return { error: "Only the workspace owner can change this.", success: null };
  if (profileReadError || !profile?.workspace_id) return { error: profileReadError?.message ?? "Workspace is not initialized.", success: null };

  const { error: profileError } = await supabase.from("socialmedia_profiles").update({
    workspace_name: parsed.data.workspaceName,
    timezone: parsed.data.timezone,
    default_posting_preferences: { autoSaveDrafts: parsed.data.autoSaveDrafts, defaultStatus: parsed.data.defaultStatus },
  }).eq("id", userId);
  if (profileError) return { error: profileError.message, success: null };

  const { error: workspaceError } = await supabase.from("socialmedia_workspaces").update({
    name: parsed.data.workspaceName,
    timezone: parsed.data.timezone,
  }).eq("id", profile.workspace_id);
  if (workspaceError) return { error: workspaceError.message, success: null };

  revalidatePath("/", "layout");
  return { error: null, success: "Workspace preferences saved." };
}

export async function updateEmail(_previous: SettingsState, formData: FormData): Promise<SettingsState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const parsed = z.string().email().safeParse(email);
  if (!parsed.success) return { error: "Enter a valid email address.", success: null };
  const { supabase, userId } = await requireUser();
  if (!(await consumeRateLimit(`email-update:user:${userId}`, 5, 3600))) return { error: "Too many email-change attempts. Please try again later.", success: null };
  const { error } = await supabase.auth.updateUser({ email: parsed.data });
  return error ? { error: error.message, success: null } : { error: null, success: "Check your inbox to confirm the new email address." };
}

export async function updateAccountPassword(_previous: SettingsState, formData: FormData): Promise<SettingsState> {
  const password = String(formData.get("password") ?? "");
  const repeatPassword = String(formData.get("repeatPassword") ?? "");
  if (password.length < 8) return { error: "Password must be at least 8 characters.", success: null };
  if (password !== repeatPassword) return { error: "Passwords do not match.", success: null };
  const { supabase, userId } = await requireUser();
  if (!(await consumeRateLimit(`password-update:user:${userId}`, 5, 3600))) return { error: "Too many password-change attempts. Please try again later.", success: null };
  if (await isLeakedPassword(password)) return { error: LEAKED_PASSWORD, success: null };
  const { error } = await supabase.auth.updateUser({ password });
  return error ? { error: error.message, success: null } : { error: null, success: "Password updated successfully." };
}

export async function deleteAccount(_previous: SettingsState, formData: FormData): Promise<SettingsState> {
  if (String(formData.get("confirmation") ?? "") !== "DELETE") return { error: "Type DELETE to confirm account deletion.", success: null };
  const { supabase, userId } = await requireUser();
  const admin = createAdminClient();
  // Nobody should be charged for an account that is gone, so this has to work first.
  const { data: owned, error: ownedError } = await admin.from("socialmedia_workspaces").select("razorpay_subscription_id").eq("owner_profile_id", userId).not("razorpay_subscription_id", "is", null);
  if (ownedError) return { error: "Your account could not be checked. Try again in a moment.", success: null };
  try {
    for (const workspace of owned ?? []) await stopCharging(String(workspace.razorpay_subscription_id));
  } catch {
    return { error: "Your subscription could not be cancelled, so nothing was deleted. Try again in a moment.", success: null };
  }
  const { data: youtubeAccounts } = await admin.from("socialmedia_social_accounts").select("id,platform,external_account_id").eq("profile_id", userId).eq("platform", "youtube");
  await revokeYoutubeAccess(admin, youtubeAccounts ?? []);
  const { error } = await admin.auth.admin.deleteUser(userId);
  if (error) return { error: error.message, success: null };
  // The account is gone. Files that cannot be removed now must not turn that into an error.
  await deleteUserFiles(admin, userId).catch((error) => console.error("account_files_not_deleted", { userId, message: error instanceof Error ? error.message : "Unknown error" }));
  await supabase.auth.signOut({ scope: "local" });
  redirect("/");
}
