import { createHash } from "node:crypto";

export const LEAKED_PASSWORD = "This password is known from data leaks, so others can guess it. Try three or four random words, or let your phone suggest one.";

/**
 * Checks Have I Been Pwned. Only the first five characters of the password's SHA-1 hash are
 * sent, never the password. If the service cannot be reached the password is accepted, so an
 * outage there cannot stop people from signing up.
 */
export async function isLeakedPassword(password: string, request: typeof fetch = fetch): Promise<boolean> {
  const hash = createHash("sha1").update(password).digest("hex").toUpperCase();
  try {
    const response = await request(`https://api.pwnedpasswords.com/range/${hash.slice(0, 5)}`, {
      headers: { "Add-Padding": "true" },
      cache: "no-store",
      signal: AbortSignal.timeout(3000),
    });
    if (!response.ok) return false;
    const suffix = hash.slice(5);
    return (await response.text()).split("\n").some((line) => {
      const [candidate, count] = line.trim().split(":");
      // Padding rows have a count of zero.
      return candidate === suffix && Number(count) > 0;
    });
  } catch {
    return false;
  }
}
