/* Reading light cues. Text, audio and translations do not depend on these layers. */
(() => {
 'use strict';
 const book=document.getElementById('recit');
 const area=document.getElementById('reading-area');
 if(!book||!area)return;
 const cues=[...book.querySelectorAll('[data-scenelight]')];
 if(!cues.length)return;
 const root=document.documentElement;
 const edges=document.createElement('div');
 edges.className='prologue-edges';
 edges.setAttribute('aria-hidden','true');
 for(const phase of new Set(['opening',...cues.map(el=>el.dataset.scenelight)])){
  const led=document.createElement('i');led.className='prologue-edge prologue-edge--'+phase;
  edges.append(led);
 }
 document.body.append(edges);
 root.classList.add('prologue-vivant');
 let start=0,end=0,marks=[],point=0,dirty=true,pending=false,active=null;
 function update(){
  pending=false;
  // The locale switch restores the current paragraph before we pick its color.
  if(root.hasAttribute('data-obsidia-localizing'))return;
  const y=window.scrollY;
  if(dirty){
   const {top,bottom}=book.getBoundingClientRect();
   start=y+top;end=y+bottom;
   point=Math.round(root.clientHeight*.57);
   marks=cues.map(cue=>y+cue.getBoundingClientRect().top);
   dirty=false;
  }
  const line=y+point;
  const inside=!area.hidden && start<line && line<end;
  let index=-1;
  if(inside) for(let i=marks.length-1;i>=0;i--)if(marks[i]<=line){index=i;break;}
  const hit=inside?cues[index]:null;
  const phase=inside?(hit?.dataset.scenelight||'opening'):'';
  if(root.dataset.prologueLight!==phase)root.dataset.prologueLight=phase;
  if(active!==hit){
   active?.classList.remove('scenelight-reached');
   hit?.classList.add('scenelight-reached');
   active=hit;
  }
 }
 function schedule(){
  if(!pending){pending=true;requestAnimationFrame(update);}
 }
 function invalidate(){dirty=true;schedule();}
 // The scroll event reads no element geometry; remeasure only when layout changes.
 window.addEventListener('scroll',schedule,{passive:true});
 window.addEventListener('resize',invalidate,{passive:true});
 window.addEventListener('pageshow',invalidate);
 document.fonts?.ready.then(invalidate);
 if('MutationObserver' in window){
  const attributes=new MutationObserver(invalidate);
  attributes.observe(root,{attributes:true,attributeFilter:['data-obsidia-localizing','lang','style']});
  attributes.observe(area,{attributes:true,attributeFilter:['hidden']});
 }
 if('ResizeObserver' in window){
  const layout=new ResizeObserver(invalidate);
  for(const node of [document.body,book,...book.querySelectorAll('article[data-chapter]')])layout.observe(node);
 }
 invalidate();
})();
