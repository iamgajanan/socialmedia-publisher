"use server";

import { createAdminClient } from "@/lib/supabase/admin";
import { getActor, VIEW_ONLY } from "@/lib/workspace/actor";

const BUCKET = "social-media-assets";

function safeFileName(name: string) {
  const cleaned = name.normalize("NFKC").replace(/[^a-zA-Z0-9._-]+/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "");
  return cleaned.slice(-120) || "media";
}

export async function createMediaUploadUrl(fileName: string) {
  const { profileId, canEdit } = await getActor();
  if (!canEdit) throw new Error(VIEW_ONLY);

  const path = `${profileId}/${crypto.randomUUID()}-${safeFileName(fileName)}`;
  const admin = createAdminClient();
  const { data, error } = await admin.storage.from(BUCKET).createSignedUploadUrl(path);

  if (error || !data?.signedUrl) {
    throw new Error(error?.message ?? "Could not prepare the media upload.");
  }

  return { path, signedUrl: data.signedUrl };
}
