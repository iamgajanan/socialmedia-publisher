import { AuthShell } from "@/components/auth/auth-shell";
import { LoginForm } from "@/components/login-form";

export const metadata = { title: "Log in | OmniSocial" };

export default function Page() {
  return <AuthShell title="Log in"><LoginForm /></AuthShell>;
}
