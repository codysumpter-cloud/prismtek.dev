import test from "node:test";
import assert from "node:assert/strict";

import { onRequest } from "../functions/play/ugc/[[slug]].js";

test("Prismcade UGC play route serves the trusted runtime shell", async () => {
  const response = await onRequest({ request: new Request("https://prismtek.dev/play/ugc/berry-dash") });
  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type") || "", /text\/html/);
  assert.equal(response.headers.get("x-content-type-options"), "nosniff");
  const html = await response.text();
  assert.match(html, /Trusted score-platformer-v0 runtime/);
  assert.match(html, /\/api\/prismcade\/published\/\$\{encodeURIComponent\(slug\)\}/);
  assert.match(html, /manifest is data, not code/i);
  assert.match(html, /leaderboardKey/);
});
