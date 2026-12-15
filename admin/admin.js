const COL = [["#D8F85E", "#212127"], ["#212127", "#D8F85E"], ["#F4F4F2", "#212127"]];
const app = document.getElementById("app");
const logoutBtn = document.getElementById("logout-btn");
const esc = v => String(v ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const clamp = (v, min, max, fallback) => {
  if (v === null || v === undefined || v === "") return fallback;
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
};
const imgVars = p => `--ix:${clamp(p.imgX, 0, 100, 50)}%;--iy:${clamp(p.imgY, 0, 100, 50)}%;--iz:${clamp(p.imgZoom, 1, 2.5, 1)}`;

// Clean up any legacy raw password left in localStorage.
try { localStorage.removeItem("mab_k"); } catch {}

const DEFAULT_WEBSITES = [
  {
    title: "BlurStudio",
    tag: "Web Tool",
    desc: "Browser-based creative video studio tool. Open the live web app directly to start working.",
    url: "https://blur-studio-exo.pages.dev/"
  },
  {
    title: "new-zine",
    tag: "Web Editor",
    desc: "Browser-based zine and editorial layout editor for crafting multi-page publications directly in the browser.",
    url: "https://new-zine.pages.dev/"
  }
];

let list = [];
let webList = [];
let commList = [];
let activeTab = "projects";
let statusText = "Live";
let statusErr = false;

function setStatus(text, isErr = false) {
  statusText = text;
  statusErr = isErr;
  const el = document.getElementById("st");
  if (el) {
    el.textContent = text;
    el.classList.toggle("err", isErr);
  }
}

async function checkSession() {
  try {
    const r = await fetch("/api/login", { credentials: "same-origin", cache: "no-store" });
    if (!r.ok) return { authenticated: false };
    return await r.json();
  } catch {
    return { authenticated: false };
  }
}

async function loadEndpoint(path) {
  try {
    const r = await fetch(path, { cache: "no-store" });
    if (!r.ok) return [];
    const d = await r.json();
    return Array.isArray(d) ? d : [];
  } catch {
    return [];
  }
}

async function loadAllData() {
  const [p, w, c] = await Promise.all([loadEndpoint("/api/projects"), loadEndpoint("/api/websites"), loadEndpoint("/api/commissions")]);
  list = p;
  webList = w.length ? w : DEFAULT_WEBSITES.map(x => ({ ...x }));
  commList = c;
}

async function persistEndpoint(path, data) {
  setStatus("Saving…");
  try {
    const r = await fetch(path, {
      method: "PUT",
      credentials: "same-origin",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(data)
    });
    if (r.status === 401) {
      logoutBtn.hidden = true;
      renderLogin("Session expired. Please sign in again.");
      return false;
    }
    if (!r.ok) {
      const errData = await r.json().catch(() => ({}));
      setStatus(errData.error || "Save failed.", true);
      return false;
    }
    setStatus("Saved ✓ Live on website");
    return true;
  } catch {
    setStatus("Save failed — check connection.", true);
    return false;
  }
}

const persistProjects = () => persistEndpoint("/api/projects", list);
const persistWebsites = () => persistEndpoint("/api/websites", webList);
const persistCommissions = () => persistEndpoint("/api/commissions", commList);

async function uploadImageFile(f) {
  if (!/^image\/(jpeg|png|webp|gif)$/.test(f.type)) {
    throw new Error("Unsupported file type. Use JPG, PNG, WebP, or GIF.");
  }
  const blob = await shrink(f);
  const r = await fetch("/api/upload", {
    method: "POST",
    credentials: "same-origin",
    headers: { "content-type": blob.type || f.type },
    body: blob
  });
  if (r.status === 401) {
    const err = new Error("Session expired.");
    err.auth = true;
    throw err;
  }
  if (!r.ok) {
    throw new Error((await r.text().catch(() => "")) || "Image upload failed.");
  }
  return (await r.json()).url;
}

async function shrink(f) {
  if (f.type === "image/gif") return f;
  try {
    const b = await createImageBitmap(f);
    const s = Math.min(1, 1600 / Math.max(b.width, b.height));
    const c = document.createElement("canvas");
    c.width = Math.round(b.width * s);
    c.height = Math.round(b.height * s);
    c.getContext("2d").drawImage(b, 0, 0, c.width, c.height);
    return await new Promise(r => c.toBlob(r, "image/webp", .85)) || f;
  } catch {
    return f;
  }
}

function renderLogin(initialErr = "") {
  logoutBtn.hidden = true;
  app.innerHTML = `
    <form class="login-box" id="login-form" novalidate>
      <span class="tag">Admin only</span>
      <h1>Sign in</h1>
      <p class="sub">Enter your admin password to upload and manage portfolio projects.</p>
      <label class="lbl">
        <span>Password</span>
        <div class="pwd-wrap">
          <input class="inp" id="pwd" type="password" placeholder="Enter admin password" autocomplete="current-password" required>
          <button type="button" class="pwd-vis" id="pwd-vis">Show</button>
        </div>
      </label>
      <div class="err" id="login-err" role="alert">${esc(initialErr)}</div>
      <div>
        <button type="submit" class="btn pri" id="login-submit">Sign in</button>
      </div>
    </form>`;

  const pwd = document.getElementById("pwd");
  const vis = document.getElementById("pwd-vis");
  const err = document.getElementById("login-err");
  const btn = document.getElementById("login-submit");

  setTimeout(() => pwd.focus(), 20);
  vis.onclick = () => {
    const show = pwd.type === "password";
    pwd.type = show ? "text" : "password";
    vis.textContent = show ? "Hide" : "Show";
    pwd.focus();
  };

  document.getElementById("login-form").onsubmit = async e => {
    e.preventDefault();
    if (location.protocol === "file:") {
      err.textContent = "File lokal (file://) tidak bisa menjalankan API login/upload. Buka lewat Cloudflare Pages atau 'npx wrangler pages dev .'.";
      return;
    }
    const password = pwd.value;
    if (!password) {
      err.textContent = "Please enter the admin password.";
      pwd.focus();
      return;
    }
    err.textContent = "";
    btn.disabled = true;
    btn.textContent = "Signing in…";
    try {
      const r = await fetch("/api/login", {
        method: "POST",
        credentials: "same-origin",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ password })
      });
      if (r.ok) {
        await loadAllData();
        setStatus("Live");
        renderList();
        return;
      }
      const data = await r.json().catch(() => ({}));
      if (r.status === 503) err.textContent = data.error || "ADMIN_PASSWORD is not configured on the server.";
      else if (r.status === 401) { err.textContent = "Wrong password. Please try again."; pwd.select(); }
      else if (r.status === 404 || r.status === 405) err.textContent = "Admin API not found. Deploy on Cloudflare Pages with /functions.";
      else err.textContent = data.error || "Sign in failed.";
    } catch {
      err.textContent = "Can’t reach the server.";
    } finally {
      btn.disabled = false;
      btn.textContent = "Sign in";
    }
  };
}

