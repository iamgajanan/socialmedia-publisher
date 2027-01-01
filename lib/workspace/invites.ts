import { createHash, randomBytes } from "node:crypto";

export const INVITE_DAYS = 7;
export const INVITE_ROLES = { member: "Editor", viewer: "Viewer" } as const;
export type InviteRole = keyof typeof INVITE_ROLES;

const TOKEN = /^[A-Za-z0-9_-]{43}$/;

export const isInviteRole = (value: unknown): value is InviteRole => value === "member" || value === "viewer";
export const isInviteToken = (value: unknown): value is string => typeof value === "string" && TOKEN.test(value);
export const createInviteToken = () => randomBytes(32).toString("base64url");
export const hashInviteToken = (token: string) => createHash("sha256").update(token).digest("hex");

export function roleName(role: string) {
  return role === "owner" ? "Owner" : role === "viewer" ? "Viewer" : "Editor";
}
