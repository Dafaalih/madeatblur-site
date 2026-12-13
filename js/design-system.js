document.querySelectorAll(".sw button").forEach(b=>b.addEventListener("click",()=>{
  navigator.clipboard&&navigator.clipboard.writeText(b.dataset.c);
  const s=b.querySelector("small"),o=s.textContent;s.textContent="Copied ✓";setTimeout(()=>s.textContent=o,1100);}));
document.getElementById("cpb").addEventListener("click",e=>{navigator.clipboard&&navigator.clipboard.writeText(document.getElementById("tk").textContent);e.target.textContent="Copied ✓";setTimeout(()=>e.target.textContent="Copy",1100);});
document.getElementById("demoLst").addEventListener("click",e=>{const b=e.target.closest("button");if(!b)return;e.currentTarget.querySelectorAll("button").forEach(x=>x.classList.toggle("on",x===b));});
