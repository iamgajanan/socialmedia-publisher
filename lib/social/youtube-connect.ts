/**
 * Google shows its "hasn't verified this app" warning until OAuth verification is approved.
 * Set this to true after approval: YouTube links then go straight to Google again.
 */
export const GOOGLE_APP_VERIFIED: boolean = false;

/** The name Google shows in the "Go to … (unsafe)" link while the app is unverified. */
export const GOOGLE_WARNING_APP_NAME = "omnidecoder.live";

export function connectHref(platform: string, userId: string, verified: boolean = GOOGLE_APP_VERIFIED) {
  const user = encodeURIComponent(userId);
  if (platform === "youtube" && !verified) return `/connect-accounts/youtube?user=${user}`;
  return `/api/social/oauth/start/${platform}?user=${user}`;
}

/** True only when YouTube itself says the Google account has no channel, not for other API failures. */
export function isYoutubeChannelMissing(status: number, payload: unknown) {
  const root = payload && typeof payload === "object" ? payload as { items?: unknown; error?: unknown } : {};
  if (status >= 200 && status < 300) return !Array.isArray(root.items) || root.items.length === 0;
  const error = root.error && typeof root.error === "object" ? root.error as { errors?: unknown } : {};
  return Array.isArray(error.errors) && error.errors.some((item) => (item as { reason?: unknown } | null)?.reason === "youtubeSignupRequired");
}
