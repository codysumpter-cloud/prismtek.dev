import { json } from "../lib/legacy-origin.js";
import { authorizationRedirect } from "../lib/bemore-linked-services.js";

export async function onRequestGet(context) {
  try {
    const url = new URL(context.request.url);
    const provider = (url.searchParams.get("provider") || "").trim().toLowerCase();
    const returnTo = (url.searchParams.get("returnTo") || "/my-account/").trim() || "/my-account/";
    return authorizationRedirect(context.request, context.env, provider, returnTo);
  } catch (error) {
    return json({ ok: false, error: error instanceof Error ? error.message : String(error) }, 400);
  }
}
