import test from "node:test";
import assert from "node:assert/strict";

const base = process.env.E2E_BASE_URL ?? "http://127.0.0.1:3000";
const response = await fetch(`${base}/auth/login`, { redirect: "manual" });

test("production build serves the login page", async () => {
  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type") ?? "", /text\/html/);
});

test("protected dashboard redirects unauthenticated users", async () => {
  const dashboard = await fetch(`${base}/dashboard`, { redirect: "manual" });
  assert.ok([302, 307, 308].includes(dashboard.status), `unexpected status ${dashboard.status}`);
});

const health = await fetch(`${base}/api/health`, { redirect: "manual" });

test("protected media library redirects unauthenticated users", async () => {
  const media = await fetch(`${base}/media`, { redirect: "manual" });
  assert.ok([302, 307, 308].includes(media.status), `unexpected status ${media.status}`);
});

test("health endpoint is available", async () => {
  assert.equal(health.status, 200);
  assert.deepEqual(await health.json(), { ok: true, service: "socialmedia-publisher" });
});

const apiAccounts = await fetch(`${base}/api/v1/accounts`, { redirect: "manual" });

test("API v1 routes bypass browser-session redirects and enforce API authentication themselves", async () => {
  assert.equal(apiAccounts.status, 401);
  assert.match(apiAccounts.headers.get("content-type") ?? "", /application\/json/);
  assert.deepEqual(await apiAccounts.json(), { error: "Bearer API key required." });
});


for (const [path, heading] of [["/privacy", "Privacy Policy"], ["/terms", "Terms of Service"]]) {
  test(`${path} is readable without signing in`, async () => {
    const page = await fetch(`${base}${path}`, { redirect: "manual" });
    assert.equal(page.status, 200);
    assert.match(await page.text(), new RegExp(`<h1[^>]*>${heading}</h1>`));
  });
}

test("public legal pages do not open other paths", async () => {
  for (const path of ["/privacy-settings", "/terms/extra", "/settings"]) {
    const page = await fetch(`${base}${path}`, { redirect: "manual" });
    assert.ok([302, 307, 308].includes(page.status), `${path} returned ${page.status}`);
  }
});

test("homepage links to the legal pages", async () => {
  const home = await (await fetch(`${base}/`)).text();
  assert.match(home, /href="\/privacy"/);
  assert.match(home, /href="\/terms"/);
});

test("legal pages carry the YouTube disclosures", async () => {
  const privacy = await (await fetch(`${base}/privacy`)).text();
  assert.match(privacy, /YouTube API Services/);
  assert.match(privacy, /https:\/\/www\.google\.com\/policies\/privacy/);
  assert.match(privacy, /https:\/\/security\.google\.com\/settings\/security\/permissions/);
  const terms = await (await fetch(`${base}/terms`)).text();
  assert.match(terms, /https:\/\/www\.youtube\.com\/t\/terms/);
});

test("the YouTube connect guide requires signing in", async () => {
  const page = await fetch(`${base}/connect-accounts/youtube`, { redirect: "manual" });
  assert.ok([302, 307, 308].includes(page.status), `unexpected status ${page.status}`);
});

test("the token renewal job rejects calls without the cron secret", async () => {
  const job = await fetch(`${base}/api/cron/token-renewal`, { redirect: "manual" });
  assert.equal(job.status, 401);
});

test("the app icon and share image are public", async () => {
  for (const [path, type] of [["/icon.svg", /svg/], ["/favicon.ico", /icon/], ["/opengraph-image.png", /png/]]) {
    const asset = await fetch(`${base}${path}`, { redirect: "manual" });
    assert.equal(asset.status, 200, path);
    assert.match(asset.headers.get("content-type") ?? "", type);
  }
});
