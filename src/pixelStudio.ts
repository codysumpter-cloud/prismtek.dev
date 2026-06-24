import {
  createEmptyPixels,
  DEFAULT_GRID_SIZE,
  DEFAULT_PALETTE,
  drawPixelsToCanvas,
  loadPixelStudioState,
  PIXEL_STORAGE_KEY,
  resizePixelGrid
} from "./liveShared";

export type PixelStudioTool = "brush" | "eraser" | "fill" | "eyedropper" | "magic-wand" | "lasso";
export const SUPPORTED_PIXEL_SIZES = [16, 24, 32, 48, 64] as const;
export const SUPPORTED_BRUSH_SIZES = [1, 2, 3, 4, 5] as const;
export const SUPPORTED_ANIMATION_SPEEDS = [0.5, 1, 1.5, 2, 3] as const;
export const MIN_EDITOR_ZOOM = 10;
export const MAX_EDITOR_ZOOM = 40;
export const DEFAULT_EDITOR_ZOOM = 18;
export type PixelStudioCanvasSize = (typeof SUPPORTED_PIXEL_SIZES)[number];
export type PixelStudioBrushSize = (typeof SUPPORTED_BRUSH_SIZES)[number];
export type PixelStudioAnimationSpeed = (typeof SUPPORTED_ANIMATION_SPEEDS)[number];
const PIXEL_STUDIO_UI_KEY = "prismtek-pixel-studio-ui-v1";

export type PixelFrame = {
  id: string;
  name: string;
  durationMs: number;
  pixels: string[];
};

export type PixelPoint = {
  x: number;
  y: number;
  index: number;
};

export type PixelStudioProject = {
  version: 3;
  size: PixelStudioCanvasSize;
  author: string;
  title: string;
  note: string;
  palette: string[];
  currentColor: string;
  frames: PixelFrame[];
  activeFrameId: string;
  mirrorMode: boolean;
  onionSkin: boolean;
  showGrid: boolean;
  brushSize: PixelStudioBrushSize;
  eraserSize: PixelStudioBrushSize;
  animationSpeed: PixelStudioAnimationSpeed;
  reducedMotion: boolean;
};

export type PixelStudioUiState = {
  editorZoom: number;
};

type PartialPixelStudioProject = Partial<PixelStudioProject> & { version?: number };

