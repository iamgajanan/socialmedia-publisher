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

test("checkout is refused on the server while paid plans are closed", () => {
  const checkout = read("app/api/billing/checkout/route.ts");
  assert.ok(checkout.indexOf("!PAID_PLANS_AVAILABLE") < checkout.indexOf("await requireWorkspaceAdmin()"));
});
