import { z } from "zod";

export const YOUTUBE_TITLE_MAX = 100;
export const YOUTUBE_DESCRIPTION_MAX = 5000;
export const YOUTUBE_TAGS_MAX_CHARS = 500;

// YouTube rejects angle brackets in titles, descriptions and tags.
const noAngleBrackets = (value: string) => !/[<>]/.test(value);
const ANGLE_BRACKETS_MESSAGE = "YouTube does not allow < or > in this field.";

/** YouTube counts separators, and quotes around tags that contain spaces. */
export function countYoutubeTagCharacters(tags: string[]): number {
  return tags.reduce((total, tag) => total + tag.length + (tag.includes(" ") ? 2 : 0), Math.max(0, tags.length - 1));
}

export const youtubeOptionsSchema = z.object({
  title: z.string().trim().min(1).max(YOUTUBE_TITLE_MAX)
    .refine((value) => !/[\r\n]/.test(value), "YouTube titles must be a single line.")
    .refine(noAngleBrackets, ANGLE_BRACKETS_MESSAGE)
    .optional(),
  description: z.string().max(YOUTUBE_DESCRIPTION_MAX).refine(noAngleBrackets, ANGLE_BRACKETS_MESSAGE).optional(),
  tags: z.array(z.string().trim().min(1).refine(noAngleBrackets, ANGLE_BRACKETS_MESSAGE)).max(60)
    .refine((tags) => countYoutubeTagCharacters(tags) <= YOUTUBE_TAGS_MAX_CHARS, "YouTube tags exceed 500 characters in total.")
    .optional(),
  privacy_status: z.enum(["public", "unlisted", "private"]).optional(),
  contains_synthetic_media: z.boolean().optional(),
}).strict();

export type YoutubeOptions = z.infer<typeof youtubeOptionsSchema>;

/** Per-post options win, then account metadata, then the post text. */
export function buildYoutubeMetadata(
  content: string,
  accountMetadata: Record<string, unknown>,
  options: YoutubeOptions = {},
) {
  const firstLine = content.split(/\r?\n/).map((line) => line.trim()).find(Boolean) ?? "";
  const fallbackTitle = Array.from(firstLine.replace(/[<>]/g, "")).slice(0, YOUTUBE_TITLE_MAX).join("").trim();
  return {
    snippet: {
      title: options.title ?? (accountMetadata.youtube_title ? String(accountMetadata.youtube_title) : fallbackTitle || "Untitled video"),
      description: options.description ?? content,
      ...(options.tags?.length ? { tags: options.tags } : {}),
      categoryId: String(accountMetadata.youtube_category_id ?? "22"),
    },
    status: {
      privacyStatus: options.privacy_status ?? String(accountMetadata.youtube_privacy_status ?? "public"),
      selfDeclaredMadeForKids: false,
      ...(options.contains_synthetic_media === undefined ? {} : { containsSyntheticMedia: options.contains_synthetic_media }),
    },
  };
}
