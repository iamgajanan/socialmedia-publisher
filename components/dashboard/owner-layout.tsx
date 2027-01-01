import { Suspense } from "react";
import { redirect } from "next/navigation";

import Loading from "@/app/(app)/loading";
import { getActor } from "@/lib/workspace/actor";

/** For pages about channels, keys and plans. Team members are sent to the overview. */
export default function OwnerLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <Suspense fallback={<Loading />}><OwnerOnly>{children}</OwnerOnly></Suspense>;
}

async function OwnerOnly({ children }: Readonly<{ children: React.ReactNode }>) {
  if (!(await getActor()).isOwner) redirect("/dashboard");
  return children;
}
