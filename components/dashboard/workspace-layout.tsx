import { Suspense } from "react";
import { redirect } from "next/navigation";

import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { Skeleton } from "@/components/ui/skeleton";
import { createClient } from "@/lib/supabase/server";
import { getCurrentWorkspace } from "@/lib/workspace/server";

export default function WorkspaceLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <Suspense
      fallback={
        <LayoutFallback />
      }
    >
      <WorkspaceContent>{children}</WorkspaceContent>
    </Suspense>
  );
}

function LayoutFallback() {
  return (
    <div className="flex min-h-svh" role="status" aria-label="Loading workspace">
      <div className="hidden w-64 shrink-0 border-r bg-sidebar p-4 md:block"><Skeleton className="h-8 w-36" /><div className="mt-10 space-y-3">{Array.from({ length: 7 }, (_, index) => <Skeleton key={index} className="h-5 w-full" />)}</div></div>
      <div className="flex-1"><div className="h-14 border-b" /><div className="space-y-6 p-6 lg:p-8"><Skeleton className="h-8 w-52" /><Skeleton className="h-28 w-full" /><Skeleton className="h-72 w-full" /></div></div>
    </div>
  );
}

async function WorkspaceContent({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  if (error || !data?.claims?.sub) redirect("/auth/login");

  const userId = String(data.claims.sub);
  const context = await getCurrentWorkspace();
  const { data: profile } = await supabase
    .from("socialmedia_profiles")
    .select("display_name, avatar_url")
    .eq("id", userId)
    .maybeSingle();

  const { data: memberships, error: membershipsError } = await supabase
    .from("socialmedia_workspace_members")
    .select("workspace_id, role, socialmedia_workspaces(id, name)")
    .eq("profile_id", userId)
    .eq("status", "active");

  if (membershipsError) throw new Error(membershipsError.message);

  const workspaces = (memberships ?? [])
    .map((membership) => {
      const workspace = Array.isArray(membership.socialmedia_workspaces)
        ? membership.socialmedia_workspaces[0]
        : membership.socialmedia_workspaces;
      return workspace
        ? { id: String(workspace.id), name: String(workspace.name), role: String(membership.role) }
        : null;
    })
    .filter((workspace): workspace is { id: string; name: string; role: string } => workspace !== null);

  const email =
    typeof data.claims.email === "string" ? data.claims.email : "Account";

  return (
    <DashboardShell
      access={{ isOwner: context.workspace.owner_profile_id === userId, canEdit: context.membership.role !== "viewer" }}
      user={{
        email,
        name: profile?.display_name ?? email.split("@")[0] ?? "Creator",
        avatarUrl: profile?.avatar_url ?? null,
      }}
      currentWorkspace={{
        id: context.workspace.id,
        name: context.workspace.name,
        logoUrl: context.workspace.logo_url,
        primaryColor: context.workspace.primary_color,
      }}
      workspaces={workspaces}
    >
      {children}
    </DashboardShell>
  );
}
