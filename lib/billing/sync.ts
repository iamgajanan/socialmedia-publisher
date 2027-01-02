import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";
import { fetchSubscription, listRecentSubscriptions, stopCharging } from "./razorpay";
import { findPaidSubscriptions, getPlanEffect, isPaidPlan, notesOf } from "./subscription-state";

/**
 * Makes the workspace match what Razorpay says right now. Messages can arrive twice or out of
 * order, so they only tell us which subscription to look at, never what its state is.
 */
export async function syncSubscription(subscriptionId: string, expectedWorkspaceId?: string, triesLeft = 3): Promise<{ applied: boolean; status?: string }> {
  const subscription = await fetchSubscription(subscriptionId);
  const notes = notesOf(subscription);
  const workspaceId = notes.workspace_id;
  // Subscriptions of other apps on the same Razorpay account are not ours.
  if (notes.app !== "omnisocial" || !workspaceId || !isPaidPlan(notes.plan)) return { applied: false };
  if (expectedWorkspaceId && expectedWorkspaceId !== workspaceId) return { applied: false };

  const admin = createAdminClient();
  const { data: workspace, error } = await admin.from("socialmedia_workspaces").select("id, razorpay_subscription_id").eq("id", workspaceId).maybeSingle();
  if (error) throw new Error(error.message);
  if (!workspace) {
    // The account was deleted. Nobody should be charged for it.
    await stopCharging(subscription.id);
    return { applied: false };
  }

  const previousId = workspace.razorpay_subscription_id as string | null;
  const isCurrent = previousId === subscription.id;
  const effect = getPlanEffect(subscription.status);
  // An older or unfinished subscription must not change the plan of the current one.
  if (!isCurrent && effect.plan !== "paid") return { applied: false };
  if (effect.status === "incomplete") return { applied: false };

  const patch: Record<string, unknown> = {
    subscription_status: effect.status,
    razorpay_subscription_id: effect.plan === "free" ? null : subscription.id,
    billing_period_end: subscription.current_end && effect.plan !== "free" ? new Date(subscription.current_end * 1000).toISOString() : null,
    updated_at: new Date().toISOString(),
  };
  if (!isCurrent || effect.plan === "free") patch.billing_cancels_at_period_end = false;
  if (effect.plan !== "keep") {
    const code = effect.plan === "paid" ? notes.plan : "free";
    const { data: plan, error: planError } = await admin.from("socialmedia_plans").select("id").eq("code", code).single();
    if (planError) throw new Error(planError.message);
    patch.plan_id = plan.id;
  }
  // After a change of plan only the new subscription may keep charging. This comes before saving:
  // if it fails, the old subscription is still on record and the next try ends it.
  if (!isCurrent && previousId) await stopCharging(previousId);

  // Two messages can be handled at once. Only save if nobody else changed the subscription meanwhile.
  const update = admin.from("socialmedia_workspaces").update(patch).eq("id", workspaceId);
  const { data: saved, error: updateError } = await (previousId ? update.eq("razorpay_subscription_id", previousId) : update.is("razorpay_subscription_id", null)).select("id");
  if (updateError) throw new Error(updateError.message);
  if (!saved?.length) {
    if (triesLeft <= 1) throw new Error("The subscription kept changing while it was saved.");
    return syncSubscription(subscriptionId, expectedWorkspaceId, triesLeft - 1);
  }
  return { applied: true, status: subscription.status };
}

/** Finds a payment of this workspace that the app was never told about. */
export async function findMissedPayment(workspaceId: string) {
  const [newest, ...older] = findPaidSubscriptions(await listRecentSubscriptions(), workspaceId);
  if (!newest) return { applied: false };
  const result = await syncSubscription(newest.id, workspaceId);
  // Someone who saw no change may have paid twice. Only the newest may keep charging.
  if (result.applied) for (const extra of older) await stopCharging(extra.id);
  return result;
}

/**
 * Right after paying, Razorpay can need a few seconds before the subscription is active.
 */
export async function syncAfterPayment(subscriptionId: string, workspaceId: string) {
  for (let attempt = 0; attempt < 5; attempt += 1) {
    if (attempt) await new Promise((resolve) => setTimeout(resolve, 2000));
    const result = await syncSubscription(subscriptionId, workspaceId);
    if (result.applied) return result;
  }
  return { applied: false };
}

/** Daily safety net for messages from Razorpay that never arrived. */
export async function syncOverdueSubscriptions() {
  const { data, error } = await createAdminClient()
    .from("socialmedia_workspaces")
    .select("razorpay_subscription_id")
    .not("razorpay_subscription_id", "is", null)
    .or(`billing_period_end.is.null,billing_period_end.lt.${new Date().toISOString()},subscription_status.neq.active`)
    .limit(100);
  if (error) throw new Error(error.message);
  let failed = 0;
  for (const row of data ?? []) {
    await syncSubscription(String(row.razorpay_subscription_id)).catch((syncError) => {
      failed += 1;
      console.error("billing_sync_failed", syncError instanceof Error ? syncError.message : "Unknown error");
    });
  }
  return { checked: data?.length ?? 0, failed };
}
