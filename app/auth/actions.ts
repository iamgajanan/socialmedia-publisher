"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { canSendLoginEmails, sendPasswordReset, signUpByEmail } from "@/lib/auth/send-login-email";
import { reportAppError } from "@/lib/ops/alerts";
import { createClient } from "@/lib/supabase/server";
import { consumeRateLimit, requestFingerprint } from "@/lib/security/rate-limit";
import { pendingInvitePath } from "@/lib/workspace/invite-cookie";
import { isLeakedPassword, LEAKED_PASSWORD } from "@/lib/security/leaked-password";
import { z } from "zod";

type AuthState = { error: string | null; sent?: boolean };

async function getOrigin() {
  const configured = process.env.SITE_URL?.trim();
  if (configured) return new URL(configured).origin;
  if (process.env.NODE_ENV === "development") {
    const h = await headers();
    const host = h.get("x-forwarded-host") ?? h.get("host");
    const protocol = h.get("x-forwarded-proto") ?? "http";
    if (host) return `${protocol}://${host}`;
  }
  throw new Error("SITE_URL must be configured in production.");
}

export async function login(_previousState: AuthState, formData: FormData): Promise<AuthState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  if (!z.string().email().safeParse(email).success) return { error: "Enter a valid email address." };
  if (!(await consumeRateLimit(`login:ip:${await requestFingerprint()}`, 10, 600)) || !(await consumeRateLimit(`login:email:${email}`, 10, 600))) return { error: "Too many sign-in attempts. Please try again later." };
  const password = String(formData.get("password") ?? "");
  if (!email || !password) return { error: "Email and password are required." };
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { error: error.message };
  redirect((await pendingInvitePath()) ?? "/dashboard");
}

export async function signUp(_previousState: AuthState, formData: FormData): Promise<AuthState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  if (!z.string().email().safeParse(email).success) return { error: "Enter a valid email address." };
  if (!(await consumeRateLimit(`signup:ip:${await requestFingerprint()}`, 5, 600))) return { error: "Too many sign-up attempts. Please try again later." };
  const password = String(formData.get("password") ?? "");
  const repeatPassword = String(formData.get("repeatPassword") ?? "");
  const displayName = String(formData.get("displayName") ?? "").trim();
  if (!email || !password) return { error: "Email and password are required." };
  if (password !== repeatPassword) return { error: "Passwords do not match." };
  if (password.length < 8) return { error: "Password must be at least 8 characters." };
  if (await isLeakedPassword(password)) return { error: LEAKED_PASSWORD };

  const origin = await getOrigin();
  if (canSendLoginEmails()) {
    if (!(await consumeRateLimit(`signup:email:${email}`, 3, 600))) return { error: "Too many sign-up attempts. Please try again later." };
    try {
      const problem = await signUpByEmail({ email, password, displayName, origin });
      if (problem) return { error: problem };
    } catch (error) {
      await reportAppError({ source: "auth", message: error instanceof Error ? error.message : "Unknown error", route: "sign-up" });
      return { error: "The confirmation email could not be sent. Try again in a few minutes." };
    }
    redirect("/auth/sign-up-success");
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo: `${origin}/auth/confirm?next=/dashboard`,
      data: displayName ? { full_name: displayName } : {},
    },
  });

  if (error) return { error: error.message };
  if (data.session) redirect((await pendingInvitePath()) ?? "/dashboard");
  redirect("/auth/sign-up-success");
}

export async function logout() {
  const supabase = await createClient();
  await supabase.auth.signOut({ scope: "local" });
  redirect("/");
}

export async function requestPasswordReset(_previousState: AuthState, formData: FormData): Promise<AuthState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  if (!z.string().email().safeParse(email).success) return { error: "Enter a valid email address." };
  if (!(await consumeRateLimit(`reset:ip:${await requestFingerprint()}`, 5, 600)) || !(await consumeRateLimit(`reset:email:${email}`, 5, 600))) return { error: "Too many password-reset requests. Please try again later." };
  const origin = await getOrigin();
  if (canSendLoginEmails()) {
    // Sent after the answer, so the time it takes does not tell whether the address has an account.
    after(() => sendPasswordReset(email, origin).catch((error) => reportAppError({ source: "auth", message: error instanceof Error ? error.message : "Unknown error", route: "forgot-password" })));
    return { error: null, sent: true };
  }
  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${origin}/auth/confirm?next=/auth/update-password` });
  return error ? { error: error.message } : { error: null, sent: true };
}

export async function updatePassword(_previousState: AuthState, formData: FormData): Promise<AuthState> {
  if (!(await consumeRateLimit(`password-update:ip:${await requestFingerprint()}`, 5, 600))) return { error: "Too many password-update attempts. Please try again later." };
  const password = String(formData.get("password") ?? "");
  if (password.length < 8) return { error: "Password must be at least 8 characters." };
  if (await isLeakedPassword(password)) return { error: LEAKED_PASSWORD };
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password });
  if (error) return { error: error.message };
  redirect("/dashboard");
}
