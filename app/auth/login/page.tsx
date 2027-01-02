import { Suspense } from "react";

import { AuthShell } from "@/components/auth/auth-shell";
import { LoginForm } from "@/components/login-form";

export const metadata = { title: "Log in | OmniSocial" };

async function Confirmed({ searchParams }: { searchParams: Promise<{ confirmed?: string }> }) {
  const { confirmed } = await searchParams;
  return confirmed ? <p role="status" className="mb-6 text-sm text-muted-foreground">Your email is confirmed. Log in to continue.</p> : null;
}

export default function Page({ searchParams }: { searchParams: Promise<{ confirmed?: string }> }) {
  return <AuthShell title="Log in"><Suspense><Confirmed searchParams={searchParams} /></Suspense><LoginForm /></AuthShell>;
}
