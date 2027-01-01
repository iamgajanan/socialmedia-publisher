import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");

test("every change to posts and media checks for editing access first", () => {
  const history = read("app/post-history/actions.ts");
  assert.equal(history.match(/export async function/g).length, history.match(/if \(!canEdit\) return \{ ok: false, message: VIEW_ONLY \};/g).length);
  for (const file of ["app/create-post/actions.ts", "app/schedule/actions.ts", "app/create-post/media-actions.ts"]) assert.match(read(file), /if \(!canEdit\) (return|throw)/, file);
  const media = read("app/media/actions.ts");
  for (const name of ["deleteMediaFile", "deleteUnusedMedia"]) assert.match(media.split(`function ${name}`)[1].slice(0, 200), /requireEditor\(\)/, name);
});

test("channels, keys, plans and people are for the owner only", () => {
  for (const area of ["connect-accounts", "users", "api-keys", "ai-content", "mcp", "webhooks", "billing", "usage"]) assert.match(read(`app/${area}/layout.tsx`), /OwnerLayout/, area);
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
  assert.doesNotMatch(read("app/usage/page.tsx"), /\.rpc\(/);
});
