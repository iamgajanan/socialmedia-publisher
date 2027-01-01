import "server-only";

import { createHash } from "node:crypto";

import { SUPPORT_EMAIL } from "@/lib/support";
import { createAdminClient } from "@/lib/supabase/admin";

type AppError = { source: string; message: string; route?: string | null };

// Ids, numbers and quoted values differ per request but not per problem.
function shape(message: string) {
  return message.replace(/[0-9a-f]{8}-[0-9a-f-]{27}/gi, "#").replace(/"[^"]*"/g, '"…"').replace(/\d+/g, "#").slice(0, 200);
}

/** Saves an app error and emails the admins about it, at most once a day per problem. Never throws. */
export async function reportAppError({ source, message, route }: AppError) {
  try {
    const fingerprint = createHash("sha256").update(`${source}|${route ?? ""}|${shape(message)}`).digest("hex").slice(0, 32);
    const { data: shouldAlert, error } = await createAdminClient().rpc("socialmedia_record_app_error", {
      p_fingerprint: fingerprint,
      p_source: source,
      p_message: message.slice(0, 500),
      p_route: route ?? null,
    });
    if (error) throw new Error(error.message);
    if (shouldAlert) await emailAdmins({ source, message, route }, fingerprint);
  } catch (error) {
    console.error("[ops] error report failed", error instanceof Error ? error.message : error);
  }
}

async function emailAdmins({ source, message, route }: AppError, fingerprint: string) {
  const to = (process.env.OPS_ADMIN_EMAILS?.trim() || SUPPORT_EMAIL || "").split(",").map((email) => email.trim()).filter(Boolean);
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from = process.env.RESEND_FROM_EMAIL?.trim();
  if (!to.length || !apiKey || !from) return;
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json", "Idempotency-Key": `app-error-${fingerprint}-${new Date().toISOString().slice(0, 10)}` },
    body: JSON.stringify({
      from,
      to,
      subject: `OmniSocial error in ${route ?? source}`,
      text: `${message.slice(0, 500)}\n\nWhere: ${source}${route ? `, ${route}` : ""}\n\nYou get at most one email a day about the same problem. All errors are listed on the Operations page (/ops).`,
    }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) console.error("[ops] error email was refused", response.status);
}
