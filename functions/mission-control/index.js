import { redirectToPath } from "../lib/legacy-origin.js";

export async function onRequest(context) {
  return redirectToPath(context.request, "/mission-control-web/", {
    source: "mission-control"
  });
}
