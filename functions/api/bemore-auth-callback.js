import { json, redirectToPath } from "../lib/legacy-origin.js";
import { handleOauthCallback } from "../lib/bemore-linked-services.js";

export async function onRequestGet(context) {
  try {
    const url = new URL(context.request.url);
    const provider = (url.searchParams.get("provider") || "").trim().toLowerCase();
    return await handleOauthCallback(context.request, context.env, provider);
  } catch (error) {
    return redirectToPath(context.request, "/my-account/", {
      status: "error",
      message: error instanceof Error ? error.message : String(error)
    });
  }
}

export async function onRequestPost(context) {
  return onRequestGet(context);
}
