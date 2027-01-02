import "server-only";

import { createClient } from "@supabase/supabase-js";

export function createAdminClient() {
  const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secret =
    process.env.SUPABASE_SERVICE_ROLE_KEY ?? process.env.SUPABASE_SECRET_KEY;

  if (!url || !secret) {
    throw new Error("Missing Supabase server admin environment variables.");
  }

  return createClient(url, secret, {
    // Plans, logins and posts change all the time. An answer kept from an earlier request is wrong.
    global: { fetch: (input, init) => fetch(input, { ...init, cache: "no-store" }) },
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}
