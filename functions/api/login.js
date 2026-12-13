import { buildSessionCookie, checkPassword, createSessionToken, ok } from "../_lib.js";

const json = (data, status = 200, headers = {}) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store", ...headers }
  });

// Check whether the current browser has an active admin session.
export async function onRequestGet({ request, env }) {
  const configured = Boolean(env.ADMIN_PASSWORD);
  const authenticated = configured ? await ok(request, env) : false;
  return json({ authenticated, configured });
}

// Sign in as admin and set an HttpOnly session cookie.
export async function onRequestPost({ request, env }) {
  if (!env.ADMIN_PASSWORD) {
    return json({ error: "ADMIN_PASSWORD is not configured on the server." }, 503);
  }

  let password = request.headers.get("x-admin-key") || "";
  if (!password) {
    try {
      const body = await request.json();
      if (body && typeof body.password === "string") password = body.password;
    } catch {
      return json({ error: "Invalid request body." }, 400);
    }
  }

  if (!checkPassword(password, env)) {
    return json({ error: "Wrong password." }, 401);
  }

  const token = await createSessionToken(env);
  return json(
    { ok: true },
    200,
    { "set-cookie": buildSessionCookie(token, request) }
  );
}
