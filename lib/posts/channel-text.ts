export const MAX_TEXT = 5000;

/** Reads the texts per platform sent by the composer. Empty or identical texts mean "same as the post". */
export function parseChannelTexts(raw: unknown, content: string): Map<string, string> | null {
  const texts = new Map<string, string>();
  if (typeof raw !== "string" || !raw) return texts;
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof value !== "object" || value === null || Array.isArray(value)) return null;
  for (const [platform, text] of Object.entries(value)) {
    if (typeof text !== "string" || text.length > MAX_TEXT) return null;
    if (text.trim() && text !== content) texts.set(platform, text);
  }
  return texts;
}
