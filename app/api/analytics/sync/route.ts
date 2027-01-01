import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getActiveMembership } from "@/lib/workspace/membership";
import { syncAnalyticsForProfile } from "@/lib/analytics/sync";

export const maxDuration = 60;

export async function POST() {
  const supabase = await createClient();
  const { data: claims, error } = await supabase.auth.getClaims();
  if (error || !claims?.claims?.sub) return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  const membership = await getActiveMembership(String(claims.claims.sub));
  if (!membership || membership.role === "viewer") return NextResponse.json({ ok: false, error: "You cannot update the numbers in this workspace." }, { status: 403 });
  const profileId = membership.ownerId;
  const admin = createAdminClient();

  // The analytics sync table was introduced after the provider snapshot tables.
  // Keep syncing functional for legacy production databases where that migration
  // has not been applied yet; sync health is optional metadata, not a prerequisite.
  const { data: run, error: runStartError } = await admin
    .from("socialmedia_analytics_sync_runs")
    .insert({ profile_id: profileId, status: "running", started_at: new Date().toISOString() })
    .select("id")
    .maybeSingle();
  if (runStartError) console.error("analytics_sync_run_start_failed", { profileId, code: runStartError.code, message: runStartError.message });
  const effectiveRunId = run?.id;

  try {
    const result = await syncAnalyticsForProfile(profileId, effectiveRunId);
    return NextResponse.json({ ok: true, ...result, ...(effectiveRunId ? { runId: effectiveRunId } : {}) });
  } catch (syncError) {
    if (effectiveRunId) {
      await admin
        .from("socialmedia_analytics_sync_runs")
        .update({
          status: "failed",
          finished_at: new Date().toISOString(),
          error_count: 1,
          errors: [{ error: syncError instanceof Error ? syncError.message : "Analytics sync failed." }],
        })
        .eq("id", effectiveRunId);
    }
    return NextResponse.json({ ok: false, error: syncError instanceof Error ? syncError.message : "Analytics sync failed.", ...(effectiveRunId ? { runId: effectiveRunId } : {}) }, { status: 500 });
  }
}
