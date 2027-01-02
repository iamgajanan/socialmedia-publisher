import { NextResponse } from "next/server";
import { z } from "zod";

import { withBillingOwner } from "@/lib/billing/request";
import { isCheckoutSignature } from "@/lib/billing/signature";
import { syncAfterPayment } from "@/lib/billing/sync";
import { reportAppError } from "@/lib/ops/alerts";

export const maxDuration = 60;

const schema = z.object({
  razorpay_payment_id: z.string().max(100).optional(),
  razorpay_subscription_id: z.string().regex(/^sub_\w+$/),
  razorpay_signature: z.string().max(200).optional(),
});

/**
 * Called right after paying, so the new plan shows without waiting for the webhook. What counts is
 * what Razorpay answers about the subscription, and that it was made for this workspace. The
 * signature proves nothing beyond that, so a wrong one is reported but does not hold up a paid plan.
 */
export async function POST(request: Request) {
  return withBillingOwner("verify", async ({ workspaceId }) => {
    const parsed = schema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ error: "The payment could not be confirmed." }, { status: 400 });
    const { razorpay_payment_id: paymentId = "", razorpay_subscription_id: subscriptionId, razorpay_signature: signature = "" } = parsed.data;
    const result = await syncAfterPayment(subscriptionId, workspaceId);
    if (result.applied && !isCheckoutSignature(paymentId, subscriptionId, signature, process.env.RAZORPAY_KEY_SECRET?.trim() ?? "")) {
      await reportAppError({ source: "billing", message: "A payment had an unexpected signature. RAZORPAY_KEY_SECRET in Vercel may be an old secret that stops working soon.", route: "verify" });
    }
    return NextResponse.json({ active: result.applied });
  });
}
