import { ok } from "../_lib.js";

const J = (d, s = 200) =>
  new Response(JSON.stringify(d), {
    status: s,
    headers: { "content-type": "application/json", "cache-control": "no-store" }
  });

const str = (v, n) => String(v ?? "").slice(0, n);
const safeUrl = v => {
  const s = String(v ?? "").trim().slice(0, 300);
  if (!s) return "";
  return /^https?:\/\//i.test(s) ? s : "";
};

// Public: list of websites / web tools
export async function onRequestGet({ env }) {
  if (!env.PORTFOLIO) return J([]);
  const d = await env.PORTFOLIO.get("websites");
  return new Response(d || "[]", {
    headers: { "content-type": "application/json", "cache-control": "no-store" }
  });
}

// Admin only: save websites / web tools list
export async function onRequestPut({ request, env }) {
  if (!(await ok(request, env))) return J({ error: "unauthorized" }, 401);
  if (!env.PORTFOLIO) return J({ error: "PORTFOLIO KV binding is not configured." }, 503);

  let d;
  try {
    d = await request.json();
  } catch {
    return J({ error: "bad json" }, 400);
  }
  if (!Array.isArray(d) || d.length > 50) return J({ error: "invalid" }, 400);

  const clean = d.map(w => ({
    title: str(w.title, 80),
    tag: str(w.tag, 40),
    desc: str(w.desc, 400),
    url: safeUrl(w.url)
  }));
  await env.PORTFOLIO.put("websites", JSON.stringify(clean));
  return J({ ok: true });
}