function renderTabs() {
  return `
    <div class="tabs" id="admin-tabs">
      <button type="button" class="tab${activeTab === "projects" ? " on" : ""}" data-tab="projects">Projects (${list.length})</button>
      <button type="button" class="tab${activeTab === "websites" ? " on" : ""}" data-tab="websites">Web Tools (${webList.length})</button>
      <button type="button" class="tab${activeTab === "commissions" ? " on" : ""}" data-tab="commissions">Commissions (${commList.length})</button>
    </div>`;
}

function bindTabs() {
  document.getElementById("admin-tabs")?.addEventListener("click", e => {
    const btn = e.target.closest("button[data-tab]");
    if (!btn || btn.dataset.tab === activeTab) return;
    activeTab = btn.dataset.tab;
    setStatus("Live");
    if (activeTab === "websites") renderWebList();
    else if (activeTab === "commissions") renderCommList();
    else renderList();
  });
}

function renderList() {
  activeTab = "projects";
  logoutBtn.hidden = false;
  app.innerHTML = `
    ${renderTabs()}
    <div class="list-head">
      <div>
        <h1>Projects</h1>
        <p>Upload, edit, or reorder your portfolio works. Changes go live immediately after saving.</p>
      </div>
      <div class="list-actions">
        <span class="st${statusErr ? " err" : ""}" id="st">${esc(statusText)}</span>
        <button type="button" class="btn pri" id="new-btn">+ New project</button>
      </div>
    </div>
    <div class="rows" id="rows">
      ${list.length ? list.map((p, i) => {
        const sub = [p.cat, p.role, p.client, p.year].filter(Boolean).join(" · ") || p.meta || "No details yet";
        return `
          <div class="row" data-i="${i}">
            <div class="row-th" style="background:${esc(p.bg || "#F4F4F2")};color:${esc(p.fg || "#212127")}">
              ${p.img ? `<img src="${esc(p.img)}" style="${imgVars(p)}" alt="">` : `<svg class="mark"><use href="#m"/></svg>`}
            </div>
            <div class="row-info">
              <h3>${esc(p.title) || "Untitled"}</h3>
              <p class="row-meta">${esc(sub)}</p>
            </div>
            <div class="row-btns">
              <button type="button" class="ibtn" data-a="edit">Edit</button>
              <button type="button" class="ibtn" data-a="up" title="Move up"${i === 0 ? " disabled" : ""}>↑</button>
              <button type="button" class="ibtn" data-a="dn" title="Move down"${i === list.length - 1 ? " disabled" : ""}>↓</button>
              <button type="button" class="ibtn del" data-a="rm" title="Delete">✕</button>
            </div>
          </div>`;
      }).join("") : `<p class="empty">No projects uploaded yet. Click “+ New project” to publish your first work.</p>`}
    </div>`;

  bindTabs();
  document.getElementById("new-btn").onclick = () => renderEditor(-1);
  document.getElementById("rows").addEventListener("click", async e => {
    const btn = e.target.closest("button[data-a]");
    if (!btn) return;
    const i = +btn.closest(".row").dataset.i;
    const a = btn.dataset.a;
    if (a === "edit") {
      renderEditor(i);
      return;
    }
    const snapshot = [...list];
    if (a === "rm") {
      if (!confirm(`Delete "${list[i]?.title || "this project"}"?`)) return;
      list.splice(i, 1);
    } else if (a === "up" && i > 0) {
      [list[i - 1], list[i]] = [list[i], list[i - 1]];
    } else if (a === "dn" && i < list.length - 1) {
      [list[i + 1], list[i]] = [list[i], list[i + 1]];
    } else {
      return;
    }
    renderList();
    if (!(await persistProjects())) {
      list = snapshot;
      renderList();
    }
  });
}

