import Link from "next/link";

import { AuthShell } from "@/components/auth/auth-shell";
import { Button } from "@/components/ui/button";

export const metadata = { title: "Check your email | OmniSocial" };

export default function Page() {
  return <AuthShell title="Check your email" description="We sent you a link to confirm your address. Open it, then log in. If it is not there in a few minutes, look in spam."><Button asChild variant="outline"><Link href="/auth/login">Go to log in</Link></Button></AuthShell>;
}
