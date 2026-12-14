const $ = s => document.querySelector(s);
const rep = (arr,n)=>Array.from({length:n},()=>arr).flat();
$("#mq").innerHTML = rep(DISCIPLINES,6).map(t=>`<span>${t}</span>`).join("");
$("#say").innerHTML = rep(["Say hi!","Let’s talk!","Say hi!","Let’s talk!"],2).map(t=>`<span>${t}</span>`).join("");

let isSample=true;
const esc=v=>String(v??"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const num=(v,a,b,d)=>{if(v===null||v===undefined||v==="")return d;const n=Number(v);return Number.isFinite(n)?Math.min(b,Math.max(a,n)):d;};
const imgStyle=p=>`--ix:${num(p.imgX,0,100,50)}%;--iy:${num(p.imgY,0,100,50)}%;--iz:${num(p.imgZoom,1,2.5,1)}`;
const track=$("#track"), chips=$("#chips");
function renderWorks(){
track.innerHTML = PROJECTS.map((p,i)=>`
  <a class="card" href="project.html?i=${i}" data-i="${i}" data-cat="${esc(p.cat)}" draggable="false">
    <div class="thumb" style="background:${p.bg||'#F4F4F2'};color:${p.fg||'#212127'}">
      ${p.img?`<img src="${esc(p.img)}" alt="${esc(p.title)}" style="${imgStyle(p)}" loading="lazy" draggable="false">`:`<svg class="mark"><use href="#m"/></svg>`}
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

/* keyboard / hash shortcut to admin page */
addEventListener("keydown",e=>{if(e.shiftKey&&(e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="e"){e.preventDefault();location.href="admin/index.html";}});
if(["#login","#admin","#edit"].includes(location.hash))location.replace("admin/index.html");

/* reveal */
const io=new IntersectionObserver(es=>es.forEach(x=>{if(x.isIntersecting){x.target.classList.add("in");io.unobserve(x.target);}}),{threshold:.15});
document.querySelectorAll(".rv").forEach(el=>io.observe(el));
