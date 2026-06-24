import { json } from "../../../../lib/legacy-origin.js";

const COOKIE = "prismtek_account_session";
const KEY = "__PRISMTEK_BMO_STATE__";
const ready = new WeakSet();

function mem() {
  if (!globalThis[KEY]) globalThis[KEY] = { profiles: new Map(), entries: new Map() };
  return globalThis[KEY];
}

function getDb(env) {
  return env?.PRISMTEK_DB && typeof env.PRISMTEK_DB.prepare === "function" ? env.PRISMTEK_DB : null;
}

async function runSql(db, sql) {
  const statement = db.prepare(sql);
  if (typeof statement.run === "function") await statement.run();
  else if (typeof db.exec === "function") await db.exec(sql);
}

async function setup(db) {
  if (!db || ready.has(db)) return;
  await runSql(db, `CREATE TABLE IF NOT EXISTS bmo_profiles (id TEXT PRIMARY KEY, account_id TEXT NOT NULL UNIQUE, name TEXT NOT NULL, style TEXT NOT NULL, summary TEXT NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL)`);
  await runSql(db, `CREATE TABLE IF NOT EXISTS bmo_entries (id TEXT PRIMARY KEY, profile_id TEXT NOT NULL, account_id TEXT NOT NULL, role TEXT NOT NULL, body TEXT NOT NULL, created_at TEXT NOT NULL)`);
  await runSql(db, "CREATE INDEX IF NOT EXISTS idx_bmo_entries_account_created_at ON bmo_entries (account_id, created_at DESC)");
  ready.add(db);
}

function makeId(prefix) {
  return `${prefix}-${crypto.randomUUID()}`;
}

function clean(value, fallback, max = 120) {
  return typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, max) || fallback : fallback;
}

function readCookie(request) {
  const found = (request.headers.get("cookie") || "").split(";").map((item) => item.trim()).find((item) => item.startsWith(`${COOKIE}=`));
  return found ? decodeURIComponent(found.slice(COOKIE.length + 1)) : "";
}

function route(request) {
  return new URL(request.url).pathname.replace(/^\/wp-json\/prismtek\/v1\/bmo\/?/, "").replace(/\/$/, "") || "me";
}

async function body(request) {
  try { return await request.json(); } catch { return {}; }
}

async function account(env, request) {
  const token = readCookie(request);
  if (!token) return null;
  const db = getDb(env);
  if (!db) return { id: token, email: "local@example.com", name: "Local User" };
  const row = await db.prepare(`SELECT accounts.account_id, accounts.email, accounts.display_name FROM account_sessions INNER JOIN accounts ON accounts.account_id = account_sessions.account_id WHERE account_sessions.session_token = ? AND account_sessions.expires_at > ? LIMIT 1`).bind(token, new Date().toISOString()).first();
  return row ? { id: row.account_id, email: row.email, name: row.display_name } : null;
}

function packProfile(row) {
  if (!row) return null;
  return { id: row.id, ownerId: row.account_id || row.ownerId, name: row.name, style: row.style, summary: row.summary, createdAt: row.created_at || row.createdAt, updatedAt: row.updated_at || row.updatedAt };
}

function packEntry(row) {
  return { id: row.id, profileId: row.profile_id || row.profileId, role: row.role, body: row.body, createdAt: row.created_at || row.createdAt };
}

async function profile(env, accountId) {
  const db = getDb(env);
  if (db) {
    await setup(db);
    return packProfile(await db.prepare(`SELECT id, account_id, name, style, summary, created_at, updated_at FROM bmo_profiles WHERE account_id = ? LIMIT 1`).bind(accountId).first());
  }
  return mem().profiles.get(accountId) || null;
}

async function entries(env, accountId, profileId) {
  if (!profileId) return [];
  const db = getDb(env);
  if (db) {
    await setup(db);
    const rows = await db.prepare(`SELECT id, profile_id, role, body, created_at FROM bmo_entries WHERE account_id = ? AND profile_id = ? ORDER BY created_at ASC LIMIT 80`).bind(accountId, profileId).all();
    return (Array.isArray(rows?.results) ? rows.results : []).map(packEntry);
  }
  return mem().entries.get(accountId) || [];
}

async function createProfile(env, owner, input) {
  const existing = await profile(env, owner.id);
  if (existing) return existing;
  const now = new Date().toISOString();
  const name = clean(input?.name, "BMO", 48);
  const styleRaw = clean(input?.style, "builder", 24).toLowerCase();
  const style = ["builder", "artist", "coach", "protector"].includes(styleRaw) ? styleRaw : "builder";
  const next = { id: makeId("bmo"), ownerId: owner.id, name, style, summary: `${name} helps with ${style} work.`, createdAt: now, updatedAt: now };
  const db = getDb(env);
  if (db) {
    await setup(db);
    await db.prepare(`INSERT INTO bmo_profiles (id, account_id, name, style, summary, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)`).bind(next.id, next.ownerId, next.name, next.style, next.summary, next.createdAt, next.updatedAt).run();
  } else {
    mem().profiles.set(owner.id, next);
  }
  return next;
}

async function addEntry(env, accountId, profileId, role, text) {
  const entry = { id: makeId("bmo-entry"), profileId, role, body: clean(text, "", 4000), createdAt: new Date().toISOString() };
  const db = getDb(env);
  if (db) {
    await setup(db);
    await db.prepare(`INSERT INTO bmo_entries (id, profile_id, account_id, role, body, created_at) VALUES (?, ?, ?, ?, ?, ?)`).bind(entry.id, entry.profileId, accountId, entry.role, entry.body, entry.createdAt).run();
  } else {
    const list = mem().entries.get(accountId) || [];
    list.push(entry);
    mem().entries.set(accountId, list);
  }
  return entry;
}

export async function onRequest(context) {
  const owner = await account(context.env, context.request);
  if (!owner) return json({ ok: false, loggedIn: false, error: "Sign in first." }, 401);
  const target = route(context.request);
  if (context.request.method === "GET" && target === "me") {
    const current = await profile(context.env, owner.id);
    return json({ ok: true, loggedIn: true, bmo: current, entries: await entries(context.env, owner.id, current?.id) });
  }
  if (context.request.method === "POST" && target === "create") {
    const current = await createProfile(context.env, owner, await body(context.request));
    return json({ ok: true, loggedIn: true, bmo: current, entries: await entries(context.env, owner.id, current.id) }, 201);
  }
  if (context.request.method === "POST" && target === "append") {
    const input = await body(context.request);
    const current = await profile(context.env, owner.id);
    if (!current || input?.bmoId !== current.id) return json({ ok: false, loggedIn: true, error: "Create BMO first." }, 404);
    const text = clean(input?.text, "", 4000);
    if (!text) return json({ ok: false, loggedIn: true, error: "Text is required." }, 400);
    await addEntry(context.env, owner.id, current.id, "user", text);
    await addEntry(context.env, owner.id, current.id, "bmo", `${current.name}: I can help make that smaller, safer, and easier to finish.`);
    return json({ ok: true, loggedIn: true, bmo: current, entries: await entries(context.env, owner.id, current.id) });
  }
  return json({ ok: false, loggedIn: true, error: "Not found." }, 404);
}
