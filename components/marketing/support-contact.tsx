import { SUPPORT_EMAIL } from "@/lib/support";

/** One sentence with the contact address, or the given text while there is none. */
export function SupportContact({ about, fallback }: { about: string; fallback: string }) {
  if (!SUPPORT_EMAIL) return fallback;
  return <>{about} <a href={`mailto:${SUPPORT_EMAIL}`} className="underline underline-offset-4">{SUPPORT_EMAIL}</a>.</>;
}
