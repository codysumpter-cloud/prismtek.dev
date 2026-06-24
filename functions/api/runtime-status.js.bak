import { DEFAULT_BMO_MODEL } from "../lib/bmo-chat.js";
import { json, resolveLegacyOrigin } from "../lib/legacy-origin.js";
import { listContinuitySnapshots } from "../lib/prismtek-api.js";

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
  const storedSnapshots = await listContinuitySnapshots(context.env);
  const continuity = {
    snapshots: [
      {
        surface: "website",
        label: "Website",
        status: publicChat.healthy ? "ok" : "warn",
        summary: publicChat.healthy
          ? "Public BMO chat and Mission Control are available from the site-owned runtime."
          : "Public BMO chat is not configured on this deployment.",
        details: storage.persistent
          ? `Storage is running on ${storage.driver} with persistence enabled.`
          : `Storage is running on ${storage.driver}; preview writes are in memory only.`,
        branch: "",
        commit: "",
        sourceUrl: null,
        payload: {
          checkedAt,
          storageDriver: storage.driver,
          publicChatHealthy: publicChat.healthy
        },
        updatedAt: checkedAt
      },
      ...storedSnapshots.filter((entry) => entry.surface !== "website")
    ]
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
      legacyConsole,
      continuity
    },
    publicChat.healthy ? 200 : 503
  );
}
