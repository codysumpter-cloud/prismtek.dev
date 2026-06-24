import { handlePrismtekApi } from "../lib/prismtek-api.js";

export async function onRequest(context) {
  return handlePrismtekApi(context.request, context.env);
}
