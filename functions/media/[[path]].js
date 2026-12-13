// Public: serve images from R2 (preferred) or KV fallback
export async function onRequestGet({ params, env }) {
  const key = [].concat(params.path).join("/");
  if (!key) return new Response("Not found", { status: 404 });

  if (env.IMAGES) {
    const o = await env.IMAGES.get(key);
    if (o) {
      return new Response(o.body, {
        headers: {
          "content-type": o.httpMetadata?.contentType || "application/octet-stream",
          "cache-control": "public, max-age=31536000, immutable",
          "x-content-type-options": "nosniff"
        }
      });
    }
  }

  if (env.PORTFOLIO) {
    const { value, metadata } = await env.PORTFOLIO.getWithMetadata("media/" + key, { type: "stream" });
    if (value) {
      return new Response(value, {
        headers: {
          "content-type": metadata?.contentType || "application/octet-stream",
          "cache-control": "public, max-age=31536000, immutable",
          "x-content-type-options": "nosniff"
        }
      });
    }
  }

  return new Response("Not found", { status: 404 });
}
