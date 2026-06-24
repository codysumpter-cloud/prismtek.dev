import { buildBmoMessages, DEFAULT_BMO_MODEL, extractAiText } from "../lib/bmo-chat.js";
import { json } from "../lib/legacy-origin.js";
import { buildContinuityDigest, getViewerContext, listContinuitySnapshots } from "../lib/prismtek-api.js";

const NVIDIA_CHAT_ENDPOINT = "https://integrate.api.nvidia.com/v1/chat/completions";
const DEFAULT_NVIDIA_MODEL = "nvidia/nemotron-3-super-120b-a12b";

function renderMessagesAsPrompt(messages) {
  return messages
    .map((message) => `${message.role.toUpperCase()}: ${message.content}`)
    .join("\n\n");
}

function sanitizeHttpErrorText(rawText) {
  if (typeof rawText !== "string") {
    return "";
  }

  return rawText
    .replace(/<!DOCTYPE[^>]*>/gi, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

async function readResponsePayload(response, label) {
  const contentType = response.headers.get("content-type") || "";
  const rawText = await response.text();
  const trimmed = rawText.trim();
  const looksJson = contentType.includes("json") || trimmed.startsWith("{") || trimmed.startsWith("[");
  let payload = null;

  if (looksJson && trimmed) {
    try {
      payload = JSON.parse(trimmed);
    } catch {
      payload = null;
    }
  }

  const payloadMessage =
    payload?.error?.message ||
    payload?.error ||
    payload?.message ||
    sanitizeHttpErrorText(trimmed) ||
    `${label} returned HTTP ${response.status}`;

  return {
    payload,
    message: payloadMessage
  };
}

export async function onRequestOptions() {
  return new Response(null, {
    status: 204,
    headers: {
      allow: "OPTIONS, POST",
      "cache-control": "no-store"
    }
  });
}

export async function onRequestPost(context) {
  const { env, request } = context;
  const hasWorkersAi = Boolean(env?.AI && typeof env.AI.run === "function");
  const hasNvidiaApi = typeof env?.NVIDIA_API_KEY === "string" && env.NVIDIA_API_KEY.trim().length > 0;

  if (!hasWorkersAi && !hasNvidiaApi) {
    return json(
      {
        error: "Public BMO chat is not configured yet on this deployment."
      },
      503
    );
  }

  let payload;
  try {
    payload = await request.json();
  } catch {
    return json({ error: "Request body must be valid JSON." }, 400);
  }

  let messages;
  try {
    const viewer = await getViewerContext(env, request, payload);
    const account = viewer.accountSession?.account ?? null;
    const requestedMode =
      payload?.mode === "pixel-studio"
        ? "pixel-studio"
        : payload?.mode === "builder-studio"
          ? "builder-studio"
          : payload?.mode === "operator"
            ? "operator"
            : "site";

    if (requestedMode === "operator" && !account) {
      return json(
        {
          error: "Sign in to unlock the full BMO operator chat lane."
        },
        403
      );
    }

    if (requestedMode === "builder-studio" && !viewer.isAdmin) {
      return json(
        {
          error: "Builder Studio chat is only available to admin accounts."
        },
        403
      );
    }

    let continuitySummary = "";
    try {
      continuitySummary = buildContinuityDigest(await listContinuitySnapshots(env));
    } catch {
      continuitySummary = "";
    }

    const accountSummary = account
      ? [
          `Signed-in account: ${account.displayName || "Prismtek member"} (${account.role || "member"} role).`,
          `Account-linked progress, challenges, and profile state are available from the public site.`,
          viewer.isAdmin
            ? "This account also has admin access to site builder and Mission Control surfaces."
            : "This account does not have admin-only Mission Control or Builder Studio access."
        ].join("\n")
      : "Viewer is using the public guest chat lane with no signed-in account context.";

    const extraContext = [accountSummary, continuitySummary].filter(Boolean).join("\n\n");
    messages = buildBmoMessages(payload?.messages ?? [], requestedMode, extraContext);
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : "Invalid chat payload." }, 400);
  }

  const model = env.BMO_MODEL || DEFAULT_BMO_MODEL;
  const nvidiaModel = env.NVIDIA_MODEL || DEFAULT_NVIDIA_MODEL;

  try {
    const attempts = [];

    if (hasNvidiaApi) {
      attempts.push({
        transport: "nvidia-chat-completions",
        model: nvidiaModel,
        run: async () => {
          const response = await fetch(NVIDIA_CHAT_ENDPOINT, {
            method: "POST",
            headers: {
              authorization: `Bearer ${env.NVIDIA_API_KEY}`,
              "content-type": "application/json"
            },
            body: JSON.stringify({
              model: nvidiaModel,
              messages,
              max_tokens: 700
            })
          });
          const { payload: responsePayload, message } = await readResponsePayload(response, "NVIDIA API");
          if (!response.ok) {
            throw new Error(message);
          }
          if (!responsePayload) {
            throw new Error(message || "NVIDIA API returned a non-JSON response.");
          }
          return responsePayload;
        }
      });
    }

    if (hasWorkersAi) {
      attempts.push(
        {
          transport: "workers-ai-messages",
          model,
          run: () =>
            env.AI.run(model, {
              messages
            })
        },
        {
          transport: "workers-ai-prompt",
          model,
          run: () =>
            env.AI.run(model, {
              prompt: renderMessagesAsPrompt(messages)
            })
        }
      );
    }

    const failures = [];
    for (const attempt of attempts) {
      try {
        const result = await attempt.run();
        const reply = extractAiText(result);
        if (reply) {
          return json({ reply, model: attempt.model, transport: attempt.transport }, 200);
        }

        failures.push(`${attempt.transport}: model returned an empty reply.`);
      } catch (error) {
        failures.push(`${attempt.transport}: ${error instanceof Error ? error.message : "Model request failed."}`);
      }
    }

    throw new Error(failures.join(" | "));
  } catch (error) {
    return json(
      {
        error: error instanceof Error ? error.message : "Workers AI request failed.",
        model
      },
      502
    );
  }
}
