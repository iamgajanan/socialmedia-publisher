import { after, NextResponse } from "next/server";

import { getDueJobs, runJob } from "@/lib/ops/jobs";
import { createAdminClient } from "@/lib/supabase/admin";

export const maxDuration = 300;

/** Called by the database when something is due, with a key that works once. */
export async function POST(request: Request) {
  const key = /^Bearer ([0-9a-f]{64})$/.exec(request.headers.get("authorization") ?? "")?.[1];
  if (!key) return NextResponse.json({ ok: false }, { status: 401 });
  const { data: valid, error } = await createAdminClient().rpc("socialmedia_use_job_key", { p_key: key });
  if (error || valid !== true) return NextResponse.json({ ok: false }, { status: 401 });

  after(async () => {
    // Publishing queues emails and webhook calls, so look again after it instead of waiting a minute.
    for (const job of await getDueJobs()) await runJob(job);
    for (const job of await getDueJobs()) if (job !== "publish") await runJob(job);
  });
  return NextResponse.json({ ok: true }, { status: 202 });
}
