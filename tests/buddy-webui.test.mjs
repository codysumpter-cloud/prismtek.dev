import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";

import { handlePrismtekApi } from "../functions/lib/prismtek-api.js";
import { onRequestGet as onBuddyGet, onRequestPost as onBuddyPost } from "../functions/api/buddy.js";

function createSqliteD1() {
  const sqlite = new DatabaseSync(":memory:");

  return {
    prepare(sql) {
      const statement = sqlite.prepare(sql);

      return {
        bind(...args) {
          return {
            run() {
              statement.run(...args);
              return { success: true };
            },
            all() {
              return { results: statement.all(...args) };
            },
            first() {
              return statement.get(...args) ?? null;
            }
          };
        },
        run() {
          statement.run();
          return { success: true };
        },
        all() {
          return { results: statement.all() };
        },
        first() {
          return statement.get() ?? null;
        }
      };
    },
    exec(sql) {
      sqlite.exec(sql);
    },
    close() {
      sqlite.close();
    }
  };
}

function readSetCookies(response) {
  if (typeof response.headers.getSetCookie === "function") {
    return response.headers.getSetCookie();
  }

  return (response.headers.get("set-cookie") || "")
    .split(/,(?=[^;,\s]+=)/g)
    .map((value) => value.trim())
    .filter(Boolean);
}

function readCookieHeader(response, cookieName) {
  const cookie = readSetCookies(response).find((value) => value.startsWith(`${cookieName}=`));
  return cookie ? cookie.split(";")[0] : "";
}

test("Buddy WebUI requires account auth and creates private account-scoped Buddy state", async () => {
  const sqliteDb = createSqliteD1();

  try {
    const guestResponse = await onBuddyGet({
      request: new Request("https://prismtek.dev/api/buddy"),
      env: { PRISMTEK_DB: sqliteDb }
    });
    assert.equal(guestResponse.status, 401);

    const registerResponse = await handlePrismtekApi(
      new Request("https://prismtek.dev/wp-json/prismtek/v1/account/register", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          email: "buddy-webui@example.com",
          password: "super-secret-password",
          displayName: "Buddy Pilot"
        })
      }),
      { PRISMTEK_DB: sqliteDb }
    );

    assert.equal(registerResponse.status, 201);
    const accountCookie = readCookieHeader(registerResponse, "prismtek_account_session");
    assert.match(accountCookie, /^prismtek_account_session=/);

    const loadResponse = await onBuddyGet({
      request: new Request("https://prismtek.dev/api/buddy", {
        headers: { cookie: accountCookie }
      }),
      env: { PRISMTEK_DB: sqliteDb }
    });
    assert.equal(loadResponse.status, 200);
    const loadPayload = await loadResponse.json();
    assert.equal(loadPayload.account.email, "buddy-webui@example.com");
    assert.match(loadPayload.buddy.buddyId, /^buddy-/);
    assert.equal(loadPayload.buddy.role, "Private BeMore companion");
    assert.equal(Array.isArray(loadPayload.messages), true);

    const updateResponse = await onBuddyPost({
      request: new Request("https://prismtek.dev/api/buddy", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          cookie: accountCookie
        },
        body: JSON.stringify({
          action: "updateBuddy",
          name: "Scout",
          role: "Private planning Buddy"
        })
      }),
      env: { PRISMTEK_DB: sqliteDb }
    });
    assert.equal(updateResponse.status, 200);
    const updatePayload = await updateResponse.json();
    assert.equal(updatePayload.buddy.name, "Scout");
    assert.equal(updatePayload.buddy.role, "Private planning Buddy");

    const chatResponse = await onBuddyPost({
      request: new Request(`https://prismtek.dev/api/buddy?sessionId=${encodeURIComponent(loadPayload.session.sessionId)}`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          cookie: accountCookie
        },
        body: JSON.stringify({
          action: "sendMessage",
          message: "Help me plan my next Prismtek step."
        })
      }),
      env: { PRISMTEK_DB: sqliteDb }
    });
    assert.equal(chatResponse.status, 200);
    const chatPayload = await chatResponse.json();
    assert.equal(chatPayload.transport, "buddy-webui-fallback");
    assert.equal(chatPayload.messages.length, 2);
    assert.equal(chatPayload.messages[0].role, "user");
    assert.equal(chatPayload.messages[1].role, "assistant");

    const reloadResponse = await onBuddyGet({
      request: new Request(`https://prismtek.dev/api/buddy?sessionId=${encodeURIComponent(loadPayload.session.sessionId)}`, {
        headers: { cookie: accountCookie }
      }),
      env: { PRISMTEK_DB: sqliteDb }
    });
    assert.equal(reloadResponse.status, 200);
    const reloadPayload = await reloadResponse.json();
    assert.equal(reloadPayload.buddy.name, "Scout");
    assert.equal(reloadPayload.messages.length, 2);
  } finally {
    sqliteDb.close();
  }
});
