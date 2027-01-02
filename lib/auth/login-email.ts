type Kind = "confirm" | "reset" | "exists";

const TEXTS: Record<Kind, { subject: string; body: string; button: string; note: string }> = {
  confirm: { subject: "Confirm your email for OmniSocial", body: "Confirm your address to start using OmniSocial.", button: "Confirm email", note: "If you did not sign up, ignore this email." },
  reset: { subject: "Reset your OmniSocial password", body: "Choose a new password for your account. The link works once.", button: "Choose a new password", note: "If you did not ask for this, ignore this email. Your password stays the same." },
  exists: { subject: "You already have an OmniSocial account", body: "Someone signed up with this address, but it already has an account. Log in, or reset your password if you forgot it.", button: "Log in", note: "If this was not you, ignore this email. Nothing has changed." },
};

const escape = (value: string) => value.replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");

/** The link for an email. The token works in every browser and mail app. */
export function loginEmailLink(origin: string, tokenHash: string, type: string, next: string) {
  const url = new URL("/auth/confirm", origin);
  url.search = new URLSearchParams({ token_hash: tokenHash, type, next }).toString();
  return url.toString();
}

export function renderLoginEmail(kind: Kind, link: string) {
  const { subject, body, button, note } = TEXTS[kind];
  const href = escape(link);
  return {
    subject,
    text: `${body}\n\n${link}\n\n${note}`,
    html: `<!doctype html><html lang="en"><body style="margin:0;padding:32px 16px;background:#fafaf9;color:#171717;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;font-size:16px;line-height:1.6"><div style="max-width:480px;margin:0 auto;padding:32px;background:#fff;border:1px solid #e7e5e4;border-radius:12px"><p style="margin:0 0 24px;font-weight:600">OmniSocial</p><p style="margin:0 0 24px">${body}</p><p style="margin:0 0 24px"><a href="${href}" style="display:inline-block;padding:10px 18px;background:#fbbc14;color:#171717;border-radius:8px;text-decoration:none;font-weight:500">${button}</a></p><p style="margin:0 0 24px;font-size:14px;color:#57534e">If the button does not work, open this link:<br><a href="${href}" style="color:#57534e;word-break:break-all">${href}</a></p><p style="margin:0;font-size:14px;color:#57534e">${note}</p></div></body></html>`,
  };
}
