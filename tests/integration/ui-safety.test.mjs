import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");

test("actions that cannot be undone ask first", () => {
  assert.match(read("components/connect-accounts/accounts-manager.tsx"), /<ConfirmDialog[\s\S]*disconnectAccount/);
  assert.match(read("components/media/media-library.tsx"), /<ConfirmDialog[\s\S]*remove\(selected\)/);
  assert.match(read("components/post-history/post-actions.tsx"), /setConfirm\("delete"\)/);
  assert.match(read("components/post-history/post-actions.tsx"), /setConfirm\("publish"\)/);
});

test("a publishing user with connected channels cannot be deleted", () => {
  const actions = read("app/(app)/users/actions.ts");
  assert.ok(actions.indexOf("if (accountCount)") > 0);
  assert.ok(actions.indexOf("if (accountCount)") < actions.indexOf('.from("socialmedia_users").delete()'));
});
