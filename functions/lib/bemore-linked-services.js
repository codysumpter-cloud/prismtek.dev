const SESSION_COOKIE = "bemore_link_session";
const STATE_COOKIE_PREFIX = "bemore_oauth_state_";
const COOKIE_TTL_SECONDS = 60 * 60 * 24 * 30;
const STATE_TTL_SECONDS = 60 * 10;

function trimString(value) {
  return typeof value === "string" ? value.trim() : "";
}

function randomToken() {
  return crypto.randomUUID().replace(/-/g, "");
}

function parseCookieHeader(value) {
  const result = {};
  if (!value) return result;
  value.split(/;\s*/g).forEach((entry) => {
    const index = entry.indexOf("=");
    if (index <= 0) return;
    const key = entry.slice(0, index).trim();
    const raw = entry.slice(index + 1).trim();
    if (!key) return;
    result[key] = raw;
  });
  return result;
}

function appendCookie(headers, name, value, maxAgeSeconds, options = {}) {
  const parts = [`${name}=${value}`, "Path=/", `Max-Age=${maxAgeSeconds}`, "SameSite=Lax", "Secure"];
  if (options.httpOnly !== false) parts.push("HttpOnly");
  if (options.expiresNow) parts.push("Expires=Thu, 01 Jan 1970 00:00:00 GMT");
  headers.append("set-cookie", parts.join("; "));
}

function pickOrigin(request, env) {
  const configured = trimString(env?.APP_ORIGIN);
  if (configured) return configured.replace(/\/$/, "");
  const url = new URL(request.url);
  return `${url.protocol}//${url.host}`;
}

function resolveCallbackUrl(request, provider) {
  const url = new URL("/api/bemore-auth-callback", pickOrigin(request));
  url.searchParams.set("provider", provider);
  return url.toString();
}

function pickEnv(env, keys) {
  for (const key of keys) {
    const value = trimString(env?.[key]);
    if (value) return value;
  }
  return "";
}

function providerDefinition(provider, env) {
  switch (provider) {
    case "github":
      return {
        provider,
        label: "GitHub",
        clientId: pickEnv(env, ["BEMORE_GITHUB_CLIENT_ID"]),
        clientSecret: pickEnv(env, ["BEMORE_GITHUB_CLIENT_SECRET"]),
        authorizationUrl: "https://github.com/login/oauth/authorize",
        tokenUrl: "https://github.com/login/oauth/access_token",
        userInfoUrl: "https://api.github.com/user",
        scope: pickEnv(env, ["BEMORE_GITHUB_SCOPE"]) || "repo read:user user:email"
      };
    case "openai":
      return {
        provider,
        label: "OpenAI / ChatGPT",
        clientId: pickEnv(env, ["BEMORE_OPENAI_CLIENT_ID"]),
        clientSecret: pickEnv(env, ["BEMORE_OPENAI_CLIENT_SECRET"]),
        authorizationUrl: pickEnv(env, ["BEMORE_OPENAI_AUTH_URL"]),
        tokenUrl: pickEnv(env, ["BEMORE_OPENAI_TOKEN_URL"]),
        userInfoUrl: pickEnv(env, ["BEMORE_OPENAI_USERINFO_URL"]),
        scope: pickEnv(env, ["BEMORE_OPENAI_SCOPE"])
      };
    case "pixellab":
      return {
        provider,
        label: "PixelLab.ai",
        clientId: pickEnv(env, ["BEMORE_PIXELLAB_CLIENT_ID"]),
        clientSecret: pickEnv(env, ["BEMORE_PIXELLAB_CLIENT_SECRET"]),
        authorizationUrl: pickEnv(env, ["BEMORE_PIXELLAB_AUTH_URL"]),
        tokenUrl: pickEnv(env, ["BEMORE_PIXELLAB_TOKEN_URL"]),
        userInfoUrl: pickEnv(env, ["BEMORE_PIXELLAB_USERINFO_URL"]),
        scope: pickEnv(env, ["BEMORE_PIXELLAB_SCOPE"])
      };
    default:
      return null;
  }
}

export function listProviderDefinitions(env) {
  return ["github", "openai", "pixellab"]
    .map((provider) => providerDefinition(provider, env))
    .filter(Boolean)
    .map((definition) => ({
      provider: definition.provider,
      label: definition.label,
      configured: Boolean(definition.clientId && definition.clientSecret && definition.authorizationUrl && definition.tokenUrl),
      scope: definition.scope || null
    }));
}

