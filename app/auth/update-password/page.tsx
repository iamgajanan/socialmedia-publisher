import { AuthShell } from "@/components/auth/auth-shell";
import { UpdatePasswordForm } from "@/components/update-password-form";

export const metadata = { title: "New password | OmniSocial" };

export default function Page() {
  return <AuthShell title="Set a new password"><UpdatePasswordForm /></AuthShell>;
}
