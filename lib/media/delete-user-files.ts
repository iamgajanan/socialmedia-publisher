import "server-only";

import type { createAdminClient } from "@/lib/supabase/admin";

const PAGE = 1000;

/** Removes every upload of a deleted account. */
export async function deleteUserFiles(admin: ReturnType<typeof createAdminClient>, userId: string) {
  const bucket = admin.storage.from("social-media-assets");
  for (let round = 0; round < 50; round += 1) {
    const { data, error } = await bucket.list(userId, { limit: PAGE });
    if (error) throw new Error(error.message);
    if (!data?.length) return;
    const { error: removeError } = await bucket.remove(data.map((file) => `${userId}/${file.name}`));
    if (removeError) throw new Error(removeError.message);
  }
}
