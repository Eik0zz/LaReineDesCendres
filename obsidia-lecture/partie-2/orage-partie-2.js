/* Scenic lightning, active only while a desktop illustration is visible. */
(() => {
 'use strict';
 const root=document.documentElement;
 const scenery=document.querySelectorAll('.guardian-slot');
 const prologue=document.getElementById('les-eclats-de-lumiere');
 if(scenery.length!==2 || !prologue || !('IntersectionObserver' in window))return;
 const allowed=matchMedia('(min-width:1280px) and (min-height:640px) and (hover:hover) and (pointer:fine)');
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const motion=()=>root.dataset.obsidiaMotion?root.dataset.obsidiaMotion==='on':!reduced.matches;
 const pulseClass='prologue-orage-pass';
 const visible=new Set();
 let mounts=[], started=false, next=0, cleanup=0;
 function canPlay(){
  if(!allowed.matches || !motion() || document.hidden || !visible.size)return false;
  const phase=root.dataset.prologueLight;
  if(phase==='opening')return false;
  // Keep the first strike for the darkening; direct chapter links can still play.
  return Boolean(phase) || prologue.getBoundingClientRect().bottom<=root.clientHeight*.57;
 }
 function stop(){
  clearTimeout(next);clearTimeout(cleanup);
  next=0;cleanup=0;
  root.classList.remove(pulseClass);
 }
 function burst(){
  next=0;
  if(!canPlay()){stop();return;}
  started=true;
  root.classList.add(pulseClass);
  cleanup=setTimeout(()=>{root.classList.remove(pulseClass);cleanup=0;},3550);
  // Start-to-start gaps; two localized flashes, then several quiet seconds.
  next=setTimeout(burst,13000+Math.round(Math.random()*8000));
 }
 function reconcile(){
  if(!canPlay()){stop();return;}
  if(next)return;
  if(started)next=setTimeout(burst,4600);
  else if(root.dataset.prologueLight==='silence')burst();
  else next=setTimeout(burst,1700);
 }
 const inView=new IntersectionObserver(entries=>{
  for(const entry of entries){
   if(entry.intersectionRatio>=.24)visible.add(entry.target);
   else visible.delete(entry.target);
  }
  reconcile();
 },{threshold:.24});
 function sync(){
  if(!allowed.matches||!motion()){
   stop();
   inView.disconnect();visible.clear();
   root.classList.remove('prologue-orage-mounted');
   mounts.forEach(x=>x.remove());mounts=[];
   return;
  }
  if(mounts.length)return;
  mounts=[...scenery].map(slot=>{
   const layer=document.createElement('span');
   layer.className='guardian-storm';
   layer.setAttribute('aria-hidden','true');
   for(const kind of ['light','bolt']){
    const detail=document.createElement('i');
    detail.className='guardian-storm__'+kind;layer.append(detail);
   }
   slot.append(layer);
   return layer;
  });
  root.classList.add('prologue-orage-mounted');
  mounts.forEach(el=>inView.observe(el));
 }
 const cues=new MutationObserver(records=>{if(records.some(r=>r.attributeName==='data-obsidia-motion'))sync();reconcile();});
 cues.observe(root,{attributes:true,attributeFilter:['data-prologue-light','data-obsidia-motion']});
 document.addEventListener('visibilitychange',reconcile);
 window.addEventListener('pagehide',stop);
 window.addEventListener('pageshow',reconcile);
 allowed.addEventListener?.('change',sync);
 reduced.addEventListener?.('change',sync);
 sync();
})();
