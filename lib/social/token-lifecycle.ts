const DAY_MS = 24 * 60 * 60 * 1000;
const RENEW_WITHIN_DAYS = 30;
const WARN_WITHIN_DAYS = 7;
/** Logins that ran out longer ago than this are marked expired without an email. */
const EXPIRED_ALERT_DAYS = 3;

/** The provider lets us extend these logins, but only before they run out. */
const RENEWABLE = new Set(["instagram", "threads"]);
/** These need the user to reconnect. Other platforms keep a refresh token, so a short expiry is normal there. */
const RECONNECT_ONLY = new Set(["linkedin", "facebook"]);

export const LOGIN_EXPIRY_PLATFORMS = [...RENEWABLE, ...RECONNECT_ONLY];

export type LoginState = "valid" | "expiring" | "expired";

function remainingMs(expiresAt: string | null, now: number) {
  if (!expiresAt) return null;
  const parsed = Date.parse(expiresAt);
  return Number.isNaN(parsed) ? null : parsed - now;
}

export function canRenewLogin(platform: string) {
  return RENEWABLE.has(platform);
}

export function getLoginState(platform: string, expiresAt: string | null, now = Date.now()): LoginState {
  if (!RENEWABLE.has(platform) && !RECONNECT_ONLY.has(platform)) return "valid";
  const remaining = remainingMs(expiresAt, now);
  if (remaining === null) return "valid";
  if (remaining <= 0) return "expired";
  return remaining <= WARN_WITHIN_DAYS * DAY_MS ? "expiring" : "valid";
}

export function shouldRenewLogin(platform: string, expiresAt: string | null, now = Date.now()) {
  if (!canRenewLogin(platform)) return false;
  const remaining = remainingMs(expiresAt, now);
  return remaining !== null && remaining > 0 && remaining <= RENEW_WITHIN_DAYS * DAY_MS;
}

/** Up to three emails per login: a week before, a day before, and when it runs out. */
export function getLoginAlert(account: { id: string; platform: string; token_expires_at: string | null }, now = Date.now()) {
  const state = getLoginState(account.platform, account.token_expires_at, now);
  const remaining = remainingMs(account.token_expires_at, now);
  if (state === "valid" || remaining === null) return null;
  if (state === "expired") {
    if (remaining < -EXPIRED_ALERT_DAYS * DAY_MS) return null;
    return { stage: "expired" as const, dedupeKey: `login_expired:${account.id}:${account.token_expires_at}` };
  }
  const step = remaining <= DAY_MS ? "1d" : "7d";
  return { stage: "expiring" as const, dedupeKey: `login_expiring:${account.id}:${account.token_expires_at}:${step}` };
}
