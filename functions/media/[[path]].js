// Public: serve images from R2
export async function onRequestGet({ params, env }) {
  const key = [].concat(params.path).join("/");
  const o = await env.IMAGES.get(key);
  if (!o) return new Response("Not found", { status: 404 });
  return new Response(o.body, { headers: {
    "content-type": o.httpMetadata?.contentType || "application/octet-stream",
    "cache-control": "public, max-age=31536000, immutable",
    "x-content-type-options": "nosniff" } });
}
