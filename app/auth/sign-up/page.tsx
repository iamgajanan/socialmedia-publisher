import { AuthShell } from "@/components/auth/auth-shell";
import { SignUpForm } from "@/components/sign-up-form";

export const metadata = { title: "Create a workspace | OmniSocial" };

export default function Page() {
  return <AuthShell title="Create your workspace" description="Free, with no card. You get 10 posts a month, 1 publishing user and 10 connected accounts."><SignUpForm /></AuthShell>;
}
