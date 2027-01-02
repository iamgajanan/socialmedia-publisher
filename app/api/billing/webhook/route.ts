import { NextResponse } from "next/server";

import { isWebhookSignature } from "@/lib/billing/signature";
import { syncSubscription } from "@/lib/billing/sync";
import { reportAppError } from "@/lib/ops/alerts";

export const maxDuration = 60;

/** Razorpay calls this when a subscription changes. An error makes Razorpay try again later. */
export async function POST(request: Request) {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET?.trim();
  if (!secret) return NextResponse.json({ error: "Not configured." }, { status: 503 });
  const body = await request.text();
  if (!isWebhookSignature(body, request.headers.get("x-razorpay-signature"), secret)) {
    // Strangers can send anything here, so only messages that look like Razorpay's are reported.
    if (request.headers.get("x-razorpay-signature") && request.headers.get("x-razorpay-event-id")) {
      await reportAppError({ source: "billing", message: "A Razorpay message was refused. RAZORPAY_WEBHOOK_SECRET in Vercel is not the same as the webhook's secret in Razorpay.", route: "webhook" });
    }
    return NextResponse.json({ error: "Invalid signature." }, { status: 400 });
  }

  try {
    const event = JSON.parse(body) as { event?: string; payload?: { subscription?: { entity?: { id?: string } } } };
    const subscriptionId = event.payload?.subscription?.entity?.id;
    if (event.event?.startsWith("subscription.") && subscriptionId) await syncSubscription(subscriptionId);
    return NextResponse.json({ received: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    console.error("billing_webhook_failed", message);
    await reportAppError({ source: "billing", message, route: "webhook" });
    return NextResponse.json({ error: "Try again later." }, { status: 500 });
  }
}
