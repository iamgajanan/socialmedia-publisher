import Link from "next/link";

import { Wordmark } from "@/components/marketing/site-header";
import { Button } from "@/components/ui/button";

export const metadata = { title: "Page not found | OmniSocial" };

export default function NotFound() {
  return <main className="flex min-h-svh flex-col bg-paper px-6 py-6 sm:px-10"><Wordmark /><div className="m-auto max-w-sm py-12"><h1 className="text-[1.75rem] font-medium">This page does not exist</h1><p className="mt-2 leading-7 text-foreground/70">The link may be old, or the post may have been deleted.</p><div className="mt-6 flex gap-2"><Button asChild><Link href="/dashboard">Open workspace</Link></Button><Button asChild variant="outline"><Link href="/">Home</Link></Button></div></div></main>;
}
