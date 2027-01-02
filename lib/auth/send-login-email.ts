import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";
import { loginEmailLink, renderLoginEmail } from "./login-email";

/**
 * Login emails go out through Resend, like all other emails of the app. Supabase's own sender only
 * reaches members of its project team and allows two emails an hour.
 */
export const canSendLoginEmails = () => Boolean(process.env.RESEND_API_KEY?.trim() && process.env.RESEND_FROM_EMAIL?.trim());

async function send(to: string, email: ReturnType<typeof renderLoginEmail>) {
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY?.trim()}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: process.env.RESEND_FROM_EMAIL?.trim(), to: [to], ...email }),
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new Error(`Resend refused a login email with HTTP ${response.status}.`);
}

/** Creates the account, not confirmed yet, and emails the link. Returns an error the person can fix. */
export async function signUpByEmail(input: { email: string; password: string; displayName: string; origin: string }) {
  const { data, error } = await createAdminClient().auth.admin.generateLink({
    type: "signup",
    email: input.email,
    password: input.password,
    options: { data: input.displayName ? { full_name: input.displayName } : {} },
  });
  if (error?.code === "email_exists" || error?.code === "user_already_exists") {
    // The page says the same as for a new address, so nobody can find out who has an account.
    await send(input.email, renderLoginEmail("exists", new URL("/auth/login", input.origin).toString()));
    return null;
  }
  if (error?.code === "weak_password") return error.message;
  if (error) throw new Error(error.message);
  await send(input.email, renderLoginEmail("confirm", loginEmailLink(input.origin, data.properties.hashed_token, data.properties.verification_type, "/dashboard")));
  return null;
}

export async function sendPasswordReset(email: string, origin: string) {
  const { data, error } = await createAdminClient().auth.admin.generateLink({ type: "recovery", email });
  if (error?.code === "user_not_found") return;
  if (error) throw new Error(error.message);
  await send(email, renderLoginEmail("reset", loginEmailLink(origin, data.properties.hashed_token, data.properties.verification_type, "/auth/update-password")));
}
