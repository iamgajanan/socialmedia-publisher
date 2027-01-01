import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");

test("disconnecting keeps finished deliveries and drops YouTube identifiers", () => {
  const sql = read("supabase/migrations/20270101090000_keep_post_history_after_disconnect.sql");
  assert.match(sql, /on delete set null/);
  assert.match(sql, /before delete on public\.socialmedia_social_accounts/);
  assert.match(sql, /when old\.platform = 'youtube' then null else platform_post_id/);
  assert.match(sql, /revoke all on function private\.socialmedia_keep_post_history\(\) from public, anon, authenticated/);
});

test("a duplicated post keeps a publishing user", () => {
  const actions = read("app/(app)/post-history/actions.ts");
  const duplicate = actions.slice(actions.indexOf("function duplicatePost"), actions.indexOf("function retryPost"));
  assert.match(duplicate, /insert\(\{\s*profile_id: userId, workspace_id: post\.workspace_id, socialmedia_user_id: publishingUserId/);
});

test("publish now runs after the response and does not claim success early", () => {
  const actions = read("app/(app)/create-post/actions.ts");
  assert.match(actions, /after\(async \(\) => \{\s*try \{\s*await runPublishingWorker\(\)/);
  assert.match(actions, /kind: "publishing"/);
});
