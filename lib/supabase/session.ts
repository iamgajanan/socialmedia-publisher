import "server-only";

import { cache } from "react";

import { createClient } from "./server";

/** The signed-in person, read once per request however many parts of the page ask. */
export const getSession = cache(async () => {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  const claims = error ? null : data?.claims;
  return {
    supabase,
    userId: claims?.sub ? String(claims.sub) : null,
    email: typeof claims?.email === "string" ? claims.email : null,
  };
});
