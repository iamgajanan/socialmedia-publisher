import { SUPPORT_EMAIL } from "../support.ts";

export type BillingMode = "off" | "test" | "live";

/** Payments are open once all Razorpay keys are set. Test keys start with "rzp_test_". */
export function getBillingMode(env: Record<string, string | undefined> = process.env): BillingMode {
  const key = env.RAZORPAY_KEY_ID?.trim();
  if (!key || !env.RAZORPAY_KEY_SECRET?.trim() || !env.RAZORPAY_WEBHOOK_SECRET?.trim()) return "off";
  return key.startsWith("rzp_live_") ? "live" : "test";
}

/**
 * With test keys anyone could get a paid plan with a test card, so only the testers may buy.
 * With live keys everyone can.
 */
export function canBuyPlans(email: string | null | undefined, env: Record<string, string | undefined> = process.env) {
  const mode = getBillingMode(env);
  if (mode !== "test") return mode === "live";
  const testers = (env.BILLING_TEST_EMAILS?.trim() || SUPPORT_EMAIL).split(",").map((item) => item.trim().toLowerCase()).filter(Boolean);
  return Boolean(email && testers.includes(email.trim().toLowerCase()));
}
