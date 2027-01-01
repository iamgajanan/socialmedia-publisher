import { NextResponse } from "next/server";

import { cancelSubscription } from "@/lib/billing/razorpay";
import { withBillingOwner } from "@/lib/billing/request";
import { createAdminClient } from "@/lib/supabase/admin";

/** Stops the next charge. The plan stays until the paid month is over. */
export async function POST() {
  return withBillingOwner("cancel", async ({ workspaceId }) => {
    const admin = createAdminClient();
    const { data: workspace, error } = await admin.from("socialmedia_workspaces").select("razorpay_subscription_id, billing_cancels_at_period_end").eq("id", workspaceId).single();
    if (error) throw new Error(error.message);
    if (!workspace.razorpay_subscription_id) return NextResponse.json({ error: "There is no subscription to cancel." }, { status: 400 });
    if (!workspace.billing_cancels_at_period_end) {
      await cancelSubscription(workspace.razorpay_subscription_id, true);
      const { error: updateError } = await admin.from("socialmedia_workspaces").update({ billing_cancels_at_period_end: true, updated_at: new Date().toISOString() }).eq("id", workspaceId);
      if (updateError) throw new Error(updateError.message);
    }
    return NextResponse.json({ ok: true });
  });
}
