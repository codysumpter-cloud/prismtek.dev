import test from "node:test";
import assert from "node:assert/strict";

import gameCatalog from "../src/data/game-catalog.js";
import { getStaticSpaRoutes, topLevelSpaRoutes } from "../scripts/site-static-routes.mjs";

test("static route manifest covers top-level product routes", () => {
  assert.equal(topLevelSpaRoutes.includes("builder-studio"), true);
  assert.equal(topLevelSpaRoutes.includes("services"), true);
  assert.equal(topLevelSpaRoutes.includes("my-account"), true);
  assert.equal(topLevelSpaRoutes.includes("projects"), true);
  assert.equal(topLevelSpaRoutes.includes("contact-me"), true);
});

test("static route manifest creates hard-load entries for every play route", () => {
  const staticRoutes = getStaticSpaRoutes();
  for (const game of gameCatalog) {
    assert.equal(staticRoutes.includes(`play/${game.slug}`), true, `${game.slug} is missing a static play route`);
  }
});
