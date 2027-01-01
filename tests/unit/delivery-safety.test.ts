import assert from "node:assert/strict";
import test from "node:test";

import { findUnusedPaths } from "../../lib/media/unused.ts";
import { findSentPost, isResultUnknown } from "../../lib/publishing/delivery-safety.ts";

test("only errors after sending can leave the result unknown", () => {
  for (const code of ["provider_timeout", "provider_unreachable", "http_500", "http_503", "http_408", "missing_post_id", "missing_video_id"]) {
    assert.equal(isResultUnknown(code, true), true, code);
    assert.equal(isResultUnknown(code, false), false, code);
  }
  for (const code of ["http_400", "http_401", "http_429", "content_too_long"]) assert.equal(isResultUnknown(code, true), false, code);
});

test("a sent post is found by its text and time, and never counted twice", () => {
  const sentAt = "2027-01-01T10:00:00.000Z";
  const old = { id: "old", text: "Hello", createdAt: "2026-12-31T10:00:00+0000" };
  const fresh = { id: "new", text: " hello\n", createdAt: "2027-01-01T10:00:04+0000" };
  assert.equal(findSentPost([fresh, old], "Hello", sentAt), "new");
  assert.equal(findSentPost([old], "Hello", sentAt), null);
  assert.equal(findSentPost([fresh], "Hello", sentAt, new Set(["new"])), null);
  assert.equal(findSentPost([{ ...fresh, text: "Something else" }], "Hello", sentAt), null);
});

test("unused files leave out used and recent ones", () => {
  const now = Date.parse("2027-01-10T00:00:00Z");
  const file = (path: string, createdAt: string | null) => ({ path, createdAt });
  assert.deepEqual(findUnusedPaths([file("a", "2027-01-01T00:00:00Z"), file("b", "2027-01-01T00:00:00Z"), file("c", "2027-01-09T12:00:00Z"), file("d", null)], [["a"], null, "x"], now), ["b"]);
});