function renderWebList() {
  activeTab = "websites";
  logoutBtn.hidden = false;
  app.innerHTML = `
    ${renderTabs()}
    <div class="list-head">
      <div>
        <h1>Web Tools</h1>
        <p>Describe your live websites and web tools shown under Works. Clicking a card opens the live URL.</p>
      </div>
      <div class="list-actions">
        <span class="st${statusErr ? " err" : ""}" id="st">${esc(statusText)}</span>
        <button type="button" class="btn pri" id="new-web-btn">+ New web tool</button>
      </div>
    </div>
    <div class="rows" id="web-rows">
      ${webList.length ? webList.map((w, i) => `
        <div class="row" data-i="${i}" style="grid-template-columns:1fr auto">
          <div class="row-info">
            <h3>${esc(w.title) || "Untitled"}</h3>
            <p class="row-meta">${esc([w.tag, w.url, w.desc].filter(Boolean).join(" · "))}</p>
          </div>
          <div class="row-btns">
            <button type="button" class="ibtn" data-a="edit">Edit</button>
            <button type="button" class="ibtn" data-a="up" title="Move up"${i === 0 ? " disabled" : ""}>↑</button>
            <button type="button" class="ibtn" data-a="dn" title="Move down"${i === webList.length - 1 ? " disabled" : ""}>↓</button>
            <button type="button" class="ibtn del" data-a="rm" title="Delete">✕</button>
          </div>
        </div>`).join("") : `<p class="empty">No web tools added yet. Click “+ New web tool” to add one.</p>`}
    </div>`;

  bindTabs();
  document.getElementById("new-web-btn").onclick = () => renderWebEditor(-1);
  document.getElementById("web-rows").addEventListener("click", async e => {
    const btn = e.target.closest("button[data-a]");
    if (!btn) return;
    const i = +btn.closest(".row").dataset.i;
    const a = btn.dataset.a;
    if (a === "edit") {
      renderWebEditor(i);
      return;
    }
    const snapshot = [...webList];
    if (a === "rm") {
      if (!confirm(`Delete "${webList[i]?.title || "this website"}"?`)) return;
      webList.splice(i, 1);
    } else if (a === "up" && i > 0) {
      [webList[i - 1], webList[i]] = [webList[i], webList[i - 1]];
    } else if (a === "dn" && i < webList.length - 1) {
      [webList[i + 1], webList[i]] = [webList[i], webList[i + 1]];
    } else {
      return;
    }
    renderWebList();
    if (!(await persistWebsites())) {
      webList = snapshot;
      renderWebList();
    }
  });
}

function renderWebEditor(index) {
  logoutBtn.hidden = false;
  const isNew = index < 0;
  const draft = isNew
    ? { title: "", tag: "Web Tool", desc: "", url: "" }
    : { ...webList[index] };

  app.innerHTML = `
    <div class="ed-top">
      <div>
        <button type="button" class="ed-back" id="web-back-btn">← Back to Web Tools</button>
        <h1>${isNew ? "New web tool" : "Edit web tool"}</h1>
      </div>
    </div>
    <form class="ed-form" id="web-form" style="max-width:680px" novalidate>
      <div class="g2">
        <label class="lbl"><span>Website / Tool name</span><input class="inp" data-k="title" placeholder="e.g. Blur Video Studio" maxlength="80" value="${esc(draft.title)}"></label>
        <label class="lbl"><span>Type / Tag</span><input class="inp" data-k="tag" placeholder="e.g. Web Tool, Web Editor" maxlength="40" value="${esc(draft.tag)}"></label>
      </div>
      <label class="lbl"><span>Website URL</span><input class="inp" data-k="url" type="url" placeholder="https://…" maxlength="300" value="${esc(draft.url)}"></label>
      <label class="lbl"><span>What this tool does</span><textarea class="ta" data-k="desc" maxlength="400" placeholder="Explain clearly what this web tool does for visitors…">${esc(draft.desc)}</textarea></label>
      <div class="err" id="web-err" role="alert"></div>
      <div class="ed-foot">
        <button type="button" class="btn" id="web-cancel-btn">Cancel</button>
        <button type="submit" class="btn pri" id="web-save-btn">${isNew ? "Publish web tool" : "Save changes"}</button>
      </div>
    </form>`;

  window.scrollTo({ top: 0, behavior: "instant" });
  const errEl = document.getElementById("web-err");
  const saveBtn = document.getElementById("web-save-btn");

  document.getElementById("web-form").addEventListener("input", e => {
    if (e.target.dataset.k) draft[e.target.dataset.k] = e.target.value;
  });
  document.getElementById("web-back-btn").onclick = renderWebList;
  document.getElementById("web-cancel-btn").onclick = renderWebList;

  document.getElementById("web-form").onsubmit = async e => {
    e.preventDefault();
    if (!draft.title.trim()) {
      errEl.textContent = "Please enter the website or tool name.";
      return;
    }
    let u = (draft.url || "").trim();
    if (!u) {
      errEl.textContent = "Please enter the website URL.";
      return;
    }
    if (!/^[a-z]+:/i.test(u)) u = "https://" + u;
    if (!/^https?:\/\//i.test(u)) {
      errEl.textContent = "URL must start with https:// or http://.";
      return;
    }
    draft.url = u;

    errEl.textContent = "";
    saveBtn.disabled = true;
    saveBtn.textContent = "Saving…";

    const snapshot = [...webList];
    if (isNew) webList.push(draft);
    else webList[index] = draft;

    if (await persistWebsites()) {
      renderWebList();
    } else {
      webList = snapshot;
      saveBtn.disabled = false;
      saveBtn.textContent = isNew ? "Publish web tool" : "Save changes";
      errEl.textContent = "Could not save web tool. Please try again.";
    }
  };
}

