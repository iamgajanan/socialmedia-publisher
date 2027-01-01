import assert from "node:assert/strict";
import test from "node:test";

import { createPreviewLoader } from "../../lib/media/preview-urls.ts";

test("previews asked for together travel in one request and are reused", async () => {
  const calls: string[][] = [];
  let time = 0;
  const load = createPreviewLoader((async (_url: string, init: RequestInit) => {
    const { paths } = JSON.parse(String(init.body)) as { paths: string[] };
    calls.push(paths);
    return Response.json({ urls: Object.fromEntries(paths.filter((path) => path !== "gone").map((path) => [path, `link:${path}`])) });
  }) as unknown as typeof fetch, () => time);

  assert.deepEqual(await Promise.all([load("a"), load("b"), load("a")]), ["link:a", "link:b", "link:a"]);
  assert.deepEqual(calls, [["a", "b"]]);
  assert.equal(await load("a"), "link:a");
  assert.equal(calls.length, 1);
  time = 46 * 60_000;
  await load("a");
  assert.equal(calls.length, 2);
  await assert.rejects(load("gone"));
  await Promise.all(Array.from({ length: 130 }, (_, index) => load(`many-${index}`)));
  assert.deepEqual(calls.slice(-2).map((paths) => paths.length), [100, 30]);
});

test("a failed request rejects every preview and can be tried again", async () => {
  let fail = true;
  const load = createPreviewLoader((async () => fail ? new Response("", { status: 500 }) : Response.json({ urls: { a: "ok" } })) as unknown as typeof fetch);
  await assert.rejects(load("a"));
  fail = false;
  assert.equal(await load("a"), "ok");
});
