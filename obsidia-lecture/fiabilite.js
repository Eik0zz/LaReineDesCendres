/* Reader presentation resilience: local assets only, respects OS preference unless explicitly overridden. */
(() => {
 'use strict';
 const root=document.documentElement, query=matchMedia('(prefers-reduced-motion: reduce)');
 const params=new URLSearchParams(location.search), key='obsidia.reader.motion';
 let mode='auto';
 try{mode=localStorage.getItem(key)||'auto'}catch{}
 if(!['auto','on','off'].includes(mode))mode='auto';
 const requested=params.get('animations');if(['on','off','auto'].includes(requested))mode=requested;
 const effective=()=>mode==='on'||(mode==='auto'&&!query.matches);
 const art=document.querySelector('.now-art');
 const controls=[];
 for(const row of document.querySelectorAll('.text-controls')){
   const b=document.createElement('button');b.type='button';b.className='motion-choice';b.dataset.motionChoice='';
   row.insertAdjacentElement('afterend',b);controls.push(b);
   b.addEventListener('click',()=>{mode=effective()?'off':'on';try{localStorage.setItem(key,mode)}catch{};apply()});
 }
 function labels(){const en=root.lang==='en';for(const b of controls){b.textContent=en?'Animations '+(effective()?'ON':'OFF'):'Animations '+(effective()?'ON':'OFF');b.setAttribute('aria-pressed',String(effective()));b.title=en?'Enable or disable decorative animations':'Activer ou désactiver les animations décoratives';}}
 function apply(){
   root.dataset.obsidiaMotion=effective()?'on':'off';root.dataset.obsidiaMotionChoice=mode;
   if(art){const reduced=art.querySelector('source[data-motion-static]');if(reduced)reduced.media=effective()?'not all':'all';}
   const logo=document.querySelector('.cover-emblem');
   if(logo&&mode!=='auto'&&!params.has('logo')&&!params.has('ambiance')){
     const poster=logo.dataset.logoSrc;
     const next=effective()?poster.replace('embleme-elora-poster.webp?v=29','embleme-elora-derive.webp?v=50'):poster;
     if(logo.getAttribute('src')!==next)logo.src=next;
   }
   labels();
 }
 const retry=new WeakMap();
 function imageFailed(img){
   if(!(img instanceof HTMLImageElement)||!img.getAttribute('src')||img.closest('#image-modal'))return;
   const tries=retry.get(img)||0;if(tries>=2)return;retry.set(img,tries+1);
   const picture=img.closest('picture');
   if(img.dataset.portraitFallback){img.src=tries===0?img.dataset.portraitFallback+'?v=50':img.dataset.portraitFallback+'?v=50-r';return;}
   if(img.closest('.now-art')){
     for(const source of picture?.querySelectorAll('source')||[])source.media='not all';
     img.src=effective()&&tries===0?img.dataset.animationFallback:img.dataset.staticFallback;return;
   }
   if(tries===0){const url=new URL(img.currentSrc||img.src,location.href);if(url.origin!==location.origin)return;url.searchParams.set('retry','50');for(const s of picture?.querySelectorAll('source')||[])s.media='not all';img.src=url.href;}
 }
 document.addEventListener('error',e=>imageFailed(e.target),true);
 for(const img of document.querySelectorAll('img[src]'))if(img.complete&&!img.naturalWidth)imageFailed(img);
 if(query.addEventListener)query.addEventListener('change',apply);else query.addListener?.(apply);
 new MutationObserver(labels).observe(root,{attributes:true,attributeFilter:['lang']});
 apply();
})();