export async function ensureLinkedServiceTable(env) {
  await env.PRISMTEK_DB.prepare(`
    CREATE TABLE IF NOT EXISTS bemore_linked_services (
      session_id TEXT NOT NULL,
      provider TEXT NOT NULL,
      access_token TEXT NOT NULL,
      refresh_token TEXT,
      token_type TEXT,
      scope TEXT,
      account_id TEXT,
      account_label TEXT,
      metadata_json TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      PRIMARY KEY (session_id, provider)
    )
  `).run();
}

export function ensureLinkedSession(request, headers) {
  const cookies = parseCookieHeader(request.headers.get("cookie"));
  const existing = trimString(cookies[SESSION_COOKIE]);
  if (existing) {
    return existing;
  }
  const created = randomToken();
  appendCookie(headers, SESSION_COOKIE, created, COOKIE_TTL_SECONDS, { httpOnly: true });
  return created;
}

export function setOauthState(headers, provider, state) {
  appendCookie(headers, `${STATE_COOKIE_PREFIX}${provider}`, state, STATE_TTL_SECONDS, { httpOnly: true });
}

export function consumeOauthState(request, headers, provider) {
  const cookies = parseCookieHeader(request.headers.get("cookie"));
  const key = `${STATE_COOKIE_PREFIX}${provider}`;
  const value = trimString(cookies[key]);
  appendCookie(headers, key, "expired", 0, { httpOnly: true, expiresNow: true });
  return value;
}

export function authorizationRedirect(request, env, provider, returnTo = "/my-account/") {
  const definition = providerDefinition(provider, env);
  if (!definition) {
    throw new Error(`Unknown provider: ${provider}`);
  }
  if (!(definition.clientId && definition.clientSecret && definition.authorizationUrl && definition.tokenUrl)) {
    throw new Error(`${definition.label} is not configured on this deployment.`);
  }

  const state = randomToken();
  const redirectUrl = new URL(definition.authorizationUrl);
  redirectUrl.searchParams.set("client_id", definition.clientId);
  redirectUrl.searchParams.set("redirect_uri", resolveCallbackUrl(request, provider));
  redirectUrl.searchParams.set("response_type", "code");
  redirectUrl.searchParams.set("state", state);
  if (definition.scope) {
    redirectUrl.searchParams.set("scope", definition.scope);
  }
  redirectUrl.searchParams.set("prompt", "consent");

  const headers = new Headers({ location: redirectUrl.toString(), "cache-control": "no-store" });
  setOauthState(headers, provider, `${state}|${returnTo}`);
  ensureLinkedSession(request, headers);
  return new Response(null, { status: 302, headers });
}

async function exchangeCodeForToken(definition, request, code) {
  const body = new URLSearchParams();
  body.set("client_id", definition.clientId);
  body.set("client_secret", definition.clientSecret);
  body.set("code", code);
  body.set("redirect_uri", resolveCallbackUrl(request, definition.provider));

  const response = await fetch(definition.tokenUrl, {
    method: "POST",
    headers: {
      accept: "application/json",
      "content-type": "application/x-www-form-urlencoded"
    },
    body: body.toString()
  });

  if (!response.ok) {
    throw new Error(`${definition.label} token exchange failed with HTTP ${response.status}`);
  }

  const payload = await response.json();
  if (payload.error) {
    throw new Error(payload.error_description || payload.error || `${definition.label} token exchange failed.`);
  }
  return payload;
}

async function resolveAccountProfile(definition, tokenPayload) {
  if (!definition.userInfoUrl || !tokenPayload?.access_token) {
    return { accountId: null, accountLabel: definition.label, metadata: {} };
  }

  const response = await fetch(definition.userInfoUrl, {
    headers: {
      accept: "application/json",
      authorization: `${tokenPayload.token_type || "Bearer"} ${tokenPayload.access_token}`,
      ...(definition.provider === "github" ? { "user-agent": "prismtek-site" } : {})
    }
  });

  if (!response.ok) {
    return { accountId: null, accountLabel: definition.label, metadata: {} };
  }

  const profile = await response.json();
  if (definition.provider === "github") {
    return {
      accountId: profile?.id ? String(profile.id) : null,
      accountLabel: profile?.login || profile?.name || definition.label,
      metadata: {
        login: profile?.login || null,
        name: profile?.name || null,
        avatarUrl: profile?.avatar_url || null,
        url: profile?.html_url || null
      }
    };
  }

  return {
    accountId: profile?.sub ? String(profile.sub) : profile?.id ? String(profile.id) : null,
    accountLabel: profile?.name || profile?.email || definition.label,
    metadata: profile && typeof profile === "object" ? profile : {}
  };
}

