import { createClient } from "@/lib/supabase/server";
import { pendingInvitePath } from "@/lib/workspace/invite-cookie";
import { type EmailOtpType } from "@supabase/supabase-js";
import { redirect } from "next/navigation";
import { type NextRequest } from "next/server";

function safeNextPath(value: string | null) {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.includes("\\")) {
    return "/dashboard";
  }
  return value;
}

const linkFailed = (reason: string): never => redirect(`/auth/error?error=${encodeURIComponent(reason)}`);

/**
 * Where the links in login emails lead. Our own email texts send `token_hash`, which works in any
 * browser. Supabase's standard texts send `code`, which only works in the browser that asked for it.
 */
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const code = searchParams.get("code");
  const next = safeNextPath(searchParams.get("next"));

  if (tokenHash && type) {
    const supabase = await createClient();
    const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
    if (error) linkFailed(error.message);
  } else if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error && next === "/auth/update-password") linkFailed("Open the link in the same browser where you asked for it.");
    // The address is confirmed by now, only the automatic login needs the same browser.
    if (error) redirect("/auth/login?confirmed=1");
  } else {
    linkFailed(searchParams.get("error_description") ?? "The link is incomplete.");
  }

  redirect((next === "/dashboard" ? await pendingInvitePath() : null) ?? next);
}
