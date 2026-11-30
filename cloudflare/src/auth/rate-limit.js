const digest = async value => {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(String(value || "anonymous")));
  return [...new Uint8Array(bytes)].map(b=>b.toString(16).padStart(2,"0")).join("");
};
export async function authRateLimit(request, env, action, identifier) {
  const key = await digest(`${action}:${identifier || request.headers.get("cf-connecting-ip") || "unknown"}`);
  const now = Date.now();
  const windowStart = Math.floor(now / 60000) * 60000;
  const id = `${action}:${key}:${windowStart}`;
  const max = action === "login" ? 10 : action === "register" ? 5 : 8;
  await env.DB.prepare(`INSERT INTO auth_rate_limits (id,action,windowStart,count,expiresAt)
    VALUES (?,?,?,1,?) ON CONFLICT(id) DO UPDATE SET count=count+1`).bind(id,action,new Date(windowStart).toISOString(),new Date(windowStart+120000).toISOString()).run();
  const row = await env.DB.prepare("SELECT count FROM auth_rate_limits WHERE id=?").bind(id).first();
  return { allowed: Number(row?.count || 0) <= max, retryAfter: Math.max(1, Math.ceil((windowStart + 60000 - now) / 1000)) };
}
export function rateLimitResponse(retryAfter) {
  return new Response(JSON.stringify({ error:"Too many attempts. Please try again shortly." }), { status:429, headers:{"content-type":"application/json; charset=utf-8","retry-after":String(retryAfter)} });
}
