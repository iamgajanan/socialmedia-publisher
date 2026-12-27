import test from "node:test";
import assert from "node:assert/strict";

import { selectRequestedAccounts } from "../../lib/api/account-selection.ts";
import { parsePublishRequest } from "../../lib/api/publish-request.ts";
import { buildYoutubeMetadata } from "../../lib/publishing/youtube-options.ts";

const base = { platforms: ["youtube"], text: "hello", media_paths: ["profile/video.mp4"] };

test("per-post YouTube options override account metadata and text", () => {
  const result = buildYoutubeMetadata("text", { youtube_title: "Account title", youtube_privacy_status: "public" }, {
    title: "Post title", description: "Post description", tags: ["shorts"], privacy_status: "unlisted", contains_synthetic_media: true,
  });
  assert.deepEqual(result, {
    snippet: { title: "Post title", description: "Post description", tags: ["shorts"], categoryId: "22" },
    status: { privacyStatus: "unlisted", selfDeclaredMadeForKids: false, containsSyntheticMedia: true },
  });
});

test("the fallback title is the first non-empty line and the default stays public", () => {
  const result = buildYoutubeMetadata("\nMy title\n\nThe description", {});
  assert.equal(result.snippet.title, "My title");
  assert.equal(result.snippet.description, "\nMy title\n\nThe description");
  assert.equal(result.status.privacyStatus, "public");
  assert.equal("containsSyntheticMedia" in result.status, false);
  assert.equal(buildYoutubeMetadata("", {}).snippet.title, "Untitled video");
});

test("the publish contract validates YouTube options", () => {
  assert.equal(parsePublishRequest({ ...base, youtube: { title: "Ok", privacy_status: "private" } }).ok, true);
  assert.equal(parsePublishRequest({ ...base, youtube: { title: "x".repeat(101) } }).ok, false);
  assert.equal(parsePublishRequest({ ...base, youtube: { title: "two\nlines" } }).ok, false);
  assert.equal(parsePublishRequest({ ...base, youtube: { title: "a <b>" } }).ok, false);
  assert.equal(parsePublishRequest({ ...base, youtube: { tags: ["x".repeat(300), "y".repeat(201)] } }).ok, false);
  assert.equal(parsePublishRequest({ ...base, youtube: { privacy_status: "secret" } }).ok, false);
  assert.equal(parsePublishRequest({ platforms: ["facebook"], text: "hi", youtube: { title: "Ok" } }).ok, false);
});

test("explicit account ids choose between accounts on the same platform", () => {
  const accounts = [{ id: "a", platform: "youtube" }, { id: "b", platform: "youtube" }, { id: "c", platform: "facebook" }];
  const picked = selectRequestedAccounts(accounts, ["a"]);
  assert.deepEqual(picked.ok && picked.accounts.map((account) => account.id), ["a", "c"]);
  assert.equal(selectRequestedAccounts(accounts, ["missing"]).ok, false);
  assert.equal(selectRequestedAccounts(accounts, ["a", "b"]).ok, false);
  const unchanged = selectRequestedAccounts(accounts, []);
  assert.equal(unchanged.ok && unchanged.accounts, accounts);
});