function createId(prefix: string) {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}-${crypto.randomUUID()}`;
  }

  return `${prefix}-${Date.now()}-${Math.round(Math.random() * 1_000_000)}`;
}

export function createPixelFrame(size: number, name = "Frame 1"): PixelFrame {
  return {
    id: createId("frame"),
    name,
    durationMs: 140,
    pixels: createEmptyPixels(size)
  };
}

export function createDefaultPixelStudioProject(): PixelStudioProject {
  const frame = createPixelFrame(DEFAULT_GRID_SIZE);
  return {
    version: 3,
    size: DEFAULT_GRID_SIZE,
    author: "Guest",
    title: "Prism sprite",
    note: "",
    palette: DEFAULT_PALETTE,
    currentColor: DEFAULT_PALETTE[0],
    frames: [frame],
    activeFrameId: frame.id,
    mirrorMode: false,
    onionSkin: true,
    showGrid: true,
    brushSize: 1,
    eraserSize: 1,
    animationSpeed: 1,
    reducedMotion: false
  };
}

function normalizeFrame(value: unknown, size: number, index: number): PixelFrame | null {
  if (!value || typeof value !== "object") {
    return null;
  }

  const entry = value as Partial<PixelFrame>;
  const safePixels = Array.isArray(entry.pixels)
    ? entry.pixels.filter((pixel): pixel is string => typeof pixel === "string").slice(0, size * size)
    : [];

  return {
    id: typeof entry.id === "string" && entry.id ? entry.id : createId("frame"),
    name: typeof entry.name === "string" && entry.name.trim() ? entry.name.trim() : `Frame ${index + 1}`,
    durationMs: Math.max(80, Math.min(600, Number(entry.durationMs || 140))),
    pixels: safePixels.concat(createEmptyPixels(size).slice(safePixels.length))
  };
}

function clampProjectSize(size: number): PixelStudioCanvasSize {
  const numeric = Number(size);
  if (SUPPORTED_PIXEL_SIZES.includes(numeric as PixelStudioCanvasSize)) {
    return numeric as PixelStudioCanvasSize;
  }
  return DEFAULT_GRID_SIZE;
}

function normalizeBrushSize(value: unknown, fallback: PixelStudioBrushSize) {
  return SUPPORTED_BRUSH_SIZES.includes(value as PixelStudioBrushSize)
    ? (value as PixelStudioBrushSize)
    : fallback;
}

export function normalizePixelStudioProject(value: unknown): PixelStudioProject {
  const fallback = createDefaultPixelStudioProject();
  const source = value && typeof value === "object" ? (value as PartialPixelStudioProject) : {};
  const size = clampProjectSize(source.size ?? DEFAULT_GRID_SIZE);
  const frames = Array.isArray(source.frames)
    ? source.frames
        .map((frame, index) => normalizeFrame(frame, size, index))
        .filter((frame): frame is PixelFrame => Boolean(frame))
    : [];
  const resolvedFrames = frames.length ? frames : [createPixelFrame(size)];
  const activeFrameId =
    typeof source.activeFrameId === "string" && resolvedFrames.some((frame) => frame.id === source.activeFrameId)
      ? source.activeFrameId
      : resolvedFrames[0].id;
  const palette = Array.isArray(source.palette)
    ? source.palette.filter((entry): entry is string => typeof entry === "string" && entry.startsWith("#")).slice(0, 32)
    : fallback.palette;
  const currentColor =
    typeof source.currentColor === "string" && source.currentColor.startsWith("#")
      ? source.currentColor.toLowerCase()
      : palette[0] || fallback.currentColor;

  return {
    version: 3,
    size,
    author: typeof source.author === "string" && source.author.trim() ? source.author.trim() : fallback.author,
    title: typeof source.title === "string" && source.title.trim() ? source.title.trim() : fallback.title,
    note: typeof source.note === "string" ? source.note : fallback.note,
    palette: palette.length ? palette.map((entry) => entry.toLowerCase()) : fallback.palette,
    currentColor,
    frames: resolvedFrames,
    activeFrameId,
    mirrorMode: source.mirrorMode === true,
    onionSkin: source.onionSkin !== false,
    showGrid: source.showGrid !== false,
    brushSize: normalizeBrushSize(source.brushSize, fallback.brushSize),
    eraserSize: normalizeBrushSize(source.eraserSize, fallback.eraserSize),
    animationSpeed:
      SUPPORTED_ANIMATION_SPEEDS.includes(source.animationSpeed as PixelStudioAnimationSpeed)
        ? (source.animationSpeed as PixelStudioAnimationSpeed)
        : fallback.animationSpeed,
    reducedMotion: source.reducedMotion === true
  };
}

export function clonePixelStudioProject(project: PixelStudioProject): PixelStudioProject {
  return {
    ...project,
    palette: [...project.palette],
    frames: project.frames.map((frame) => ({
      ...frame,
      pixels: [...frame.pixels]
    }))
  };
}

export function loadPixelStudioProject(): PixelStudioProject {
  if (typeof window === "undefined") {
    return createDefaultPixelStudioProject();
  }

  try {
    const raw = window.localStorage.getItem(PIXEL_STORAGE_KEY);
    if (!raw) {
      throw new Error("Missing project.");
    }

    return normalizePixelStudioProject(JSON.parse(raw));
  } catch {
    // fall through to migration
  }

  const migrated = loadPixelStudioState();
  const frame = createPixelFrame(migrated.size, "Frame 1");
  frame.pixels = migrated.pixels;
  return normalizePixelStudioProject({
    version: 3,
    size: migrated.size,
    author: migrated.author,
    title: migrated.title,
    note: migrated.note,
    palette: migrated.palette,
    currentColor: migrated.currentColor,
    frames: [frame],
    activeFrameId: frame.id
  });
}

export function savePixelStudioProject(project: PixelStudioProject) {
  if (typeof window === "undefined") {
    return;
  }

  window.localStorage.setItem(PIXEL_STORAGE_KEY, JSON.stringify(project));
}

export function indexToPixelPoint(index: number, size: number): PixelPoint {
  return {
    x: index % size,
    y: Math.floor(index / size),
    index
  };
}

function coordinatesToIndex(x: number, y: number, size: number) {
  if (x < 0 || y < 0 || x >= size || y >= size) {
    return null;
  }

  return y * size + x;
}

function buildBrushOffsets(size: PixelStudioBrushSize) {
  const radius = size - 1;
  const offsets: Array<{ dx: number; dy: number }> = [];
  for (let dy = -radius; dy <= radius; dy += 1) {
    for (let dx = -radius; dx <= radius; dx += 1) {
      offsets.push({ dx, dy });
    }
  }
  return offsets;
}

function selectionAllows(index: number, selection: ReadonlySet<number> | null | undefined) {
  return !selection || selection.size === 0 || selection.has(index);
}

export function clampPixelStudioZoom(value: number) {
  const numeric = Math.round(Number(value) || DEFAULT_EDITOR_ZOOM);
  return Math.max(MIN_EDITOR_ZOOM, Math.min(MAX_EDITOR_ZOOM, numeric));
}

export function loadPixelStudioUiState(): PixelStudioUiState {
  if (typeof window === "undefined") {
    return { editorZoom: DEFAULT_EDITOR_ZOOM };
  }

  try {
    const raw = window.localStorage.getItem(PIXEL_STUDIO_UI_KEY);
    if (!raw) {
      throw new Error("Missing UI state.");
    }

    const parsed = JSON.parse(raw) as Partial<PixelStudioUiState>;
    return {
      editorZoom: clampPixelStudioZoom(parsed.editorZoom ?? DEFAULT_EDITOR_ZOOM)
    };
  } catch {
    return { editorZoom: DEFAULT_EDITOR_ZOOM };
  }
}

export function savePixelStudioUiState(state: PixelStudioUiState) {
  if (typeof window === "undefined") {
    return;
  }

  window.localStorage.setItem(
    PIXEL_STUDIO_UI_KEY,
    JSON.stringify({
      editorZoom: clampPixelStudioZoom(state.editorZoom)
    })
  );
}

export function pickPixelColor(pixels: string[], index: number) {
  return pixels[index] || "";
}

function fillPixelsWithinSelection(
  pixels: string[],
  size: number,
  startIndex: number,
  nextColor: string,
  selection: ReadonlySet<number> | null | undefined
) {
  if (!selectionAllows(startIndex, selection)) {
    return pixels;
  }

  const targetColor = pixels[startIndex] || "";
  if (targetColor === nextColor) {
    return pixels;
  }

  const nextPixels = [...pixels];
  const queue = [startIndex];
  const visited = new Set<number>();

  while (queue.length) {
    const index = queue.pop();
    if (index == null || visited.has(index)) {
      continue;
    }

    visited.add(index);
    if (!selectionAllows(index, selection) || (nextPixels[index] || "") !== targetColor) {
      continue;
    }

    nextPixels[index] = nextColor;
    const point = indexToPixelPoint(index, size);

    const neighbors = [
      coordinatesToIndex(point.x + 1, point.y, size),
      coordinatesToIndex(point.x - 1, point.y, size),
      coordinatesToIndex(point.x, point.y + 1, size),
      coordinatesToIndex(point.x, point.y - 1, size)
    ];

    neighbors.forEach((neighbor) => {
      if (neighbor != null && !visited.has(neighbor)) {
        queue.push(neighbor);
      }
    });
  }

  return nextPixels;
}

export function applyPixelTool(params: {
  pixels: string[];
  size: number;
  index: number;
  tool: PixelStudioTool;
  color: string;
  brushSize: PixelStudioBrushSize;
  eraserSize: PixelStudioBrushSize;
  mirrorMode: boolean;
  selection?: ReadonlySet<number> | null;
}) {
  const { pixels, size, index, tool, color, brushSize, eraserSize, mirrorMode, selection } = params;
  if (tool === "fill") {
    return fillPixelsWithinSelection(pixels, size, index, color, selection);
  }

  if (tool === "eyedropper" || tool === "magic-wand" || tool === "lasso") {
    return pixels;
  }

  const point = indexToPixelPoint(index, size);
  const nextPixels = [...pixels];
  const fillColor = tool === "eraser" ? "" : color;
  const activeSize = tool === "eraser" ? eraserSize : brushSize;

  for (const offset of buildBrushOffsets(activeSize)) {
    const targetIndex = coordinatesToIndex(point.x + offset.dx, point.y + offset.dy, size);
    if (targetIndex != null && selectionAllows(targetIndex, selection)) {
      nextPixels[targetIndex] = fillColor;
    }

    if (mirrorMode) {
      const mirroredX = size - 1 - (point.x + offset.dx);
      const mirroredIndex = coordinatesToIndex(mirroredX, point.y + offset.dy, size);
      if (mirroredIndex != null && selectionAllows(mirroredIndex, selection)) {
        nextPixels[mirroredIndex] = fillColor;
      }
    }
  }

  return nextPixels;
}

export function selectContiguousPixels(pixels: string[], size: number, startIndex: number) {
  const targetColor = pixels[startIndex] || "";
  const queue = [startIndex];
  const visited = new Set<number>();
  const selection: number[] = [];

  while (queue.length) {
    const index = queue.pop();
    if (index == null || visited.has(index)) {
      continue;
    }

    visited.add(index);
    if ((pixels[index] || "") !== targetColor) {
      continue;
    }

    selection.push(index);
    const point = indexToPixelPoint(index, size);
    const neighbors = [
      coordinatesToIndex(point.x + 1, point.y, size),
      coordinatesToIndex(point.x - 1, point.y, size),
      coordinatesToIndex(point.x, point.y + 1, size),
      coordinatesToIndex(point.x, point.y - 1, size)
    ];

    neighbors.forEach((neighbor) => {
      if (neighbor != null && !visited.has(neighbor)) {
        queue.push(neighbor);
      }
    });
  }

  return selection;
}

function pointInPolygon(x: number, y: number, polygon: Array<{ x: number; y: number }>) {
  let inside = false;

  for (let currentIndex = 0, previousIndex = polygon.length - 1; currentIndex < polygon.length; previousIndex = currentIndex, currentIndex += 1) {
    const current = polygon[currentIndex];
    const previous = polygon[previousIndex];
    const intersects =
      current.y > y !== previous.y > y &&
      x < ((previous.x - current.x) * (y - current.y)) / ((previous.y - current.y) || Number.EPSILON) + current.x;

    if (intersects) {
      inside = !inside;
    }
  }

  return inside;
}

export function createLassoSelection(size: number, points: PixelPoint[]) {
  if (points.length < 3) {
    return [];
  }

  const polygon = points.map((point) => ({ x: point.x + 0.5, y: point.y + 0.5 }));
  const selection: number[] = [];

  for (let index = 0; index < size * size; index += 1) {
    const point = indexToPixelPoint(index, size);
    const centerX = point.x + 0.5;
    const centerY = point.y + 0.5;

    if (pointInPolygon(centerX, centerY, polygon)) {
      selection.push(index);
    }
  }

  return selection;
}

export function clearSelectedPixels(pixels: string[], selection: ReadonlySet<number>) {
  if (!selection.size) {
    return pixels;
  }

  return pixels.map((color, index) => (selection.has(index) ? "" : color));
}

export function resizeProjectFrames(project: PixelStudioProject, nextSize: number) {
  const resolvedSize = clampProjectSize(nextSize);
  return {
    ...project,
    size: resolvedSize,
    frames: project.frames.map((frame) => ({
      ...frame,
      pixels: resizePixelGrid(project.size, frame.pixels, resolvedSize)
    }))
  };
}

export function updateProjectFrame(
  project: PixelStudioProject,
  frameId: string,
  updater: (frame: PixelFrame) => PixelFrame
) {
  return {
    ...project,
    frames: project.frames.map((frame) => (frame.id === frameId ? updater(frame) : frame))
  };
}

export function duplicateProjectFrame(project: PixelStudioProject, frameId: string) {
  const sourceFrame = project.frames.find((frame) => frame.id === frameId);
  if (!sourceFrame) {
    return project;
  }

  const duplicate: PixelFrame = {
    ...sourceFrame,
    id: createId("frame"),
    name: `${sourceFrame.name} Copy`,
    pixels: [...sourceFrame.pixels]
  };

  const nextFrames: PixelFrame[] = [];
  for (const frame of project.frames) {
    nextFrames.push(frame);
    if (frame.id === frameId) {
      nextFrames.push(duplicate);
    }
  }

  return {
    ...project,
    frames: nextFrames,
    activeFrameId: duplicate.id
  };
}

export function addBlankProjectFrame(project: PixelStudioProject) {
  const frame = createPixelFrame(project.size, `Frame ${project.frames.length + 1}`);
  return {
    ...project,
    frames: [...project.frames, frame],
    activeFrameId: frame.id
  };
}

export function removeProjectFrame(project: PixelStudioProject, frameId: string) {
  if (project.frames.length <= 1) {
    return project;
  }

  const nextFrames = project.frames.filter((frame) => frame.id !== frameId);
  return {
    ...project,
    frames: nextFrames,
    activeFrameId: nextFrames.some((frame) => frame.id === project.activeFrameId)
      ? project.activeFrameId
      : nextFrames[0].id
  };
}

export function renameProjectFrame(project: PixelStudioProject, frameId: string, name: string) {
  return updateProjectFrame(project, frameId, (frame) => ({
    ...frame,
    name: name.trim() || frame.name
  }));
}

export function updateProjectFrameDuration(project: PixelStudioProject, frameId: string, durationMs: number) {
  return updateProjectFrame(project, frameId, (frame) => ({
    ...frame,
    durationMs: Math.max(80, Math.min(600, durationMs))
  }));
}

function transformPixels(
  size: number,
  pixels: string[],
  getNextIndex: (x: number, y: number) => { x: number; y: number }
) {
  const nextPixels = createEmptyPixels(size);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const sourceIndex = y * size + x;
      const { x: nextX, y: nextY } = getNextIndex(x, y);
      const targetIndex = nextY * size + nextX;
      nextPixels[targetIndex] = pixels[sourceIndex] || "";
    }
  }
  return nextPixels;
}

export function flipProjectFrameHorizontal(project: PixelStudioProject, frameId: string) {
  return updateProjectFrame(project, frameId, (frame) => ({
    ...frame,
    pixels: transformPixels(project.size, frame.pixels, (x, y) => ({
      x: project.size - 1 - x,
      y
    }))
  }));
}

export function flipProjectFrameVertical(project: PixelStudioProject, frameId: string) {
  return updateProjectFrame(project, frameId, (frame) => ({
    ...frame,
    pixels: transformPixels(project.size, frame.pixels, (x, y) => ({
      x,
      y: project.size - 1 - y
    }))
  }));
}

export function rotateProjectFrameRight(project: PixelStudioProject, frameId: string) {
  return updateProjectFrame(project, frameId, (frame) => ({
    ...frame,
    pixels: transformPixels(project.size, frame.pixels, (x, y) => ({
      x: project.size - 1 - y,
      y: x
    }))
  }));
}

export function nudgeProjectFrame(project: PixelStudioProject, frameId: string, dx: number, dy: number) {
  return updateProjectFrame(project, frameId, (frame) => {
    const nextPixels = createEmptyPixels(project.size);

    for (let y = 0; y < project.size; y += 1) {
      for (let x = 0; x < project.size; x += 1) {
        const nextX = x + dx;
        const nextY = y + dy;
        if (nextX < 0 || nextY < 0 || nextX >= project.size || nextY >= project.size) {
          continue;
        }

        nextPixels[nextY * project.size + nextX] = frame.pixels[y * project.size + x] || "";
      }
    }

    return {
      ...frame,
      pixels: nextPixels
    };
  });
}

export function createFrameDataUrl(size: number, pixels: string[]) {
  const canvas = document.createElement("canvas");
  drawPixelsToCanvas(canvas, size, pixels);
  return canvas.toDataURL("image/png");
}

export function createSpriteSheetDataUrl(size: number, frames: PixelFrame[]) {
  const canvas = document.createElement("canvas");
  canvas.width = size * frames.length;
  canvas.height = size;
  const context = canvas.getContext("2d");
  if (!context) {
    return createFrameDataUrl(size, frames[0]?.pixels || createEmptyPixels(size));
  }

  context.clearRect(0, 0, canvas.width, canvas.height);
  frames.forEach((frame, index) => {
    const offsetX = index * size;
    frame.pixels.forEach((color, pixelIndex) => {
      if (!color) {
        return;
      }

      const x = pixelIndex % size;
      const y = Math.floor(pixelIndex / size);
      context.fillStyle = color;
      context.fillRect(offsetX + x, y, 1, 1);
    });
  });

  return canvas.toDataURL("image/png");
}

export function deriveProjectPalette(frames: PixelFrame[], limit = 32) {
  const seen = new Set<string>();
  const colors: string[] = [];

  for (const frame of frames) {
    for (const pixel of frame.pixels) {
      if (!pixel) {
        continue;
      }

      const normalized = pixel.trim().toLowerCase();
      if (seen.has(normalized)) {
        continue;
      }

      seen.add(normalized);
      colors.push(normalized);
      if (colors.length >= limit) {
        return colors;
      }
    }
  }

  return colors;
}

export function downloadDataUrl(filename: string, dataUrl: string) {
  const link = document.createElement("a");
  link.href = dataUrl;
  link.download = filename;
  link.click();
}

export function downloadBlob(filename: string, blob: Blob) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export function downloadJson(filename: string, payload: unknown) {
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export async function imageFileToPixels(file: File, size: number) {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("Image import failed."));
    reader.readAsDataURL(file);
  });

  return imageDataUrlToPixels(dataUrl, size);
}

export async function imageDataUrlToPixels(dataUrl: string, size: number) {
  const image = await new Promise<HTMLImageElement>((resolve, reject) => {
    const nextImage = new Image();
    nextImage.onload = () => resolve(nextImage);
    nextImage.onerror = () => reject(new Error("Image import failed."));
    nextImage.src = dataUrl;
  });

  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext("2d");
  if (!context) {
    return createEmptyPixels(size);
  }

  context.imageSmoothingEnabled = false;
  context.clearRect(0, 0, size, size);
  context.drawImage(image, 0, 0, size, size);
  const data = context.getImageData(0, 0, size, size).data;

  return Array.from({ length: size * size }, (_, index) => {
    const offset = index * 4;
    const alpha = data[offset + 3];
    if (!alpha) {
      return "";
    }

    const red = data[offset].toString(16).padStart(2, "0");
    const green = data[offset + 1].toString(16).padStart(2, "0");
    const blue = data[offset + 2].toString(16).padStart(2, "0");
    return `#${red}${green}${blue}`;
  });
}

