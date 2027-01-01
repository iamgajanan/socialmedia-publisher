import { SUPPORT_EMAIL } from "@/lib/support";

/** One sentence that ends with the contact address. */
export function SupportContact({ about }: { about: string }) {
  return <>{about} <a href={`mailto:${SUPPORT_EMAIL}`} className="underline underline-offset-4">{SUPPORT_EMAIL}</a>.</>;
}
