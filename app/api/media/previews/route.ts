import { NextResponse } from "next/server";
import { z } from "zod";

import { createAdminClient } from "@/lib/supabase/admin";
import { getSession } from "@/lib/supabase/session";
import { getActiveMembership } from "@/lib/workspace/membership";

const bodySchema = z.object({ paths: z.array(z.string().min(1).max(500)).min(1).max(100) });

/** Short-lived links for many private files in one call. Files of other workspaces are left out. */
export async function POST(request: Request) {
  const { userId } = await getSession();
  const membership = userId ? await getActiveMembership(userId) : null;
  if (!membership) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = bodySchema.safeParse(await request.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: "Invalid files." }, { status: 400 });

  const paths = [...new Set(body.data.paths)].filter((path) => path.startsWith(`${membership.ownerId}/`) && !path.includes(".."));
  if (!paths.length) return NextResponse.json({ urls: {} });
  const { data, error } = await createAdminClient().storage.from("social-media-assets").createSignedUrls(paths, 3600);
  if (error) return NextResponse.json({ error: "The files could not be previewed." }, { status: 502 });
  const urls = Object.fromEntries((data ?? []).flatMap((item) => item.path && item.signedUrl ? [[item.path, item.signedUrl]] : []));
  return NextResponse.json({ urls }, { headers: { "Cache-Control": "private, no-store" } });
}
