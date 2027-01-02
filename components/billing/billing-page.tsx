"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Check } from "lucide-react";

import { ConfirmDialog } from "@/components/common/confirm-dialog";
import { StatusDot } from "@/components/common/delivery";
import { PageHeader } from "@/components/common/page-header";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { useToast } from "@/components/ui/toast-provider";
import { cn } from "@/lib/utils";

type Plan = { code: string; name: string; price: number; users: number; accounts: number; team: number; posts: number | null };
type Payment = { razorpay_payment_id: string; razorpay_subscription_id: string; razorpay_signature: string };
type Checkout = { open: () => void; on: (event: "payment.failed", handler: (response: { error?: { description?: string } }) => void) => void };
declare global { interface Window { Razorpay?: new (options: Record<string, unknown>) => Checkout } }

const SCRIPT = "https://checkout.razorpay.com/v1/checkout.js";

function loadCheckout() {
  return new Promise<void>((resolve, reject) => {
    if (window.Razorpay) return resolve();
    const script = document.createElement("script");
    script.src = SCRIPT;
    script.onload = () => resolve();
    script.onerror = () => { script.remove(); reject(new Error("The payment window could not be opened. Check your connection or ad blocker.")); };
    document.body.appendChild(script);
  });
}

async function post<T>(path: string, body?: unknown): Promise<T> {
  const response = await fetch(`/api/billing/${path}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body ?? {}) });
  const data = await response.json().catch(() => ({})) as T & { error?: string };
  if (!response.ok) throw new Error(data.error ?? "That did not work. Try again in a moment.");
  return data;
}

const count = (value: number, one: string, many: string) => `${value} ${value === 1 ? one : many}`;
const rupees = (value: number) => `₹${value.toLocaleString("en-IN")}`;

export function BillingPage({ plans, currentPlan, paymentFailed, subscribed, periodEnd, cancels, canBuy, testMode }: { plans: Plan[]; currentPlan: string; paymentFailed: boolean; subscribed: boolean; periodEnd: string | null; cancels: boolean; canBuy: boolean; testMode: boolean }) {
  const [busy, setBusy] = useState<string | null>(null);
  const { toast } = useToast();
  const router = useRouter();
  const current = plans.find((plan) => plan.code === currentPlan);
  const fail = (title: string, error: unknown) => toast({ title, message: error instanceof Error ? error.message : "Try again in a moment.", variant: "error" });

  // A payment the app was not told about is found when the page opens.
  const looked = useRef(false);
  useEffect(() => {
    if (!canBuy || subscribed || looked.current) return;
    looked.current = true;
    post<{ active: boolean }>("refresh").then(({ active }) => {
      if (!active) return;
      toast({ title: "Payment found", message: "Your plan is up to date now.", variant: "success" });
      router.refresh();
    }).catch(() => {});
  }, [canBuy, subscribed, router, toast]);

  async function choose(plan: Plan) {
    setBusy(plan.code);
    try {
      const [checkout] = await Promise.all([post<{ key: string; subscriptionId: string; planName: string; email: string }>("checkout", { plan: plan.code }), loadCheckout()]);
      const payment = new window.Razorpay!({
        key: checkout.key,
        subscription_id: checkout.subscriptionId,
        name: "OmniSocial",
        description: `${checkout.planName}, ${rupees(plan.price)} a month`,
        prefill: { email: checkout.email },
        theme: { color: "#171717" },
        modal: { ondismiss: () => setBusy(null) },
        handler: (result: Payment) => void finish(result, plan.name),
      });
      payment.on("payment.failed", (response) => fail("Payment failed", new Error(response.error?.description ?? "You were not charged. Try another way to pay.")));
      payment.open();
    } catch (error) {
      fail("Payment not started", error);
      setBusy(null);
    }
  }

  async function finish(result: Payment, name: string) {
    try {
      const { active } = await post<{ active: boolean }>("verify", result);
      toast(active ? { title: `You are on ${name}`, message: "Razorpay sends the receipt to your email.", variant: "success" } : { title: "Payment received", message: "The bank is still confirming it. Open this page again in a few minutes.", variant: "success" });
    } catch (error) {
      fail("Plan not updated yet", new Error(`${error instanceof Error ? error.message : "The payment could not be confirmed."} You do not have to pay again. Open this page again in a few minutes.`));
    } finally {
      setBusy(null);
      router.refresh();
    }
  }

  async function cancel() {
    setBusy("cancel");
    try {
      await post("cancel");
      toast({ title: "Subscription cancelled", message: "You are not charged again.", variant: "success" });
      router.refresh();
    } catch (error) {
      fail("Not cancelled", error);
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Plan" description={canBuy ? "Every plan includes scheduling, analytics and post history" : "Paid plans open soon. Here is what each one includes."} />

      {canBuy && testMode && <Alert><AlertTitle>Test payments</AlertTitle><AlertDescription><p>Only you can buy for now, and no real money moves. Pay with the Razorpay test card <span className="font-medium whitespace-nowrap text-foreground tabular-nums">4718 6091 0820 4366</span>, any future date and any CVV. If it asks for an OTP, type any 6 digits, such as 123456. No message is sent.</p></AlertDescription></Alert>}
      {paymentFailed && <Alert variant="destructive"><AlertTitle>The last payment did not go through</AlertTitle><AlertDescription>Razorpay tries again over the next days. Your plan stays active until then. You can also choose your plan again with another way to pay.</AlertDescription></Alert>}

      {subscribed && current && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card px-5 py-4 shadow-xs">
          <p className="text-sm">{cancels ? `${current.name} ends${periodEnd ? ` ${periodEnd}` : " after the paid month"}. Then the workspace moves to Free.` : `${current.name}, ${rupees(current.price)} a month${periodEnd ? `. Next payment ${periodEnd}` : ""}.`}</p>
          {!cancels && <ConfirmDialog trigger={<Button variant="outline" size="sm" disabled={busy !== null}>{busy === "cancel" && <Spinner />}Cancel subscription</Button>} title={`Cancel ${current.name}?`} description={`You keep it until ${periodEnd ?? "the end of the paid month"}. After that the Free limits apply. Your posts and channels stay.`} confirmLabel="Cancel subscription" destructive onConfirm={() => void cancel()} />}
        </div>
      )}

      <div className={cn("grid gap-px overflow-hidden rounded-xl border bg-border shadow-xs *:bg-card", plans.length > 2 ? "sm:grid-cols-2 xl:grid-cols-4" : plans.length > 1 ? "max-w-3xl sm:grid-cols-2" : "max-w-md")}>
        {plans.map((plan) => {
          const selected = plan.code === currentPlan;
          const paid = plan.price > 0;
          const settled = selected && (!canBuy || !paid || (subscribed && !cancels && !paymentFailed));
          const button = <Button className="mt-auto" variant={plan.code === "pro" && !selected ? "default" : "outline"} disabled={busy !== null || settled || !paid} onClick={subscribed ? undefined : () => void choose(plan)}>{busy === plan.code && <Spinner />}{settled ? "Your plan" : !paid ? "Free" : selected ? `Pay for ${plan.name}` : `Choose ${plan.name}`}</Button>;
          return (
            <section key={plan.code} className="flex flex-col p-5">
              <div className="flex items-center justify-between gap-3"><h2 className="text-base font-medium">{plan.name}</h2>{selected && <span className="flex items-center gap-2 text-sm text-muted-foreground"><StatusDot status={paymentFailed ? "failed" : "published"} />{paymentFailed ? "Payment failed" : "Your plan"}</span>}</div>
              <p className="mt-4"><span className="text-[1.75rem] leading-none font-medium tabular-nums">{rupees(plan.price)}</span>{paid && <span className="text-sm text-muted-foreground"> a month</span>}</p>
              <ul className="mt-5 mb-6 space-y-2 text-sm">{[plan.posts === null ? "Unlimited posts" : `${plan.posts} posts a month`, count(plan.users, "publishing user", "publishing users"), count(plan.accounts, "connected account", "connected accounts"), count(plan.team, "person", "people in the team")].map((item) => <li key={item} className="flex items-start gap-2.5"><Check className="mt-0.5 size-4 shrink-0 text-muted-foreground" strokeWidth={1.6} />{item}</li>)}</ul>
              {!canBuy ? <Button className="mt-auto" variant="outline" disabled>{selected ? "Your plan" : paid ? "Coming soon" : "Free"}</Button> : (subscribed && paid && !settled
                ? <ConfirmDialog trigger={button} title={`Move to ${plan.name}?`} description={`You pay ${rupees(plan.price)} now and a new month starts today. Your current subscription stops, and the days left on it are not paid back.`} confirmLabel={`Continue to payment`} onConfirm={() => void choose(plan)} />
                : button)}
            </section>
          );
        })}
      </div>
      {canBuy && <p className="text-sm text-muted-foreground">Prices are in Indian rupees and renew every month until you cancel. Razorpay handles the payment, and OmniSocial never sees your card.</p>}
    </div>
  );
}
