import { NextResponse } from "next/server";
import { z } from "zod";

import { withBillingOwner } from "@/lib/billing/request";
import { isCheckoutSignature } from "@/lib/billing/signature";
import { syncSubscription } from "@/lib/billing/sync";

const schema = z.object({
  razorpay_payment_id: z.string().regex(/^pay_\w+$/),
  razorpay_subscription_id: z.string().regex(/^sub_\w+$/),
  razorpay_signature: z.string().min(1).max(200),
});

/** Called right after paying, so the new plan shows without waiting for the webhook. */
export async function POST(request: Request) {
  return withBillingOwner("verify", async ({ workspaceId }) => {
    const parsed = schema.safeParse(await request.json().catch(() => null));
    const secret = process.env.RAZORPAY_KEY_SECRET?.trim() ?? "";
    if (!parsed.success || !isCheckoutSignature(parsed.data.razorpay_payment_id, parsed.data.razorpay_subscription_id, parsed.data.razorpay_signature, secret)) {
      return NextResponse.json({ error: "The payment could not be verified." }, { status: 400 });
    }
    const result = await syncSubscription(parsed.data.razorpay_subscription_id, workspaceId);
    return NextResponse.json({ active: result.applied });
  });
}
