# Razorpay setup

Plans and prices come from the `socialmedia_plans` table (`monthly_price_inr`). The matching Razorpay plans are created on first use, so nothing has to be added by hand in Razorpay.

1. In the Razorpay Dashboard, switch to **Test mode** and open **Account & Settings → API Keys**. Generate a key.
2. Open **Account & Settings → Webhooks** and add `https://<your domain>/api/billing/webhook` with a secret of your own. Select every event that starts with `subscription.`.
3. In Vercel, add `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` and `RAZORPAY_WEBHOOK_SECRET` for Production, then redeploy.

With test keys only the addresses in `BILLING_TEST_EMAILS` (or the support address when it is empty) can buy. With live keys every workspace owner can.

## How it works

- `/api/billing/checkout` creates a subscription for the owner. The price is read from the database.
- `/api/billing/verify` and `/api/billing/webhook` read the subscription from Razorpay and save what it says (`lib/billing/sync.ts`). The webhook needs a valid signature.
- Opening the Plan page without a subscription looks for a payment the app was not told about.
- A failed charge keeps the plan while Razorpay retries. When Razorpay gives up, the workspace moves to Free.
- Changing plan starts a new subscription and ends the old one. Cancelling keeps the plan until the paid month is over.
- The daily token job re-checks subscriptions whose month has passed, in case a webhook was lost.
- Deleting an account ends its subscription first.