function renderCommList() {
  activeTab = "commissions";
  logoutBtn.hidden = false;
  app.innerHTML = `
    ${renderTabs()}
    <div class="list-head">
      <div>
        <h1>Commissions (@blurthesun)</h1>
        <p>Upload and manage commissioned illustrations shown under the Illustration section.</p>
      </div>
      <div class="list-actions">
        <span class="st${statusErr ? " err" : ""}" id="st">${esc(statusText)}</span>
        <button type="button" class="btn pri" id="new-comm-btn">+ New commission</button>
      </div>
    </div>
    <div class="rows" id="comm-rows">
      ${commList.length ? commList.map((c, i) => {
        const sub = [c.type, c.client, c.year].filter(Boolean).join(" · ") || c.note || "No details yet";
        return `
          <div class="row" data-i="${i}">
            <div class="row-th" style="background:#F4F4F2;color:#212127">
              ${c.img ? `<img src="${esc(c.img)}" style="${imgVars(c)}" alt="">` : `<svg class="mark"><use href="#m"/></svg>`}
            </div>
            <div class="row-info">
              <h3>${esc(c.title) || "Untitled"}</h3>
              <p class="row-meta">${esc(sub)}</p>
            </div>
            <div class="row-btns">
              <button type="button" class="ibtn" data-a="edit">Edit</button>
              <button type="button" class="ibtn" data-a="up" title="Move up"${i === 0 ? " disabled" : ""}>↑</button>
              <button type="button" class="ibtn" data-a="dn" title="Move down"${i === commList.length - 1 ? " disabled" : ""}>↓</button>
              <button type="button" class="ibtn del" data-a="rm" title="Delete">✕</button>
            </div>
          </div>`;
      }).join("") : `<p class="empty">No commissions uploaded yet. Click “+ New commission” to add your first @blurthesun piece.</p>`}
    </div>`;

  bindTabs();
  document.getElementById("new-comm-btn").onclick = () => renderCommEditor(-1);
  document.getElementById("comm-rows").addEventListener("click", async e => {
    const btn = e.target.closest("button[data-a]");
    if (!btn) return;
    const i = +btn.closest(".row").dataset.i;
    const a = btn.dataset.a;
    if (a === "edit") {
      renderCommEditor(i);
      return;
    }
    const snapshot = [...commList];
    if (a === "rm") {
      if (!confirm(`Delete "${commList[i]?.title || "this commission"}"?`)) return;
      commList.splice(i, 1);
    } else if (a === "up" && i > 0) {
      [commList[i - 1], commList[i]] = [commList[i], commList[i - 1]];
    } else if (a === "dn" && i < commList.length - 1) {
      [commList[i + 1], commList[i]] = [commList[i], commList[i + 1]];
    } else {
      return;
    }
    renderCommList();
    if (!(await persistCommissions())) {
      commList = snapshot;
      renderCommList();
    }
  });
}

function coverFieldHtml(draft, bg = "#F4F4F2", fg = "#212127") {
  return `
    <div class="drop-wrap">
      <div class="drop" id="drop" style="background:${esc(bg)};color:${esc(fg)}">
        <input type="file" id="file-in" accept="image/jpeg,image/png,image/webp,image/gif" hidden>
      </div>
      <div class="drop-acts" id="drop-acts" hidden>
        <button type="button" class="drop-act" id="drop-chg">Change</button>
        <button type="button" class="drop-act drop-rm" id="drop-rm" title="Remove image">✕</button>
      </div>
    </div>
    <div class="crop-ctrl" id="crop-ctrl" hidden>
      <div class="crop-head">
        <span>Drag preview to adjust crop</span>
        <strong id="zoom-val">1.0×</strong>
      </div>
      <div class="crop-row">
        <input type="range" id="zoom-in" min="1" max="2.5" step="0.05" value="${draft.imgZoom}">
        <button type="button" class="crop-reset" id="crop-reset">Reset</button>
      </div>
    </div>`;
}