export function drawEditorPreview(
  canvas: HTMLCanvasElement,
  size: number,
  currentPixels: string[],
  previousPixels: string[] | null,
  onionSkin: boolean
) {
  const context = canvas.getContext("2d");
  if (!context) {
    return;
  }

  canvas.width = size;
  canvas.height = size;
  context.clearRect(0, 0, size, size);

  if (onionSkin && previousPixels) {
    context.globalAlpha = 0.22;
    previousPixels.forEach((color, pixelIndex) => {
      if (!color) {
        return;
      }

      const x = pixelIndex % size;
      const y = Math.floor(pixelIndex / size);
      context.fillStyle = color;
      context.fillRect(x, y, 1, 1);
    });
    context.globalAlpha = 1;
  }

  currentPixels.forEach((color, pixelIndex) => {
    if (!color) {
      return;
    }

    const x = pixelIndex % size;
    const y = Math.floor(pixelIndex / size);
    context.fillStyle = color;
    context.fillRect(x, y, 1, 1);
  });
}

export function findActiveFrameIndex(project: PixelStudioProject) {
  return Math.max(
    0,
    project.frames.findIndex((frame) => frame.id === project.activeFrameId)
  );
}

export function extractHexPalette(reply: string) {
  return Array.from(new Set(reply.match(/#[0-9a-fA-F]{6}\b/g) || [])).slice(0, 12);
}
