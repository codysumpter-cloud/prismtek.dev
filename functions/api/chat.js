import { buildBmoMessages, DEFAULT_BMO_MODEL, extractAiText } from "../lib/bmo-chat.js";
import { json } from "../lib/legacy-origin.js";
import { buildContinuityDigest, listContinuitySnapshots } from "../lib/prismtek-api.js";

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

  if (!env?.AI || typeof env.AI.run !== "function") {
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
    const continuitySummary = buildContinuityDigest(await listContinuitySnapshots(env));
    const mode =
      payload?.mode === "pixel-studio"
        ? "pixel-studio"
        : payload?.mode === "builder-studio"
          ? "builder-studio"
          : "site";
    messages = buildBmoMessages(payload?.messages ?? [], mode, continuitySummary);
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : "Invalid chat payload." }, 400);
  }

  const model = env.BMO_MODEL || DEFAULT_BMO_MODEL;

  try {
    const result = await env.AI.run(model, {
      messages,
      max_tokens: 512,
      temperature: 0.35
    });

    const reply = extractAiText(result);
    if (!reply) {
      throw new Error("Workers AI returned an empty reply.");
    }

    return json({ reply, model }, 200);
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
