const MAX_GIF_COLORS = 256;
const DEFAULT_FRAME_DURATION_MS = 140;

function clampFrameDuration(durationMs) {
  const numeric = Number(durationMs);
  if (!Number.isFinite(numeric)) {
    return DEFAULT_FRAME_DURATION_MS;
  }

  return Math.max(80, Math.min(600, Math.round(numeric)));
}

function hexToRgb(hex) {
  const normalized = typeof hex === "string" ? hex.trim().toLowerCase() : "";
  if (!/^#[0-9a-f]{6}$/.test(normalized)) {
    return null;
  }

  return [
    Number.parseInt(normalized.slice(1, 3), 16),
    Number.parseInt(normalized.slice(3, 5), 16),
    Number.parseInt(normalized.slice(5, 7), 16)
  ];
}

function buildPaletteInfo(frames) {
  const colors = [];
  const seen = new Set();
  let hasTransparency = false;

  for (const frame of frames) {
    for (const color of frame.pixels || []) {
      if (!color) {
        hasTransparency = true;
        continue;
      }

      const normalized = String(color).trim().toLowerCase();
      if (seen.has(normalized) || !hexToRgb(normalized)) {
        continue;
      }

      seen.add(normalized);
      colors.push(normalized);
    }
  }

  return {
    colors,
    hasTransparency
  };
}

function nextPowerOfTwo(value) {
  let size = 2;
  while (size < value && size < MAX_GIF_COLORS) {
    size *= 2;
  }
  return size;
}

function pushUint16(bytes, value) {
  bytes.push(value & 0xff, (value >> 8) & 0xff);
}

class BitWriter {
  constructor() {
    this.bytes = [];
    this.currentByte = 0;
    this.bitOffset = 0;
  }

  write(code, width) {
    let value = code;
    for (let index = 0; index < width; index += 1) {
      this.currentByte |= (value & 1) << this.bitOffset;
      value >>= 1;
      this.bitOffset += 1;
      if (this.bitOffset === 8) {
        this.bytes.push(this.currentByte);
        this.currentByte = 0;
        this.bitOffset = 0;
      }
    }
  }

  finish() {
    if (this.bitOffset > 0) {
      this.bytes.push(this.currentByte);
    }

    return Uint8Array.from(this.bytes);
  }
}

function encodeGifLzw(indices, minCodeSize) {
  const clearCode = 1 << minCodeSize;
  const endCode = clearCode + 1;
  let nextCode = endCode + 1;
  let codeSize = minCodeSize + 1;
  const writer = new BitWriter();
  let dictionary = new Map();

  function resetDictionary() {
    dictionary = new Map();
    for (let index = 0; index < clearCode; index += 1) {
      dictionary.set(String(index), index);
    }
    nextCode = endCode + 1;
    codeSize = minCodeSize + 1;
  }

  resetDictionary();
  writer.write(clearCode, codeSize);

  if (!indices.length) {
    writer.write(endCode, codeSize);
    return writer.finish();
  }

  let prefix = String(indices[0]);

  for (let index = 1; index < indices.length; index += 1) {
    const current = indices[index];
    const compound = `${prefix},${current}`;

    if (dictionary.has(compound)) {
      prefix = compound;
      continue;
    }

    writer.write(dictionary.get(prefix), codeSize);

    if (nextCode < 4096) {
      dictionary.set(compound, nextCode);
      nextCode += 1;
      if (nextCode === 1 << codeSize && codeSize < 12) {
        codeSize += 1;
      }
    } else {
      writer.write(clearCode, codeSize);
      resetDictionary();
    }

    prefix = String(current);
  }

  writer.write(dictionary.get(prefix), codeSize);
  writer.write(endCode, codeSize);
  return writer.finish();
}

function appendDataSubBlocks(bytes, binary) {
  for (let offset = 0; offset < binary.length; offset += 255) {
    const slice = binary.subarray(offset, offset + 255);
    bytes.push(slice.length);
    for (const value of slice) {
      bytes.push(value);
    }
  }
  bytes.push(0);
}

function createPixelsFromCanvasSource(source, targetSize) {
  const canvas = document.createElement("canvas");
  canvas.width = targetSize;
  canvas.height = targetSize;
  const context = canvas.getContext("2d");
  if (!context) {
    return [];
  }

  context.imageSmoothingEnabled = false;
  context.clearRect(0, 0, targetSize, targetSize);
  context.drawImage(source, 0, 0, targetSize, targetSize);
  const imageData = context.getImageData(0, 0, targetSize, targetSize).data;

  return Array.from({ length: targetSize * targetSize }, (_, index) => {
    const offset = index * 4;
    const alpha = imageData[offset + 3];
    if (!alpha) {
      return "";
    }

    const red = imageData[offset].toString(16).padStart(2, "0");
    const green = imageData[offset + 1].toString(16).padStart(2, "0");
    const blue = imageData[offset + 2].toString(16).padStart(2, "0");
    return `#${red}${green}${blue}`;
  });
}

function readFrameDurationMs(image) {
  const rawDuration = typeof image?.duration === "number" ? image.duration : 0;
  return clampFrameDuration(rawDuration > 0 ? rawDuration / 1000 : DEFAULT_FRAME_DURATION_MS);
}

