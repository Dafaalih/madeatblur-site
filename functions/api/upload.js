import { ok } from "../_lib.js";

const T = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif"
};

// Admin only: raw image body -> R2 (preferred) or KV fallback
export async function onRequestPost({ request, env }) {
  if (!(await ok(request, env))) return new Response("unauthorized", { status: 401 });
  if (!env.IMAGES && !env.PORTFOLIO) {
    return new Response("Storage binding (IMAGES R2 or PORTFOLIO KV) is not configured.", { status: 503 });
  }

  const rawType = request.headers.get("content-type") || "";
  const type = rawType.split(";")[0].trim().toLowerCase();
  const ext = T[type];
  if (!ext) return new Response("unsupported type", { status: 415 });

  const body = await request.arrayBuffer();
  if (!body.byteLength) return new Response("empty body", { status: 400 });
  if (body.byteLength > 8 * 1024 * 1024) return new Response("too large", { status: 413 });

  const key = crypto.randomUUID().slice(0, 12) + "." + ext;
  if (env.IMAGES) {
    await env.IMAGES.put(key, body, { httpMetadata: { contentType: type } });
  } else {
    await env.PORTFOLIO.put("media/" + key, body, { metadata: { contentType: type } });
  }
  return Response.json({ url: "/media/" + key });
}
