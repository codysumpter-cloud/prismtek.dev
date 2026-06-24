import { buildBmoMessages, DEFAULT_BMO_MODEL, extractAiText } from "../lib/bmo-chat.js";
import { json } from "../lib/legacy-origin.js";
import { ensureSchema } from "../lib/prismtek-api.js";

const ACCOUNT_SESSION_COOKIE_KEY = "prismtek_account_session";
const FALLBACK_STATE_KEY = "__PRISMTEK_BUDDY_WEBUI_STATE__";
const MAX_BUDDY_NAME_LENGTH = 64;
const MAX_BUDDY_ROLE_LENGTH = 120;
const MAX_MESSAGE_LENGTH = 4000;
const MAX_SESSION_TITLE_LENGTH = 120;
const MAX_MESSAGES_PER_SESSION = 80;
const DEFAULT_NVIDIA_CHAT_ENDPOINT = "https://integrate.api.nvidia.com/v1/chat/completions";
const DEFAULT_NVIDIA_MODEL = "nvidia/nemotron-3-super-120b-a12b";

function fallbackState() {
  if (!globalThis[FALLBACK_STATE_KEY]) {
    globalThis[FALLBACK_STATE_KEY] = {
      buddies: new Map(),
      sessions: new Map(),
      messages: new Map()
    };
  }

  return globalThis[FALLBACK_STATE_KEY];
}

function getDb(env) {
  return env?.PRISMTEK_DB && typeof env.PRISMTEK_DB.prepare === "function" ? env.PRISMTEK_DB : null;
}

async function execSql(db, sql) {
  const statement = db.prepare(sql);
  if (typeof statement.run === "function") {
    await statement.run();
    return;
  }

  if (typeof db.exec === "function") {
    await db.exec(sql);
  }
}

async function ensureBuddySchema(db) {
  if (!db) return;

  await ensureSchema(db);

  const statements = [
    `
      CREATE TABLE IF NOT EXISTS buddy_profiles (
        buddy_id TEXT PRIMARY KEY,
        account_id TEXT NOT NULL,
        name TEXT NOT NULL,
        role TEXT NOT NULL,
        system_prompt TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      )
    `,
    `
      CREATE TABLE IF NOT EXISTS buddy_sessions (
        session_id TEXT PRIMARY KEY,
        account_id TEXT NOT NULL,
        buddy_id TEXT NOT NULL,
        title TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      )
    `,
    `
      CREATE TABLE IF NOT EXISTS buddy_messages (
        message_id TEXT PRIMARY KEY,
        account_id TEXT NOT NULL,
        buddy_id TEXT NOT NULL,
        session_id TEXT NOT NULL,
        role TEXT NOT NULL,
        content TEXT NOT NULL,
        created_at TEXT NOT NULL
      )
    `,
    "CREATE INDEX IF NOT EXISTS idx_buddy_profiles_account ON buddy_profiles (account_id, updated_at DESC)",
    "CREATE INDEX IF NOT EXISTS idx_buddy_sessions_account ON buddy_sessions (account_id, updated_at DESC)",
    "CREATE INDEX IF NOT EXISTS idx_buddy_messages_session ON buddy_messages (session_id, created_at ASC)"
  ];

  for (const statement of statements) {
    await execSql(db, statement);
  }
}

function parseCookies(request) {
  const raw = request.headers.get("cookie") || "";
  return raw
    .split(";")
    .map((entry) => entry.trim())
    .filter(Boolean)
    .reduce((accumulator, entry) => {
      const [key, ...rest] = entry.split("=");
      if (key) {
        accumulator[key] = decodeURIComponent(rest.join("="));
      }
      return accumulator;
    }, {});
}

function sanitizeString(value, maxLength, fallback = "") {
  if (typeof value !== "string") return fallback;
  const normalized = value.replace(/\s+/g, " ").trim().slice(0, maxLength);
  return normalized || fallback;
}

function createId(prefix) {
  return `${prefix}-${crypto.randomUUID()}`;
}

function nowIso() {
  return new Date().toISOString();
}

function defaultBuddyForAccount(account) {
  const displayName = sanitizeString(account.displayName, MAX_BUDDY_NAME_LENGTH, "friend");
  const firstName = displayName.split(" ")[0] || "friend";
  return {
    buddyId: createId("buddy"),
    accountId: account.accountId,
    name: `${firstName}'s Buddy`,
    role: "Private BeMore companion",
    systemPrompt:
      "You are a BeMore Buddy: a private, account-scoped companion inspired by Hermes Agent but branded for Prismtek. Help the user plan, remember preferences they explicitly share, work through projects, and keep next steps clear. Keep account data private. Do not claim background work happened unless a tool or endpoint actually completed it.",
    createdAt: nowIso(),
    updatedAt: nowIso()
  };
}

