import assert from "node:assert/strict";
import test from "node:test";

import { getDeliveryLanes } from "../../lib/publishing/lanes.ts";

const row = (platform: string) => ({ account: { platform } });

test("channels run side by side, and large uploads one after another", () => {
  const lanes = getDeliveryLanes(["facebook", "linkedin", "instagram", "threads", "youtube", "facebook"].map(row)).map((lane) => lane.map((item) => item.account.platform));
  assert.deepEqual(lanes, [["facebook"], ["instagram"], ["threads"], ["facebook"], ["linkedin", "youtube"]]);
  assert.deepEqual(getDeliveryLanes([]), []);
  assert.deepEqual(getDeliveryLanes([row("threads")]).length, 1);
});
