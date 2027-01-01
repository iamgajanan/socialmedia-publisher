"use client";

import { useEffect, useState } from "react";
import { Check, ExternalLink } from "lucide-react";

import { StatusDot } from "@/components/common/delivery";
import { PageHeader } from "@/components/common/page-header";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { useToast } from "@/components/ui/toast-provider";
import { PAID_PLANS_AVAILABLE } from "@/lib/billing/availability";
import { cn } from "@/lib/utils";

const plans = [
  { code: "free", name: "Free", usd: "$0", users: 1, accounts: 10, posts: "10 posts a month", description: "Try OmniSocial with one publishing user.", popular: false },
  { code: "starter", name: "Starter", usd: "$9", users: 5, accounts: 10, posts: "Unlimited posts", description: "A simple publishing workspace for individuals and small businesses.", popular: false },
  { code: "pro", name: "Pro", usd: "$19", users: 20, accounts: 30, posts: "Unlimited posts", description: "More publishing users and destinations for growing workflows.", popular: true },
  { code: "premium", name: "Premium", usd: "$29", users: 50, accounts: 100, posts: "Unlimited posts", description: "Built for larger publishing operations with many destinations.", popular: false },
] as const;

type BillingPageProps = {
  currentPlan: (typeof plans)[number]["code"];
  currentPlanName: string;
  subscriptionStatus: string;
  hasStripeCustomer: boolean;
  stripeConfigured: boolean;
  checkoutResult?: "success" | "cancelled";
};

export function BillingPage({ currentPlan, currentPlanName, subscriptionStatus, hasStripeCustomer, stripeConfigured, checkoutResult }: BillingPageProps) {
  const [loadingPlan, setLoadingPlan] = useState<string | null>(null);
  const [portalLoading, setPortalLoading] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    if (checkoutResult === "success") toast({ title: "Checkout completed", message: "Stripe is confirming your subscription. Your plan will update as soon as the webhook is processed.", variant: "success" });
    if (checkoutResult === "cancelled") toast({ title: "Checkout cancelled", message: "No subscription changes were made.", variant: "error" });
  }, [checkoutResult, toast]);

  async function startCheckout(plan: Exclude<(typeof plans)[number]["code"], "free">) {
    setLoadingPlan(plan);
    try {
      const response = await fetch("/api/billing/checkout", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ plan }) });
      const data = (await response.json()) as { url?: string; error?: string };
      if (!response.ok || !data.url) throw new Error(data.error || "Unable to start checkout.");
      window.location.assign(data.url);
    } catch (error) {
      toast({ title: "Billing unavailable", message: error instanceof Error ? error.message : "Unable to start checkout.", variant: "error" });
      setLoadingPlan(null);
    }
  }

  async function openPortal() {
    setPortalLoading(true);
    try {
      const response = await fetch("/api/billing/portal", { method: "POST" });
      const data = (await response.json()) as { url?: string; error?: string };
      if (!response.ok || !data.url) throw new Error(data.error || "Unable to open billing portal.");
      window.location.assign(data.url);
    } catch (error) {
      toast({ title: "Billing portal unavailable", message: error instanceof Error ? error.message : "Unable to open billing portal.", variant: "error" });
      setPortalLoading(false);
    }
  }

  const statusLabel = subscriptionStatus === "active" ? "Active" : subscriptionStatus === "past_due" ? "Payment issue" : subscriptionStatus === "cancelled" ? "Cancelled" : !PAID_PLANS_AVAILABLE || currentPlan === "free" ? "Your plan" : "Not active";

  const visiblePlans = PAID_PLANS_AVAILABLE ? plans : plans.filter((plan) => plan.code === "free" || plan.code === currentPlan);

  return (
    <div className="space-y-6">
      <PageHeader title="Plan" description={PAID_PLANS_AVAILABLE ? "Every plan includes scheduling, analytics and post history" : "OmniSocial is free for now. Paid plans with more posts and users are coming."}>
        {hasStripeCustomer && <Button variant="outline" size="sm" onClick={openPortal} disabled={portalLoading}>{portalLoading && <Spinner />}Manage billing<ExternalLink /></Button>}
      </PageHeader>

      {checkoutResult === "success" && <Alert><AlertTitle>Payment received</AlertTitle><AlertDescription>Your plan updates as soon as the payment is confirmed. Refresh this page in a minute.</AlertDescription></Alert>}
      {checkoutResult === "cancelled" && <Alert><AlertTitle>Checkout cancelled</AlertTitle><AlertDescription>Your plan has not changed.</AlertDescription></Alert>}
      {PAID_PLANS_AVAILABLE && !stripeConfigured && <Alert><AlertTitle>Checkout is not open yet</AlertTitle><AlertDescription>You can compare plans, but not buy one.</AlertDescription></Alert>}

      <div className={cn("grid gap-px overflow-hidden rounded-xl border bg-border shadow-xs *:bg-card", visiblePlans.length > 1 ? "sm:grid-cols-2 xl:grid-cols-4" : "max-w-md")}>
        {visiblePlans.map((plan) => {
          const selected = currentPlan === plan.code;
          const loading = loadingPlan === plan.code;
          return (
            <section key={plan.code} className="flex flex-col p-5">
              <div className="flex items-center justify-between gap-3"><h2 className="text-base font-medium">{selected ? currentPlanName : plan.name}</h2>{selected && <span className="flex items-center gap-2 text-sm text-muted-foreground"><StatusDot status={subscriptionStatus === "past_due" ? "failed" : "published"} />{statusLabel}</span>}</div>
              <p className="mt-4"><span className="text-[1.75rem] leading-none font-medium tabular-nums">{plan.code === "free" ? "₹0" : plan.usd}</span>{plan.code !== "free" && <span className="text-sm text-muted-foreground"> a month</span>}</p>
              <ul className="mt-5 mb-6 space-y-2 text-sm">{[plan.posts, `${plan.users} publishing ${plan.users === 1 ? "user" : "users"}`, `${plan.accounts} connected accounts`].map((item) => <li key={item} className="flex items-start gap-2.5"><Check className="mt-0.5 size-4 shrink-0 text-muted-foreground" strokeWidth={1.6} />{item}</li>)}</ul>
              {PAID_PLANS_AVAILABLE && <Button className="mt-auto" variant={plan.popular && !selected ? "default" : "outline"} disabled={loading || selected || plan.code === "free" || !stripeConfigured} onClick={() => plan.code !== "free" && startCheckout(plan.code)}>{loading && <Spinner />}{selected ? "Your plan" : plan.code === "free" ? "Included" : `Choose ${plan.name}`}</Button>}
            </section>
          );
        })}
      </div>
      {PAID_PLANS_AVAILABLE && <p className="text-sm text-muted-foreground">Prices are in US dollars. Payment is handled by Stripe, and OmniSocial never sees your card.</p>}
    </div>
  );
}
