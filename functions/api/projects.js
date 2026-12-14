import { ok } from "../_lib.js";

const J = (d, s = 200) =>
  new Response(JSON.stringify(d), {
    status: s,
    headers: { "content-type": "application/json", "cache-control": "no-store" }
  });

const str = (v, n) => String(v ?? "").slice(0, n);
const num = (v, min, max, fallback) => {
  if (v === null || v === undefined || v === "") return fallback;
  const n = Number(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.round(Math.min(max, Math.max(min, n)) * 100) / 100;
};
const safeUrl = v => {
  const s = String(v ?? "").trim().slice(0, 300);
  if (!s) return "";
  return /^https?:\/\//i.test(s) ? s : "";
};

// Public: list of projects
export async function onRequestGet({ env }) {
  if (!env.PORTFOLIO) return J([]);
  const d = await env.PORTFOLIO.get("projects");
  return new Response(d || "[]", {
    headers: { "content-type": "application/json", "cache-control": "no-store" }
  });
}

// Admin only: save the full list
export async function onRequestPut({ request, env }) {
  if (!(await ok(request, env))) return J({ error: "unauthorized" }, 401);
  if (!env.PORTFOLIO) return J({ error: "PORTFOLIO KV binding is not configured." }, 503);

  let d;
  try {
    d = await request.json();
  } catch {
    return J({ error: "bad json" }, 400);
  }
  if (!Array.isArray(d) || d.length > 200) return J({ error: "invalid" }, 400);

  const clean = d.map(p => ({
    title: str(p.title, 80),
    cat: str(p.cat, 40),
    meta: str(p.meta, 100),
    img: str(p.img, 200),
    imgX: num(p.imgX, 0, 100, 50),
    imgY: num(p.imgY, 0, 100, 50),
    imgZoom: num(p.imgZoom, 1, 2.5, 1),
    gallery: Array.isArray(p.gallery)
      ? p.gallery.map(u => str(u, 200)).filter(Boolean).slice(0, 20)
      : [],
    bg: str(p.bg, 9),
    fg: str(p.fg, 9),
    role: str(p.role, 100),
    client: str(p.client, 80),
    year: str(p.year, 16),
    deliverables: str(p.deliverables, 200),
    brief: str(p.brief, 2000),
    link: safeUrl(p.link)
  }));
  await env.PORTFOLIO.put("projects", JSON.stringify(clean));
  return J({ ok: true });
}
