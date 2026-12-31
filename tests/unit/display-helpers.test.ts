import test from "node:test";
import assert from "node:assert/strict";
import { formatHandle } from "../../lib/social/handle.ts";
import { isPlatformAvailable } from "../../lib/social/availability.ts";
import { formatDateTime } from "../../lib/scheduling/format-date-time.ts";

test("handles show one @ and emails none", () => {
  assert.equal(formatHandle("@gogajanan12"), "@gogajanan12");
  assert.equal(formatHandle("omni_decoder"), "@omni_decoder");
  assert.equal(formatHandle("me@example.com"), "me@example.com");
  assert.equal(formatHandle(null), "");
});

test("dates use the workspace timezone, not the server's", () => {
  assert.match(formatDateTime("2026-12-31T18:58:10Z", "Asia/Kolkata"), /1 Jan 2027, 12:28\sam/);
  assert.match(formatDateTime("2026-12-31T18:58:10Z", "UTC"), /31 Dec 2026, 6:58\spm/);
  assert.match(formatDateTime("2026-12-31T18:58:10Z", "Not/AZone"), /1 Jan 2027/);
  assert.equal(formatDateTime(null, "UTC"), "—");
});

test("only proven platforms are offered", () => {
  for (const platform of ["facebook", "instagram", "threads", "linkedin", "youtube"]) assert.equal(isPlatformAvailable(platform), true);
  for (const platform of ["x", "pinterest", "tiktok", "bluesky", "reddit", "google_business_profile"]) assert.equal(isPlatformAvailable(platform), false);
});
