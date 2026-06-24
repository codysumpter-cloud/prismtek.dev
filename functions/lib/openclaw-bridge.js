function trimString(value) {
  return typeof value === "string" ? value.trim() : "";
}

export function resolveOpenClawBridgeBaseUrl(env) {
  const raw = trimString(env?.OPENCLAW_STATUS_URL);
  if (!raw) {
    return "";
  }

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

export function resolveOpenClawBridgeUrl(env, pathname) {
  const baseUrl = resolveOpenClawBridgeBaseUrl(env);
  if (!baseUrl) {
    return "";
  }

  const suffix = pathname.startsWith("/") ? pathname : `/${pathname}`;
  return `${baseUrl}${suffix}`;
}
