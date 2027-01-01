import assert from "node:assert/strict";
import test from "node:test";

import { createInviteToken, hashInviteToken, isInviteRole, isInviteToken, roleName } from "../../lib/workspace/invites.ts";

test("invite keys are long, unique and checked before use", () => {
  const [a, b] = [createInviteToken(), createInviteToken()];
  assert.notEqual(a, b);
  assert.ok(isInviteToken(a));
  assert.match(hashInviteToken(a), /^[0-9a-f]{64}$/);
  for (const bad of ["", "abc", `${a}/`, `../${a.slice(3)}`, null, 5]) assert.equal(isInviteToken(bad), false);
});

test("nobody can be invited as an owner or admin", () => {
  assert.ok(isInviteRole("member") && isInviteRole("viewer"));
  for (const bad of ["owner", "admin", "", undefined]) assert.equal(isInviteRole(bad), false);
  assert.deepEqual(["owner", "member", "viewer"].map(roleName), ["Owner", "Editor", "Viewer"]);
});
