import { json } from "../lib/legacy-origin.js";
import { unlinkProvider } from "../lib/bemore-linked-services.js";

async function handle(context) {
  try {
    const url = new URL(context.request.url);
    const provider = (url.searchParams.get("provider") || "").trim().toLowerCase();
    if (!provider) {
      return json({ ok: false, error: "Missing provider." }, 400);
    }
    const headers = await unlinkProvider(context.request, context.env, provider);
    return json({ ok: true, provider }, 200, headers);
  } catch (error) {
    return json({ ok: false, error: error instanceof Error ? error.message : String(error) }, 400);
  }
}

export async function onRequestPost(context) {
  return handle(context);
}

export async function onRequestGet(context) {
  return handle(context);
}
