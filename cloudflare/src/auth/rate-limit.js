const digest = async value => {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(String(value || "anonymous")));
  return [...new Uint8Array(bytes)].map(b => b.toString(16).padStart(2, "0")).join("");
};

export async function authRateLimit(request, env, action, identifier) {
  const identity = identifier || request.headers.get("cf-connecting-ip") || "unknown";
  const bucketKey = await digest(`${action}:${identity}`);
  const now = new Date();
  const nowIso = now.toISOString();
  const max = action === "login" ? 10 : action === "register" ? 5 : 8;
  const windowMs = 60_000;

  await env.DB.prepare(`
    INSERT INTO auth_rate_limits (bucketKey, attempts, windowStartedAt, blockedUntil, updatedAt)
    VALUES (?, 1, ?, NULL, ?)
    ON CONFLICT(bucketKey) DO UPDATE SET
      attempts = CASE
        WHEN (julianday(excluded.updatedAt) - julianday(auth_rate_limits.windowStartedAt)) * 86400000 >= ? THEN 1
        ELSE auth_rate_limits.attempts + 1
      END,
      windowStartedAt = CASE
        WHEN (julianday(excluded.updatedAt) - julianday(auth_rate_limits.windowStartedAt)) * 86400000 >= ? THEN excluded.updatedAt
        ELSE auth_rate_limits.windowStartedAt
      END,
      blockedUntil = CASE
        WHEN (julianday(excluded.updatedAt) - julianday(auth_rate_limits.windowStartedAt)) * 86400000 >= ? THEN NULL
        WHEN auth_rate_limits.blockedUntil IS NOT NULL AND auth_rate_limits.blockedUntil > excluded.updatedAt THEN auth_rate_limits.blockedUntil
        WHEN auth_rate_limits.attempts + 1 > ? THEN strftime('%Y-%m-%dT%H:%M:%fZ', excluded.updatedAt, '+60 seconds')
        ELSE NULL
      END,
      updatedAt = excluded.updatedAt
  `).bind(bucketKey, nowIso, nowIso, windowMs, windowMs, windowMs, max).run();

  const row = await env.DB.prepare(
    "SELECT attempts, windowStartedAt, blockedUntil FROM auth_rate_limits WHERE bucketKey = ? LIMIT 1"
  ).bind(bucketKey).first();
  const blockedUntil = row?.blockedUntil ? new Date(row.blockedUntil) : null;
  const windowEndsAt = new Date(new Date(row?.windowStartedAt || nowIso).getTime() + windowMs);
  const retryAt = blockedUntil && blockedUntil > now ? blockedUntil : windowEndsAt;
  const retryAfter = Math.max(1, Math.ceil((retryAt.getTime() - now.getTime()) / 1000));
  const allowed = Number(row?.attempts || 0) <= max && !(blockedUntil && blockedUntil > now);
  return { allowed, retryAfter };
}

export function rateLimitResponse(retryAfter) {
  return new Response(JSON.stringify({ error: "Too many attempts. Please try again shortly." }), {
    status: 429,
    headers: { "content-type": "application/json; charset=utf-8", "retry-after": String(retryAfter) },
  });
}
