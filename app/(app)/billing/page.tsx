import { BillingPage } from "@/components/billing/billing-page";
import { canBuyPlans, getBillingMode } from "@/lib/billing/availability";
import { formatDateTime } from "@/lib/scheduling/format-date-time";
import { createAdminClient } from "@/lib/supabase/admin";
import { getActor } from "@/lib/workspace/actor";
import { getCurrentWorkspace } from "@/lib/workspace/server";

export const instant = false;
export const metadata = { title: "Plan | OmniSocial" };

export default async function BillingRoute() {
  const [context, { timezone }] = await Promise.all([getCurrentWorkspace(), getActor()]);
  const canBuy = canBuyPlans(context.email);
  const admin = createAdminClient();
  const [{ data: plans, error }, { data: billing }] = await Promise.all([
    admin.from("socialmedia_plans").select("code, name, monthly_price_inr, max_users, max_social_accounts, max_team_members, monthly_post_limit, unlimited_publishing").order("monthly_price_inr", { ascending: true }),
    canBuy ? admin.from("socialmedia_workspaces").select("razorpay_subscription_id, billing_period_end, billing_cancels_at_period_end").eq("id", context.workspace.id).maybeSingle() : { data: null },
  ]);
  if (error) throw new Error("The plans could not be loaded.");

  return (
    <BillingPage
      plans={(plans ?? []).map((plan) => ({ code: plan.code, name: plan.name, price: Number(plan.monthly_price_inr), users: plan.max_users, accounts: plan.max_social_accounts, team: plan.max_team_members, posts: plan.unlimited_publishing ? null : plan.monthly_post_limit }))}
      currentPlan={context.plan.code}
      paymentFailed={context.workspace.subscription_status === "past_due"}
      subscribed={Boolean(billing?.razorpay_subscription_id)}
      periodEnd={billing?.billing_period_end ? formatDateTime(billing.billing_period_end, timezone) : null}
      cancels={Boolean(billing?.billing_cancels_at_period_end)}
      canBuy={canBuy}
      testMode={getBillingMode() === "test"}
    />
  );
}
