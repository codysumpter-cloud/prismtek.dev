import { useEffect } from "react";

const SITE_ORIGIN = "https://prismtek.dev";

type PageMetaOptions = {
  title: string;
  description?: string;
  path?: string;
  robots?: string;
};

function normalizeCanonicalPath(path: string) {
  if (!path || path === "/") {
    return "/";
  }

  return path.endsWith("/") ? path.slice(0, -1) : path;
}

function upsertHeadElement<K extends keyof HTMLElementTagNameMap>(
  selector: string,
  tagName: K,
  attributes: Record<string, string>
) {
  if (typeof document === "undefined") {
    return null;
  }

  let element = document.head.querySelector(selector) as HTMLElementTagNameMap[K] | null;
  if (!element) {
    element = document.createElement(tagName);
    document.head.appendChild(element);
  }

  for (const [name, value] of Object.entries(attributes)) {
    element.setAttribute(name, value);
  }

  return element;
}

function removeHeadElement(selector: string) {
  if (typeof document === "undefined") {
    return;
  }

  const element = document.head.querySelector(selector);
  if (element) {
    element.remove();
  }
}

export function usePageMeta({ title, description, path = "/", robots }: PageMetaOptions) {
  useEffect(() => {
    if (typeof document === "undefined") {
      return;
    }

    document.title = title;

    const canonicalUrl = new URL(normalizeCanonicalPath(path), SITE_ORIGIN).toString();
    upsertHeadElement("link[rel='canonical']", "link", {
      rel: "canonical",
      href: canonicalUrl
    });
    upsertHeadElement("meta[property='og:title']", "meta", {
      property: "og:title",
      content: title
    });
    upsertHeadElement("meta[property='og:url']", "meta", {
      property: "og:url",
      content: canonicalUrl
    });

    if (description) {
      upsertHeadElement("meta[name='description']", "meta", {
        name: "description",
        content: description
      });
      upsertHeadElement("meta[property='og:description']", "meta", {
        property: "og:description",
        content: description
      });
    }

    if (robots) {
      upsertHeadElement("meta[name='robots']", "meta", {
        name: "robots",
        content: robots
      });
    } else {
      removeHeadElement("meta[name='robots']");
    }
  }, [description, path, robots, title]);
}

export type RuntimeStatus = {
  healthy: boolean;
  checkedAt?: string;
  publicChat?: {
    healthy: boolean;
    configured?: boolean;
    provider?: string;
    fallback?: string | null;
    model?: string;
  };
  storage?: {
    healthy: boolean;
    driver: string;
    persistent: boolean;
  };
  builder?: {
    healthy: boolean;
    persistent: boolean;
    mode: string;
    aiReady: boolean;
  };
  mail?: {
    healthy: boolean;
    configured: boolean;
    provider: string;
    mode: string;
    relayReady: boolean;
    addresses: {
      bmo: string;
      owner: string;
    };
    inboxes: {
      bmo: {
        found: boolean;
        email: string;
        inboxId: string | null;
        displayName?: string | null;
      };
      owner: {
        found: boolean;
        email: string;
        inboxId: string | null;
        displayName?: string | null;
      };
    };
    error?: string;
  };
  legacyConsole?: {
    healthy: boolean;
    status: number | null;
    target?: string;
    error?: string;
  };
  continuity?: {
    snapshots: ContinuitySnapshot[];
  };
};

export type ContinuitySnapshot = {
  surface: string;
  label: string;
  status: "ok" | "warn" | "error" | "stale";
  summary: string;
  details: string;
  branch: string;
  commit: string;
  sourceUrl?: string | null;
  payload?: Record<string, unknown>;
  updatedAt: string;
};

export type SessionPayload = {
  ok: boolean;
  loggedIn: boolean;
  playerName: string;
  playerKey: string;
  profile?: {
    displayName: string;
  };
  account?: null | {
    accountId: string;
    email: string;
    displayName: string;
    role: string;
    isAdmin: boolean;
    createdAt: string;
    updatedAt: string;
  };
  capabilities: Record<string, boolean>;
};

export type WallPost = {
  id: string;
  title: string;
  note: string;
  author: string;
  imageDataUrl: string;
  createdAt: string;
  source: string;
  canDelete?: boolean;
};

export type ScoreEntry = {
  id: string;
  game: string;
  playerName: string;
  playerKey: string;
  score: number;
  createdAt: string;
};

export type ChatroomMessage = {
  id: string;
  room: string;
  author: string;
  message: string;
  createdAt: string;
  canDelete?: boolean;
};

export type ContactMessage = {
  id: string;
  senderName: string;
  senderEmail: string;
  subject: string;
  message: string;
  delivery?: Record<string, unknown>;
  source: string;
  createdAt: string;
};

export const PIXEL_STORAGE_KEY = "prismtek-pixel-studio-v1";
export const COMMUNITY_NAME_KEY = "prismtek-community-name-v1";
export const DEFAULT_GRID_SIZE = 16;
export const DEFAULT_PALETTE = [
  "#000000",
  "#1d2b53",
  "#7e2553",
  "#008751",
  "#ab5236",
  "#5f574f",
  "#c2c3c7",
  "#fff1e8",
  "#ff004d",
  "#ffa300",
  "#ffec27",
  "#00e436",
  "#29adff",
  "#83769c",
  "#ff77a8",
  "#ffccaa"
];

