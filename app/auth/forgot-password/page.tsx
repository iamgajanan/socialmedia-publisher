import { AuthShell } from "@/components/auth/auth-shell";
import { ForgotPasswordForm } from "@/components/forgot-password-form";

export const metadata = { title: "Reset password | OmniSocial" };

export default function Page() {
  return <AuthShell title="Reset your password" description="Enter your email. If it has an account, we send a link to set a new password."><ForgotPasswordForm /></AuthShell>;
}
