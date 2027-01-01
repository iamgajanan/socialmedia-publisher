import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";

import { isLeakedPassword } from "../../lib/security/leaked-password.ts";

const hash = (password: string) => createHash("sha1").update(password).digest("hex").toUpperCase();
const service = (body: string, status = 200, seen: string[] = []) => (async (url: string) => { seen.push(String(url)); return new Response(body, { status }); }) as unknown as typeof fetch;

test("a leaked password is refused and only five hash characters leave the server", async () => {
  const seen: string[] = [];
  const full = hash("password123");
  assert.equal(await isLeakedPassword("password123", service(`0000:1\r\n${full.slice(5)}:251682\r\n`, 200, seen)), true);
  assert.equal(seen[0], `https://api.pwnedpasswords.com/range/${full.slice(0, 5)}`);
  assert.ok(!seen[0].includes(full.slice(5)));
});

test("other passwords, padding rows and outages do not block anyone", async () => {
  const suffix = hash("a long private sentence").slice(5);
  assert.equal(await isLeakedPassword("a long private sentence", service("ABC:5")), false);
  assert.equal(await isLeakedPassword("a long private sentence", service(`${suffix}:0`)), false);
  assert.equal(await isLeakedPassword("a long private sentence", service("", 503)), false);
  assert.equal(await isLeakedPassword("x", (async () => { throw new Error("offline"); }) as unknown as typeof fetch), false);
});
