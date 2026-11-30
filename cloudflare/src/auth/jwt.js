const enc = value => btoa(String.fromCharCode(...new TextEncoder().encode(value))).replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
const dec = value => new TextDecoder().decode(Uint8Array.from(atob(value.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - value.length % 4) % 4)), c => c.charCodeAt(0)));
async function key(secret) { return crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]); }
export async function signJwt(payload, secret, expiresSeconds) {
  if (!secret) throw new Error("JWT_SECRET is not configured");
  const now = Math.floor(Date.now() / 1000);
  const head = enc(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const body = enc(JSON.stringify({ ...payload, iat: now, exp: now + expiresSeconds }));
  const input = `${head}.${body}`;
  const sig = await crypto.subtle.sign("HMAC", await key(secret), new TextEncoder().encode(input));
  return `${input}.${btoa(String.fromCharCode(...new Uint8Array(sig))).replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_")}`;
}
export async function verifyJwt(token, secret) {
  if (!token || !secret) throw new Error("Invalid token");
  const parts = token.split(".");
  if (parts.length !== 3) throw new Error("Invalid token");
  const input = `${parts[0]}.${parts[1]}`;
  const sig = Uint8Array.from(atob(parts[2].replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - parts[2].length % 4) % 4)), c => c.charCodeAt(0));
  if (!await crypto.subtle.verify("HMAC", await key(secret), sig, new TextEncoder().encode(input))) throw new Error("Invalid token signature");
  const payload = JSON.parse(dec(parts[1]));
  if (!payload.exp || payload.exp <= Math.floor(Date.now() / 1000)) throw new Error("Token expired");
  return payload;
}
