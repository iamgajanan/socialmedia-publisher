import test from "node:test";
import assert from "node:assert/strict";
import { addDays, dayKey, monthDays, parseMonth, shiftMonth, startOfDay, weekStart } from "../../lib/scheduling/calendar.ts";
import { dailyTotals, latestPerDelivery, viewsOf } from "../../lib/analytics/daily.ts";
import { readableInk } from "../../lib/workspace/readable-ink.ts";
import { toLocalInput } from "../../lib/scheduling/local-input.ts";
import { platformName, withPlatformName } from "../../lib/social/platforms.ts";

test("calendar days follow the workspace timezone", () => {
  assert.equal(dayKey("2026-12-31T19:00:00Z", "Asia/Kolkata"), "2027-01-01");
  assert.equal(dayKey("2026-12-31T19:00:00Z", "UTC"), "2026-12-31");
  assert.equal(startOfDay("2027-01-01", "Asia/Kolkata"), "2026-12-31T18:30:00.000Z");
  assert.equal(toLocalInput("2026-12-31T18:58:00Z", "Asia/Kolkata"), "2027-01-01T00:28");
});

test("weeks start on Monday and months are whole weeks", () => {
  assert.equal(weekStart("2027-01-03"), "2026-12-28");
  assert.equal(weekStart("2026-12-28"), "2026-12-28");
  assert.equal(addDays("2028-02-28", 1), "2028-02-29");
  for (const month of ["2027-01", "2027-02", "2028-02", "2026-11"]) {
    const days = monthDays(month);
    assert.equal(days.length % 7, 0);
    assert.ok(days[0] <= `${month}-01`);
    assert.ok(days[days.length - 1] >= addDays(`${shiftMonth(month, 1)}-01`, -1));
  }
  assert.equal(shiftMonth("2026-12", 1), "2027-01");
  assert.equal(parseMonth("2027-13", "2027-01-01"), "2027-01");
});

test("daily totals never count one delivery twice", () => {
  const row = (id: string, day: string, impressions: number) => ({ post_platform_id: id, platform: "threads", captured_at: `${day}T10:00:00Z`, impressions, reach: null, likes: 1, comments: 0, shares: 0, saves: null, clicks: null, video_views: null });
  const rows = [row("a", "2027-01-03", 30), row("b", "2027-01-02", 5), row("a", "2027-01-01", 10)];
  const points = dailyTotals(rows, ["2027-01-01", "2027-01-02", "2027-01-03", "2027-01-04"], (value) => value.slice(0, 10));
  assert.deepEqual(points.map((point) => point.views), [10, 15, 35, 35]);
  assert.deepEqual(latestPerDelivery(rows).map((item) => item.impressions), [30, 5]);
  assert.equal(viewsOf({ impressions: null, video_views: 7 }), 7);
});

test("text stays readable on a workspace colour", () => {
  assert.equal(readableInk("#faba0f"), "#211a12");
  assert.equal(readableInk("#111827"), "#ffffff");
  assert.equal(readableInk("not a colour"), "#ffffff");
});

test("raw platform ids are not shown to people", () => {
  assert.equal(platformName("linkedin"), "LinkedIn");
  assert.equal(withPlatformName("instagram", "instagram requires media before publishing."), "Instagram requires media before publishing.");
});
