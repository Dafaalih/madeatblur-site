const rm=matchMedia('(prefers-reduced-motion:reduce)').matches;
const fine=matchMedia('(hover:hover) and (pointer:fine)').matches;
const ld=$("#ld");
/* hero letters + split headings */
const h1=$(".title");
h1.innerHTML=[..."madeatblur"].map((c,i)=>`<span class="l"><i style="--i:${i}">${c}</i></span>`).join("")+"<sup>®</sup>";
document.querySelectorAll("h2").forEach(h=>{let n=0;
  h.innerHTML=h.innerHTML.split("<br>").map(l=>l.trim().split(" ").map(w=>`<span class="w"><i style="--i:${n++}">${w}</i></span>`).join(" ")).join("<br>");
  io.observe(h);});
/* intro loader */
setTimeout(()=>{ld.classList.add("done");setTimeout(()=>document.body.classList.add("ready"),350);setTimeout(()=>ld.remove(),1100);},rm?0:1200);
/* cards: stagger-in as they enter the viewport */
const cio=new IntersectionObserver(es=>es.forEach(x=>{if(x.isIntersecting){x.target.classList.add("in");cio.unobserve(x.target);}}),{threshold:.12});
function observeCards(){track.querySelectorAll(".card").forEach((c,i)=>{c.style.setProperty("--i",i%4);cio.observe(c);});}
observeCards();
/* load projects uploaded by admin (falls back to the sample data above) */
const projectsReady=fetch("/api/projects",{cache:"no-store"}).then(r=>r.ok?r.json():[]).then(d=>{if(Array.isArray(d)&&d.length){PROJECTS=d;isSample=false;renderWorks();observeCards();}}).catch(()=>{});
function replay(){track.querySelectorAll(".card.in").forEach(c=>{c.style.animation="none";c.offsetWidth;c.style.animation="";});}
const vw=$("#views");
vw.innerHTML=["Masonry","Grid","List"].map(v=>`<button class="chip${v==="Grid"?" on":""}" data-v="${v.toLowerCase()}">${v}</button>`).join("");
vw.addEventListener("click",e=>{const b=e.target.closest("button");if(!b)return;vw.querySelectorAll("button").forEach(x=>x.classList.toggle("on",x===b));track.className="track "+b.dataset.v;replay();});
/* about: words light up on scroll */
const big=$(".big");
big.innerHTML=big.textContent.trim().split(/\s+/).map(w=>`<span class="wd">${w}</span>`).join(" ");
const wd=[...big.querySelectorAll(".wd")];
/* one rAF loop: progress bar, header, marquees, about */
const hd=$("header"),bar=$(".bar"),mq=[...document.querySelectorAll(".marq div,.say div")].map(el=>({el,x:0}));
let ly=0,v=0;
(function tick(){
  const y=scrollY,dy=y-ly;v+=(dy-v)*.12;ly=y;
  bar.style.transform=`scaleX(${y/Math.max(1,document.documentElement.scrollHeight-innerHeight)})`;
  if(Math.abs(dy)>2)hd.classList.toggle("hide",dy>0&&y>180);
  mq.forEach(m=>{const w=m.el.scrollWidth/2;m.x-=rm?0:.7+Math.abs(v)*.4;if(m.x<-w)m.x+=w;m.el.style.transform=`translate3d(${m.x}px,0,0)`;});
  const r=big.getBoundingClientRect(),p=Math.min(1,Math.max(0,(innerHeight*.9-r.top)/(r.height+innerHeight*.4)));
  const n=Math.round(p*wd.length*1.1);wd.forEach((e,i)=>e.classList.toggle("on",i<n));
  requestAnimationFrame(tick);
})();
if(fine&&!rm){
  /* custom cursor */
  const c=document.createElement("div");c.className="cur";document.body.append(c);document.body.classList.add("fc");
  let cx=0,cy=0,tx=0,ty=0;
  addEventListener("mousemove",e=>{tx=e.clientX;ty=e.clientY;c.style.opacity=1;});
  document.addEventListener("mouseleave",()=>c.style.opacity=0);
  (function f(){cx+=(tx-cx)*.2;cy+=(ty-cy)*.2;c.style.transform=`translate(${cx}px,${cy}px) translate(-50%,-50%)`;requestAnimationFrame(f);})();
  document.addEventListener("mouseover",e=>{const t=e.target,card=t.closest(".card"),tr=t.closest(".track");
    c.classList.toggle("big",!!t.closest("a,button,.row,.tile"));
    c.classList.toggle("lab",!!card);c.textContent=card?"View":"";});
  /* magnetic buttons */
  document.querySelectorAll(".pill,.mail a").forEach(b=>{
    b.addEventListener("mousemove",e=>{const r=b.getBoundingClientRect();b.style.transform=`translate(${(e.clientX-r.left-r.width/2)*.25}px,${(e.clientY-r.top-r.height/2)*.35}px)`;});
    b.addEventListener("mouseleave",()=>b.style.transform="");});
}