function bindCoverField(draft, { errEl, saveBtn, isUploadingRef, bg, fg }) {
  const drop = document.getElementById("drop");
  const fileIn = document.getElementById("file-in");
  const dropActs = document.getElementById("drop-acts");
  const chgBtn = document.getElementById("drop-chg");
  const rmBtn = document.getElementById("drop-rm");
  const cropCtrl = document.getElementById("crop-ctrl");
  const zoomIn = document.getElementById("zoom-in");
  const zoomVal = document.getElementById("zoom-val");
  const cropReset = document.getElementById("crop-reset");

  function applyCropStyle() {
    const x = Math.round(clamp(draft.imgX, 0, 100, 50) * 100) / 100;
    const y = Math.round(clamp(draft.imgY, 0, 100, 50) * 100) / 100;
    const z = Math.round(clamp(draft.imgZoom, 1, 2.5, 1) * 100) / 100;
    draft.imgX = x;
    draft.imgY = y;
    draft.imgZoom = z;
    const img = drop.querySelector("img");
    if (img) {
      img.style.setProperty("--ix", `${x}%`);
      img.style.setProperty("--iy", `${y}%`);
      img.style.setProperty("--iz", String(z));
    }
    zoomIn.value = String(z);
    zoomVal.textContent = `${z.toFixed(2).replace(/\.?0+$/, "")}×`;
  }

  function paintDrop() {
    drop.style.background = draft.bg || bg || "#F4F4F2";
    drop.style.color = draft.fg || fg || "#212127";
    drop.classList.toggle("has-img", Boolean(draft.img));
    drop.querySelectorAll("img,.drop-hint").forEach(el => el.remove());
    if (draft.img) {
      const img = document.createElement("img");
      img.src = draft.img;
      img.alt = draft.title || "Preview";
      drop.append(img);
      dropActs.hidden = false;
      cropCtrl.hidden = false;
      applyCropStyle();
    } else {
      const hint = document.createElement("div");
      hint.className = "drop-hint";
      hint.innerHTML = isUploadingRef()
        ? "<span>Uploading image…</span><small>Converting &amp; saving</small>"
        : "<span>+ Drop or click for artwork image</span><small>JPG, PNG, WebP, or GIF (max 8MB)</small>";
      drop.append(hint);
      dropActs.hidden = true;
      cropCtrl.hidden = true;
    }
  }

  async function handleFile(f) {
    if (!f) return;
    errEl.textContent = "";
    isUploadingRef(true);
    saveBtn.disabled = true;
    paintDrop();
    try {
      draft.img = await uploadImageFile(f);
      draft.imgX = 50;
      draft.imgY = 50;
      draft.imgZoom = 1;
    } catch (err) {
      if (err.auth) { renderLogin("Session expired. Please sign in again."); return; }
      errEl.textContent = err.message || "Upload failed — check connection.";
    } finally {
      isUploadingRef(false);
      saveBtn.disabled = false;
      paintDrop();
    }
  }

  paintDrop();

  fileIn.addEventListener("change", e => { const f = e.target.files?.[0]; if (f) handleFile(f); });
  drop.addEventListener("click", () => { if (!draft.img && !isUploadingRef()) fileIn.click(); });
  chgBtn.onclick = () => { if (!isUploadingRef()) fileIn.click(); };
  rmBtn.onclick = () => { draft.img = ""; draft.imgX = 50; draft.imgY = 50; draft.imgZoom = 1; fileIn.value = ""; paintDrop(); };

  let pan = null;
  drop.addEventListener("pointerdown", e => {
    if (!draft.img || e.button !== 0) return;
    drop.setPointerCapture(e.pointerId);
    drop.classList.add("panning");
    pan = { id: e.pointerId, x: e.clientX, y: e.clientY, ix: draft.imgX, iy: draft.imgY };
  });
  drop.addEventListener("pointermove", e => {
    if (!pan || e.pointerId !== pan.id) return;
    const rect = drop.getBoundingClientRect();
    const scale = 100 / Math.max(120, rect.width * draft.imgZoom);
    draft.imgX = clamp(pan.ix - (e.clientX - pan.x) * scale, 0, 100, 50);
    draft.imgY = clamp(pan.iy - (e.clientY - pan.y) * scale, 0, 100, 50);
    applyCropStyle();
  });
  const endPan = e => {
    if (!pan || e.pointerId !== pan.id) return;
    pan = null;
    drop.classList.remove("panning");
  };
  drop.addEventListener("pointerup", endPan);
  drop.addEventListener("pointercancel", endPan);
  drop.addEventListener("wheel", e => {
    if (!draft.img) return;
    e.preventDefault();
    draft.imgZoom = clamp(draft.imgZoom - e.deltaY * 0.0015, 1, 2.5, 1);
    applyCropStyle();
  }, { passive: false });

  zoomIn.addEventListener("input", () => {
    draft.imgZoom = clamp(zoomIn.value, 1, 2.5, 1);
    applyCropStyle();
  });
  cropReset.onclick = () => {
    draft.imgX = 50;
    draft.imgY = 50;
    draft.imgZoom = 1;
    applyCropStyle();
  };
  drop.addEventListener("dragover", e => { e.preventDefault(); drop.classList.add("drag"); });
  drop.addEventListener("dragleave", () => drop.classList.remove("drag"));
  drop.addEventListener("drop", e => {
    e.preventDefault();
    drop.classList.remove("drag");
    const f = e.dataTransfer?.files?.[0];
    if (f) handleFile(f);
  });

  return { paintDrop };
}