function serializeAccount(row) {
  if (!row) return null;
  return {
    accountId: row.account_id ?? row.accountId,
    email: row.email,
    displayName: row.display_name ?? row.displayName,
    role: row.role,
    playerKey: row.player_key ?? row.playerKey,
    createdAt: row.created_at ?? row.createdAt,
    updatedAt: row.updated_at ?? row.updatedAt,
    isAdmin: row.role === "admin"
  };
}

async function readAccountSession(env, request) {
  const token = parseCookies(request)[ACCOUNT_SESSION_COOKIE_KEY];
  if (!token) return null;

  const db = getDb(env);
  if (db) {
    await ensureBuddySchema(db);
    const row = await db
      .prepare(
        `
          SELECT accounts.account_id, accounts.email, accounts.display_name, accounts.role,
                 accounts.player_key, accounts.created_at, accounts.updated_at,
                 account_sessions.expires_at
          FROM account_sessions
          JOIN accounts ON accounts.account_id = account_sessions.account_id
          WHERE account_sessions.session_token = ?
          LIMIT 1
        `
      )
      .bind(token)
      .first();

    if (!row || new Date(row.expires_at).getTime() <= Date.now()) {
      return null;
    }

    return { account: serializeAccount(row) };
  }

  return null;
}

async function getOrCreateBuddy(env, account) {
  const db = getDb(env);
  if (db) {
    await ensureBuddySchema(db);
    const existing = await db
      .prepare(
        `
          SELECT buddy_id, account_id, name, role, system_prompt, created_at, updated_at
          FROM buddy_profiles
          WHERE account_id = ?
          ORDER BY updated_at DESC
          LIMIT 1
        `
      )
      .bind(account.accountId)
      .first();

    if (existing) {
      return {
        buddyId: existing.buddy_id,
        accountId: existing.account_id,
        name: existing.name,
        role: existing.role,
        systemPrompt: existing.system_prompt,
        createdAt: existing.created_at,
        updatedAt: existing.updated_at
      };
    }

    const buddy = defaultBuddyForAccount(account);
    await db
      .prepare(
        `
          INSERT INTO buddy_profiles (buddy_id, account_id, name, role, system_prompt, created_at, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, ?)
        `
      )
      .bind(buddy.buddyId, buddy.accountId, buddy.name, buddy.role, buddy.systemPrompt, buddy.createdAt, buddy.updatedAt)
      .run();
    return buddy;
  }

  const state = fallbackState();
  const existing = Array.from(state.buddies.values()).find((buddy) => buddy.accountId === account.accountId);
  if (existing) return existing;
  const buddy = defaultBuddyForAccount(account);
  state.buddies.set(buddy.buddyId, buddy);
  return buddy;
}

async function upsertBuddy(env, account, body) {
  const current = await getOrCreateBuddy(env, account);
  const next = {
    ...current,
    name: sanitizeString(body?.name, MAX_BUDDY_NAME_LENGTH, current.name),
    role: sanitizeString(body?.role, MAX_BUDDY_ROLE_LENGTH, current.role),
    updatedAt: nowIso()
  };

  const db = getDb(env);
  if (db) {
    await ensureBuddySchema(db);
    await db
      .prepare(
        `
          UPDATE buddy_profiles
          SET name = ?, role = ?, updated_at = ?
          WHERE buddy_id = ? AND account_id = ?
        `
      )
      .bind(next.name, next.role, next.updatedAt, next.buddyId, account.accountId)
      .run();
    return next;
  }

  fallbackState().buddies.set(next.buddyId, next);
  return next;
}

