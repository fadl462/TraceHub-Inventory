import { signJwt, verifyJwt } from "./jwt.js";

export async function createSession(db, user, env) {
  const sid = crypto.randomUUID();
  const now = new Date().toISOString();
  const expiresAt = new Date(Date.now() + 30 * 86400000).toISOString();
  await db.prepare(`INSERT INTO auth_sessions (id,userId,refreshTokenHash,expiresAt,createdAt,lastUsedAt)
    VALUES (?,?,?,?,?,?)`).bind(sid, user.id, "pending", expiresAt, now, now).run();
  const accessToken = await signJwt({ sub:user.id, companyId:user.companyId, role:user.role, email:user.email, sid, typ:"access" }, env.JWT_SECRET, 900);
  const refreshToken = await signJwt({ sub:user.id, sid, typ:"refresh" }, env.JWT_SECRET, 30 * 86400);
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(refreshToken));
  const refreshTokenHash = [...new Uint8Array(hash)].map(b=>b.toString(16).padStart(2,"0")).join("");
  await db.prepare("UPDATE auth_sessions SET refreshTokenHash=?,lastUsedAt=? WHERE id=?").bind(refreshTokenHash, now, sid).run();
  return { accessToken, refreshToken };
}

export async function revokeSession(db, sid) {
  const now = new Date().toISOString();
  await db.prepare("UPDATE auth_sessions SET revokedAt=?,lastUsedAt=? WHERE id=? AND revokedAt IS NULL").bind(now, now, sid).run();
}

export async function accessSessionIsActive(db, sid, userId) {
  const row = await db.prepare(`SELECT id FROM auth_sessions WHERE id=? AND userId=? AND revokedAt IS NULL AND expiresAt>? LIMIT 1`).bind(sid,userId,new Date().toISOString()).first();
  return !!row;
}

export async function verifyRefreshSession(db, token, env) {
  const payload = await verifyJwt(token, env.JWT_SECRET);
  if (payload.typ !== "refresh" || !payload.sid || !payload.sub) throw new Error("Invalid refresh token");
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  const tokenHash = [...new Uint8Array(hash)].map(b=>b.toString(16).padStart(2,"0")).join("");
  const row = await db.prepare(`SELECT id FROM auth_sessions WHERE id=? AND userId=? AND refreshTokenHash=? AND revokedAt IS NULL AND expiresAt>? LIMIT 1`).bind(payload.sid,payload.sub,tokenHash,new Date().toISOString()).first();
  if (!row) throw new Error("Refresh session is inactive");
  return payload;
}
