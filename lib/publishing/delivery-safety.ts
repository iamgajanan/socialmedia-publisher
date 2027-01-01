/** Errors that say nothing about whether the network already published the post. */
const UNKNOWN_RESULT_CODES = new Set(["provider_timeout", "provider_unreachable", "missing_post_id", "missing_video_id", "http_408"]);

/**
 * True when the post may be online although we got an error. Only possible after the request
 * that publishes was sent; a clear refusal (4xx) means nothing was published.
 */
export function isResultUnknown(code: string, sent: boolean) {
  return sent && (UNKNOWN_RESULT_CODES.has(code) || /^http_5\d\d$/.test(code));
}

export type RecentPost = { id: string; text: string; createdAt: string };

const normalize = (text: string) => text.normalize("NFC").replace(/\s+/g, " ").trim().slice(0, 120).toLowerCase();

/** Finds the post we sent among the account's newest posts. Clocks may differ by a minute or two. */
export function findSentPost(recent: RecentPost[], text: string, sentAt: string, usedIds: ReadonlySet<string> = new Set()) {
  const earliest = Date.parse(sentAt) - 2 * 60_000;
  const wanted = normalize(text);
  return recent.find((post) => !usedIds.has(post.id) && Date.parse(post.createdAt) >= earliest && normalize(post.text) === wanted)?.id ?? null;
}

/** Shown when we cannot tell whether the post is online. Sending again is left to a person. */
export const UNKNOWN_RESULT_MESSAGE = "We lost the connection while sending, so this may already be online. Check the channel before you send it again.";
/** New posts take a moment to show up in the network's own list. */
export const LOOKUP_DELAY_MS = 3 * 60_000;
