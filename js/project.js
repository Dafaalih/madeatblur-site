const esc = v => String(v ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const safeHref = v => /^https?:\/\//i.test(String(v || "").trim()) ? String(v).trim() : "";

function loadWolfieScript() {
  if (customElements.get("wolfie-jump") || document.querySelector('script[src*="wolfie-jump.js"]')) return;
  const s = document.createElement("script");
  s.src = "js/wolfie-jump.js";
  document.body.append(s);
}

function renderDetail(list) {
  const root = document.getElementById("pd");
  if (!Array.isArray(list) || !list.length) {
    root.innerHTML = `<p class="pd-empty">No projects found. <a href="index.html" style="text-decoration:underline">Return home</a></p>`;
    return;
  }

  const params = new URLSearchParams(location.search);
  let idx = Number(params.get("i") ?? 0);
  if (!Number.isInteger(idx) || idx < 0 || idx >= list.length) idx = 0;

  const p = list[idx];
  document.title = `${p.title || "Untitled"} — madeatblur®`;

  const specs = [];
  if (p.role) specs.push(`<div class="pd-spec"><span>Role</span><strong>${esc(p.role)}</strong></div>`);
  if (p.client) specs.push(`<div class="pd-spec"><span>Client</span><strong>${esc(p.client)}</strong></div>`);
  if (p.deliverables) specs.push(`<div class="pd-spec"><span>Deliverables</span><strong>${esc(p.deliverables)}</strong></div>`);
  if (p.year) specs.push(`<div class="pd-spec"><span>Year</span><strong>${esc(p.year)}</strong></div>`);

  const ext = safeHref(p.link);
  let host = "";
  if (ext) { try { host = new URL(ext).hostname.replace(/^www\./, ""); } catch {} }
  const isWeb = /web/i.test(p.cat || "");
  const ctaLabel = isWeb ? "Visit live website ↗" : "View project ↗";
  const briefText = p.brief || p.meta || "";
  const gallery = Array.isArray(p.gallery) ? p.gallery.filter(Boolean) : [];
  const isWolfie = /\bwolfie\b/i.test(p.title || "");
  const prevIdx = (idx - 1 + list.length) % list.length;
  const nextIdx = (idx + 1) % list.length;
  const showNav = list.length > 1;

  if (isWolfie) loadWolfieScript();

  root.innerHTML = `
    <div class="pd-top">
      ${p.cat ? `<span class="pd-cat">${esc(p.cat)}</span>` : ""}
      ${p.year ? `<span class="pd-year">${esc(p.year)}</span>` : ""}
    </div>
    <h1 class="pd-title">${esc(p.title) || "Untitled"}</h1>
    ${p.meta ? `<p class="pd-sub">${esc(p.meta)}</p>` : ""}
    ${ext ? `<div class="pd-cta"><a class="pd-ext" href="${esc(ext)}" target="_blank" rel="noopener noreferrer">${ctaLabel}</a>${host ? `<span class="pd-host">${esc(host)}</span>` : ""}</div>` : ""}

    ${specs.length ? `<div class="pd-specs">${specs.join("")}</div>` : ""}

    <div class="pd-media${p.img ? "" : " is-empty"}" style="background:${esc(p.bg || "#F4F4F2")};color:${esc(p.fg || "#212127")}">
      ${p.img ? `<img src="${esc(p.img)}" alt="${esc(p.title || "Project image")}">` : `<svg class="mark"><use href="#m"/></svg>`}
    </div>

    ${(briefText || ext || isWolfie) ? `
      <div class="pd-brief">
        <div class="pd-brief-side">
          <div class="pd-brief-lbl">Brief &amp; Overview</div>
          ${isWolfie ? `<div class="pd-mascot"><wolfie-jump label="Wolfie mascot"></wolfie-jump><small>Hover or tap Wolfie to jump</small></div>` : ""}
        </div>
        <div class="pd-brief-copy">
          ${briefText ? `<p>${esc(briefText)}</p>` : ""}
          ${ext ? `<a class="pd-ext" href="${esc(ext)}" target="_blank" rel="noopener noreferrer">${ctaLabel}</a>` : ""}
        </div>
      </div>` : ""}

    ${gallery.length ? `
      <div class="pd-gallery">
        ${gallery.map((src, n) => `<figure><img src="${esc(src)}" alt="${esc(p.title || "Project")} — ${n + 2}" loading="lazy"></figure>`).join("")}
      </div>` : ""}

    ${showNav ? `
      <nav class="pd-nav" aria-label="Project navigation">
        <a href="project.html?i=${prevIdx}"><small>← Previous</small><strong>${esc(list[prevIdx].title || "Untitled")}</strong></a>
        <a class="next" href="project.html?i=${nextIdx}"><small>Next →</small><strong>${esc(list[nextIdx].title || "Untitled")}</strong></a>
      </nav>` : ""}
  `;
}

fetch("/api/projects", { cache: "no-store" })
  .then(r => r.ok ? r.json() : [])
  .then(d => renderDetail(Array.isArray(d) && d.length ? d : PROJECTS))
  .catch(() => renderDetail(PROJECTS));
