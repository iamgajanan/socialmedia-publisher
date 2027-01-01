import { createHmac, timingSafeEqual } from "node:crypto";

function matches(content: string, signature: string | null | undefined, secret: string) {
  if (!signature) return false;
  const expected = Buffer.from(createHmac("sha256", secret).update(content, "utf8").digest("hex"));
  const actual = Buffer.from(signature);
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

/** What the checkout window returns after a payment. */
export const isCheckoutSignature = (paymentId: string, subscriptionId: string, signature: string, keySecret: string) => matches(`${paymentId}|${subscriptionId}`, signature, keySecret);

export const isWebhookSignature = (rawBody: string, signature: string | null, webhookSecret: string) => matches(rawBody, signature, webhookSecret);