export async function handleOauthCallback(request, env, provider) {
  const definition = providerDefinition(provider, env);
  if (!definition) throw new Error(`Unknown provider: ${provider}`);
  if (!(definition.clientId && definition.clientSecret && definition.authorizationUrl && definition.tokenUrl)) {
    throw new Error(`${definition.label} is not configured on this deployment.`);
  }

  const url = new URL(request.url);
  const code = trimString(url.searchParams.get("code"));
  const state = trimString(url.searchParams.get("state"));
  const error = trimString(url.searchParams.get("error"));
  const headers = new Headers({ "cache-control": "no-store" });
  const storedState = consumeOauthState(request, headers, provider);
  const [expectedState, returnTo] = storedState.split("|");
  const sessionId = ensureLinkedSession(request, headers);

  if (error) {
    headers.set("location", new URL(`${returnTo || "/my-account/"}?linked=${provider}&status=error&message=${encodeURIComponent(error)}`, pickOrigin(request, env)).toString());
    return new Response(null, { status: 302, headers });
  }

  if (!(code && state && expectedState && state === expectedState)) {
    throw new Error("OAuth state check failed.");
  }

  await ensureLinkedServiceTable(env);
  const tokenPayload = await exchangeCodeForToken(definition, request, code);
  const profile = await resolveAccountProfile(definition, tokenPayload);
  const now = new Date().toISOString();

  await env.PRISMTEK_DB.prepare(`
    INSERT INTO bemore_linked_services (
      session_id, provider, access_token, refresh_token, token_type, scope, account_id, account_label, metadata_json, created_at, updated_at
    ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11)
    ON CONFLICT(session_id, provider) DO UPDATE SET
      access_token=excluded.access_token,
      refresh_token=excluded.refresh_token,
      token_type=excluded.token_type,
      scope=excluded.scope,
      account_id=excluded.account_id,
      account_label=excluded.account_label,
      metadata_json=excluded.metadata_json,
      updated_at=excluded.updated_at
  `)
    .bind(
      sessionId,
      provider,
      tokenPayload.access_token,
      tokenPayload.refresh_token || null,
      tokenPayload.token_type || "Bearer",
      tokenPayload.scope || definition.scope || null,
      profile.accountId,
      profile.accountLabel,
      JSON.stringify(profile.metadata || {}),
      now,
      now
    )
    .run();

  headers.set("location", new URL(`${returnTo || "/my-account/"}?linked=${provider}&status=success`, pickOrigin(request, env)).toString());
  return new Response(null, { status: 302, headers });
}

export async function loadLinkedServices(request, env) {
  await ensureLinkedServiceTable(env);
  const headers = new Headers();
  const sessionId = ensureLinkedSession(request, headers);
  const rows = await env.PRISMTEK_DB.prepare(`
    SELECT provider, scope, account_id, account_label, metadata_json, created_at, updated_at
    FROM bemore_linked_services
    WHERE session_id = ?1
    ORDER BY provider ASC
  `).bind(sessionId).all();

  const linkedByProvider = new Map((rows.results || []).map((row) => [row.provider, row]));
  return {
    headers,
    sessionId,
    providers: listProviderDefinitions(env).map((definition) => {
      const linked = linkedByProvider.get(definition.provider);
      return {
        provider: definition.provider,
        label: definition.label,
        configured: definition.configured,
        scope: definition.scope,
        linked: Boolean(linked),
        accountLabel: linked?.account_label || null,
        accountId: linked?.account_id || null,
        updatedAt: linked?.updated_at || null,
        metadata: linked?.metadata_json ? JSON.parse(linked.metadata_json) : null
      };
    })
  };
}

export async function unlinkProvider(request, env, provider) {
  await ensureLinkedServiceTable(env);
  const headers = new Headers();
  const sessionId = ensureLinkedSession(request, headers);
  await env.PRISMTEK_DB.prepare(`DELETE FROM bemore_linked_services WHERE session_id = ?1 AND provider = ?2`).bind(sessionId, provider).run();
  return headers;
}
