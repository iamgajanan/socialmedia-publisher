import "server-only";

import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";

import { runNotificationWorker } from "@/lib/notifications/worker";
import { reportAppError } from "@/lib/ops/alerts";
import { finishWorkerRun, startWorkerRun } from "@/lib/ops/worker-runs";
import { runPublishingWorker } from "@/lib/publishing/worker";
import { createAdminClient } from "@/lib/supabase/admin";
import { runWebhookWorker } from "@/lib/webhooks/worker";

// Publishing comes first because it creates the emails and webhook calls of the other two.
export const JOBS = ["publish", "webhooks", "notifications"] as const;
export type Job = (typeof JOBS)[number];

const WORKERS: Record<Job, () => Promise<Record<string, unknown>>> = {
  publish: runPublishingWorker,
  webhooks: runWebhookWorker,
  notifications: runNotificationWorker,
};

export async function runJob(job: Job) {
  const runId = await startWorkerRun(job);
  try {
    const result = await WORKERS[job]();
    await finishWorkerRun(runId, "succeeded", result);
    return { ok: true as const, ...result };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Job failed.";
    console.error("job_failed", { job, message });
    await finishWorkerRun(runId, "failed", {}, message);
    await reportAppError({ source: "job", message, route: job });
    return { ok: false as const, error: `The ${job} job failed.` };
  }
}

/** Which jobs have work. If this cannot be read, every job counts as due so no post is missed. */
export async function getDueJobs(): Promise<Job[]> {
  const { data, error } = await createAdminClient().rpc("socialmedia_jobs_due");
  if (error) return [...JOBS];
  return JOBS.filter((job) => (data as string[] | null)?.includes(job));
}

function hasCronSecret(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const actual = Buffer.from(request.headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${secret}`);
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

/** For an outside scheduler. Leaves at once, without starting or logging anything, when nothing is due. */
export async function handleCronRequest(request: Request, job: Job) {
  if (!hasCronSecret(request)) return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  if (!(await getDueJobs()).includes(job)) return NextResponse.json({ ok: true, idle: true });
  const result = await runJob(job);
  return NextResponse.json(result, { status: result.ok ? 200 : 500 });
}
