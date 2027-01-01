import { handleCronRequest } from "@/lib/ops/jobs";

export const maxDuration = 300;

// Needs the CRON_SECRET. The database normally starts this work through /api/jobs/run.
export async function POST(request: Request) {
  return handleCronRequest(request, "publish");
}

export async function GET(request: Request) {
  return handleCronRequest(request, "publish");
}
