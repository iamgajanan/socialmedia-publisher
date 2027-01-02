import { NextResponse } from "next/server";

import { withBillingOwner } from "@/lib/billing/request";
import { findMissedPayment } from "@/lib/billing/sync";
import { consumeRateLimit } from "@/lib/security/rate-limit";

/** Called when the Plan page opens without a subscription, in case a payment was missed. */
export async function POST() {
  return withBillingOwner("refresh", async ({ workspaceId }) => {
    if (!(await consumeRateLimit(`billing:refresh:${workspaceId}`, 10, 600))) return NextResponse.json({ active: false });
    return NextResponse.json({ active: (await findMissedPayment(workspaceId)).applied });
  });
}
