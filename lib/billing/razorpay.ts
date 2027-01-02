import "server-only";

import { isLive, type PaidPlan, type RazorpaySubscription } from "./subscription-state";

const API = "https://api.razorpay.com/v1";
// Razorpay needs an end. Ten years of months is the longest it allows for most methods.
const TOTAL_MONTHS = 120;

type RazorpayPlan = { id: string; period: string; interval: number; item: { amount: number; currency: string }; notes?: Record<string, string> | [] };

export class RazorpayError extends Error {
  constructor(message: string, readonly status: number) { super(message); }
}

async function call<T>(path: string, init: { method?: "GET" | "POST" | "PATCH"; body?: unknown } = {}): Promise<T> {
  const id = process.env.RAZORPAY_KEY_ID?.trim();
  const secret = process.env.RAZORPAY_KEY_SECRET?.trim();
  if (!id || !secret) throw new RazorpayError("Payments are not set up.", 503);
  const response = await fetch(`${API}${path}`, {
    method: init.method ?? "GET",
    headers: { Authorization: `Basic ${Buffer.from(`${id}:${secret}`).toString("base64")}`, ...(init.body ? { "Content-Type": "application/json" } : {}) },
    ...(init.body ? { body: JSON.stringify(init.body) } : {}),
    cache: "no-store",
    signal: AbortSignal.timeout(20_000),
  });
  const data = await response.json().catch(() => ({})) as T & { error?: { description?: string } };
  if (!response.ok) throw new RazorpayError(data.error?.description ?? `Razorpay answered with ${response.status}.`, response.status);
  return data;
}

/** The Razorpay plan for a price. Made on first use, and a new one when the price changes. */
export async function getRazorpayPlanId(plan: { code: PaidPlan; name: string; monthlyInr: number }) {
  const amount = plan.monthlyInr * 100;
  const { items } = await call<{ items: RazorpayPlan[] }>("/plans?count=100");
  const found = items.find((item) => item.period === "monthly" && item.interval === 1 && item.item.amount === amount && item.item.currency === "INR" && !Array.isArray(item.notes) && item.notes?.app === "omnisocial" && item.notes.plan === plan.code);
  if (found) return found.id;
  const created = await call<RazorpayPlan>("/plans", { method: "POST", body: { period: "monthly", interval: 1, item: { name: `OmniSocial ${plan.name}`, amount, currency: "INR" }, notes: { app: "omnisocial", plan: plan.code } } });
  return created.id;
}

export const createSubscription = (planId: string, notes: { workspace_id: string; plan: PaidPlan }) =>
  call<RazorpaySubscription>("/subscriptions", { method: "POST", body: { plan_id: planId, total_count: TOTAL_MONTHS, quantity: 1, customer_notify: 1, notes: { app: "omnisocial", ...notes } } });

export const fetchSubscription = (id: string) => call<RazorpaySubscription>(`/subscriptions/${encodeURIComponent(id)}`);

/** The latest subscriptions of the account, to find a payment whose message never arrived. */
export const listRecentSubscriptions = async () => (await call<{ items?: RazorpaySubscription[] }>("/subscriptions?count=100")).items ?? [];

export const cancelSubscription = (id: string, atPeriodEnd: boolean) =>
  call<RazorpaySubscription>(`/subscriptions/${encodeURIComponent(id)}/cancel`, { method: "POST", body: { cancel_at_cycle_end: atPeriodEnd ? 1 : 0 } });

/** Ends a subscription now. One that is already over, or belongs to other keys, needs nothing. */
export async function stopCharging(id: string) {
  try {
    const { status } = await fetchSubscription(id);
    if (!["cancelled", "completed", "expired"].includes(status)) await cancelSubscription(id, false);
  } catch (error) {
    if (error instanceof RazorpayError && (error.status === 400 || error.status === 404)) {
      const after = await fetchSubscription(id).catch(() => null);
      if (!after || !isLive(after.status)) return;
    }
    throw error;
  }
}
