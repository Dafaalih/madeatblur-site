const $ = s => document.querySelector(s);
const rep = (arr,n)=>Array.from({length:n},()=>arr).flat();
$("#mq").innerHTML = rep(DISCIPLINES,6).map(t=>`<span>${t}</span>`).join("");
$("#say").innerHTML = rep(["Say hi!","Let’s talk!","Say hi!","Let’s talk!"],2).map(t=>`<span>${t}</span>`).join("");

let EDIT=false, isSample=true;
const esc=v=>String(v??"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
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
track.addEventListener("click",e=>{if(e.target.closest("a"))e.preventDefault();});
/* reveal */
const io=new IntersectionObserver(es=>es.forEach(x=>{if(x.isIntersecting){x.target.classList.add("in");io.unobserve(x.target);}}),{threshold:.15});
document.querySelectorAll(".rv").forEach(el=>io.observe(el));
