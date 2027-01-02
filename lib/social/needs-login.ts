import "server-only";

import { enqueueNotification } from "@/lib/notifications";
import { createAdminClient } from "@/lib/supabase/admin";
import { decryptToken } from "./token-crypto";

/** Shown on the post and in the account's status. */
export const UNREADABLE_LOGIN = "OmniSocial can no longer open the saved login for this channel. Log in to it again under Accounts, then try this post again.";

type Account = { id: string; profile_id: string; platform: string; account_name: string };

/** Stops showing the channel as ready and tells the owner, so the next post does not fail first. */
export async function markNeedsLogin(account: Account) {
  const { data, error } = await createAdminClient().from("socialmedia_social_accounts").update({ status: "error" }).eq("id", account.id).eq("status", "connected").select("id");
  if (error) throw new Error(error.message);
  // Only the change is worth an email, not every later failure.
  if (!data?.length) return false;
  await enqueueNotification({
    profileId: account.profile_id, eventType: "token_expired", dedupeKey: `needs_login:${account.id}:${new Date().toISOString().slice(0, 10)}`, socialAccountId: account.id,
    payload: { platform: account.platform, account: account.account_name },
  });
  return true;
}

const opens = (ciphertext: string | null) => {
  if (!ciphertext) return true;
  try { decryptToken(ciphertext); return true; } catch { return false; }
};

/**
 * A saved login can become unreadable when the keys of the app change. Nothing else notices that
 * until a post fails, because the access token can still work while the one behind it does not.
 */
export async function markUnreadableLogins() {
  const admin = createAdminClient();
  const { data: accounts, error } = await admin.from("socialmedia_social_accounts").select("id,profile_id,platform,account_name").eq("status", "connected");
  if (error) throw new Error(error.message);
  if (!accounts?.length) return 0;
  const { data: secrets, error: secretsError } = await admin.from("socialmedia_account_secrets").select("social_account_id,access_token_ciphertext,refresh_token_ciphertext").in("social_account_id", accounts.map((account) => account.id));
  if (secretsError) throw new Error(secretsError.message);
  const unreadable = new Set((secrets ?? []).filter((row) => !opens(row.access_token_ciphertext) || !opens(row.refresh_token_ciphertext)).map((row) => row.social_account_id));
  let marked = 0;
  for (const account of accounts as Account[]) if (unreadable.has(account.id) && await markNeedsLogin(account)) marked += 1;
  return marked;
}
