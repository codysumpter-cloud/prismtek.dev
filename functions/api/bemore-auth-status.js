import { json } from "../lib/legacy-origin.js";
import { loadLinkedServices } from "../lib/bemore-linked-services.js";

export async function onRequestGet(context) {
  const payload = await loadLinkedServices(context.request, context.env);
  return json(
    {
      ok: true,
      sessionId: payload.sessionId,
      providers: payload.providers
    },
    200,
    payload.headers
  );
}