async function getOrCreateSession(env, account, buddy, requestedSessionId = null) {
  const db = getDb(env);
  if (db) {
    await ensureBuddySchema(db);
    if (requestedSessionId) {
      const existing = await db
        .prepare(
          `
            SELECT session_id, account_id, buddy_id, title, created_at, updated_at
            FROM buddy_sessions
            WHERE account_id = ? AND session_id = ?
            LIMIT 1
          `
        )
        .bind(account.accountId, requestedSessionId)
        .first();
      if (existing) {
        return {
          sessionId: existing.session_id,
          accountId: existing.account_id,
          buddyId: existing.buddy_id,
          title: existing.title,
          createdAt: existing.created_at,
          updatedAt: existing.updated_at
        };
      }
    }

    const existing = await db
      .prepare(
        `
          SELECT session_id, account_id, buddy_id, title, created_at, updated_at
          FROM buddy_sessions
          WHERE account_id = ? AND buddy_id = ?
          ORDER BY updated_at DESC
          LIMIT 1
        `
      )
      .bind(account.accountId, buddy.buddyId)
      .first();

    if (existing) {
      return {
        sessionId: existing.session_id,
        accountId: existing.account_id,
        buddyId: existing.buddy_id,
        title: existing.title,
        createdAt: existing.created_at,
        updatedAt: existing.updated_at
      };
    }

    const session = {
      sessionId: createId("buddy-session"),
      accountId: account.accountId,
      buddyId: buddy.buddyId,
      title: "New Buddy chat",
      createdAt: nowIso(),
      updatedAt: nowIso()
    };
    await db
      .prepare(
        `
          INSERT INTO buddy_sessions (session_id, account_id, buddy_id, title, created_at, updated_at)
          VALUES (?, ?, ?, ?, ?, ?)
        `
      )
      .bind(session.sessionId, session.accountId, session.buddyId, session.title, session.createdAt, session.updatedAt)
      .run();
    return session;
  }

  const state = fallbackState();
  if (requestedSessionId && state.sessions.get(requestedSessionId)?.accountId === account.accountId) {
    return state.sessions.get(requestedSessionId);
  }
  const existing = Array.from(state.sessions.values()).find(
    (session) => session.accountId === account.accountId && session.buddyId === buddy.buddyId
  );
  if (existing) return existing;
  const session = {
    sessionId: createId("buddy-session"),
    accountId: account.accountId,
    buddyId: buddy.buddyId,
    title: "New Buddy chat",
    createdAt: nowIso(),
    updatedAt: nowIso()
  };
  state.sessions.set(session.sessionId, session);
  return session;
}

async function listMessages(env, account, session) {
  const db = getDb(env);
  if (db) {
    await ensureBuddySchema(db);
    const response = await db
      .prepare(
        `
          SELECT message_id, account_id, buddy_id, session_id, role, content, created_at
          FROM buddy_messages
          WHERE account_id = ? AND session_id = ?
          ORDER BY created_at ASC
          LIMIT ?
        `
      )
      .bind(account.accountId, session.sessionId, MAX_MESSAGES_PER_SESSION)
      .all();
    return (response.results || []).map((row) => ({
      messageId: row.message_id,
      accountId: row.account_id,
      buddyId: row.buddy_id,
      sessionId: row.session_id,
      role: row.role,
      content: row.content,
      createdAt: row.created_at
    }));
  }

  return (fallbackState().messages.get(session.sessionId) || []).slice(-MAX_MESSAGES_PER_SESSION);
}

async function appendMessage(env, account, buddy, session, role, content) {
  const message = {
    messageId: createId("buddy-message"),
    accountId: account.accountId,
    buddyId: buddy.buddyId,
    sessionId: session.sessionId,
    role,
    content: sanitizeString(content, MAX_MESSAGE_LENGTH, ""),
    createdAt: nowIso()
  };

  if (!message.content) return null;

  const db = getDb(env);
  if (db) {
    await ensureBuddySchema(db);
    await db
      .prepare(
        `
          INSERT INTO buddy_messages (message_id, account_id, buddy_id, session_id, role, content, created_at)
          VALUES (?, ?, ?, ?, ?, ?, ?)
        `
      )
      .bind(message.messageId, message.accountId, message.buddyId, message.sessionId, message.role, message.content, message.createdAt)
      .run();
    await db
      .prepare("UPDATE buddy_sessions SET updated_at = ?, title = CASE WHEN title = 'New Buddy chat' THEN ? ELSE title END WHERE session_id = ? AND account_id = ?")
      .bind(nowIso(), message.content.slice(0, MAX_SESSION_TITLE_LENGTH), session.sessionId, account.accountId)
      .run();
    return message;
  }

  const state = fallbackState();
  const next = [...(state.messages.get(session.sessionId) || []), message].slice(-MAX_MESSAGES_PER_SESSION);
  state.messages.set(session.sessionId, next);
  state.sessions.set(session.sessionId, {
    ...session,
    title: session.title === "New Buddy chat" ? message.content.slice(0, MAX_SESSION_TITLE_LENGTH) : session.title,
    updatedAt: nowIso()
  });
  return message;
}

