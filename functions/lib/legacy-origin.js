const DEFAULT_LEGACY_ORIGIN = "https://app.prismtek.dev";
const DEFAULT_SECURITY_HEADERS = {
  "x-content-type-options": "nosniff",
  "x-frame-options": "SAMEORIGIN",
  "referrer-policy": "strict-origin-when-cross-origin",
  "permissions-policy": "camera=(), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=()"
};

function applySecurityHeaders(headers) {
  Object.entries(DEFAULT_SECURITY_HEADERS).forEach(([key, value]) => {
    if (!headers.has(key)) {
      headers.set(key, value);
    }
  });

  return headers;
}

export function json(body, status = 200, extraHeaders = {}) {
  const headers = applySecurityHeaders(
    new Headers({
    "cache-control": "no-store",
    "content-type": "application/json; charset=utf-8"
    })
  );

  if (extraHeaders instanceof Headers) {
    extraHeaders.forEach((value, key) => {
      headers.append(key, value);
    });
  } else {
    Object.entries(extraHeaders).forEach(([key, value]) => {
      headers.append(key, value);
    });
  }

  return new Response(JSON.stringify(body), {
    status,
    headers
  });
}

export function resolveLegacyOrigin(env) {
  return env?.APP_ORIGIN || DEFAULT_LEGACY_ORIGIN;
}

export function buildLegacyTarget(request, env) {
  const incoming = new URL(request.url);
  const target = new URL(request.url);
  const origin = new URL(resolveLegacyOrigin(env));

  target.protocol = origin.protocol;
  target.host = origin.host;

  return { incoming, target };
}

export function redirectToPath(request, fallbackPath, query = {}) {
  const target = new URL(fallbackPath, request.url);

  for (const [key, value] of Object.entries(query)) {
    if (value) {
      target.searchParams.set(key, String(value));
    }
  }

  const headers = applySecurityHeaders(
    new Headers({
      location: target.toString(),
      "cache-control": "no-store"
    })
  );

  return new Response(null, {
    status: 302,
    headers
  });
}

function wantsHtml(request) {
  const accept = request.headers.get("accept") || "";
  return request.method === "GET" || request.method === "HEAD"
    ? accept.includes("text/html") || accept.includes("*/*") || accept.length === 0
    : false;
}

function buildLegacyUnavailableResponse(request, fallbackPath, fallbackQuery, error, jsonFallback) {
  if (jsonFallback) {
    return json(
      {
        healthy: false,
        error: error instanceof Error ? error.message : String(error),
        ...jsonFallback
      },
      jsonFallback.statusCode ?? 503
    );
  }

  if (fallbackPath && wantsHtml(request)) {
    return redirectToPath(request, fallbackPath, fallbackQuery);
  }

  return json(
    {
      healthy: false,
      error: error instanceof Error ? error.message : String(error)
    },
    503
  );
}

export async function proxyToApp(request, { env, fallbackPath, fallbackQuery, jsonFallback } = {}) {
  const { incoming, target } = buildLegacyTarget(request, env);

  try {
    const upstreamRes = await fetch(new Request(target.toString(), request));
    if (upstreamRes.status >= 520) {
      return buildLegacyUnavailableResponse(
        request,
        fallbackPath,
        fallbackQuery,
        new Error(`Legacy origin returned HTTP ${upstreamRes.status}`),
        jsonFallback
      );
    }

    const upstreamLocation = upstreamRes.headers.get("location");
    let rewrittenLocation = null;

    if (upstreamLocation) {
      try {
        const locUrl = new URL(upstreamLocation, target.toString());
        if (locUrl.hostname === target.hostname) {
          locUrl.hostname = incoming.hostname;
          locUrl.protocol = incoming.protocol;
        }

        if (locUrl.pathname === "/wp-login.php") {
          locUrl.pathname = "/my-account/";
        }

        rewrittenLocation = locUrl.toString();
      } catch {
        rewrittenLocation = null;
      }
    }

    if (!rewrittenLocation) {
      const headers = applySecurityHeaders(new Headers(upstreamRes.headers));
      return new Response(upstreamRes.body, {
        status: upstreamRes.status,
        statusText: upstreamRes.statusText,
        headers
      });
    }

    const headers = new Headers(upstreamRes.headers);
    headers.set("location", rewrittenLocation);

    const setCookies =
      typeof upstreamRes.headers.getSetCookie === "function"
        ? upstreamRes.headers.getSetCookie()
        : (upstreamRes.headers.get("set-cookie") || "")
            .split(/,(?=[^;,\s]+=)/g)
            .map((value) => value.trim())
            .filter(Boolean);

    if (setCookies.length) {
      headers.delete("set-cookie");
      for (const cookie of setCookies) {
        headers.append("set-cookie", cookie);
      }
    }

    return new Response(upstreamRes.body, {
      status: upstreamRes.status,
      statusText: upstreamRes.statusText,
      headers: applySecurityHeaders(headers)
    });
  } catch (error) {
    return buildLegacyUnavailableResponse(request, fallbackPath, fallbackQuery, error, jsonFallback);
  }
}
