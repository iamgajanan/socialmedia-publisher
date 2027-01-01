import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";

const nextConfig = readFileSync("next.config.ts", "utf8");
const envExample = readFileSync(".env.example", "utf8");

test("production security headers are configured", () => {
  for (const header of ["X-Content-Type-Options", "X-Frame-Options", "Referrer-Policy", "Permissions-Policy", "Content-Security-Policy"]) assert.match(nextConfig, new RegExp(header));
  assert.match(nextConfig, /poweredByHeader:\s*false/);
});

test("only daily jobs use Vercel Cron; minute-level workers stay external", () => {
  const cronConfig = existsSync("vercel.json") ? JSON.parse(readFileSync("vercel.json", "utf8")) : { crons: [] };
  assert.deepEqual(cronConfig.crons, [{ path: "/api/cron/analytics", schedule: "15 11 * * *" }, { path: "/api/cron/token-renewal", schedule: "30 3 * * *" }]);
  assert.equal(cronConfig.crons.some((cron) => ["/api/cron/publish", "/api/cron/notifications"].includes(cron.path)), false);
  const jobs = readFileSync("lib/ops/jobs.ts", "utf8");
  for (const job of ["publish", "notifications", "webhooks"]) {
    assert.match(readFileSync(`app/api/cron/${job}/route.ts`, "utf8"), new RegExp(`handleCronRequest\\(request, "${job}"\\)`));
  }
  assert.match(jobs, /CRON_SECRET/);
  assert.match(jobs, /timingSafeEqual/);
  assert.ok(jobs.indexOf("hasCronSecret(request)") < jobs.indexOf("const result = await runJob(job)"));
});

test("production environment contract documents required secrets", () => {
  for (const key of ["SITE_URL","SUPABASE_URL","SUPABASE_PUBLISHABLE_KEY","SUPABASE_SERVICE_ROLE_KEY","SOCIAL_OAUTH_ENCRYPTION_KEY","CRON_SECRET","RESEND_API_KEY","RESEND_FROM_EMAIL"]) {
    assert.ok(envExample.includes(key + "="), key);
  }
});
