"use client";

import Link from "next/link";

import { Button } from "@/components/ui/button";

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <main className="flex min-h-[70svh] px-6"><div className="m-auto max-w-sm py-12"><h1 className="text-[1.75rem] font-medium">Something went wrong</h1><p className="mt-2 leading-7 text-muted-foreground">Your posts are safe. Try again, or go back to the overview.</p>{error.digest && <p className="mt-3 font-mono text-xs text-muted-foreground">Code {error.digest}</p>}<div className="mt-6 flex gap-2"><Button onClick={() => reset()}>Try again</Button><Button asChild variant="outline"><Link href="/dashboard">Overview</Link></Button></div></div></main>;
}
