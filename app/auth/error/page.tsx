import Link from "next/link";
import { Suspense } from "react";

import { AuthShell } from "@/components/auth/auth-shell";
import { Button } from "@/components/ui/button";

export const metadata = { title: "Link did not work | OmniSocial" };

async function Reason({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  return error ? <p className="mb-6 text-sm text-muted-foreground">Reason: {error.slice(0, 200)}</p> : null;
}

export default function Page({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  return (
    <AuthShell title="That link did not work" description="It may have been used already or be too old. Log in, or ask for a new link.">
      <Suspense><Reason searchParams={searchParams} /></Suspense>
      <div className="flex gap-2"><Button asChild><Link href="/auth/login">Log in</Link></Button><Button asChild variant="outline"><Link href="/auth/forgot-password">Get a new link</Link></Button></div>
    </AuthShell>
  );
}
