import { DEFAULT_BMO_MODEL } from "../lib/bmo-chat.js";
import { readAgentMailStatus } from "../lib/agentmail.js";
import { json, resolveLegacyOrigin } from "../lib/legacy-origin.js";

export async function onRequestGet(context) {
  const checkedAt = new Date().toISOString();
  const target = new URL("/mission-control/", resolveLegacyOrigin(context.env)).toString();
  const hasWorkersAi = Boolean(context.env?.AI && typeof context.env.AI.run === "function");
  const hasNvidiaApi = typeof context.env?.NVIDIA_API_KEY === "string" && context.env.NVIDIA_API_KEY.trim().length > 0;
  const publicChat = {
    healthy: hasWorkersAi || hasNvidiaApi,
    configured: hasWorkersAi || hasNvidiaApi,
    provider: hasNvidiaApi ? "nvidia-api" : hasWorkersAi ? "workers-ai" : "none",
    fallback: hasNvidiaApi && hasWorkersAi ? "workers-ai" : null,
    model: hasNvidiaApi
      ? context.env?.NVIDIA_MODEL || "nvidia/nemotron-3-super-120b-a12b"
      : context.env?.BMO_MODEL || DEFAULT_BMO_MODEL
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
  const mail = await readAgentMailStatus(context.env);
  const builder = {
    healthy: storage.healthy,
    persistent: storage.persistent,
    mode: "d1-drafts",
    aiReady: publicChat.healthy
  };
  const continuity = {
    snapshots: [
      {
        surface: "website",
        label: "Website",
        status: publicChat.healthy && builder.healthy ? "ok" : "warn",
        summary: publicChat.healthy
          ? "Public BMO chat is available from the site-owned runtime, while Mission Control and Builder Studio stay behind admin-only gates."
          : "Public BMO chat is not configured on this deployment.",
        details: storage.persistent
          ? `Storage is running on ${storage.driver} with persistence enabled. Chat provider: ${publicChat.provider}.${mail.configured ? ` Mail provider: ${mail.provider}.` : ""}`
          : `Storage is running on ${storage.driver}; preview writes are in memory only.`,
        branch: "",
        commit: "",
        sourceUrl: null,
        payload: {
          checkedAt,
          storageDriver: storage.driver,
          publicChatHealthy: publicChat.healthy,
          mailHealthy: mail.healthy,
          builderHealthy: builder.healthy
        },
        updatedAt: checkedAt
      }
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
      builder,
      mail,
      legacyConsole,
      continuity
    },
    publicChat.healthy ? 200 : 503
  );
}
