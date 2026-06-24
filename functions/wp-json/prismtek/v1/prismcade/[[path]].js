import { handlePrismcadeApi } from "../../../../lib/prismcade.js";

export async function onRequest({ request, env }) {
  return handlePrismcadeApi(request, env);
}
