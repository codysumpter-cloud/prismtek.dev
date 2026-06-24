import { proxyToApp } from "../_proxy.js";

export async function onRequest(context) {
  return proxyToApp(context.request, {
    env: context.env,
    fallbackPath: "/my-account/",
    fallbackQuery: { legacy: "wordpress-retired" }
  });
}
