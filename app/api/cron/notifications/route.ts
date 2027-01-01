import { handleCronRequest } from "@/lib/ops/jobs";

export const maxDuration = 60;

// Needs the CRON_SECRET. The database normally starts this work through /api/jobs/run.
export async function POST(request: Request) {
  return handleCronRequest(request, "notifications");
}

export async function GET(request: Request) {
  return handleCronRequest(request, "notifications");
}
