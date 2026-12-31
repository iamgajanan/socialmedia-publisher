import test from "node:test";
import assert from "node:assert/strict";
import { getLoginAlert, getLoginState, shouldRenewLogin } from "../../lib/social/token-lifecycle.ts";
import { renderNotificationEmail } from "../../lib/notifications/email.ts";

const now = Date.parse("2027-01-01T00:00:00Z");
const inDays = (days: number) => new Date(now + days * 86_400_000).toISOString();

test("only Instagram and Threads are renewed, and only while still valid", () => {
  assert.equal(shouldRenewLogin("instagram", inDays(29), now), true);
  assert.equal(shouldRenewLogin("threads", inDays(0.1), now), true);
  assert.equal(shouldRenewLogin("instagram", inDays(59), now), false);
  assert.equal(shouldRenewLogin("instagram", inDays(-1), now), false);
  assert.equal(shouldRenewLogin("linkedin", inDays(5), now), false);
  assert.equal(shouldRenewLogin("threads", null, now), false);
});

test("login state follows the expiry date", () => {
  assert.equal(getLoginState("linkedin", inDays(30), now), "valid");
  assert.equal(getLoginState("linkedin", inDays(6), now), "expiring");
  assert.equal(getLoginState("threads", inDays(-1), now), "expired");
  assert.equal(getLoginState("facebook", null, now), "valid");
  assert.equal(getLoginState("instagram", "not a date", now), "valid");
});

test("platforms with a refresh token never look expired from their short access token", () => {
  for (const platform of ["youtube", "x", "tiktok", "pinterest"]) assert.equal(getLoginState(platform, inDays(-1), now), "valid");
});

test("alerts are sent once per step and old expiries stay quiet", () => {
  const account = (days: number) => ({ id: "a1", platform: "linkedin", token_expires_at: inDays(days) });
  assert.equal(getLoginAlert(account(20), now), null);
  assert.equal(getLoginAlert(account(6), now)?.stage, "expiring");
  assert.match(getLoginAlert(account(6), now)!.dedupeKey, /:7d$/);
  assert.match(getLoginAlert(account(0.5), now)!.dedupeKey, /:1d$/);
  assert.equal(getLoginAlert(account(-1), now)?.stage, "expired");
  assert.equal(getLoginAlert(account(-30), now), null);
  assert.equal(getLoginAlert(account(6), now)!.dedupeKey, getLoginAlert(account(6), now + 86_400_000)!.dedupeKey);
});

test("the warning email says what to do and when", () => {
  const email = renderNotificationEmail("token_expired", { stage: "expiring", platform: "linkedin", account: "Gajanan", expiresAt: "2027-03-01T19:28:27Z" });
  assert.equal(email.subject, "Reconnect LinkedIn soon");
  assert.match(email.html, /Connected platforms/);
  assert.match(email.html, /2 Mar 2027/);
  assert.equal(renderNotificationEmail("token_expired", { platform: "threads", account: "x" }).subject, "Social account token expired");
});
