import { connection, NextResponse } from "next/server";

import { createAdminClient } from "@/lib/supabase/admin";

const MAX_SILENCE_MS = 5 * 60_000;

/** 503 when the every-minute check stopped or a post is more than ten minutes late. */
export async function GET() {
  await connection();
  const { data, error } = await createAdminClient().rpc("socialmedia_job_health").maybeSingle<{ last_tick_at: string | null; late_posts: number }>();
  const ticking = Boolean(data?.last_tick_at && Date.now() - Date.parse(data.last_tick_at) < MAX_SILENCE_MS);
  const onTime = Number(data?.late_posts ?? 0) === 0;
  const ok = !error && ticking && onTime;
  return NextResponse.json({ ok, ticking, on_time: onTime }, { status: ok ? 200 : 503, headers: { "Cache-Control": "no-store" } });
}
