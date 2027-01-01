import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");

test("the renewal job is scheduled and protected by the cron secret", () => {
  const { crons } = JSON.parse(read("vercel.json"));
  assert.ok(crons.some((cron) => cron.path === "/api/cron/token-renewal"));
  const route = read("app/api/cron/token-renewal/route.ts");
  assert.match(route, /process\.env\.CRON_SECRET/);
  assert.match(route, /if \(!isAuthorized\(request\)\)/);
});

test("Google access is cancelled only when switched on, and before the tokens are deleted", () => {
  const revoke = read("lib/social/google-revoke.ts");
  assert.match(revoke, /GOOGLE_REVOKE_ON_DISCONNECT/);
  assert.match(revoke, /if \(!revocationEnabled\(\)\) return true;/);
  const actions = read("app/(app)/connect-accounts/actions.ts");
  assert.ok(actions.indexOf("revokeYoutubeAccess(admin") < actions.indexOf(".delete()"));
});
