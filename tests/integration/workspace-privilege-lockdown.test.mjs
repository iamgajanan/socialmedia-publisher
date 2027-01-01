import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const sql = readFileSync("supabase/migrations/20261231160000_lock_workspace_privileges.sql", "utf8");
const checkout = readFileSync("app/api/billing/checkout/route.ts", "utf8");
const switchWorkspace = readFileSync("app/workspace/actions.ts", "utf8");

function grantedColumns(table) {
  const match = sql.match(new RegExp(`grant update \\(([^)]*)\\) on table public\\.${table} to authenticated;`));
  assert.ok(match, `column-level update grant for ${table} must exist`);
  return match[1].split(",").map((column) => column.trim());
}

test("browser clients cannot update workspace billing or ownership columns", () => {
  assert.match(sql, /revoke update on table public\.socialmedia_workspaces from authenticated;/);
  const columns = grantedColumns("socialmedia_workspaces");
  for (const column of columns) {
    assert.doesNotMatch(column, /^(id|plan_id|subscription_status|owner_profile_id|stripe_.*|razorpay_.*|billing_.*)$/);
  }
});

test("browser clients cannot create, delete or re-home their profile", () => {
  assert.match(sql, /revoke insert, update, delete on table public\.socialmedia_profiles from authenticated;/);
  const columns = grantedColumns("socialmedia_profiles");
  assert.ok(!columns.includes("workspace_id"));
  assert.ok(!columns.includes("id"));
});

test("tenant policies trust active membership and membership is server-managed", () => {
  assert.match(sql, /revoke update on table public\.socialmedia_workspace_members from authenticated;/);
  const policies = sql.split("alter policy ").slice(1);
  assert.equal(policies.length, 6);
  for (const policy of policies) {
    assert.match(policy, /private\.socialmedia_user_workspace_ids\(\)/);
    assert.doesNotMatch(policy, /socialmedia_profiles/);
  }
});

test("server code writes locked columns with the admin client after authorization", () => {
  assert.ok(checkout.indexOf("await requireWorkspaceAdmin()") < checkout.indexOf("createAdminClient()"));
  assert.doesNotMatch(checkout, /context\.supabase\s*\.from\("socialmedia_workspaces"\)/);
  assert.ok(switchWorkspace.indexOf("if (membershipError || !membership) return;") < switchWorkspace.indexOf("createAdminClient()"));
  assert.match(switchWorkspace, /createAdminClient\(\)\s*\.from\("socialmedia_profiles"\)/);
});