function renderCommEditor(index) {
  logoutBtn.hidden = false;
  const isNew = index < 0;
  const draft = isNew
    ? { title: "", type: "Character Art", client: "", year: String(new Date().getFullYear()), img: "", imgX: 50, imgY: 50, imgZoom: 1, note: "", link: "" }
    : { type: "", client: "", year: "", note: "", link: "", ...commList[index], imgX: clamp(commList[index].imgX, 0, 100, 50), imgY: clamp(commList[index].imgY, 0, 100, 50), imgZoom: clamp(commList[index].imgZoom, 1, 2.5, 1) };

  const types = ["Character Art", "Full Body", "Half Body", "Bust Up", "Chibi", "Illustration", "Outfit Study"];

  app.innerHTML = `
    <div class="ed-top">
      <div>
        <button type="button" class="ed-back" id="comm-back-btn">← Back to Commissions</button>
        <h1>${isNew ? "New commission" : "Edit commission"}</h1>
      </div>
    </div>
    <form class="ed-grid" id="comm-form" novalidate>
      <div class="ed-side">
        ${coverFieldHtml(draft)}
      </div>
      <div class="ed-form">
        <div class="g2">
          <label class="lbl"><span>Artwork Title</span><input class="inp" data-k="title" placeholder="e.g. Character Sheet — Mina" maxlength="80" value="${esc(draft.title)}"></label>
          <label class="lbl"><span>Commission Type</span><input class="inp" data-k="type" list="ctypes" placeholder="e.g. Full Body, Bust Up" maxlength="60" value="${esc(draft.type)}"></label>
        </div>
        <div class="g2">
          <label class="lbl"><span>Client / Handle</span><input class="inp" data-k="client" placeholder="e.g. @client or Personal" maxlength="60" value="${esc(draft.client)}"></label>
          <label class="lbl"><span>Year</span><input class="inp" data-k="year" placeholder="2026" maxlength="10" value="${esc(draft.year)}"></label>
        </div>
        <label class="lbl"><span>Short Note (optional)</span><textarea class="ta" data-k="note" maxlength="320" placeholder="Short description or commission note…">${esc(draft.note)}</textarea></label>
        <label class="lbl"><span>External Post Link (optional)</span><input class="inp" data-k="link" type="url" placeholder="https://…" maxlength="300" value="${esc(draft.link)}"></label>
        <datalist id="ctypes">${types.map(t => `<option value="${esc(t)}">`).join("")}</datalist>
        <div class="err" id="comm-err" role="alert"></div>
        <div class="ed-foot">
          <button type="button" class="btn" id="comm-cancel-btn">Cancel</button>
          <button type="submit" class="btn pri" id="comm-save-btn">${isNew ? "Publish commission" : "Save changes"}</button>
        </div>
      </div>
    </form>`;

  window.scrollTo({ top: 0, behavior: "instant" });
  const errEl = document.getElementById("comm-err");
  const saveBtn = document.getElementById("comm-save-btn");
  let uploading = false;

  bindCoverField(draft, {
    errEl,
    saveBtn,
    isUploadingRef: v => (v === undefined ? uploading : (uploading = v)),
    bg: "#F4F4F2",
    fg: "#212127"
  });

  document.getElementById("comm-form").addEventListener("input", e => {
    if (e.target.dataset.k) draft[e.target.dataset.k] = e.target.value;
  });
  document.getElementById("comm-back-btn").onclick = renderCommList;
  document.getElementById("comm-cancel-btn").onclick = renderCommList;

  document.getElementById("comm-form").onsubmit = async e => {
    e.preventDefault();
    if (uploading) return;
    if (!draft.img) {
      errEl.textContent = "Please upload the commission artwork image.";
      return;
    }
    if (!draft.title.trim()) {
      errEl.textContent = "Please enter an artwork title.";
      return;
    }
    if (draft.link && draft.link.trim()) {
      let u = draft.link.trim();
      if (!/^[a-z]+:/i.test(u)) u = "https://" + u;
      if (!/^https?:\/\//i.test(u)) {
        errEl.textContent = "External link must start with https:// or http://.";
        return;
      }
      draft.link = u;
    } else {
      draft.link = "";
    }

    errEl.textContent = "";
    saveBtn.disabled = true;
    saveBtn.textContent = "Saving…";

    const snapshot = [...commList];
    if (isNew) commList.push(draft);
    else commList[index] = draft;

    if (await persistCommissions()) {
      renderCommList();
    } else {
      commList = snapshot;
      saveBtn.disabled = false;
      saveBtn.textContent = isNew ? "Publish commission" : "Save changes";
      errEl.textContent = "Could not save commission. Please try again.";
    }
  };
}

