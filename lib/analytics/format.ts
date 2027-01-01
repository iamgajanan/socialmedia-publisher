export function formatMetric(value: number | null | undefined) {
  if (value === null || value === undefined) return "–";
  return new Intl.NumberFormat("en-IN", { notation: value > 99_999 ? "compact" : "standard", maximumFractionDigits: 1 }).format(value);
}
