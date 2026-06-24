import { json } from "../lib/legacy-origin.js";
import { BEMORE_RUNTIME_ALLOWED_PATHS, resolveBeMoreRuntimeUrl } from "../lib/bemore-runtime-bridge.js";

async function handle(context) {
  const url = new URL(context.request.url);
  const requestedPath = (url.searchParams.get("path") || "/status").trim();
  const path = requestedPath.startsWith("/") ? requestedPath : `/${requestedPath}`;

  if (!BEMORE_RUNTIME_ALLOWED_PATHS.has(path)) {
    return json({ ok: false, error: "Requested runtime path is not allowed." }, 400);
  }

  const targetUrl = resolveBeMoreRuntimeUrl(context.env, path);
  if (!targetUrl) {
    return json({ ok: false, error: "BeMore runtime URL is not configured.", path }, 503);
  }

  const upstreamHeaders = new Headers({ accept: "application/json" });
  const auth = context.request.headers.get("authorization");
  if (auth) {
    upstreamHeaders.set("authorization", auth);
  }
  if (context.request.method !== "GET") {
    const contentType = context.request.headers.get("content-type");
    if (contentType) upstreamHeaders.set("content-type", contentType);
  }

  const init = {
    method: context.request.method,
    headers: upstreamHeaders,
    body: context.request.method === "GET" || context.request.method === "HEAD" ? undefined : await context.request.text()
  };

  try {
    const upstream = await fetch(targetUrl, init);
    const contentType = upstream.headers.get("content-type") || "application/json; charset=utf-8";
    const text = await upstream.text();
    return new Response(text, {
      status: upstream.status,
      headers: {
        "cache-control": "no-store",
        "content-type": contentType,
        "x-bemore-runtime-path": path
      }
    });
  } catch (error) {
    return json({ ok: false, error: error instanceof Error ? error.message : String(error), path }, 502);
  }
}

export async function onRequestGet(context) {
  return handle(context);
}

export async function onRequestPost(context) {
  return handle(context);
}
