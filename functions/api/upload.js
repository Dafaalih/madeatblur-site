import { ok } from "../_lib.js";

const T = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif"
};

// Admin only: raw image body -> R2
export async function onRequestPost({ request, env }) {
  if (!(await ok(request, env))) return new Response("unauthorized", { status: 401 });
  if (!env.IMAGES) return new Response("IMAGES R2 binding is not configured.", { status: 503 });

  const rawType = request.headers.get("content-type") || "";
  const type = rawType.split(";")[0].trim().toLowerCase();
  const ext = T[type];
  if (!ext) return new Response("unsupported type", { status: 415 });

  const body = await request.arrayBuffer();
  if (!body.byteLength) return new Response("empty body", { status: 400 });
  if (body.byteLength > 8 * 1024 * 1024) return new Response("too large", { status: 413 });

  const key = crypto.randomUUID().slice(0, 12) + "." + ext;
  await env.IMAGES.put(key, body, { httpMetadata: { contentType: type } });
  return Response.json({ url: "/media/" + key });
}
