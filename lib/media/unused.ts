type StoredFile = { path: string; createdAt: string | null };

const GRACE_MS = 24 * 60 * 60 * 1000;

/** Files no post uses. New uploads are left out because someone may still be writing that post. */
export function findUnusedPaths(files: StoredFile[], postMedia: unknown[], now = Date.now()) {
  const used = new Set(postMedia.flatMap((media) => Array.isArray(media) ? media : []));
  return files
    .filter((file) => !used.has(file.path) && file.createdAt !== null && now - Date.parse(file.createdAt) > GRACE_MS)
    .map((file) => file.path);
}
