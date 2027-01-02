import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path) => readFileSync(path, "utf8");
const sql = read("supabase/migrations/20261231170000_free_plan_signup_and_post_limit.sql");
const createProfile = sql.slice(
  sql.indexOf("function public.socialmedia_create_profile()"),
  sql.indexOf("function public.socialmedia_enforce_post_limit()"),
);

test("signup always assigns Free and ignores caller-supplied plans", () => {
  assert.match(createProfile, /where code = 'free'/);
  assert.doesNotMatch(createProfile, /->> 'plan'/);
  assert.doesNotMatch(createProfile, /'(starter|pro|premium)'/);
  assert.doesNotMatch(read("app/auth/actions.ts"), /plan/i);
  assert.doesNotMatch(read("components/sign-up-form.tsx"), /name="plan"/);
});

test("signup sets the required workspace slug", () => {
  assert.match(createProfile, /insert into public\.socialmedia_workspaces \(id, name, slug, owner_profile_id, plan_id\)/);
});

test("post limits verify membership before charging a workspace", () => {
  const limit = sql.slice(sql.indexOf("function public.socialmedia_enforce_post_limit()"));
  assert.ok(limit.indexOf("socialmedia_workspace_members") < limit.indexOf("POST_LIMIT_REACHED"));
  assert.match(sql, /before insert on public\.socialmedia_posts/);
});

test("every billing request checks that buying is open and that the owner asks", () => {
  const guard = read("lib/billing/request.ts");
  assert.ok(guard.indexOf("!canBuyPlans(email)") < guard.indexOf("await run("));
  assert.ok(guard.indexOf("owner_profile_id !== userId") < guard.indexOf("await run("));
  for (const route of ["checkout", "verify", "cancel", "refresh"]) assert.match(read(`app/api/billing/${route}/route.ts`), /return withBillingOwner\(/);
  const checkout = read("app/api/billing/checkout/route.ts");
  assert.match(checkout, /from\("socialmedia_plans"\)/);
  assert.match(checkout, /z\.object\(\{ plan: z\.enum\(PAID_PLANS\) \}\)/);
  const webhook = read("app/api/billing/webhook/route.ts");
  assert.ok(webhook.indexOf("isWebhookSignature(") < webhook.indexOf("syncSubscription(subscriptionId)"));
});
