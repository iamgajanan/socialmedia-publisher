import test from "node:test";
import assert from "node:assert/strict";
import { connectHref, isYoutubeChannelMissing } from "../../lib/social/youtube-connect.ts";

test("YouTube opens the guide only while Google verification is pending", () => {
  assert.equal(connectHref("youtube", "a b", false), "/connect-accounts/youtube?user=a%20b");
  assert.equal(connectHref("youtube", "u1", true), "/api/social/oauth/start/youtube?user=u1");
  assert.equal(connectHref("linkedin", "u1", false), "/api/social/oauth/start/linkedin?user=u1");
});

test("a Google account without a channel is recognised", () => {
  assert.equal(isYoutubeChannelMissing(200, { items: [] }), true);
  assert.equal(isYoutubeChannelMissing(200, { kind: "youtube#channelListResponse" }), true);
  assert.equal(isYoutubeChannelMissing(401, { error: { errors: [{ reason: "youtubeSignupRequired" }] } }), true);
});

test("other YouTube failures are not reported as a missing channel", () => {
  assert.equal(isYoutubeChannelMissing(200, { items: [{ id: "UC1" }] }), false);
  assert.equal(isYoutubeChannelMissing(403, { error: { errors: [{ reason: "quotaExceeded" }] } }), false);
  assert.equal(isYoutubeChannelMissing(500, null), false);
});
