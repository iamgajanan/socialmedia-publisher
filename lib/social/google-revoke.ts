import "server-only";

import type { createAdminClient } from "@/lib/supabase/admin";
import { decryptToken } from "./token-crypto";

/**
 * Google revokes every token the user granted to the whole Google Cloud project, for all of its OAuth clients.
 * Keep this off while another app (n8n) shares the project, or disconnecting a channel here signs that app out too.
 */
function revocationEnabled() {
  return process.env.GOOGLE_REVOKE_ON_DISCONNECT?.trim().toLowerCase() === "true";
}

async function revokeToken(token: string) {
  try {
    const response = await fetch("https://oauth2.googleapis.com/revoke", {
      method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ token }), cache: "no-store", signal: AbortSignal.timeout(10_000),
    });
    if (response.ok) return true;
    const body = await response.json().catch(() => null) as { error?: string } | null;
    return response.status === 400 && body?.error === "invalid_token"; // Already revoked or expired.
  } catch { return false; }
}

/** Call before deleting the rows, while the tokens still exist. Returns false if any access could not be removed. */
export async function revokeYoutubeAccess(admin: ReturnType<typeof createAdminClient>, accounts: Array<{ id: string; platform: string; external_account_id: string }>) {
  if (!revocationEnabled()) return true;
  const removing = new Set(accounts.map((account) => account.id));
  let complete = true;
  for (const account of accounts.filter((item) => item.platform === "youtube")) {
    const { data: sameChannel, error: lookupError } = await admin.from("socialmedia_social_accounts").select("id").eq("platform", "youtube").eq("external_account_id", account.external_account_id);
    if (lookupError) { complete = false; continue; }
    if ((sameChannel ?? []).some((row) => !removing.has(row.id))) continue; // Still used by another workspace.
    const { data: secret, error: secretError } = await admin.from("socialmedia_account_secrets").select("access_token_ciphertext,refresh_token_ciphertext").eq("social_account_id", account.id).maybeSingle();
    const ciphertext = secret?.refresh_token_ciphertext ?? secret?.access_token_ciphertext;
    if (secretError) { complete = false; continue; }
    if (!ciphertext) continue;
    let revoked = false;
    try { const token = decryptToken(ciphertext); revoked = await revokeToken(token) || await revokeToken(token); } catch {}
    if (!revoked) { complete = false; console.error("google_revoke_failed", { accountId: account.id }); }
  }
  return complete;
}
