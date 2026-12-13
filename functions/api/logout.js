import { buildSessionCookie } from "../_lib.js";

// Sign out by clearing the admin session cookie.
export async function onRequestPost({ request }) {
  return new Response(JSON.stringify({ ok: true }), {
    status: 200,
    headers: {
      "content-type": "application/json",
      "cache-control": "no-store",
      "set-cookie": buildSessionCookie("", request, 0)
    }
  });
}
