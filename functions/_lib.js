// Admin authentication helpers for Cloudflare Pages Functions.
// Supports HttpOnly HMAC-signed session cookie (preferred) and x-admin-key header.
// Fails closed if ADMIN_PASSWORD is not configured.

const COOKIE_NAME = "mab_session";
const SESSION_TTL_SEC = 60 * 60 * 24 * 7; // 7 days

export function constantTimeEqual(a, b) {
  if (!a || !b || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export function checkPassword(candidate, env) {
  const secret = env.ADMIN_PASSWORD || "";
  if (!secret || typeof candidate !== "string") return false;
  return constantTimeEqual(candidate, secret);
}

async function importHmacKey(secret) {
  const data = new TextEncoder().encode("mab-session-v1:" + secret);
  return crypto.subtle.importKey("raw", data, { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
}

function toBase64Url(bytes) {
  let bin = "";
  for (const b of new Uint8Array(bytes)) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(str) {
  const pad = "=".repeat((4 - (str.length % 4)) % 4);
  const bin = atob(str.replace(/-/g, "+").replace(/_/g, "/") + pad);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export async function createSessionToken(env) {
  const secret = env.ADMIN_PASSWORD || "";
  if (!secret) throw new Error("ADMIN_PASSWORD not configured");
  const exp = Math.floor(Date.now() / 1000) + SESSION_TTL_SEC;
  const nonceBytes = new Uint8Array(12);
  crypto.getRandomValues(nonceBytes);
  const payload = `${exp}.${toBase64Url(nonceBytes)}`;
  const key = await importHmacKey(secret);
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(payload));
  return `${payload}.${toBase64Url(sig)}`;
}

async function verifySessionToken(token, env) {
  const secret = env.ADMIN_PASSWORD || "";
  if (!secret || !token) return false;
  const parts = token.split(".");
  if (parts.length !== 3) return false;
  const [expStr, nonce, sigStr] = parts;
  const exp = Number(expStr);
  if (!Number.isFinite(exp) || exp < Math.floor(Date.now() / 1000)) return false;
  try {
    const key = await importHmacKey(secret);
    const sig = fromBase64Url(sigStr);
    return await crypto.subtle.verify("HMAC", key, sig, new TextEncoder().encode(`${expStr}.${nonce}`));
  } catch {
    return false;
  }
}

function getCookie(req, name) {
  const header = req.headers.get("cookie") || "";
  for (const part of header.split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    if (part.slice(0, idx).trim() === name) {
      return decodeURIComponent(part.slice(idx + 1).trim());
    }
  }
  return "";
}

export function buildSessionCookie(token, req, maxAge = SESSION_TTL_SEC) {
  const isHttps = new URL(req.url).protocol === "https:";
  return [
    `${COOKIE_NAME}=${encodeURIComponent(token)}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Strict",
    `Max-Age=${maxAge}`,
    isHttps ? "Secure" : ""
  ].filter(Boolean).join("; ");
}

export async function ok(req, env) {
  const headerKey = req.headers.get("x-admin-key") || "";
  if (headerKey && checkPassword(headerKey, env)) return true;
  const token = getCookie(req, COOKIE_NAME);
  return verifySessionToken(token, env);
}
