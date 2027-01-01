import { Suspense } from "react";

import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { Skeleton } from "@/components/ui/skeleton";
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
  const context = await getCurrentWorkspace();
  const email = context.email ?? "Account";

  return (
    <DashboardShell
      access={{ isOwner: context.workspace.owner_profile_id === context.profileId, canEdit: context.membership.role !== "viewer" }}
      user={{
        email,
        name: context.profileName || email.split("@")[0],
        avatarUrl: context.avatarUrl,
      }}
      currentWorkspace={{
        id: context.workspace.id,
        name: context.workspace.name,
        logoUrl: context.workspace.logo_url,
        primaryColor: context.workspace.primary_color,
      }}
      workspaces={context.workspaces}
    >
      {children}
    </DashboardShell>
  );
}