export function collectGifExportColors(frames) {
  return buildPaletteInfo(frames).colors;
}

export function createAnimatedGifBlob({ size, frames, loopCount = 0 }) {
  const safeSize = Math.max(1, Math.round(Number(size) || 1));
  const safeFrames =
    Array.isArray(frames) && frames.length
      ? frames.map((frame) => ({
          pixels: Array.isArray(frame?.pixels) ? frame.pixels : [],
          durationMs: clampFrameDuration(frame?.durationMs)
        }))
      : [{ pixels: Array.from({ length: safeSize * safeSize }, () => ""), durationMs: DEFAULT_FRAME_DURATION_MS }];

  const paletteInfo = buildPaletteInfo(safeFrames);
  if (paletteInfo.colors.length + (paletteInfo.hasTransparency ? 1 : 0) > MAX_GIF_COLORS) {
    throw new Error(
      paletteInfo.hasTransparency
        ? "GIF export supports up to 255 visible colors when transparency is used. Reduce the palette before exporting."
        : "GIF export supports up to 256 colors. Reduce the palette before exporting."
    );
  }

  const transparentIndex = paletteInfo.hasTransparency ? paletteInfo.colors.length : null;
  const palette = [...paletteInfo.colors];
  if (transparentIndex != null) {
    palette.push("#000000");
  }

  const colorTableSize = nextPowerOfTwo(Math.max(2, palette.length));
  const colorTableSizeBits = Math.max(0, Math.log2(colorTableSize) - 1);
  const minimumCodeSize = Math.max(2, Math.ceil(Math.log2(Math.max(2, palette.length))));
  const colorIndexes = new Map(palette.map((color, index) => [color, index]));
  const bytes = [];

  bytes.push(
    0x47,
    0x49,
    0x46,
    0x38,
    0x39,
    0x61
  );
  pushUint16(bytes, safeSize);
  pushUint16(bytes, safeSize);
  bytes.push(0x80 | 0x70 | colorTableSizeBits, 0x00, 0x00);

  for (let index = 0; index < colorTableSize; index += 1) {
    const rgb = hexToRgb(palette[index] || "#000000") || [0, 0, 0];
    bytes.push(rgb[0], rgb[1], rgb[2]);
  }

  bytes.push(
    0x21,
    0xff,
    0x0b,
    0x4e,
    0x45,
    0x54,
    0x53,
    0x43,
    0x41,
    0x50,
    0x45,
    0x32,
    0x2e,
    0x30,
    0x03,
    0x01
  );
  pushUint16(bytes, Math.max(0, Math.min(65535, Number(loopCount) || 0)));
  bytes.push(0x00);

  for (const frame of safeFrames) {
    const delayCentiseconds = Math.max(1, Math.round(frame.durationMs / 10));
    bytes.push(0x21, 0xf9, 0x04, transparentIndex != null ? 0x09 : 0x08);
    pushUint16(bytes, delayCentiseconds);
    bytes.push(transparentIndex ?? 0, 0x00);

    bytes.push(0x2c);
    pushUint16(bytes, 0);
    pushUint16(bytes, 0);
    pushUint16(bytes, safeSize);
    pushUint16(bytes, safeSize);
    bytes.push(0x00);

    const indices = frame.pixels.map((color) => {
      if (!color) {
        return transparentIndex ?? 0;
      }

      return colorIndexes.get(String(color).trim().toLowerCase()) ?? 0;
    });
    const encoded = encodeGifLzw(indices, minimumCodeSize);
    bytes.push(minimumCodeSize);
    appendDataSubBlocks(bytes, encoded);
  }

  bytes.push(0x3b);
  return new Blob([Uint8Array.from(bytes)], { type: "image/gif" });
}

export function supportsGifFrameImport() {
  return typeof ImageDecoder !== "undefined";
}

export async function decodeGifFileToPixelFrames(file, targetSize) {
  if (!supportsGifFrameImport()) {
    throw new Error("Animated GIF import currently needs a browser that supports ImageDecoder.");
  }

  const data = new Uint8Array(await file.arrayBuffer());
  const decoder = new ImageDecoder({
    data,
    type: file.type || "image/gif"
  });

  if (decoder.tracks && decoder.tracks.ready && typeof decoder.tracks.ready.then === "function") {
    await decoder.tracks.ready;
  }

  const track = decoder.tracks?.selectedTrack || null;
  const frameCount = Math.max(1, Number(track?.frameCount) || 1);
  const frames = [];

  try {
    for (let frameIndex = 0; frameIndex < frameCount; frameIndex += 1) {
      const result = await decoder.decode({
        frameIndex,
        completeFramesOnly: true
      });
      const image = result.image;

      try {
        frames.push({
          pixels: createPixelsFromCanvasSource(image, targetSize),
          durationMs: readFrameDurationMs(image),
          width: Number(image.displayWidth || image.codedWidth || targetSize) || targetSize,
          height: Number(image.displayHeight || image.codedHeight || targetSize) || targetSize
        });
      } finally {
        if (typeof image.close === "function") {
          image.close();
        }
      }
    }
  } finally {
    if (typeof decoder.close === "function") {
      decoder.close();
    }
  }

  return frames;
}
