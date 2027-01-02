import assert from "node:assert/strict";
import test from "node:test";

import { loginEmailLink, renderLoginEmail } from "../../lib/auth/login-email.ts";

test("a login email carries the full link in both versions", () => {
  const link = loginEmailLink("https://app.example.com", "a+b/c=", "recovery", "/auth/update-password");
  const url = new URL(link);
  assert.equal(url.origin + url.pathname, "https://app.example.com/auth/confirm");
  assert.equal(url.searchParams.get("token_hash"), "a+b/c=");
  assert.equal(url.searchParams.get("next"), "/auth/update-password");
  const email = renderLoginEmail("reset", link);
  assert.ok(email.text.includes(link));
  assert.ok(email.html.includes(`href="${link.replaceAll("&", "&amp;")}"`));
});

test("a link cannot break out of the email", () => {
  assert.doesNotMatch(renderLoginEmail("confirm", 'https://x.example/"><script>').html, /<script>/);
});
