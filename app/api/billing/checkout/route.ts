import { NextResponse } from "next/server";
import { z } from "zod";

import { createSubscription, getRazorpayPlanId } from "@/lib/billing/razorpay";
import { withBillingOwner } from "@/lib/billing/request";
import { PAID_PLANS } from "@/lib/billing/subscription-state";
import { createAdminClient } from "@/lib/supabase/admin";

const schema = z.object({ plan: z.enum(PAID_PLANS) });

/** Prepares a subscription. Nothing is charged until the person pays in the Razorpay window. */
export async function POST(request: Request) {
  return withBillingOwner("checkout", async ({ workspaceId, email }) => {
    const parsed = schema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ error: "Choose a valid plan." }, { status: 400 });
    // The price comes from our own table, never from the browser.
    const { data: plan, error } = await createAdminClient().from("socialmedia_plans").select("name, monthly_price_inr").eq("code", parsed.data.plan).single();
    if (error || !(Number(plan.monthly_price_inr) > 0)) throw new Error("The plan has no price.");
    const planId = await getRazorpayPlanId({ code: parsed.data.plan, name: plan.name, monthlyInr: Number(plan.monthly_price_inr) });
    const subscription = await createSubscription(planId, { workspace_id: workspaceId, plan: parsed.data.plan });
    return NextResponse.json({ key: process.env.RAZORPAY_KEY_ID?.trim(), subscriptionId: subscription.id, planName: plan.name, email });
  });
}
