import "server-only";

import { cookies } from "next/headers";

import { INVITE_DAYS, isInviteToken } from "./invites";

const NAME = "team_invite";

/** Remembers the invite while someone logs in or confirms a new account. */
export async function rememberInvite(token: string) {
  (await cookies()).set(NAME, token, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: INVITE_DAYS * 86_400 });
}

export async function forgetInvite() {
  (await cookies()).delete(NAME);
}

export async function pendingInvitePath() {
  const token = (await cookies()).get(NAME)?.value;
  return isInviteToken(token) ? `/team/join/${token}` : null;
}
