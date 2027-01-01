export type MetricRow = { post_platform_id: string; platform: string; captured_at: string; impressions: number | null; reach?: number | null; likes: number | null; comments: number | null; shares: number | null; saves?: number | null; clicks?: number | null; video_views?: number | null };
export type DailyPoint = { day: string; views: number; reach: number; interactions: number; clicks: number };

const n = (value: number | null | undefined) => Number(value ?? 0);

/** Networks report either impressions or video views, never a useful mix of both. */
export const viewsOf = (row: Pick<MetricRow, "impressions" | "video_views">) => Math.max(n(row.impressions), n(row.video_views));
export const interactionsOf = (row: Pick<MetricRow, "likes" | "comments" | "shares" | "saves">) => n(row.likes) + n(row.comments) + n(row.shares) + n(row.saves);

/** The newest reading for each delivery. Rows must be sorted newest first. */
export function latestPerDelivery<T extends { post_platform_id: string }>(rows: T[]) {
  const latest = new Map<string, T>();
  for (const row of rows) if (!latest.has(row.post_platform_id)) latest.set(row.post_platform_id, row);
  return [...latest.values()];
}

/**
 * Running totals per day. Networks report lifetime numbers, so a day keeps each delivery's
 * newest reading so far and days without a reading carry the last one forward.
 */
export function dailyTotals(rows: MetricRow[], days: string[], toDay: (value: string) => string): DailyPoint[] {
  const byDay = new Map<string, MetricRow[]>();
  for (const row of [...rows].sort((a, b) => a.captured_at.localeCompare(b.captured_at))) {
    const day = toDay(row.captured_at);
    byDay.set(day, [...(byDay.get(day) ?? []), row]);
  }
  const current = new Map<string, MetricRow>();
  return days.map((day) => {
    for (const row of byDay.get(day) ?? []) current.set(row.post_platform_id, row);
    const point = { day, views: 0, reach: 0, interactions: 0, clicks: 0 };
    for (const row of current.values()) {
      point.views += viewsOf(row);
      point.reach += n(row.reach);
      point.interactions += interactionsOf(row);
      point.clicks += n(row.clicks);
    }
    return point;
  });
}
