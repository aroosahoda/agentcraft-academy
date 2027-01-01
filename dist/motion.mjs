// Native counterparts to staggered group entrances and cursor-lit surfaces.
// No dependency, remote assets or perpetual JS animation loop.
const app=document.querySelector("#app");
const reduced=window.matchMedia("(prefers-reduced-motion: reduce)");
let route="";
function enter(){
  const next=document.querySelector("#crumb")?.textContent;
  if(next===route||reduced.matches)return;
  route=next;
  const sections=[...app.children].filter(el=>el instanceof HTMLElement);
  sections.forEach((el,i)=>el.animate([{opacity:0,transform:"translateY(9px)"},{opacity:1,transform:"translateY(0)"}],{duration:300,delay:Math.min(i,5)*42,easing:"cubic-bezier(.22,.61,.36,1)",fill:"backwards"}));
}
new MutationObserver(enter).observe(app,{childList:true});
enter();
app.addEventListener("pointermove",event=>{
  if(reduced.matches||event.pointerType==="touch")return;
  const card=event.target.closest(".quest-card,.tier-card");if(!card)return;
  const bounds=card.getBoundingClientRect();
  card.style.setProperty("--mx",event.clientX-bounds.left+"px");
  card.style.setProperty("--my",event.clientY-bounds.top+"px");
},{passive:true});
