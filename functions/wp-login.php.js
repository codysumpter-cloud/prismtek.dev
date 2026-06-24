import { proxyToApp } from "./_proxy.js";

export async function onRequest(context) {
  const { request, env } = context;
  const url = new URL(request.url);
  const action = (url.searchParams.get("action") || "").toLowerCase();

  // Keep direct auth UX inside /my-account (except explicit wp-login actions).
  if (
    request.method === "GET" &&
    (!action || action === "login")
  ) {
    const target = new URL("/my-account/", url.origin);
    const redirectTo = url.searchParams.get("redirect_to");
    if (redirectTo) target.searchParams.set("redirect_to", redirectTo);
    return Response.redirect(target.toString(), 302);
  }

  return proxyToApp(request, {
    env,
    fallbackPath: "/my-account/",
    fallbackQuery: { legacy: "wordpress-retired" }
  });
}
