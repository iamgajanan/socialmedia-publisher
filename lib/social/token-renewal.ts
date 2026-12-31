import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";
import { enqueueNotification } from "@/lib/notifications";
import { renewAccessToken } from "@/lib/publishing/refresh";
import type { PublisherAccount } from "@/lib/publishing/providers/types";
import { getLoginAlert, getLoginState, LOGIN_EXPIRY_PLATFORMS, shouldRenewLogin } from "./token-lifecycle";

const BATCH_SIZE = 5;
/** Leaves room to finish inside the 60 second function limit. The rest is picked up the next day. */
const TIME_BUDGET_MS = 25_000;

type AccountRow = PublisherAccount & { profile_id: string };

export async function runTokenRenewal() {
  const admin = createAdminClient();
  const startedAt = Date.now();
  const { data, error } = await admin.from("socialmedia_social_accounts")
    .select("id,profile_id,platform,external_account_id,account_name,username,metadata,token_expires_at")
    .in("platform", LOGIN_EXPIRY_PLATFORMS).eq("status", "connected").not("token_expires_at", "is", null)
    .order("token_expires_at", { ascending: true });
  if (error) throw new Error(`Social account lookup failed: ${error.message}`);

  const accounts = (data ?? []) as AccountRow[];
  const result = { scanned: accounts.length, renewed: 0, renewalFailed: 0, alerted: 0, expired: 0, errors: 0, deferred: 0 };

  async function processAccount(account: AccountRow) {
    if (shouldRenewLogin(account.platform, account.token_expires_at)) {
      try {
        await renewAccessToken(account);
        result.renewed += 1;
        return;
      } catch (renewError) {
        result.renewalFailed += 1;
        console.error("login_renewal_failed", { accountId: account.id, platform: account.platform, message: renewError instanceof Error ? renewError.message.slice(0, 300) : "unknown" });
      }
    }

    const alert = getLoginAlert(account);
    if (alert) {
      await enqueueNotification({
        profileId: account.profile_id, eventType: "token_expired", dedupeKey: alert.dedupeKey, socialAccountId: account.id,
        payload: { stage: alert.stage, platform: account.platform, account: account.account_name, expiresAt: account.token_expires_at },
      });
      result.alerted += 1;
    }

    if (getLoginState(account.platform, account.token_expires_at) === "expired") {
      // Matching on the old expiry keeps a reconnect that just happened from being overwritten.
      const { error: updateError } = await admin.from("socialmedia_social_accounts").update({ status: "error" })
        .eq("id", account.id).eq("token_expires_at", account.token_expires_at!);
      if (updateError) throw new Error(updateError.message);
      result.expired += 1;
    }
  }

  for (let index = 0; index < accounts.length; index += BATCH_SIZE) {
    if (Date.now() - startedAt > TIME_BUDGET_MS) { result.deferred = accounts.length - index; break; }
    const settled = await Promise.allSettled(accounts.slice(index, index + BATCH_SIZE).map(processAccount));
    for (const item of settled) {
      if (item.status === "rejected") { result.errors += 1; console.error("login_renewal_account_failed", item.reason instanceof Error ? item.reason.message.slice(0, 300) : "unknown"); }
    }
  }
  return result;
}
