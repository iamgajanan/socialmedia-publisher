import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");

test("every change to posts and media checks for editing access first", () => {
  const history = read("app/(app)/post-history/actions.ts");
  assert.equal(history.match(/export async function/g).length, history.match(/if \(!canEdit\) return \{ ok: false, message: VIEW_ONLY \};/g).length);
  for (const file of ["app/(app)/create-post/actions.ts", "app/(app)/schedule/actions.ts", "app/(app)/create-post/media-actions.ts"]) assert.match(read(file), /if \(!canEdit\) (return|throw)/, file);
  const media = read("app/(app)/media/actions.ts");
  for (const name of ["deleteMediaFile", "deleteUnusedMedia"]) assert.match(media.split(`function ${name}`)[1].slice(0, 200), /requireEditor\(\)/, name);
});

test("channels, keys, plans and people are for the owner only", () => {
  for (const area of ["connect-accounts", "users", "api-keys", "ai-content", "mcp", "webhooks", "billing", "usage"]) assert.match(read(`app/(app)/${area}/layout.tsx`), /OwnerLayout/, area);
  for (const route of ["app/api/social/oauth/start/[platform]/route.ts", "app/api/social/oauth/callback/[platform]/route.ts", "app/api/social/oauth/callback/route.ts", "app/api/social/linkedin/organizations/route.ts"]) assert.match(read(route), /if \(!\(await isWorkspaceOwner\(/, route);
  assert.match(read("lib/workspace/api-context.ts"), /membership\.role !== "owner"/);
  const team = read("app/team/actions.ts");
  for (const name of ["createInvite", "cancelInvite", "changeRole", "removeMember"]) assert.match(team.split(`function ${name}`)[1].slice(0, 160), /requireWorkspaceAdmin\(\)/, name);
});

test("invites are stored as a hash and used through one locked function", () => {
  const sql = read("supabase/migrations/20270101180000_team_members.sql");
  assert.match(sql, /token_hash text not null unique/);
  assert.match(sql, /for update of w/);
  assert.ok(sql.includes("revoke all on function public.socialmedia_accept_team_invite(text, uuid) from public, anon, authenticated;"));
  assert.ok(sql.includes("revoke all on public.socialmedia_team_invites from public, anon, authenticated;"));
});

test("the usage page does not call the private database function, which the app cannot reach", () => {
  assert.doesNotMatch(read("app/(app)/usage/page.tsx"), /\.rpc\(/);
});

test("the app runs in the same city as its database", () => {
  assert.deepEqual(JSON.parse(read("vercel.json")).regions, ["bom1"]);
});

test("an account can be deleted together with its workspace and files", () => {
  assert.match(read("supabase/migrations/20270101210000_allow_account_deletion.sql"), /foreign key \(owner_profile_id\) references public\.socialmedia_profiles\(id\) on delete cascade/);
  const action = read("app/(app)/settings/actions.ts").split("export async function deleteAccount")[1];
  assert.ok(action.indexOf("deleteUser(userId)") < action.indexOf("deleteUserFiles(admin, userId)"));
});
