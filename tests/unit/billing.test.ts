import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import test from "node:test";

import { canBuyPlans, getBillingMode } from "../../lib/billing/availability.ts";
import { isCheckoutSignature, isWebhookSignature } from "../../lib/billing/signature.ts";
import { findPaidSubscriptions, getPlanEffect } from "../../lib/billing/subscription-state.ts";

const keys = (id: string) => ({ RAZORPAY_KEY_ID: id, RAZORPAY_KEY_SECRET: "s", RAZORPAY_WEBHOOK_SECRET: "w" });

test("plans open only when every key is set, and test keys only for testers", () => {
  assert.equal(getBillingMode({}), "off");
  assert.equal(getBillingMode({ ...keys("rzp_test_1"), RAZORPAY_WEBHOOK_SECRET: "" }), "off");
  assert.equal(canBuyPlans("a@b.c", {}), false);
  const testing = { ...keys("rzp_test_1"), BILLING_TEST_EMAILS: "Me@Example.com, two@example.com" };
  assert.equal(getBillingMode(testing), "test");
  assert.equal(canBuyPlans("me@example.com", testing), true);
  assert.equal(canBuyPlans("stranger@example.com", testing), false);
  assert.equal(canBuyPlans(null, testing), false);
  assert.equal(canBuyPlans("stranger@example.com", keys("rzp_live_1")), true);
});

test("signatures must match the exact payment, subscription and body", () => {
  const sign = (text: string, secret: string) => createHmac("sha256", secret).update(text).digest("hex");
  assert.equal(isCheckoutSignature("pay_1", "sub_1", sign("pay_1|sub_1", "s"), "s"), true);
  assert.equal(isCheckoutSignature("pay_1", "sub_2", sign("pay_1|sub_1", "s"), "s"), false);
  assert.equal(isWebhookSignature('{"a":1}', sign('{"a":1}', "w"), "w"), true);
  assert.equal(isWebhookSignature('{"a":2}', sign('{"a":1}', "w"), "w"), false);
  assert.equal(isWebhookSignature("{}", null, "w"), false);
});

test("a plan is given only after payment, kept while a charge is retried, and ends with the subscription", () => {
  assert.equal(getPlanEffect("active").plan, "paid");
  assert.equal(getPlanEffect("created").plan, "keep");
  assert.deepEqual(getPlanEffect("pending"), { plan: "keep", status: "past_due" });
  for (const status of ["halted", "cancelled", "completed", "expired"]) assert.equal(getPlanEffect(status).plan, "free", status);
});

test("a missed payment is found only for the workspace that made it", () => {
  const sub = (id: string, status: string, workspace_id: string, created_at: number, app = "omnisocial") => ({ id, plan_id: "p", status, created_at, notes: { app, workspace_id, plan: "pro" } });
  const list = [sub("sub_old", "active", "w1", 1), sub("sub_new", "active", "w1", 5), sub("sub_open", "created", "w1", 9), sub("sub_other", "active", "w2", 8), sub("sub_app", "active", "w1", 7, "else"), { id: "sub_x", plan_id: "p", status: "active", notes: [] as [] }];
  assert.deepEqual(findPaidSubscriptions(list, "w1").map((item) => item.id), ["sub_new", "sub_old"]);
  assert.deepEqual(findPaidSubscriptions(list, "w3"), []);
});
