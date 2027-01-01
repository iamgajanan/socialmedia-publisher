import { Suspense } from "react";
import { redirect } from "next/navigation";

import WorkspaceLayout from "@/components/dashboard/workspace-layout";
import { getActor } from "@/lib/workspace/actor";

/** For pages about channels, keys and plans. Team members are sent to the overview. */
export default function OwnerLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <WorkspaceLayout><Suspense fallback={null}><OwnerOnly>{children}</OwnerOnly></Suspense></WorkspaceLayout>;
}

async function OwnerOnly({ children }: Readonly<{ children: React.ReactNode }>) {
  if (!(await getActor()).isOwner) redirect("/dashboard");
  return children;
}
