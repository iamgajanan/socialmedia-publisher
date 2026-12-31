/** Shows "@name" once, whether or not the provider already includes the "@". Emails stay as they are. */
export function formatHandle(username: string | null | undefined) {
  const name = username?.trim().replace(/^@+/, "") ?? "";
  if (!name) return "";
  return name.includes("@") ? name : `@${name}`;
}