async function createBuddyReply(env, buddy, messages) {
  const history = messages.slice(-20).map((message) => ({
    role: message.role === "assistant" ? "assistant" : "user",
    content: message.content
  }));

  const extraContext = [
    `Buddy name: ${buddy.name}`,
    `Buddy role: ${buddy.role}`,
    "This is a private account-scoped Buddy WebUI. Speak as the user's BeMore Buddy, not as Hermes. Preserve privacy boundaries and avoid claiming hidden background execution."
  ].join("\n");

  const bmoMessages = buildBmoMessages(history, "site", extraContext);
  bmoMessages[0].content = `${buddy.systemPrompt}\n\n${bmoMessages[0].content}`;

  if (env?.NVIDIA_API_KEY) {
    const response = await fetch(env.NVIDIA_CHAT_ENDPOINT || DEFAULT_NVIDIA_CHAT_ENDPOINT, {
      method: "POST",
      headers: {
        authorization: `Bearer ${env.NVIDIA_API_KEY}`,
        "content-type": "application/json"
      },
      body: JSON.stringify({
        model: env.NVIDIA_MODEL || DEFAULT_NVIDIA_MODEL,
        messages: bmoMessages,
        max_tokens: 700
      })
    });
    if (!response.ok) {
      throw new Error(`Buddy model request failed with HTTP ${response.status}.`);
    }
    const payload = await response.json();
    const reply = extractAiText(payload);
    if (reply) return { reply, transport: "nvidia-chat-completions", model: env.NVIDIA_MODEL || DEFAULT_NVIDIA_MODEL };
  }

  if (env?.AI && typeof env.AI.run === "function") {
    const model = env.BMO_MODEL || DEFAULT_BMO_MODEL;
    const result = await env.AI.run(model, { messages: bmoMessages });
    const reply = extractAiText(result);
    if (reply) return { reply, transport: "workers-ai-messages", model };
  }

  return {
    reply:
      "I created your private Buddy space. Live model chat is not configured on this deployment yet, but your Buddy profile and message history are account-scoped and ready.",
    transport: "buddy-webui-fallback",
    model: "not-configured"
  };
}

async function readContext(context) {
  const { env, request } = context;
  const session = await readAccountSession(env, request);
  if (!session?.account) {
    return { error: json({ error: "Sign in or create a Prismtek account before using Buddy WebUI." }, 401) };
  }

  const buddy = await getOrCreateBuddy(env, session.account);
  const activeSession = await getOrCreateSession(env, session.account, buddy, new URL(request.url).searchParams.get("sessionId"));
  return { account: session.account, buddy, activeSession };
}

export async function onRequestOptions() {
  return new Response(null, {
    status: 204,
    headers: {
      allow: "OPTIONS, GET, POST",
      "cache-control": "no-store"
    }
  });
}

export async function onRequestGet(context) {
  const state = await readContext(context);
  if (state.error) return state.error;

  const messages = await listMessages(context.env, state.account, state.activeSession);
  return json({
    ok: true,
    account: state.account,
    buddy: state.buddy,
    session: state.activeSession,
    messages
  });
}

export async function onRequestPost(context) {
  const state = await readContext(context);
  if (state.error) return state.error;

  let payload;
  try {
    payload = await context.request.json();
  } catch {
    return json({ error: "Request body must be valid JSON." }, 400);
  }

  if (payload?.action === "updateBuddy") {
    const buddy = await upsertBuddy(context.env, state.account, payload);
    return json({ ok: true, buddy });
  }

  if (payload?.action === "newSession") {
    const session = {
      sessionId: createId("buddy-session"),
      accountId: state.account.accountId,
      buddyId: state.buddy.buddyId,
      title: sanitizeString(payload?.title, MAX_SESSION_TITLE_LENGTH, "New Buddy chat"),
      createdAt: nowIso(),
      updatedAt: nowIso()
    };

    const db = getDb(context.env);
    if (db) {
      await ensureBuddySchema(db);
      await db
        .prepare("INSERT INTO buddy_sessions (session_id, account_id, buddy_id, title, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)")
        .bind(session.sessionId, session.accountId, session.buddyId, session.title, session.createdAt, session.updatedAt)
        .run();
    } else {
      fallbackState().sessions.set(session.sessionId, session);
    }

    return json({ ok: true, session, messages: [] }, 201);
  }

  if (payload?.action !== "sendMessage") {
    return json({ error: "Unsupported Buddy action." }, 400);
  }

  const userMessage = await appendMessage(context.env, state.account, state.buddy, state.activeSession, "user", payload?.message);
  if (!userMessage) {
    return json({ error: "Message is required." }, 400);
  }

  const messagesBeforeReply = await listMessages(context.env, state.account, state.activeSession);
  const completion = await createBuddyReply(context.env, state.buddy, messagesBeforeReply);
  const assistantMessage = await appendMessage(context.env, state.account, state.buddy, state.activeSession, "assistant", completion.reply);
  const messages = await listMessages(context.env, state.account, state.activeSession);

  return json({
    ok: true,
    buddy: state.buddy,
    session: state.activeSession,
    userMessage,
    assistantMessage,
    messages,
    model: completion.model,
    transport: completion.transport
  });
}
