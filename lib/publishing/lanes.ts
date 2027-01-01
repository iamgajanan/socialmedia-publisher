/** These networks fetch the file themselves, so many can run at once without using memory here. */
const FETCH_THEMSELVES = new Set(["facebook", "instagram", "threads"]);

/**
 * Groups deliveries that may run side by side. Networks that need the whole file uploaded
 * through this server share one lane, so only one large video is in memory at a time.
 */
export function getDeliveryLanes<T extends { account: { platform: string } }>(rows: T[]): T[][] {
  const uploads = rows.filter((row) => !FETCH_THEMSELVES.has(row.account.platform));
  return [...rows.filter((row) => FETCH_THEMSELVES.has(row.account.platform)).map((row) => [row]), ...(uploads.length ? [uploads] : [])];
}
