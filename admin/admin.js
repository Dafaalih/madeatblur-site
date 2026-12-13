const COL = [["#D8F85E", "#212127"], ["#212127", "#D8F85E"], ["#F4F4F2", "#212127"]];
const app = document.getElementById("app");
const logoutBtn = document.getElementById("logout-btn");
const esc = v => String(v ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

// Clean up any legacy raw password left in localStorage.
try { localStorage.removeItem("mab_k"); } catch {}

let list = [];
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

async function loadProjects() {
  try {
    const r = await fetch("/api/projects", { cache: "no-store" });
    if (!r.ok) return [];
    const d = await r.json();
    return Array.isArray(d) ? d : [];
  } catch {
    return [];
  }
}

async function persistProjects() {
  setStatus("Saving…");
  try {
    const r = await fetch("/api/projects", {
      method: "PUT",
      credentials: "same-origin",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(list)
    });
    if (r.status === 401) {
      logoutBtn.hidden = true;
      renderLogin("Session expired. Please sign in again.");
      return false;
    }
    if (!r.ok) {
      const data = await r.json().catch(() => ({}));
      setStatus(data.error || "Save failed.", true);
      return false;
    }
    setStatus("Saved ✓ Live on website");
    return true;
  } catch {
    setStatus("Save failed — check connection.", true);
    return false;
  }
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
        list = await loadProjects();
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

function renderList() {
  logoutBtn.hidden = false;
  app.innerHTML = `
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
              ${p.img ? `<img src="${esc(p.img)}" alt="">` : `<svg class="mark"><use href="#m"/></svg>`}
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

function renderEditor(index) {
  logoutBtn.hidden = false;
  const isNew = index < 0;
  const baseColor = COL[list.length % COL.length];
  const draft = isNew
    ? { title: "", cat: "", meta: "", img: "", gallery: [], bg: baseColor[0], fg: baseColor[1], role: "", client: "", year: String(new Date().getFullYear()), deliverables: "", brief: "", link: "" }
    : { role: "", client: "", year: "", deliverables: "", brief: "", link: "", ...list[index], gallery: Array.isArray(list[index].gallery) ? [...list[index].gallery] : [] };

  const cats = [...new Set(["Logo", "Branding", "Illustration", "Graphic", ...list.map(x => x.cat).filter(Boolean)])];
  const roles = [...new Set(["Logo Designer", "Brand Identity Designer", "Illustrator", "Graphic Designer", "Art Director", ...list.map(x => x.role).filter(Boolean)])];

  app.innerHTML = `
    <div class="ed-top">
      <div>
        <button type="button" class="ed-back" id="back-btn">← Back to projects</button>
        <h1>${isNew ? "New project" : "Edit project"}</h1>
      </div>
    </div>
    <form class="ed-grid" id="ed-form" novalidate>
      <div class="ed-side">
        <div class="drop-wrap">
          <label class="drop" id="drop" style="background:${esc(draft.bg || "#D8F85E")};color:${esc(draft.fg || "#212127")}">
            <input type="file" id="file-in" accept="image/jpeg,image/png,image/webp,image/gif" hidden>
          </label>
          <button type="button" class="drop-rm" id="drop-rm" title="Remove image" hidden>✕</button>
        </div>
        <div class="swatches">
          <span>Card color</span>
          ${COL.map(([bg, fg]) => `<button type="button" class="sw${draft.bg === bg ? " on" : ""}" data-bg="${bg}" data-fg="${fg}" style="background:${bg}" title="${bg}"></button>`).join("")}
        </div>
      </div>

      <div class="ed-form">
        <div class="g2">
          <label class="lbl"><span>Title</span><input class="inp" data-k="title" placeholder="Project title" maxlength="80" value="${esc(draft.title)}"></label>
          <label class="lbl"><span>Category</span><input class="inp" data-k="cat" list="ecats" placeholder="Logo, Branding…" maxlength="40" value="${esc(draft.cat)}"></label>
        </div>
        <label class="lbl"><span>Short tagline</span><input class="inp" data-k="meta" placeholder="Shown on card (e.g. Logo &amp; visual identity)" maxlength="100" value="${esc(draft.meta)}"></label>
        <div class="g3">
          <label class="lbl"><span>Role</span><input class="inp" data-k="role" list="eroles" placeholder="e.g. Brand Designer" maxlength="100" value="${esc(draft.role)}"></label>
          <label class="lbl"><span>Client</span><input class="inp" data-k="client" placeholder="Client / Personal" maxlength="80" value="${esc(draft.client)}"></label>
          <label class="lbl"><span>Year</span><input class="inp" data-k="year" placeholder="2026" maxlength="16" value="${esc(draft.year)}"></label>
        </div>
        <label class="lbl"><span>Deliverables</span><input class="inp" data-k="deliverables" placeholder="e.g. Logo System, Guidelines, Packaging" maxlength="200" value="${esc(draft.deliverables)}"></label>
        <label class="lbl"><span>Brief &amp; Overview</span><textarea class="ta" data-k="brief" maxlength="2000" placeholder="Explain the project brief, concept, and design approach…">${esc(draft.brief)}</textarea></label>
        <label class="lbl"><span>External link (optional)</span><input class="inp" data-k="link" type="url" placeholder="https://…" maxlength="300" value="${esc(draft.link)}"></label>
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
        <datalist id="eroles">${roles.map(r => `<option value="${esc(r)}">`).join("")}</datalist>
        <div class="err" id="ed-err" role="alert"></div>
        <div class="ed-foot">
          <button type="button" class="btn" id="cancel-btn">Cancel</button>
          <button type="submit" class="btn pri" id="save-btn">${isNew ? "Publish project" : "Save changes"}</button>
        </div>
      </div>
    </form>`;

  window.scrollTo({ top: 0, behavior: "instant" });

  const drop = document.getElementById("drop");
  const fileIn = document.getElementById("file-in");
  const rmBtn = document.getElementById("drop-rm");
  const galDrop = document.getElementById("gal-drop");
  const galIn = document.getElementById("gal-in");
  const galGrid = document.getElementById("gal-grid");
  const galLabel = document.getElementById("gal-label");
  const errEl = document.getElementById("ed-err");
  const saveBtn = document.getElementById("save-btn");
  let uploading = false;

  function paintDrop() {
    drop.style.background = draft.bg || "#D8F85E";
    drop.style.color = draft.fg || "#212127";
    drop.querySelectorAll("img,.drop-hint").forEach(el => el.remove());
    if (draft.img) {
      const img = document.createElement("img");
      img.src = draft.img;
      img.alt = draft.title || "Preview";
      drop.append(img);
      rmBtn.hidden = false;
    } else {
      const hint = document.createElement("div");
      hint.className = "drop-hint";
      hint.innerHTML = uploading
        ? "<span>Uploading image…</span><small>Converting &amp; saving</small>"
        : "<span>+ Drop or click for cover image</span><small>JPG, PNG, WebP, or GIF (max 8MB)</small>";
      drop.append(hint);
      rmBtn.hidden = true;
    }
  }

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

  paintDrop();
  paintGallery();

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

  async function handleFile(f) {
    if (!f) return;
    errEl.textContent = "";
    uploading = true;
    saveBtn.disabled = true;
    paintDrop();
    try {
      draft.img = await uploadImageFile(f);
    } catch (err) {
      if (err.auth) { renderLogin("Session expired. Please sign in again."); return; }
      errEl.textContent = err.message || "Upload failed — check connection.";
    } finally {
      uploading = false;
      saveBtn.disabled = false;
      paintDrop();
    }
  }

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

  fileIn.addEventListener("change", e => { const f = e.target.files?.[0]; if (f) handleFile(f); });
  drop.addEventListener("dragover", e => { e.preventDefault(); drop.classList.add("drag"); });
  drop.addEventListener("dragleave", () => drop.classList.remove("drag"));
  drop.addEventListener("drop", e => {
    e.preventDefault();
    drop.classList.remove("drag");
    const f = e.dataTransfer?.files?.[0];
    if (f) handleFile(f);
  });
  rmBtn.onclick = () => { draft.img = ""; fileIn.value = ""; paintDrop(); };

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

  document.getElementById("ed-form").addEventListener("input", e => {
    if (e.target.dataset.k) draft[e.target.dataset.k] = e.target.value;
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
  renderLogin();
};

(async function init() {
  const s = await checkSession();
  if (s.authenticated) {
    list = await loadProjects();
    renderList();
  } else {
    renderLogin();
  }
})();
