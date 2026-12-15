const $ = s => document.querySelector(s);
const rep = (arr,n)=>Array.from({length:n},()=>arr).flat();
$("#mq").innerHTML = rep(DISCIPLINES,6).map(t=>`<span>${t}</span>`).join("");
$("#say").innerHTML = rep(["Say hi!","Let’s talk!","Say hi!","Let’s talk!"],2).map(t=>`<span>${t}</span>`).join("");

let isSample=true, workCat="All", workView="grid", workPage=0;
const esc=v=>String(v??"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const num=(v,a,b,d)=>{if(v===null||v===undefined||v==="")return d;const n=Number(v);return Number.isFinite(n)?Math.min(b,Math.max(a,n)):d;};
const imgStyle=p=>`--ix:${num(p.imgX,0,100,50)}%;--iy:${num(p.imgY,0,100,50)}%;--iz:${num(p.imgZoom,1,2.5,1)}`;
const track=$("#track"), chips=$("#chips"), wpag=$("#work-pag"), wgrid=$("#wgrid"), cgrid=$("#cgrid");
const safeUrl=v=>/^https?:\/\//i.test(String(v||"").trim())?String(v).trim():"";

function renderWebsites(){
  if(!wgrid||typeof WEBSITES==="undefined")return;
  const items=(Array.isArray(WEBSITES)?WEBSITES:[]).filter(w=>w&&safeUrl(w.url));
  const sec=$("#websites");
  if(sec)sec.hidden=!items.length;
  wgrid.innerHTML=items.map((w,i)=>{
    const href=safeUrl(w.url);
    let host="";
    try{host=new URL(href).hostname.replace(/^www\./,"");}catch{}
    const label=String(i+1).padStart(2,"0");
    return `
      <a class="wcard rv in" href="${esc(href)}" target="_blank" rel="noopener noreferrer">
        <div class="wcard-top">
          <span class="wcard-tag">${label}${w.tag?" · "+esc(w.tag):""}</span>
          <span class="wcard-go" aria-hidden="true">↗</span>
        </div>
        <h3>${esc(w.title)||"Untitled Website"}</h3>
        ${w.desc?`<p>${esc(w.desc)}</p>`:""}
        ${host?`<div class="wcard-url">${esc(host)}</div>`:""}
      </a>`;
  }).join("");
}
renderWebsites();

function renderCommissions(){
  if(!cgrid||typeof COMMISSIONS==="undefined")return;
  const items=(Array.isArray(COMMISSIONS)?COMMISSIONS:[]).filter(c=>c&&c.img);
  cgrid.hidden=!items.length;
  cgrid.innerHTML=items.map(c=>{
    const href=safeUrl(c.link);
    const meta=[c.type||"Commission",c.client,c.year].filter(Boolean).map(esc).join(" · ");
    const tag=href?"a":"div";
    const attrs=href?` href="${esc(href)}" target="_blank" rel="noopener noreferrer"`:"";
    return `
      <${tag} class="ccard rv in"${attrs}>
        <div class="cthumb"><img src="${esc(c.img)}" alt="${esc(c.title)||"Illustration commission"}" style="${imgStyle(c)}" loading="lazy" draggable="false"></div>
        <div class="ccap">
          <div class="ccap-top"><span>${esc(c.type)||"Commission"}</span>${c.year?`<span>${esc(c.year)}</span>`:""}</div>
          <h3>${esc(c.title)||"Untitled Piece"}</h3>
          ${c.note?`<p>${esc(c.note)}</p>`:(meta?`<p>${meta}</p>`:"")}
        </div>
      </${tag}>`;
  }).join("");
}
renderCommissions();

function renderWorks(){
  const cats=["All",...new Set(PROJECTS.map(p=>p.cat).filter(Boolean))];
  if(!cats.includes(workCat))workCat="All";
  chips.innerHTML = cats.map(c=>`<button class="chip${c===workCat?" on":""}" data-c="${esc(c)}">${esc(c)}</button>`).join("");

  const filtered=PROJECTS.map((p,i)=>({p,i})).filter(x=>workCat==="All"||x.p.cat===workCat);
  const limit=workView==="list"?5:8;
  const totalPages=Math.max(1,Math.ceil(filtered.length/limit));
  if(workPage>=totalPages)workPage=totalPages-1;
  const start=workPage*limit;
  const pageItems=filtered.slice(start,start+limit);

  track.style.counterReset=`n ${start}`;
  track.innerHTML = pageItems.map(({p,i})=>`
    <a class="card" href="project.html?i=${i}" data-i="${i}" data-cat="${esc(p.cat)}" draggable="false">
      <div class="thumb" style="background:${p.bg||'#F4F4F2'};color:${p.fg||'#212127'}">
        ${p.img?`<img src="${esc(p.img)}" alt="${esc(p.title)}" style="${imgStyle(p)}" loading="lazy" draggable="false">`:`<svg class="mark"><use href="#m"/></svg>`}
      </div>
      <div class="cap"><h3>${esc(p.title)||"Untitled"}</h3><p>${esc(p.meta)}</p></div>
    </a>`).join("");

  if(wpag){
    wpag.hidden=totalPages<=1;
    if(totalPages>1){
      wpag.innerHTML=`
        <span class="wpag-info">${String(workPage+1).padStart(2,"0")} / ${String(totalPages).padStart(2,"0")}</span>
        <div class="wpag-btns">
          <button type="button" data-wp="prev"${workPage===0?" disabled":""}>← Prev</button>
          <button type="button" class="pri" data-wp="next"${workPage>=totalPages-1?" disabled":""}>Next →</button>
        </div>`;
    }else{
      wpag.innerHTML="";
    }
  }
}
renderWorks();

function refreshWorkCards(scrollTop){
  renderWorks();
  if(typeof observeCards==="function")observeCards();
  if(typeof replay==="function")replay();
  if(scrollTop)$("#work")?.scrollIntoView({behavior:"smooth",block:"start"});
}
function setWorkView(v){
  workView=v;
  workPage=0;
  track.className="track "+v;
  refreshWorkCards(false);
}

chips.addEventListener("click",e=>{
  const b=e.target.closest(".chip"); if(!b) return;
  workCat=b.dataset.c;
  workPage=0;
  refreshWorkCards(false);
});
wpag?.addEventListener("click",e=>{
  const b=e.target.closest("button[data-wp]"); if(!b||b.disabled) return;
  workPage+=b.dataset.wp==="next"?1:-1;
  refreshWorkCards(true);
});

const chatBtn=$("#chat-btn"), chatOpts=$("#chat-opts");
chatBtn?.addEventListener("click",()=>{
  const open=chatOpts.hidden;
  chatOpts.hidden=!open;
  chatBtn.setAttribute("aria-expanded",String(open));
});

/* keyboard / hash shortcut to admin page */
addEventListener("keydown",e=>{if(e.shiftKey&&(e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="e"){e.preventDefault();location.href="admin/index.html";}});
if(["#login","#admin","#edit"].includes(location.hash))location.replace("admin/index.html");

/* reveal */
const io=new IntersectionObserver(es=>es.forEach(x=>{if(x.isIntersecting){x.target.classList.add("in");io.unobserve(x.target);}}),{threshold:.15});
document.querySelectorAll(".rv").forEach(el=>io.observe(el));
