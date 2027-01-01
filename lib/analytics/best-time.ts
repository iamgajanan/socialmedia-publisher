export type TimedResult = { accountId: string; publishedAt: string; views: number };
export type TimeSlot = { value: number; lift: number; posts: number };
export type BestTimes = { posts: number; hours: TimeSlot[]; weekdays: TimeSlot[] };

/** Below this many posts a "best time" would be luck. */
export const MIN_POSTS = 8;
export const HOUR_BLOCK = 3;
const MIN_PER_SLOT = 3;
const MIN_LIFT = 1.1;
// Each slot starts with this many average posts, so a few lucky ones cannot win.
const PRIOR = 2;

/**
 * Finds when posts do better than that account's own average. Comparing within an account
 * keeps a big channel from deciding the answer for a small one.
 */
export function findBestTimes(results: TimedResult[], local: (at: string) => { weekday: number; hour: number }): BestTimes {
  const byAccount = new Map<string, TimedResult[]>();
  for (const result of results) byAccount.set(result.accountId, [...(byAccount.get(result.accountId) ?? []), result]);

  const scored: { weekday: number; block: number; score: number }[] = [];
  for (const own of byAccount.values()) {
    const average = own.reduce((total, result) => total + result.views, 0) / own.length;
    if (own.length < 2 || average <= 0) continue;
    for (const result of own) {
      const { weekday, hour } = local(result.publishedAt);
      // Capped, so one viral post does not decide everything.
      scored.push({ weekday, block: Math.floor(hour / HOUR_BLOCK) * HOUR_BLOCK, score: Math.min(result.views / average, 3) });
    }
  }
  if (scored.length < MIN_POSTS) return { posts: scored.length, hours: [], weekdays: [] };
  return { posts: scored.length, hours: rank(scored, "block"), weekdays: rank(scored, "weekday") };
}

function rank(scored: { weekday: number; block: number; score: number }[], key: "weekday" | "block"): TimeSlot[] {
  const groups = new Map<number, number[]>();
  for (const item of scored) groups.set(item[key], [...(groups.get(item[key]) ?? []), item.score]);
  // With everything at one time there is nothing to compare.
  if (groups.size < 2) return [];
  return [...groups]
    .filter(([, scores]) => scores.length >= MIN_PER_SLOT)
    .map(([value, scores]) => ({ value, posts: scores.length, lift: (scores.reduce((a, b) => a + b, 0) + PRIOR) / (scores.length + PRIOR) }))
    .filter((slot) => slot.lift >= MIN_LIFT)
    .sort((a, b) => b.lift - a.lift)
    .slice(0, 2);
}

/** The next moments that match, as "YYYY-MM-DDTHH:mm" in workspace time. */
export function suggestTimes(best: BestTimes, now: string, count = 3): string[] {
  if (!best.hours.length) return [];
  const [year, month, day] = now.slice(0, 10).split("-").map(Number);
  const weekdays = new Set(best.weekdays.map((slot) => slot.value));
  const times: string[] = [];
  for (let offset = 0; offset < 15 && times.length < count; offset += 1) {
    const date = new Date(Date.UTC(year, month - 1, day + offset));
    if (weekdays.size && !weekdays.has(date.getUTCDay())) continue;
    // One hour into the block.
    const local = `${date.toISOString().slice(0, 10)}T${String(best.hours[0].value + 1).padStart(2, "0")}:00`;
    if (local > now) times.push(local);
  }
  return times;
}
