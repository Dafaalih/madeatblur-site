const $ = s => document.querySelector(s);
const rep = (arr,n)=>Array.from({length:n},()=>arr).flat();
$("#mq").innerHTML = rep(DISCIPLINES,6).map(t=>`<span>${t}</span>`).join("");
$("#say").innerHTML = rep(["Say hi!","Let’s talk!","Say hi!","Let’s talk!"],2).map(t=>`<span>${t}</span>`).join("");

let EDIT=false, isSample=true;
const esc=v=>String(v??"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const safeHref=v=>/^https?:\/\//i.test(String(v||"").trim())?String(v).trim():"";
const track=$("#track"), chips=$("#chips");
function renderWorks(){
track.innerHTML = PROJECTS.map((p,i)=>`
  <a class="card" href="#" data-i="${i}" data-cat="${esc(p.cat)}" draggable="false">
    <div class="thumb" style="background:${p.bg||'#F4F4F2'};color:${p.fg||'#212127'}">
      ${EDIT?`<div class="ec"><button data-a="up" title="Move earlier">↑</button><button data-a="dn" title="Move later">↓</button><button data-a="rm" title="Delete">✕</button></div>`:""}
      ${p.img?`<img src="${esc(p.img)}" alt="${esc(p.title)}" loading="lazy" draggable="false">`:`<svg class="mark"><use href="#m"/></svg>`}
    </div>
    <div class="cap"><h3>${esc(p.title)||"Untitled"}</h3><p>${esc(p.meta)}</p></div>
  </a>`).join("");
const cats=["All",...new Set(PROJECTS.map(p=>p.cat).filter(Boolean))];
chips.innerHTML = cats.map((c,i)=>`<button class="chip${i?"":" on"}" data-c="${esc(c)}">${esc(c)}</button>`).join("");
}
renderWorks();
chips.addEventListener("click",e=>{
  const b=e.target.closest(".chip"); if(!b) return;
  chips.querySelectorAll(".chip").forEach(x=>x.classList.toggle("on",x===b));
  track.querySelectorAll(".card").forEach(c=>c.classList.toggle("hide",b.dataset.c!=="All"&&c.dataset.cat!==b.dataset.c));
  replay();
});

function openProjectDetail(idx){
  if(idx<0||idx>=PROJECTS.length)return;
  const visible=[...track.querySelectorAll(".card:not(.hide)")].map(c=>+c.dataset.i);
  const order=visible.length?visible:PROJECTS.map((_,i)=>i);
  let pos=order.indexOf(idx);
  if(pos<0){order.unshift(idx);pos=0;}

  document.getElementById("pm-modal")?.remove();
  document.body.classList.add("modal-open");

  const modal=document.createElement("div");
  modal.className="pm";
  modal.id="pm-modal";
  modal.setAttribute("role","dialog");
  modal.setAttribute("aria-modal","true");
  document.body.append(modal);

  function renderModal(){
    const p=PROJECTS[order[pos]];
    if(!p)return close();
    const specs=[];
    if(p.role)specs.push(`<div class="pm-spec"><span>Role</span><strong>${esc(p.role)}</strong></div>`);
    if(p.client)specs.push(`<div class="pm-spec"><span>Client</span><strong>${esc(p.client)}</strong></div>`);
    if(p.deliverables)specs.push(`<div class="pm-spec${specs.length%2===0?" full":""}"><span>Deliverables</span><strong>${esc(p.deliverables)}</strong></div>`);
    const ext=safeHref(p.link);
    const briefText=p.brief||p.meta||"";
    const hasMany=order.length>1;

    modal.innerHTML=`
      <div class="pm-box">
        <div class="pm-media" style="background:${esc(p.bg||"#F4F4F2")};color:${esc(p.fg||"#212127")}">
          ${p.img?`<img src="${esc(p.img)}" alt="${esc(p.title||"Project image")}">`:`<svg class="mark"><use href="#m"/></svg>`}
        </div>
        <div class="pm-body">
          <div class="pm-top">
            <div class="pm-meta-top">
              ${p.cat?`<span class="pm-cat">${esc(p.cat)}</span>`:""}
              ${p.year?`<span class="pm-year">${esc(p.year)}</span>`:""}
            </div>
            <button type="button" class="pm-close" id="pm-close" aria-label="Close">✕</button>
          </div>
          <h3 class="pm-title">${esc(p.title)||"Untitled"}</h3>
          ${p.meta?`<p class="pm-sub">${esc(p.meta)}</p>`:""}
          ${specs.length?`<div class="pm-specs">${specs.join("")}</div>`:""}
          ${briefText?`<div class="pm-brief"><span>Brief &amp; Overview</span><p>${esc(briefText)}</p></div>`:""}
          <div class="pm-foot">
            <div class="pm-nav">
              <button type="button" id="pm-prev"${hasMany?"":" disabled"}>← Prev</button>
              <button type="button" id="pm-next"${hasMany?"":" disabled"}>Next →</button>
            </div>
            ${ext?`<a class="pm-ext" href="${esc(ext)}" target="_blank" rel="noopener noreferrer">View project ↗</a>`:""}
          </div>
        </div>
      </div>`;

    modal.querySelector("#pm-close").onclick=close;
    modal.querySelector("#pm-prev").onclick=()=>{if(hasMany){pos=(pos-1+order.length)%order.length;renderModal();}};
    modal.querySelector("#pm-next").onclick=()=>{if(hasMany){pos=(pos+1)%order.length;renderModal();}};
  }

  function onKey(e){
    if(e.key==="Escape")close();
    else if(e.key==="ArrowLeft"&&order.length>1){pos=(pos-1+order.length)%order.length;renderModal();}
    else if(e.key==="ArrowRight"&&order.length>1){pos=(pos+1)%order.length;renderModal();}
  }

  function close(){
    removeEventListener("keydown",onKey);
    modal.remove();
    document.body.classList.remove("modal-open");
  }

  modal.addEventListener("mousedown",e=>{if(e.target===modal)close();});
  addEventListener("keydown",onKey);
  renderModal();
}

track.addEventListener("click",e=>{
  const card=e.target.closest(".card");
  if(!card)return;
  e.preventDefault();
  if(EDIT)return;
  openProjectDetail(+card.dataset.i);
});

/* reveal */
const io=new IntersectionObserver(es=>es.forEach(x=>{if(x.isIntersecting){x.target.classList.add("in");io.unobserve(x.target);}}),{threshold:.15});
document.querySelectorAll(".rv").forEach(el=>io.observe(el));
