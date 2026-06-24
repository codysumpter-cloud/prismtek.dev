import test from "node:test";
import assert from "node:assert/strict";

import { collectGifExportColors, createAnimatedGifBlob } from "../src/pixelStudioGif.js";

test("collectGifExportColors keeps visible colors unique and ordered", () => {
  const colors = collectGifExportColors([
    {
      durationMs: 140,
      pixels: ["#112233", "", "#445566", "#112233", "#778899"]
    },
    {
      durationMs: 180,
      pixels: ["#445566", "#aabbcc", ""]
    }
  ]);

  assert.deepEqual(colors, ["#112233", "#445566", "#778899", "#aabbcc"]);
});

test("createAnimatedGifBlob emits a GIF89a payload with a trailer", async () => {
  const blob = createAnimatedGifBlob({
    size: 2,
    frames: [
      {
        durationMs: 140,
        pixels: ["#000000", "", "#ffffff", "#000000"]
      },
      {
        durationMs: 120,
        pixels: ["", "#ffffff", "#000000", ""]
      }
    ]
  });

  const bytes = new Uint8Array(await blob.arrayBuffer());
  const signature = Buffer.from(bytes.slice(0, 6)).toString("ascii");

  assert.equal(blob.type, "image/gif");
  assert.equal(signature, "GIF89a");
  assert.equal(bytes.at(-1), 0x3b);
  assert.ok(bytes.length > 30);
});

test("createAnimatedGifBlob rejects palettes that exceed gif color limits", () => {
  const frame = {
    durationMs: 140,
    pixels: Array.from({ length: 257 }, (_, index) => `#${(index % 256).toString(16).padStart(2, "0")}${Math.floor(index / 16)
      .toString(16)
      .padStart(2, "0")}aa`)
  };

  assert.throws(
    () =>
      createAnimatedGifBlob({
        size: 17,
        frames: [frame]
      }),
    /reduce the palette/i
  );
});
