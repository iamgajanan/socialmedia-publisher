import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");

test("every network records the sending moment right before its final request", () => {
  const meta = read("lib/publishing/providers/meta.ts");
  assert.equal(meta.match(/await input\.beforeSend\?\.\(\);/g)?.length, 4);
  for (const [file, endpoint, count] of [["threads", "threads_publish", 1], ["youtube", "upload/youtube", 1], ["linkedin", "linkedin.com/rest/posts\"", 2]]) {
    const source = read(`lib/publishing/providers/${file}.ts`);
    const marks = [...source.matchAll(/await input\.beforeSend\?\.\(\);\s*const \w+ = await providerFetch\(\s*["`]?[^\n]*/g)];
    assert.equal(marks.length, count, file);
    assert.ok(source.includes(endpoint), file);
  }
  assert.match(read("lib/publishing/worker.ts"), /if \(!publisher\.marksSend\) await beforeSend\(\);/);
});

test("nothing that may be online is sent again without the person's answer", () => {
  const worker = read("lib/publishing/worker.ts");
  const requeue = worker.slice(worker.indexOf("async function requeueDueRetries"), worker.indexOf("async function savePublished"));
  assert.match(requeue, /\.eq\("needs_check", false\)/);
  const retry = read("app/(app)/post-history/actions.ts").split("export async function retryPost")[1].split("export async function")[0];
  assert.equal(retry.match(/\.eq\("needs_check", false\)/g)?.length, 2);
  assert.match(read("app/(app)/create-post/actions.ts"), /\.delete\(\)\.eq\("post_id", postId\)\.neq\("status", "published"\)\.eq\("needs_check", false\)/);
});

test("the wake-up functions stay private", () => {
  const sql = read("supabase/migrations/20270101120000_delivery_safety_and_wakeups.sql");
  for (const name of ["public.socialmedia_jobs_due()", "public.socialmedia_use_job_key(text)", "public.socialmedia_job_health()", "private.socialmedia_tick()"]) {
    assert.ok(sql.includes(`revoke all on function ${name} from public, anon, authenticated;`), name);
  }
});

test("the media library lists uploads that have no owner, only from the user's own folder", () => {
  assert.match(read("app/(app)/media/page.tsx"), /createAdminClient\(\)\.storage\.from\("social-media-assets"\)\.list\(userId,/);
  assert.match(read("app/(app)/media/actions.ts"), /createAdminClient\(\)\.storage\.from\(BUCKET\)\.list\(userId,/);
});
