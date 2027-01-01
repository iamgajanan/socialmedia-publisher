import "server-only";

import { NextResponse } from "next/server";

import { canBuyPlans } from "@/lib/billing/availability";
import { reportAppError } from "@/lib/ops/alerts";
import { getSession } from "@/lib/supabase/session";
import { loadMemberships } from "@/lib/workspace/membership";
import { RazorpayError } from "./razorpay";

type Context = { workspaceId: string; email: string };

/** Runs a billing request for the workspace owner, and only while that person may buy. */
export async function withBillingOwner(route: string, run: (context: Context) => Promise<NextResponse>) {
  const { userId, email } = await getSession();
  if (!userId || !email) return NextResponse.json({ error: "Log in again." }, { status: 401 });
  if (!canBuyPlans(email)) return NextResponse.json({ error: "Paid plans are not available yet." }, { status: 503 });
  const { active } = await loadMemberships(userId);
  if (!active || active.socialmedia_workspaces.owner_profile_id !== userId) return NextResponse.json({ error: "Only the workspace owner can change the plan." }, { status: 403 });
  try {
    return await run({ workspaceId: active.workspace_id, email });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    console.error("billing_request_failed", { route, message });
    await reportAppError({ source: "billing", message, route });
    return NextResponse.json({ error: error instanceof RazorpayError ? `Razorpay: ${message}` : "That did not work. Try again in a moment." }, { status: 502 });
  }
}
