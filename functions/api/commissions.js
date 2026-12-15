import { ok } from "../_lib.js";

const safeUrl = v => (/^https?:\/\//i.test(String(v || "").trim()) ? String(v).trim() : "");
const safeImg = v => {
  const s = String(v || "").trim();
  return (s.startsWith("/media/") || /^https?:\/\//i.test(s) || /^data:image\//i.test(s)) ? s : "";
};
const clamp = (v, min, max, fallback) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
};

export async function onRequestGet({ env }) {
  if (!env.PORTFOLIO) return Response.json([]);
  try {
    const raw = await env.PORTFOLIO.get("commissions");
    return Response.json(raw ? JSON.parse(raw) : [], {
      headers: { "Cache-Control": "no-store" }
    });
  } catch {
    return Response.json([]);
  }
}

export async function onRequestPut({ request, env }) {
  if (!(await ok(request, env))) return new Response("Unauthorized", { status: 401 });
  if (!env.PORTFOLIO) {
    return new Response("KV binding PORTFOLIO belum terhubung di Cloudflare Pages", { status: 503 });
  }
  let data;
  try {
    data = await request.json();
  } catch {
    return new Response("Invalid JSON", { status: 400 });
  }
  if (!Array.isArray(data)) return new Response("Expected array", { status: 400 });

  const clean = data.slice(0, 40).map(item => ({
    title: String(item?.title || "").slice(0, 80),
    client: String(item?.client || "").slice(0, 60),
    type: String(item?.type || "").slice(0, 60),
    year: String(item?.year || "").slice(0, 10),
    img: safeImg(item?.img),
    imgX: clamp(item?.imgX, 0, 100, 50),
    imgY: clamp(item?.imgY, 0, 100, 50),
    imgZoom: clamp(item?.imgZoom, 1, 2.5, 1),
    note: String(item?.note || "").slice(0, 320),
    link: safeUrl(item?.link)
  }));

  await env.PORTFOLIO.put("commissions", JSON.stringify(clean));
  return Response.json({ ok: true });
}
