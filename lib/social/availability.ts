/**
 * Platforms customers can connect and publish to today. The rest are built but not proven
 * (no API access, trial access only, or never tested), so the app hides them.
 * Add a platform here once a real post has gone out through it.
 */
const AVAILABLE_PLATFORMS: ReadonlySet<string> = new Set(["facebook", "instagram", "threads", "linkedin", "youtube"]);

export function isPlatformAvailable(platform: string) {
  return AVAILABLE_PLATFORMS.has(platform);
}
