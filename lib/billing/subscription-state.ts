export const PAID_PLANS = ["starter", "pro", "premium"] as const;
export type PaidPlan = (typeof PAID_PLANS)[number];
export const isPaidPlan = (value: unknown): value is PaidPlan => PAID_PLANS.includes(value as PaidPlan);

export type RazorpaySubscription = {
  id: string;
  plan_id: string;
  status: string;
  current_end?: number | null;
  created_at?: number;
  ended_at?: number | null;
  has_scheduled_changes?: boolean;
  notes?: Record<string, string> | [];
};

export type PlanEffect = { plan: "paid" | "keep" | "free"; status: "active" | "past_due" | "incomplete" | "cancelled" };

/**
 * What a Razorpay status means for the workspace.
 * "pending" is a failed charge that Razorpay still retries, so the plan stays meanwhile.
 */
export function getPlanEffect(status: string): PlanEffect {
  if (status === "active" || status === "authenticated") return { plan: "paid", status: "active" };
  if (status === "pending") return { plan: "keep", status: "past_due" };
  if (status === "created") return { plan: "keep", status: "incomplete" };
  // halted, cancelled, completed, expired, paused
  return { plan: "free", status: "cancelled" };
}

export const isLive = (status: string) => status === "active" || status === "authenticated" || status === "pending";

/** The paid subscriptions of a workspace among the latest ones of the Razorpay account, newest first. */
export function findPaidSubscriptions(subscriptions: RazorpaySubscription[], workspaceId: string) {
  return subscriptions
    .filter((item) => {
      const notes = notesOf(item);
      return notes.app === "omnisocial" && notes.workspace_id === workspaceId && isPaidPlan(notes.plan) && getPlanEffect(item.status).plan === "paid";
    })
    .sort((a, b) => (b.created_at ?? 0) - (a.created_at ?? 0));
}

export function notesOf(subscription: Pick<RazorpaySubscription, "notes">): Record<string, string> {
  return subscription.notes && !Array.isArray(subscription.notes) ? subscription.notes : {};
}
