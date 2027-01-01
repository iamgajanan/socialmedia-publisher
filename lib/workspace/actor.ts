import "server-only";

import { cache } from "react";
import { redirect } from "next/navigation";

import { normalizeTimeZone } from "@/lib/scheduling/timezone";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { getActiveMembership } from "./membership";

export const VIEW_ONLY = "You can look at this workspace, but not change it. Ask its owner for editing access.";

/**
 * Who is signed in and whose content they work on. Posts, media and numbers belong to the
 * workspace owner, so `profileId` is the owner's id, also for team members.
 */
export const getActor = cache(async () => {
  const supabase = await createClient();
  const { data: claims, error } = await supabase.auth.getClaims();
  if (error || !claims?.claims?.sub) redirect("/auth/login");
  const userId = String(claims.claims.sub);
  const membership = await getActiveMembership(userId);
  if (!membership) throw new Error("Your workspace has not been initialized yet.");
  const { data: owner } = await createAdminClient().from("socialmedia_profiles").select("timezone").eq("id", membership.ownerId).maybeSingle();
  return {
    supabase,
    userId,
    profileId: membership.ownerId,
    workspaceId: membership.workspaceId,
    isOwner: membership.ownerId === userId,
    canEdit: membership.role !== "viewer",
    timezone: normalizeTimeZone(owner?.timezone),
  };
});
