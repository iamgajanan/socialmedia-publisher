import "server-only";

import { cache } from "react";
import { redirect } from "next/navigation";

import { normalizeTimeZone } from "@/lib/scheduling/timezone";
import { getSession } from "@/lib/supabase/session";
import { loadMemberships } from "./membership";

export const VIEW_ONLY = "You can look at this workspace, but not change it. Ask its owner for editing access.";

/**
 * Who is signed in and whose content they work on. Posts, media and numbers belong to the
 * workspace owner, so `profileId` is the owner's id, also for team members.
 */
export const getActor = cache(async () => {
  const { supabase, userId } = await getSession();
  if (!userId) redirect("/auth/login");
  const { profile, active } = await loadMemberships(userId);
  if (!active) throw new Error("Your workspace has not been initialized yet.");
  const workspace = active.socialmedia_workspaces;
  const isOwner = workspace.owner_profile_id === userId;
  return {
    supabase,
    userId,
    profileId: workspace.owner_profile_id,
    workspaceId: active.workspace_id,
    isOwner,
    canEdit: active.role !== "viewer",
    timezone: normalizeTimeZone(isOwner ? profile?.timezone : workspace.timezone),
  };
});
