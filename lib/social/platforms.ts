const NAMES: Record<string, string> = {
  facebook: "Facebook",
  instagram: "Instagram",
  threads: "Threads",
  linkedin: "LinkedIn",
  youtube: "YouTube",
  x: "X",
  tiktok: "TikTok",
  pinterest: "Pinterest",
  bluesky: "Bluesky",
  reddit: "Reddit",
  google_business_profile: "Google Business Profile",
};

export function platformName(platform: string | null | undefined) {
  if (!platform) return "Unknown channel";
  return NAMES[platform] ?? platform.replace(/_/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}

/** Sentences from older checks start with the raw platform id, such as "instagram requires media". */
export function withPlatformName(platform: string, message: string) {
  return message.startsWith(platform) ? platformName(platform) + message.slice(platform.length) : message;
}
