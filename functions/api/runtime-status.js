import { DEFAULT_BMO_MODEL } from "../lib/bmo-chat.js";
import { json, resolveLegacyOrigin } from "../lib/legacy-origin.js";

export async function onRequestGet(context) {
  const checkedAt = new Date().toISOString();
  const target = new URL("/mission-control/", resolveLegacyOrigin(context.env)).toString();
  const publicChat = {
    healthy: Boolean(context.env?.AI && typeof context.env.AI.run === "function"),
    model: context.env?.BMO_MODEL || DEFAULT_BMO_MODEL
  };
  const storage = context.env?.PRISMTEK_DB
    ? {
        healthy: true,
        driver: "d1",
        persistent: true
      }
    : {
        healthy: true,
        driver: "memory-fallback",
        persistent: false
      };
  let legacyConsole = {
    healthy: false,
    status: null,
    checkedAt,
    target
  };

  try {
    const upstream = await fetch(target, {
      method: "HEAD",
      redirect: "manual",
      headers: {
        "cache-control": "no-store"
      }
    });

    legacyConsole = {
      ...legacyConsole,
      healthy: upstream.ok,
      status: upstream.status
    };
  } catch (error) {
    legacyConsole = {
      ...legacyConsole,
      error: error instanceof Error ? error.message : "Runtime health check failed."
    };
  }

  return json(
    {
      healthy: publicChat.healthy,
      checkedAt,
      publicChat,
      storage,
      legacyConsole
    },
    publicChat.healthy ? 200 : 503
  );
}
