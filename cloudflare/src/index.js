import { handleAuth } from "./routes/auth.js";

const json = (body, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
});

function corsHeaders(request, env) {
  const origin = request.headers.get("Origin") || "";
  const allowed = new Set([env.CLIENT_URL, ...(env.ALLOWED_ORIGINS || "").split(",").map(x => x.trim()).filter(Boolean)]);
  return allowed.has(origin) ? {
    "access-control-allow-origin": origin,
    "access-control-allow-credentials": "true",
    "access-control-allow-methods": "GET,POST,PUT,PATCH,DELETE,OPTIONS",
    "access-control-allow-headers": "Content-Type,Authorization",
    "vary": "Origin",
  } : {};
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const headers = corsHeaders(request, env);
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers });
    let response;
    if (url.pathname === "/health" || url.pathname === "/api/health") {
      response = json({ status: "ok", service: "tracehub-inventory-api-staging" });
    } else if (url.pathname.startsWith("/api/auth/")) {
      if (!env.DB) response = json({ error: "D1 database binding is not configured" }, 503);
      else if (!env.JWT_SECRET) response = json({ error: "Authentication secrets are not configured" }, 503);
      else response = await handleAuth(request, env);
    } else {
      response = json({ error: "Not found" }, 404);
    }
    const merged = new Headers(response.headers);
    for (const [key, value] of Object.entries(headers)) merged.set(key, value);
    return new Response(response.body, { status: response.status, statusText: response.statusText, headers: merged });
  },
};
