import assert from "node:assert/strict";
import test from "node:test";

import { findBestTimes, suggestTimes } from "../../lib/analytics/best-time.ts";
import { parseChannelTexts } from "../../lib/posts/channel-text.ts";

const local = (at: string) => ({ weekday: new Date(at).getUTCDay(), hour: new Date(at).getUTCHours() });
const post = (day: number, hour: number, views: number, accountId = "a") => ({ accountId, views, publishedAt: new Date(Date.UTC(2027, 0, day, hour)).toISOString() });

test("channel texts keep only real differences and refuse bad input", () => {
  assert.deepEqual([...parseChannelTexts(JSON.stringify({ linkedin: "Long one", threads: "Main", x: "  " }), "Main")!], [["linkedin", "Long one"]]);
  assert.equal(parseChannelTexts(undefined, "Main")!.size, 0);
  for (const bad of ["{", "[]", "null", '{"threads":1}', JSON.stringify({ threads: "a".repeat(5001) })]) assert.equal(parseChannelTexts(bad, "Main"), null, bad);
});

test("best time stays silent until there is enough to compare", () => {
  assert.deepEqual(findBestTimes([post(1, 9, 100), post(2, 19, 900)], local), { posts: 2, hours: [], weekdays: [] });
  const sameHour = Array.from({ length: 12 }, (_, i) => post(i + 1, 9, 100));
  assert.deepEqual(findBestTimes(sameHour, local).hours, []);
});

test("best time compares each account with itself", () => {
  const big = [1, 2, 3, 4].flatMap((d) => [post(d, 9, 10_000, "big"), post(d, 19, 20_000, "big")]);
  const small = [1, 2, 3, 4].flatMap((d) => [post(d, 9, 10, "small"), post(d, 19, 20, "small")]);
  const best = findBestTimes([...big, ...small], local);
  assert.equal(best.posts, 16);
  assert.deepEqual(best.hours.map((slot) => slot.value), [18]);
  assert.ok(best.hours[0].lift > 1.2 && best.hours[0].lift < 1.34);
});

test("one viral post does not make a best time", () => {
  const rows = [...Array.from({ length: 9 }, (_, i) => post(i + 1, 9, 100)), post(10, 21, 50_000)];
  assert.ok(!findBestTimes(rows, local).hours.some((slot) => slot.value === 21));
});

test("suggested times are in the future and on the best days", () => {
  const slot = (value: number) => ({ value, lift: 1.3, posts: 4 });
  assert.deepEqual(suggestTimes({ posts: 9, hours: [slot(18)], weekdays: [slot(5)] }, "2027-01-01T20:00"), ["2027-01-08T19:00", "2027-01-15T19:00"]);
  assert.deepEqual(suggestTimes({ posts: 9, hours: [slot(18)], weekdays: [] }, "2027-01-01T13:00", 2), ["2027-01-01T19:00", "2027-01-02T19:00"]);
  assert.deepEqual(suggestTimes({ posts: 9, hours: [], weekdays: [slot(5)] }, "2027-01-01T13:00"), []);
});
