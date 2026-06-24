function trimString(value) {
  return typeof value === "string" ? value.trim() : "";
}

export function resolveBeMoreRuntimeBaseUrl(env) {
  const raw = trimString(env?.BEMORE_RUNTIME_URL) || trimString(env?.OPENCLAW_STATUS_URL);
  if (!raw) return "";

  try {
    const url = new URL(raw);
    const pathname = url.pathname || "/";
    const normalizedPath = pathname.replace(/\/status\/?$/, "").replace(/\/$/, "");
    url.pathname = normalizedPath || "";
    url.search = "";
    url.hash = "";
    return url.toString().replace(/\/$/, "");
  } catch {
    return "";
  }
}

export function resolveBeMoreRuntimeUrl(env, pathname) {
  const baseUrl = resolveBeMoreRuntimeBaseUrl(env);
  if (!baseUrl) return "";
  const suffix = pathname.startsWith("/") ? pathname : `/${pathname}`;
  return `${baseUrl}${suffix}`;
}

export const BEMORE_RUNTIME_ALLOWED_PATHS = new Set(["/status", "/resume", "/exec-safe"]);