function renderEditor(index) {
  logoutBtn.hidden = false;
  const isNew = index < 0;
  const baseColor = COL[list.length % COL.length];
  const draft = isNew
    ? { title: "", cat: "", meta: "", img: "", imgX: 50, imgY: 50, imgZoom: 1, gallery: [], bg: baseColor[0], fg: baseColor[1], role: "", client: "", year: String(new Date().getFullYear()), deliverables: "", brief: "", link: "" }
    : { role: "", client: "", year: "", deliverables: "", brief: "", link: "", ...list[index], imgX: clamp(list[index].imgX, 0, 100, 50), imgY: clamp(list[index].imgY, 0, 100, 50), imgZoom: clamp(list[index].imgZoom, 1, 2.5, 1), gallery: Array.isArray(list[index].gallery) ? [...list[index].gallery] : [] };

  const cats = [...new Set(["Logo", "Branding", "Illustration", "Graphic", "Website", ...list.map(x => x.cat).filter(Boolean)])];
  const parseRoles = s => String(s || "").split(/[,&]/).map(v => v.trim()).filter(Boolean);
  const roles = [...new Set(["Logo Designer", "Brand Identity Designer", "Illustrator", "Graphic Designer", "UI/UX Designer", "Web Designer", "Web Developer", "Frontend Developer", "Art Director", "Mascot Designer", ...list.flatMap(x => parseRoles(x.role))])];

  app.innerHTML = `
    <div class="ed-top">
      <div>
        <button type="button" class="ed-back" id="back-btn">← Back to projects</button>
        <h1>${isNew ? "New project" : "Edit project"}</h1>
      </div>
    </div>
    <form class="ed-grid" id="ed-form" novalidate>
      <div class="ed-side">
        ${coverFieldHtml(draft, draft.bg || "#D8F85E", draft.fg || "#212127")}
        <div class="swatches">
          <span>Card color</span>
          ${COL.map(([bg, fg]) => `<button type="button" class="sw${draft.bg === bg ? " on" : ""}" data-bg="${bg}" data-fg="${fg}" style="background:${bg}" title="${bg}"></button>`).join("")}
        </div>
      </div>

      <div class="ed-form">
        <div class="g2">
          <label class="lbl"><span>Title</span><input class="inp" data-k="title" placeholder="Project title" maxlength="80" value="${esc(draft.title)}"></label>
          <div class="role-field">
            <label class="lbl"><span>Category</span><input class="inp" id="cat-in" data-k="cat" list="ecats" placeholder="Logo, Branding, Website…" maxlength="40" value="${esc(draft.cat)}"></label>
            <div class="role-chips" id="cat-chips">
              ${cats.map(c => `<button type="button" class="rchip" data-cat="${esc(c)}">${esc(c)}</button>`).join("")}
            </div>
          </div>
        </div>
        <label class="lbl"><span>Short tagline</span><input class="inp" data-k="meta" placeholder="Shown on hover (e.g. Portfolio website &amp; UI design)" maxlength="100" value="${esc(draft.meta)}"></label>
        <div class="role-field">
          <label class="lbl"><span>Role</span><input class="inp" id="role-in" data-k="role" placeholder="Select roles below or type (e.g. Logo Designer, Illustrator)" maxlength="160" value="${esc(draft.role)}"></label>
          <div class="role-chips" id="role-chips">
            ${roles.map(r => `<button type="button" class="rchip" data-role="${esc(r)}">${esc(r)}</button>`).join("")}
          </div>
        </div>
        <div class="g2">
          <label class="lbl"><span>Client</span><input class="inp" data-k="client" placeholder="Client / Personal" maxlength="80" value="${esc(draft.client)}"></label>
          <label class="lbl"><span>Year</span><input class="inp" data-k="year" placeholder="2026" maxlength="16" value="${esc(draft.year)}"></label>
        </div>
        <label class="lbl"><span>Deliverables / Tech Stack</span><input class="inp" data-k="deliverables" placeholder="e.g. Logo System, Guidelines — or React, Cloudflare Pages" maxlength="200" value="${esc(draft.deliverables)}"></label>
        <label class="lbl"><span>Brief &amp; Overview</span><textarea class="ta" data-k="brief" maxlength="2000" placeholder="Explain the project brief, concept, and design or build approach…">${esc(draft.brief)}</textarea></label>
        <label class="lbl"><span>Live Website / Project Link (optional)</span><input class="inp" data-k="link" type="url" placeholder="https://…" maxlength="300" value="${esc(draft.link)}"></label>
        <div class="gal-box">
          <div class="lbl"><span>Gallery images (optional)</span></div>
          <label class="gal-drop" id="gal-drop">
            <span id="gal-label">+ Add gallery images</span>
            <small>Select or drop multiple JPG, PNG, WebP, GIF</small>
            <input type="file" id="gal-in" accept="image/jpeg,image/png,image/webp,image/gif" multiple hidden>
          </label>
          <div class="gal-grid" id="gal-grid"></div>
        </div>
        <datalist id="ecats">${cats.map(c => `<option value="${esc(c)}">`).join("")}</datalist>
        <div class="err" id="ed-err" role="alert"></div>
        <div class="ed-foot">
          <button type="button" class="btn" id="cancel-btn">Cancel</button>
          <button type="submit" class="btn pri" id="save-btn">${isNew ? "Publish project" : "Save changes"}</button>
        </div>
      </div>
    </form>`;

  window.scrollTo({ top: 0, behavior: "instant" });

  const galDrop = document.getElementById("gal-drop");
  const galIn = document.getElementById("gal-in");
  const galGrid = document.getElementById("gal-grid");
  const galLabel = document.getElementById("gal-label");
  const errEl = document.getElementById("ed-err");
  const saveBtn = document.getElementById("save-btn");
  let uploading = false;

  const { paintDrop } = bindCoverField(draft, {
    errEl,
    saveBtn,
    isUploadingRef: v => (v === undefined ? uploading : (uploading = v)),
    bg: draft.bg || "#D8F85E",
    fg: draft.fg || "#212127"
  });

  function paintGallery() {
    galGrid.innerHTML = draft.gallery.map((src, idx) => `
      <div class="gal-item" data-gi="${idx}">
        <img src="${esc(src)}" alt="Gallery ${idx + 1}">
        <div class="gal-acts">
          <button type="button" data-ga="lt" title="Move left"${idx === 0 ? " disabled" : ""}>←</button>
          <button type="button" data-ga="rt" title="Move right"${idx === draft.gallery.length - 1 ? " disabled" : ""}>→</button>
          <button type="button" data-ga="rm" title="Remove">✕</button>
        </div>
      </div>`).join("");
  }

  paintGallery();

  async function handleGalleryFiles(fileList) {
    const files = [...(fileList || [])];
    if (!files.length) return;
    if (draft.gallery.length + files.length > 20) {
      errEl.textContent = "Maximum 20 gallery images per project.";
      return;
    }
    errEl.textContent = "";
    uploading = true;
    saveBtn.disabled = true;
    try {
      for (let idx = 0; idx < files.length; idx++) {
        galLabel.textContent = `Uploading ${idx + 1}/${files.length}…`;
        const url = await uploadImageFile(files[idx]);
        draft.gallery.push(url);
        paintGallery();
      }
    } catch (err) {
      if (err.auth) { renderLogin("Session expired. Please sign in again."); return; }
      errEl.textContent = err.message || "Gallery upload failed.";
    } finally {
      uploading = false;
      saveBtn.disabled = false;
      galLabel.textContent = "+ Add gallery images";
      galIn.value = "";
    }
  }

  galIn.addEventListener("change", e => handleGalleryFiles(e.target.files));
  galDrop.addEventListener("dragover", e => { e.preventDefault(); galDrop.classList.add("drag"); });
  galDrop.addEventListener("dragleave", () => galDrop.classList.remove("drag"));
  galDrop.addEventListener("drop", e => {
    e.preventDefault();
    galDrop.classList.remove("drag");
    handleGalleryFiles(e.dataTransfer?.files);
  });
  galGrid.addEventListener("click", e => {
    const btn = e.target.closest("button[data-ga]");
    if (!btn) return;
    const gi = +btn.closest(".gal-item").dataset.gi;
    const ga = btn.dataset.ga;
    if (ga === "rm") draft.gallery.splice(gi, 1);
    else if (ga === "lt" && gi > 0) [draft.gallery[gi - 1], draft.gallery[gi]] = [draft.gallery[gi], draft.gallery[gi - 1]];
    else if (ga === "rt" && gi < draft.gallery.length - 1) [draft.gallery[gi + 1], draft.gallery[gi]] = [draft.gallery[gi], draft.gallery[gi + 1]];
    paintGallery();
  });

  app.querySelectorAll(".sw").forEach(sw => {
    sw.onclick = () => {
      draft.bg = sw.dataset.bg;
      draft.fg = sw.dataset.fg;
      app.querySelectorAll(".sw").forEach(x => x.classList.toggle("on", x === sw));
      paintDrop();
    };
  });

  const catIn = document.getElementById("cat-in");
  const catChips = document.getElementById("cat-chips");
  const roleIn = document.getElementById("role-in");
  const roleChips = document.getElementById("role-chips");

  function syncCatChips() {
    const cur = (draft.cat || "").trim().toLowerCase();
    catChips.querySelectorAll(".rchip").forEach(btn => {
      btn.classList.toggle("on", cur && btn.dataset.cat.toLowerCase() === cur);
    });
  }
  syncCatChips();

  catChips.addEventListener("click", e => {
    const btn = e.target.closest(".rchip");
    if (!btn) return;
    draft.cat = btn.dataset.cat;
    catIn.value = draft.cat;
    syncCatChips();
  });

  function syncRoleChips() {
    const selected = new Set(parseRoles(draft.role).map(r => r.toLowerCase()));
    roleChips.querySelectorAll(".rchip").forEach(btn => {
      btn.classList.toggle("on", selected.has(btn.dataset.role.toLowerCase()));
    });
  }
  syncRoleChips();

  roleChips.addEventListener("click", e => {
    const btn = e.target.closest(".rchip");
    if (!btn) return;
    const val = btn.dataset.role;
    const cur = parseRoles(draft.role);
    const idx = cur.findIndex(r => r.toLowerCase() === val.toLowerCase());
    if (idx >= 0) cur.splice(idx, 1);
    else cur.push(val);
    draft.role = cur.join(", ");
    roleIn.value = draft.role;
    syncRoleChips();
  });

  document.getElementById("ed-form").addEventListener("input", e => {
    if (e.target.dataset.k) {
      draft[e.target.dataset.k] = e.target.value;
      if (e.target.dataset.k === "role") syncRoleChips();
      if (e.target.dataset.k === "cat") syncCatChips();
    }
  });

  document.getElementById("back-btn").onclick = renderList;
  document.getElementById("cancel-btn").onclick = renderList;

  document.getElementById("ed-form").onsubmit = async e => {
    e.preventDefault();
    if (uploading) return;
    if (!draft.title.trim() && !draft.img && !draft.gallery.length) {
      errEl.textContent = "Add a project title or upload an image first.";
      return;
    }
    if (draft.link && draft.link.trim()) {
      let u = draft.link.trim();
      if (!/^[a-z]+:/i.test(u)) u = "https://" + u;
      if (!/^https?:\/\//i.test(u)) {
        errEl.textContent = "External link must start with https:// or http://.";
        return;
      }
      draft.link = u;
    } else {
      draft.link = "";
    }

    errEl.textContent = "";
    saveBtn.disabled = true;
    saveBtn.textContent = "Saving…";

    const snapshot = [...list];
    if (isNew) list.push(draft);
    else list[index] = draft;

    if (await persistProjects()) {
      renderList();
    } else {
      list = snapshot;
      saveBtn.disabled = false;
      saveBtn.textContent = isNew ? "Publish project" : "Save changes";
      errEl.textContent = "Could not save project. Please try again.";
    }
  };
}

logoutBtn.onclick = async () => {
  try { await fetch("/api/logout", { method: "POST", credentials: "same-origin" }); } catch {}
  list = [];
  webList = [];
  commList = [];
  renderLogin();
};

(async function init() {
  const s = await checkSession();
  if (s.authenticated) {
    await loadAllData();
    renderList();
  } else {
    renderLogin();
  }
})();
