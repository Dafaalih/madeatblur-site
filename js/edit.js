/* Single-website Admin Login & Project Upload Mode.
   Open via footer "Admin" link, #login / #admin / #edit, /admin, Ctrl/Cmd+Shift+E, or triple-click footer ©. */
(function(){
const COL=[["#D8F85E","#212127"],["#212127","#D8F85E"],["#F4F4F2","#212127"]];
let on=false,saving=false,stylesReady=null,authenticated=false;

// Clean up any legacy raw password left in localStorage.
try{localStorage.removeItem("mab_k");}catch{}

function ensureStyles(){
  if(stylesReady)return stylesReady;
  const existing=document.querySelector('link[href*="edit.css"]');
  if(existing){stylesReady=Promise.resolve();return stylesReady;}
  stylesReady=new Promise(resolve=>{
    const l=document.createElement("link");
    l.rel="stylesheet";
    l.href=document.querySelector('link[href*="style.css"]')?.href.replace(/style\.css.*$/,"edit.css")||"css/edit.css";
    l.onload=resolve;
    l.onerror=resolve;
    document.head.append(l);
  });
  return stylesReady;
}

function say(text,isErr=false){
  const el=document.getElementById("ebst");
  if(!el)return;
  el.textContent=text;
  el.classList.toggle("err",Boolean(isErr));
}

function draw(){
  renderWorks();
  observeCards();
  if(on&&!PROJECTS.length){
    track.innerHTML='<p class="ee">No projects yet. Click “+ Upload project” to add your first work.</p>';
  }
}

async function checkSession(){
  try{
    const r=await fetch("/api/login",{credentials:"same-origin",cache:"no-store"});
    if(!r.ok)return{authenticated:false,configured:false};
    return await r.json();
  }catch{
    return{authenticated:false,configured:false};
  }
}

async function openLoginModal(){
  await ensureStyles();
  if(document.getElementById("mab-login-modal"))return;
  document.body.classList.add("auth-open");

  const m=document.createElement("div");
  m.className="em";
  m.id="mab-login-modal";
  m.innerHTML=`
    <form class="ep" id="mab-login-form" novalidate>
      <div class="ep-top">
        <span class="ep-tag">Admin only</span>
        <svg class="ep-mark" aria-hidden="true"><use href="#m"/></svg>
      </div>
      <h4>Admin Sign In</h4>
      <p class="ep-sub">Sign in with your admin password to upload, edit, and organize portfolio projects.</p>
      <label class="ep-lbl">
        <span>Password</span>
        <div class="pwd-wrap">
          <input class="pwd-input" id="mab-pwd" type="password" placeholder="Enter admin password" autocomplete="current-password" required>
          <button type="button" class="pwd-toggle" id="mab-pwd-vis">Show</button>
        </div>
      </label>
      <div class="em-err" id="mab-login-err" role="alert"></div>
      <div class="eb">
        <button type="button" id="mab-login-cancel">Cancel</button>
        <button type="submit" class="pri" id="mab-login-submit">Sign in</button>
      </div>
    </form>`;
  document.body.append(m);

  const pwd=m.querySelector("#mab-pwd");
  const vis=m.querySelector("#mab-pwd-vis");
  const err=m.querySelector("#mab-login-err");
  const submit=m.querySelector("#mab-login-submit");
  const close=()=>{
    m.remove();
    document.body.classList.remove("auth-open");
    if(location.hash==="#login"||location.hash==="#admin"||location.hash==="#edit"){
      history.replaceState(null,"",location.pathname+location.search);
    }
  };

  setTimeout(()=>pwd.focus(),30);
  vis.onclick=()=>{
    const show=pwd.type==="password";
    pwd.type=show?"text":"password";
    vis.textContent=show?"Hide":"Show";
    pwd.focus();
  };
  m.querySelector("#mab-login-cancel").onclick=close;
  m.addEventListener("mousedown",e=>{if(e.target===m)close();});
  m.addEventListener("keydown",e=>{if(e.key==="Escape")close();});

  m.querySelector("#mab-login-form").onsubmit=async e=>{
    e.preventDefault();
    if(location.protocol==="file:"){
      err.textContent="File lokal (file://) tidak bisa menjalankan API login/upload. Jalankan via Cloudflare Pages atau 'npx wrangler pages dev .'.";
      return;
    }
    const val=pwd.value;
    if(!val){err.textContent="Please enter the admin password.";pwd.focus();return;}
    err.textContent="";
    submit.disabled=true;
    submit.textContent="Signing in…";
    try{
      const r=await fetch("/api/login",{
        method:"POST",
        credentials:"same-origin",
        headers:{"content-type":"application/json"},
        body:JSON.stringify({password:val})
      });
      if(r.ok){
        authenticated=true;
        close();
        await enterAdminMode(true);
        return;
      }
      const data=await r.json().catch(()=>({}));
      if(r.status===503){
        err.textContent=data.error||"ADMIN_PASSWORD is not configured on the server.";
      }else if(r.status===401){
        err.textContent="Wrong password. Please try again.";
        pwd.select();
      }else if(r.status===404||r.status===405){
        err.textContent="Admin API not available here. Deploy/run via Cloudflare Pages with /functions.";
      }else{
        err.textContent=data.error||"Sign in failed.";
      }
    }catch{
      err.textContent="Can’t reach the server. Deploy on Cloudflare Pages to enable admin login.";
    }finally{
      submit.disabled=false;
      submit.textContent="Sign in";
    }
  };
}

async function enterAdminMode(scrollToWork=false){
  if(on)return;
  await Promise.all([ensureStyles(),projectsReady]);
  on=true;
  EDIT=true;
  document.body.classList.add("editing");
  if(isSample)PROJECTS=[];

  if(!document.getElementById("mab-ebar")){
    const b=document.createElement("div");
    b.className="ebar";
    b.id="mab-ebar";
    b.innerHTML=`
      <span class="ebadge">Admin</span>
      <button id="ea" class="pri">+ Upload project</button>
      <button id="ex" class="ghost">Preview</button>
      <button id="eo" class="ghost">Sign out</button>
      <span id="ebst">${isSample?"Sample hidden — upload your first project":"Live"}</span>`;
    document.body.append(b);
    b.querySelector("#ea").onclick=()=>openProjectModal(-1);
    b.querySelector("#ex").onclick=exitAdminMode;
    b.querySelector("#eo").onclick=signOut;
  }

  draw();
  if(scrollToWork)$("#work")?.scrollIntoView({behavior:"smooth"});
}

function exitAdminMode(){
  if(!on)return;
  on=false;
  EDIT=false;
  document.body.classList.remove("editing");
  document.getElementById("mab-ebar")?.remove();
  if(!PROJECTS.length){
    location.reload();
    return;
  }
  draw();
}

async function signOut(){
  try{
    await fetch("/api/logout",{method:"POST",credentials:"same-origin"});
  }catch{}
  authenticated=false;
  on=false;
  EDIT=false;
  document.body.classList.remove("editing");
  document.getElementById("mab-ebar")?.remove();
  if(location.hash==="#login"||location.hash==="#admin"||location.hash==="#edit"){
    history.replaceState(null,"",location.pathname+location.search);
  }
  location.reload();
}

async function start(){
  if(on)return;
  if(authenticated){
    await enterAdminMode(true);
    return;
  }
  const s=await checkSession();
  if(s.authenticated){
    authenticated=true;
    await enterAdminMode(true);
  }else{
    await openLoginModal();
  }
}

async function persistProjects(){
  if(saving)return false;
  saving=true;
  say("Saving…");
  try{
    const r=await fetch("/api/projects",{
      method:"PUT",
      credentials:"same-origin",
      headers:{"content-type":"application/json"},
      body:JSON.stringify(PROJECTS)
    });
    if(r.status===401){
      authenticated=false;
      say("Session expired. Please sign in again.",true);
      exitAdminMode();
      await openLoginModal();
      return false;
    }
    if(!r.ok){
      const data=await r.json().catch(()=>({}));
      say(data.error||"Save failed.",true);
      return false;
    }
    isSample=false;
    say("Saved ✓ Live on website");
    return true;
  }catch{
    say("Save failed — check connection.",true);
    return false;
  }finally{
    saving=false;
  }
}

async function shrink(f){
  if(f.type==="image/gif")return f;
  try{
    const b=await createImageBitmap(f);
    const s=Math.min(1,1600/Math.max(b.width,b.height));
    const c=document.createElement("canvas");
    c.width=Math.round(b.width*s);
    c.height=Math.round(b.height*s);
    c.getContext("2d").drawImage(b,0,0,c.width,c.height);
    return await new Promise(r=>c.toBlob(r,"image/webp",.85))||f;
  }catch{
    return f;
  }
}

function openProjectModal(index){
  const isNew=index<0;
  const baseColor=COL[PROJECTS.length%COL.length];
  const draft=isNew
    ?{title:"",cat:"",meta:"",img:"",bg:baseColor[0],fg:baseColor[1],role:"",client:"",year:String(new Date().getFullYear()),deliverables:"",brief:"",link:""}
    :{role:"",client:"",year:"",deliverables:"",brief:"",link:"",...PROJECTS[index]};

  const m=document.createElement("div");
  m.className="em";
  const cats=[...new Set(["Logo","Branding","Illustration","Graphic",...PROJECTS.map(x=>x.cat).filter(Boolean)])];
  const roles=[...new Set(["Logo Designer","Brand Identity Designer","Illustrator","Graphic Designer","Art Director",...PROJECTS.map(x=>x.role).filter(Boolean)])];

  m.innerHTML=`
    <form class="ep ep-wide" novalidate>
      <div class="ep-top">
        <span class="ep-tag">${isNew?"Upload project":"Edit project"}</span>
        <svg class="ep-mark" aria-hidden="true"><use href="#m"/></svg>
      </div>
      <h4>${isNew?"New project":"Edit project"}</h4>
      <div class="eth-wrap">
        <label class="eth" id="eth-drop" style="background:${esc(draft.bg||"#D8F85E")};color:${esc(draft.fg||"#212127")}">
          <input type="file" id="eth-file" accept="image/jpeg,image/png,image/webp,image/gif" hidden>
        </label>
        <button type="button" class="eth-rm" id="eth-rm" title="Remove image" hidden>✕</button>
      </div>
      <div class="swatches">
        <span>Card color</span>
        ${COL.map(([bg,fg])=>`<button type="button" class="swatch${draft.bg===bg?" on":""}" data-bg="${bg}" data-fg="${fg}" style="background:${bg}" title="${bg}"></button>`).join("")}
      </div>
      <div class="ep-grid">
        <label class="ep-lbl"><span>Title</span><input data-k="title" placeholder="Project title" maxlength="80" value="${esc(draft.title)}"></label>
        <label class="ep-lbl"><span>Category</span><input data-k="cat" list="ecats" placeholder="Logo, Branding…" maxlength="40" value="${esc(draft.cat)}"></label>
      </div>
      <label class="ep-lbl"><span>Short tagline</span><input data-k="meta" placeholder="Shown under card (e.g. Logo &amp; visual system)" maxlength="100" value="${esc(draft.meta)}"></label>
      <div class="ep-grid-3">
        <label class="ep-lbl"><span>Role</span><input data-k="role" list="eroles" placeholder="e.g. Brand Designer" maxlength="100" value="${esc(draft.role)}"></label>
        <label class="ep-lbl"><span>Client</span><input data-k="client" placeholder="Client / Personal" maxlength="80" value="${esc(draft.client)}"></label>
        <label class="ep-lbl"><span>Year</span><input data-k="year" placeholder="2026" maxlength="16" value="${esc(draft.year)}"></label>
      </div>
      <label class="ep-lbl"><span>Deliverables</span><input data-k="deliverables" placeholder="e.g. Logo System, Guidelines, Packaging" maxlength="200" value="${esc(draft.deliverables)}"></label>
      <label class="ep-lbl"><span>Brief &amp; Overview</span><textarea data-k="brief" rows="4" maxlength="2000" placeholder="Explain the project brief, concept, and design approach…">${esc(draft.brief)}</textarea></label>
      <label class="ep-lbl"><span>External link (optional)</span><input data-k="link" type="url" placeholder="https://…" maxlength="300" value="${esc(draft.link)}"></label>
      <datalist id="ecats">${cats.map(c=>`<option value="${esc(c)}">`).join("")}</datalist>
      <datalist id="eroles">${roles.map(r=>`<option value="${esc(r)}">`).join("")}</datalist>
      <div class="em-err" id="ep-err" role="alert"></div>
      <div class="eb">
        <button type="button" id="ec">Cancel</button>
        <button type="submit" id="ed" class="pri">${isNew?"Publish project":"Save changes"}</button>
      </div>
    </form>`;

  document.body.append(m);

  const drop=m.querySelector("#eth-drop");
  const fileInput=m.querySelector("#eth-file");
  const rmImgBtn=m.querySelector("#eth-rm");
  const errEl=m.querySelector("#ep-err");
  const saveBtn=m.querySelector("#ed");
  let uploading=false;

  function paintDrop(){
    drop.style.background=draft.bg||"#D8F85E";
    drop.style.color=draft.fg||"#212127";
    drop.querySelectorAll("img,.eth-hint").forEach(el=>el.remove());
    if(draft.img){
      const img=document.createElement("img");
      img.src=draft.img;
      img.alt=draft.title||"Preview";
      drop.append(img);
      rmImgBtn.hidden=false;
    }else{
      const hint=document.createElement("div");
      hint.className="eth-hint";
      hint.innerHTML=uploading
        ?"<span>Uploading image…</span><small>Converting & saving</small>"
        :"<span>+ Drop or click to upload image</span><small>JPG, PNG, WebP, or GIF (max 8MB)</small>";
      drop.append(hint);
      rmImgBtn.hidden=true;
    }
  }
  paintDrop();

  async function handleFile(f){
    if(!f)return;
    if(!/^image\/(jpeg|png|webp|gif)$/.test(f.type)){
      errEl.textContent="Unsupported file type. Use JPG, PNG, WebP, or GIF.";
      return;
    }
    errEl.textContent="";
    uploading=true;
    saveBtn.disabled=true;
    say("Uploading image…");
    paintDrop();
    try{
      const blob=await shrink(f);
      const r=await fetch("/api/upload",{
        method:"POST",
        credentials:"same-origin",
        headers:{"content-type":blob.type||f.type},
        body:blob
      });
      if(r.status===401){
        authenticated=false;
        m.remove();
        exitAdminMode();
        await openLoginModal();
        return;
      }
      if(!r.ok){
        const msg=await r.text().catch(()=>"");
        errEl.textContent=msg||"Image upload failed.";
        say("Upload failed",true);
        return;
      }
      const data=await r.json();
      draft.img=data.url;
      say("Image uploaded");
    }catch{
      errEl.textContent="Upload failed — check connection.";
      say("Upload failed",true);
    }finally{
      uploading=false;
      saveBtn.disabled=false;
      paintDrop();
    }
  }

  fileInput.addEventListener("change",e=>{
    const f=e.target.files?.[0];
    if(f)handleFile(f);
  });
  drop.addEventListener("dragover",e=>{e.preventDefault();drop.classList.add("drag");});
  drop.addEventListener("dragleave",()=>drop.classList.remove("drag"));
  drop.addEventListener("drop",e=>{
    e.preventDefault();
    drop.classList.remove("drag");
    const f=e.dataTransfer?.files?.[0];
    if(f)handleFile(f);
  });
  rmImgBtn.onclick=()=>{
    draft.img="";
    fileInput.value="";
    paintDrop();
  };

  m.querySelectorAll(".swatch").forEach(sw=>{
    sw.onclick=()=>{
      draft.bg=sw.dataset.bg;
      draft.fg=sw.dataset.fg;
      m.querySelectorAll(".swatch").forEach(x=>x.classList.toggle("on",x===sw));
      paintDrop();
    };
  });

  m.addEventListener("input",e=>{
    if(e.target.dataset.k)draft[e.target.dataset.k]=e.target.value;
  });

  const close=()=>m.remove();
  m.querySelector("#ec").onclick=close;
  m.addEventListener("mousedown",e=>{if(e.target===m)close();});
  m.addEventListener("keydown",e=>{if(e.key==="Escape")close();});

  m.querySelector("form").onsubmit=async e=>{
    e.preventDefault();
    if(uploading)return;
    if(!draft.title.trim()&&!draft.img){
      errEl.textContent="Add a project title or upload an image first.";
      return;
    }
    if(draft.link&&draft.link.trim()){
      let u=draft.link.trim();
      if(!/^[a-z]+:/i.test(u))u="https://"+u;
      if(!/^https?:\/\//i.test(u)){
        errEl.textContent="External link must start with https:// or http://.";
        return;
      }
      draft.link=u;
    }else{
      draft.link="";
    }
    errEl.textContent="";
    saveBtn.disabled=true;
    saveBtn.textContent="Saving…";

    const snapshot=[...PROJECTS];
    if(isNew)PROJECTS.push(draft);
    else PROJECTS[index]=draft;

    const ok=await persistProjects();
    if(ok){
      close();
      draw();
    }else{
      PROJECTS=snapshot;
      saveBtn.disabled=false;
      saveBtn.textContent=isNew?"Publish project":"Save changes";
      errEl.textContent="Could not save project. Please try again.";
    }
  };
}

track.addEventListener("click",async e=>{
  if(!on)return;
  const c=e.target.closest(".card");
  if(!c)return;
  const i=+c.dataset.i;
  const b=e.target.closest("button");
  const a=b?b.dataset.a:"edit";
  if(a==="edit"){openProjectModal(i);return;}

  const snapshot=[...PROJECTS];
  if(a==="rm"){
    if(!confirm("Delete this project?"))return;
    PROJECTS.splice(i,1);
  }else if(a==="up"&&i>0){
    [PROJECTS[i-1],PROJECTS[i]]=[PROJECTS[i],PROJECTS[i-1]];
  }else if(a==="dn"&&i<PROJECTS.length-1){
    [PROJECTS[i+1],PROJECTS[i]]=[PROJECTS[i],PROJECTS[i+1]];
  }else{
    return;
  }
  draw();
  const ok=await persistProjects();
  if(!ok){
    PROJECTS=snapshot;
    draw();
  }
});

// Entry points: footer "Admin" link, #login / #admin / #edit, /admin path, Ctrl/Cmd+Shift+E, triple-click ©
document.getElementById("admin-link")?.addEventListener("click",e=>{e.preventDefault();start();});
addEventListener("keydown",e=>{
  if(e.shiftKey&&(e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="e"){e.preventDefault();start();}
});
const wantsLoginHash=()=>["#login","#admin","#edit"].includes(location.hash);
addEventListener("hashchange",()=>{if(wantsLoginHash())start();});

let n=0,t;
document.querySelector("footer>div:last-child>span")?.addEventListener("click",()=>{
  clearTimeout(t);
  if(++n>=3){n=0;start();}
  t=setTimeout(()=>n=0,600);
});

// On load: auto-restore active admin session silently, or open login modal if URL requested it.
(async function init(){
  if(/^\/admin\/?$/i.test(location.pathname)){
    history.replaceState(null,"","/#login");
  }
  const s=await checkSession();
  if(s.authenticated){
    authenticated=true;
    await enterAdminMode(wantsLoginHash());
    return;
  }
  if(wantsLoginHash()){
    setTimeout(start,350);
  }
})();
})();
