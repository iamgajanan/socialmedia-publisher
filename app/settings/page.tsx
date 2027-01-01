import { redirect } from "next/navigation";

import { PageHeader } from "@/components/common/page-header";
import { AccountSecurityForm, DeleteAccountForm, PasswordForm, ProfileForm, WorkspaceForm } from "@/components/settings/settings-form";
import { createClient } from "@/lib/supabase/server";
import { updateAccountPassword, deleteAccount, updateEmail, updateProfile, updateWorkspace } from "./actions";
import { getCurrentWorkspace } from "@/lib/workspace/server";

export const instant = false;
export const metadata = { title: "Settings | OmniSocial" };

export default async function SettingsPage() {
  const supabase = await createClient();
  const { data: claims, error: claimsError } = await supabase.auth.getClaims();
  if (claimsError || !claims?.claims?.sub) redirect("/auth/login");

  const userId = String(claims.claims.sub);
  const workspaceContext = await getCurrentWorkspace();
  const email = typeof claims.claims.email === "string" ? claims.claims.email : "";
  const { data: profile, error } = await supabase
    .from("socialmedia_profiles")
    .select("display_name, workspace_name, timezone, default_posting_preferences")
    .eq("id", userId)
    .maybeSingle();

  if (error) throw new Error(error.message);

  const preferences = profile?.default_posting_preferences && typeof profile.default_posting_preferences === "object" && !Array.isArray(profile.default_posting_preferences)
    ? profile.default_posting_preferences as { autoSaveDrafts?: boolean; defaultStatus?: "draft" | "scheduled" }
    : {};

  const isOwner = workspaceContext.workspace.owner_profile_id === userId;
  const sections = [
    { title: "Profile", text: "How your name appears in the app", body: <ProfileForm action={updateProfile} displayName={profile?.display_name ?? ""} /> },
    ...(isOwner ? [{ title: "Workspace", text: "The name and time zone used for every schedule", body: <WorkspaceForm action={updateWorkspace} workspaceName={workspaceContext.workspace.name} timezone={profile?.timezone ?? "Asia/Kolkata"} autoSaveDrafts={preferences.autoSaveDrafts ?? true} defaultStatus={preferences.defaultStatus ?? "draft"} /> }] : []),
    { title: "Email", text: "Used to log in and for alerts about failed posts", body: <AccountSecurityForm action={updateEmail} currentEmail={email} /> },
    { title: "Password", text: "Use one you do not use anywhere else", body: <PasswordForm action={updateAccountPassword} /> },
    { title: "Delete account", text: "Removes your profile, channels and posts from OmniSocial", body: <DeleteAccountForm action={deleteAccount} /> },
  ];

  return (
    <div className="space-y-6">
      <PageHeader title="Settings" />
      <div className="divide-y rounded-xl border bg-card shadow-xs">
        {sections.map((section) => (
          <section key={section.title} className="grid gap-4 p-5 md:grid-cols-[16rem_minmax(0,1fr)] md:gap-8 md:p-6">
            <div><h2 className="text-base font-medium">{section.title}</h2><p className="mt-1 text-sm leading-6 text-muted-foreground">{section.text}</p></div>
            <div className="max-w-xl">{section.body}</div>
          </section>
        ))}
      </div>
    </div>
  );
}