export function useDocumentTitle(title: string) {
  usePageMeta({ title });
}

export async function fetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    headers: {
      accept: "application/json",
      ...(init?.headers || {})
    },
    ...init
  });

  const contentType = response.headers.get("content-type") || "";
  const rawText = await response.text();
  const trimmed = rawText.trim();
  const looksJson = contentType.includes("json") || trimmed.startsWith("{") || trimmed.startsWith("[");
  let payload: (T & { error?: string }) | null = null;

  if (looksJson && trimmed) {
    try {
      payload = JSON.parse(trimmed) as T & { error?: string };
    } catch {
      payload = null;
    }
  }

  if (!response.ok) {
    if (payload?.error) {
      throw new Error(payload.error);
    }

    const textMessage = trimmed
      .replace(/<!DOCTYPE[^>]*>/gi, "")
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ")
      .trim();

    throw new Error(textMessage || `Request failed with HTTP ${response.status}`);
  }

  if (!payload) {
    throw new Error("Response was not valid JSON.");
  }

  return payload;
}

export function formatDate(iso: string) {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit"
  }).format(new Date(iso));
}

export function createEmptyPixels(size: number) {
  return Array.from({ length: size * size }, () => "");
}

export function drawPixelsToCanvas(canvas: HTMLCanvasElement, size: number, pixels: string[]) {
  const context = canvas.getContext("2d");
  if (!context) {
    return;
  }

  canvas.width = size;
  canvas.height = size;
  context.clearRect(0, 0, size, size);

  for (let index = 0; index < pixels.length; index += 1) {
    const color = pixels[index];
    if (!color) {
      continue;
    }

    const x = index % size;
    const y = Math.floor(index / size);
    context.fillStyle = color;
    context.fillRect(x, y, 1, 1);
  }
}

export function pixelsToDataUrl(size: number, pixels: string[]) {
  const canvas = document.createElement("canvas");
  drawPixelsToCanvas(canvas, size, pixels);
  return canvas.toDataURL("image/png");
}

export function resizePixelGrid(currentSize: number, pixels: string[], nextSize: number) {
  if (currentSize === nextSize) {
    return pixels;
  }

  const sourceCanvas = document.createElement("canvas");
  drawPixelsToCanvas(sourceCanvas, currentSize, pixels);

  const resizedCanvas = document.createElement("canvas");
  resizedCanvas.width = nextSize;
  resizedCanvas.height = nextSize;

  const context = resizedCanvas.getContext("2d");
  if (!context) {
    return createEmptyPixels(nextSize);
  }

  context.imageSmoothingEnabled = false;
  context.clearRect(0, 0, nextSize, nextSize);
  context.drawImage(sourceCanvas, 0, 0, nextSize, nextSize);
  const imageData = context.getImageData(0, 0, nextSize, nextSize).data;

  return Array.from({ length: nextSize * nextSize }, (_, index) => {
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

export function fillPixels(pixels: string[], size: number, startIndex: number, nextColor: string) {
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
    if ((nextPixels[index] || "") !== targetColor) {
      continue;
    }

    nextPixels[index] = nextColor;
    const x = index % size;
    const y = Math.floor(index / size);

    if (x > 0) {
      queue.push(index - 1);
    }
    if (x < size - 1) {
      queue.push(index + 1);
    }
    if (y > 0) {
      queue.push(index - size);
    }
    if (y < size - 1) {
      queue.push(index + size);
    }
  }

  return nextPixels;
}

export function loadPixelStudioState() {
  if (typeof window === "undefined") {
    return {
      size: DEFAULT_GRID_SIZE,
      pixels: createEmptyPixels(DEFAULT_GRID_SIZE),
      author: "Guest",
      title: "Prism sprite",
      note: "",
      currentColor: DEFAULT_PALETTE[0],
      palette: DEFAULT_PALETTE
    };
  }

  try {
    const raw = window.localStorage.getItem(PIXEL_STORAGE_KEY);
    if (!raw) {
      throw new Error("Missing saved state.");
    }

    const parsed = JSON.parse(raw);
    const size = parsed.size === 32 ? 32 : DEFAULT_GRID_SIZE;
    const palette = Array.isArray(parsed.palette)
      ? parsed.palette.filter((entry: unknown) => typeof entry === "string").slice(0, 24)
      : DEFAULT_PALETTE;
    const safePixels = Array.isArray(parsed.pixels)
      ? parsed.pixels.filter((entry: unknown) => typeof entry === "string").slice(0, size * size)
      : [];

    return {
      size,
      pixels: safePixels.concat(createEmptyPixels(size).slice(safePixels.length)),
      author: typeof parsed.author === "string" && parsed.author.trim() ? parsed.author.trim() : "Guest",
      title: typeof parsed.title === "string" && parsed.title.trim() ? parsed.title.trim() : "Prism sprite",
      note: typeof parsed.note === "string" ? parsed.note : "",
      currentColor:
        typeof parsed.currentColor === "string" && parsed.currentColor ? parsed.currentColor : palette[0] || "#000000",
      palette: palette.length ? palette : DEFAULT_PALETTE
    };
  } catch {
    return {
      size: DEFAULT_GRID_SIZE,
      pixels: createEmptyPixels(DEFAULT_GRID_SIZE),
      author: "Guest",
      title: "Prism sprite",
      note: "",
      currentColor: DEFAULT_PALETTE[0],
      palette: DEFAULT_PALETTE
    };
  }
}
