'use strict';
const q=(sel,r=document)=>r.querySelector(sel);
const all=(sel,r=document)=>[...r.querySelectorAll(sel)];
const sound=q('#sound'), now=q('#now'), volume=q('.volume input'), nowPlay=q('.now-play'), nowSeek=q('.now-seek');
const header=q('.header'), book=q('#recit'), progress=q('.progress i'), musicProgress=q('.now-progress');
const dockBreakpoint=matchMedia('(min-width:1050px)');
function placeDock(){
 const mount=q(dockBreakpoint.matches?'#desktop-audio':'#mobile-audio');
 if(now.parentElement!==mount){const focused=now.contains(document.activeElement)?document.activeElement:null;mount.append(now);focused?.focus({preventScroll:true});}
}
if(dockBreakpoint.addEventListener)dockBreakpoint.addEventListener('change',placeDock);
else dockBreakpoint.addListener?.(placeDock);
placeDock();
const cues=all('.cue'), paragraphs=all('[data-original]');
const stored=(k)=>{try{return localStorage.getItem('obsidia.reader.'+k);}catch{return null;}};
const save=(k,v)=>{try{localStorage.setItem('obsidia.reader.'+k,String(v));}catch{}};
const localPlayback=()=>window.OBSIDIA_LOCALE?.playback()||{pause:'Mettre en pause',play:'Lire',resume:'Reprendre la musique',error:'INDISPONIBLE',playing:'EN COURS',paused:'EN PAUSE'};
const format=(time)=>{if(!Number.isFinite(time)||time<0)return '0:00';const s=Math.floor(time);return Math.floor(s/60)+':'+String(s%60).padStart(2,'0');};
let current=null,playVersion=0,mode='paused',raf=0,bookmarkTimer=0,lastPoint=stored('point-partie-2');
let geometryDirty=true,bookTop=0,bookHeight=0,stops=[],headerPadding=0,lastRatio=-1;
let lastScrollY=scrollY,followMusic=false,startingScroll=false,localizing=false;
let size=Number(stored('font'))||0;
function font(){
 document.documentElement.style.setProperty('--reader-size',(14/12+size*.095).toFixed(5)+'rem');
 for(const b of all('[data-size]'))b.disabled=size+(+b.dataset.size)>3||size+(+b.dataset.size)<-1;
}
for(const b of all('[data-size]'))b.addEventListener('click',()=>{size=Math.min(3,Math.max(-1,size+(+b.dataset.size)));font();save('font',size);});
font();
const vol=stored('volume');volume.value=vol===null?'45':String(Math.max(0,Math.min(100,Number(vol)||0)));
const syncMusicVolume=()=>{sound.volume=Number(volume.value)/100;};
syncMusicVolume();
volume.addEventListener('input',()=>{syncMusicVolume();save('volume',volume.value);});
const updateVolumeTitle=()=>{volume.title=document.documentElement.lang==='en'?'Volume: '+volume.value+'%':'Volume : '+volume.value+' %';};
volume.addEventListener('change',updateVolumeTitle);
function icon(target,type){target.replaceChildren(q('#'+type+'-icon').content.cloneNode(true));}
function state(el,playing){
 const p=q('.player-play',el);
 el.dataset.state=playing?'playing':'paused';
 icon(p,playing?'pause':'play');p.setAttribute('aria-label',(playing?localPlayback().pause:localPlayback().play)+' '+el.dataset.song);
 p.setAttribute('aria-pressed',String(playing));
}
function resetSlider(el){
 if(!el)return;
 const s=q('[data-seek]',el);s.disabled=true;s.value=0;q('[data-time]',el).textContent='0:00';
}
function resetNowSeek(){
 nowSeek.disabled=true;nowSeek.max='0';nowSeek.value='0';nowSeek.removeAttribute('aria-valuetext');
 musicProgress.style.transform='scaleX(0)';
}
function sync(){
 const el=current;if(!el)return;
 const duration=sound.duration, known=!sound.error&&Number.isFinite(duration)&&duration>0;
 const r=q('[data-seek]',el), t=q('[data-time]',el);
 if(known){
  r.max=String(duration);r.disabled=false;
  if(document.activeElement!==r||!r.matches(':active'))r.value=String(sound.currentTime);
  const caption=format(sound.currentTime)+' / '+format(duration);
  if(t.textContent!==caption)t.textContent=caption;
  if(nowSeek.max!==String(duration))nowSeek.max=String(duration);
  nowSeek.disabled=false;
  if(!nowSeek.matches(':active'))nowSeek.value=String(sound.currentTime);
  if(nowSeek.getAttribute('aria-valuetext')!==caption)nowSeek.setAttribute('aria-valuetext',caption);
 }else{resetSlider(el);resetNowSeek();}
 const fill='scaleX('+(known?sound.currentTime/duration:0)+')';
 if(musicProgress.style.transform!==fill)musicProgress.style.transform=fill;
 if(known){const spoken=format(Number(r.value));if(r.getAttribute('aria-valuetext')!==spoken)r.setAttribute('aria-valuetext',spoken);}
}
function status(){
 if(!current)return;
 const playing=!sound.paused&&mode!=='error';
 state(current,playing);
 icon(nowPlay,playing?'pause':'play');
 const copy=localPlayback();
 nowPlay.setAttribute('aria-label',playing?copy.pause:copy.resume);
 nowSeek.setAttribute('aria-label',(document.documentElement.lang==='en'?'Position in ':'Position dans ')+current.dataset.song);
 q('.now-name span').textContent=mode==='error'?copy.error:playing?copy.playing:copy.paused;
}
async function toggle(el,automatic=false){
 if(!el)return;
 if(automatic&&el===current&&!sound.paused)return;
 if(!automatic){
  // Both Play/Pause controls use this path. Scrolling cannot override a deliberate pause.
  lastScrollY=scrollY;
  if(el===current&&!sound.paused){
   followMusic=false;
   ++playVersion;sound.pause();mode='paused';status();return;
  }
  followMusic=true;
 }
 if(el!==current){
  ++playVersion;
  if(current){state(current,false);resetSlider(current);q('[data-error]',current).hidden=true;}
  resetNowSeek();sound.pause();current=el;sound.src=el.dataset.src;
  q('.now-name strong').textContent=el.dataset.song;
  q('.now-name a').setAttribute('href','#'+el.id);
   if(now.hidden){now.hidden=false;invalidateGeometry();}
  sound.loop=q('[data-loop]',el).getAttribute('aria-pressed')==='true';
  resetSlider(el);sync();
 }
 q('[data-error]',el).hidden=true;mode='starting';
 if(sound.error)sound.load();
 const nonce=++playVersion;
 try{
  await sound.play();
  if(nonce===playVersion&&el===current){mode='playing';status();}
 }catch(err){
  if(nonce===playVersion&&el===current&&err?.name!=='AbortError'){
   mode='error';q('[data-error]',el).hidden=false;status();
  }
 }
}
for(const el of cues){
 const p=q('.player-play',el);p.role='button';p.setAttribute('aria-pressed','false');
 p.addEventListener('click',ev=>{ev.preventDefault();void toggle(el);});
 p.addEventListener('keydown',ev=>{if(ev.code==='Space'){ev.preventDefault();void toggle(el);}});
 q('[data-loop]',el).addEventListener('click',ev=>{
  const b=ev.currentTarget, on=b.getAttribute('aria-pressed')!=='true';
  b.setAttribute('aria-pressed',String(on));if(current===el)sound.loop=on;
 });
 q('[data-seek]',el).addEventListener('input',ev=>{
  if(current!==el||!Number.isFinite(sound.duration))return;
  sound.currentTime=Number(ev.currentTarget.value);sync();
 });
}
nowSeek.addEventListener('input',()=>{
 if(!current||nowSeek.disabled||!Number.isFinite(sound.duration))return;
 sound.currentTime=Math.max(0,Math.min(sound.duration,Number(nowSeek.value)));
 sync();
});
for(const event of ['timeupdate','durationchange','loadedmetadata','seeked','error'])sound.addEventListener(event,sync);
sound.addEventListener('error',()=>{if(current&&sound.error){mode='error';q('[data-error]',current).hidden=false;status();}});
for(const event of ['playing','pause','ended'])sound.addEventListener(event,()=>{if(current&&mode!=='error'){mode=sound.paused?'paused':'playing';status();}});
sound.addEventListener('error',()=>{if(current&&sound.getAttribute('src')){mode='error';q('[data-error]',current).hidden=false;status();}});
nowPlay.addEventListener('click',()=>void toggle(current));
q('.now-stop').addEventListener('click',()=>{
 if(!current)return;
 followMusic=false;lastScrollY=scrollY;
 ++playVersion;sound.pause();const was=current;current=null;
 sound.removeAttribute('src');sound.load();resetNowSeek();
 state(was,false);resetSlider(was);q('[data-error]',was).hidden=true;now.hidden=true;invalidateGeometry();
 const origin=q('.player-play',was), box=origin.getBoundingClientRect();
 (box.top>115&&box.bottom<innerHeight?origin:q('.wordmark')).focus({preventScroll:true});
});
const modal=q('#image-modal');
let lastImage;
for(const a of all('.view-art')){
 a.addEventListener('click',ev=>{
  if(typeof modal.showModal!=='function'||ev.metaKey||ev.ctrlKey||ev.shiftKey)return;
  ev.preventDefault();lastImage=a;
  const img=q('img',modal);img.alt=q('img',a).alt;img.src=a.getAttribute('href');modal.showModal();
 });
}
q('.close-image').addEventListener('click',()=>modal.close());
modal.addEventListener('click',e=>{if(e.target===modal)modal.close();});
modal.addEventListener('close',()=>lastImage?.focus({preventScroll:true}));
for(const [i,p] of paragraphs.entries())p.id='paragraphe-'+(i+1);
function queueUpdate(){if(!raf)raf=requestAnimationFrame(update);}
function invalidateGeometry(){geometryDirty=true;queueUpdate();}
function measureGeometry(y){
 const h=header.getBoundingClientRect().height;
 const b=book.getBoundingClientRect();
 bookTop=b.top+y;bookHeight=b.height;
 stops=cues.map(cue=>cue.getBoundingClientRect().bottom+y-h-14);
 geometryDirty=false;
 const padding=Math.ceil(h+18);
 if(padding!==headerPadding){
  headerPadding=padding;
  document.documentElement.style.setProperty('--reading-header',padding+'px');
 }
}
// A deliberate start reveals the book and starts its first soundtrack in the same gesture.
const readingArea=q('#reading-area'), readingEnd=q('#reading-end'), startReading=q('#start-reading');
function revealReading(){
 readingArea.hidden=false;readingEnd.hidden=false;startReading.setAttribute('aria-expanded','true');invalidateGeometry();
}
function moveToReading(target){
 const focus=target.querySelector('h2')||target;
 if(!focus.matches('a,button,input,[tabindex]'))focus.setAttribute('tabindex','-1');
 focus.focus({preventScroll:true});
 target.scrollIntoView({block:'start',behavior:'instant'});
}
// If several readers pass in one frame, pick the last one reached in that direction.
function lastCrossedReader(stops,from,to){
 if(from===to)return -1;
 if(to>from){for(let i=stops.length-1;i>=0;i--)if(from<stops[i]&&stops[i]<=to)return i;return -1;}
 return stops.findIndex(stop=>to<stop&&stop<=from);
}
function advanceSoundtrack(y){
 const previous=lastScrollY;
 lastScrollY=y;
 if(!followMusic||startingScroll||localizing||y===previous)return;
 const index=lastCrossedReader(stops,previous,y);
 if(index>=0)void toggle(cues[index],true);
}
readingArea.hidden=true;readingEnd.hidden=true;startReading.hidden=false;
function openPartieDeux(){
 const target=q('#les-eclats-de-lumiere');
 revealReading();
 if(location.hash!=='#les-eclats-de-lumiere')history.pushState(null,'','#les-eclats-de-lumiere');
 followMusic=true;startingScroll=true;
 void toggle(cues[0],true);
 requestAnimationFrame(()=>{
   if(geometryDirty)measureGeometry(scrollY);
  moveToReading(target);
  // A deliberate jump to the opening must not select an intermediate reader.
  lastScrollY=scrollY;startingScroll=false;
 });
}
startReading.addEventListener('click',openPartieDeux);
q('#sommaire a[href="#les-eclats-de-lumiere"]').addEventListener('click',event=>{
 if(event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
 event.preventDefault();openPartieDeux();
});
if(typeof ResizeObserver==='function'){
 const geometryObserver=new ResizeObserver(invalidateGeometry);
 geometryObserver.observe(book);
 geometryObserver.observe(header);
}else{
 for(const img of all('img',book))if(!img.complete)img.addEventListener('load',invalidateGeometry,{once:true});
}
document.fonts?.ready.then(invalidateGeometry);
function restoreReadingLink(){
 if(!readingArea.hidden)return;
 let id;
 try{id=decodeURIComponent(location.hash.slice(1));}catch{return;}
 const target=id&&document.getElementById(id);
 if(!target||(!readingArea.contains(target)&&!readingEnd.contains(target)))return;
 revealReading();
 requestAnimationFrame(()=>{
  measureGeometry(scrollY);
  moveToReading(target);
  lastScrollY=scrollY;
 });
}
restoreReadingLink();
addEventListener('hashchange',restoreReadingLink);
let viewportWidth=innerWidth;
addEventListener('resize',()=>{
 if(viewportWidth!==innerWidth){viewportWidth=innerWidth;lastRatio=-1;invalidateGeometry();}
 else queueUpdate(); // Android's address bar can change the height during a swipe.
},{passive:true});
function update(){
 raf=0;
 const y=scrollY,h=innerHeight;
 if(geometryDirty)measureGeometry(y);
 if(readingArea.hidden)return;
 const ratio=bookHeight>h?Math.max(0,Math.min(1,(y-bookTop)/(bookHeight-h*.63))):0;
 const step=Math.round(ratio*innerWidth);
 if(step!==lastRatio){progress.style.transform='scaleX('+ratio+')';lastRatio=step;}
 advanceSoundtrack(y);
}
function saveReadingPoint(){
 bookmarkTimer=0;
 if(readingArea.hidden)return;
 const h=innerHeight;
 const bookBox=book.getBoundingClientRect();
 if(bookBox.top>=h*.27||bookBox.bottom<=h*.25)return;
 // Search only once scrolling settles, without measuring every paragraph.
 let l=0,r=paragraphs.length;
 while(l<r){const m=(l+r)>>1;if(paragraphs[m].getBoundingClientRect().top<h*.30)l=m+1;else r=m;}
 const point=paragraphs[Math.max(0,l-1)]?.id;
 if(point&&point!==lastPoint){save('point-partie-2',point);lastPoint=point;}
}
addEventListener('scroll',()=>{
 if(readingArea.hidden)return;
 queueUpdate();
 clearTimeout(bookmarkTimer);
 bookmarkTimer=setTimeout(saveReadingPoint,180);
},{passive:true});
addEventListener('pagehide',()=>{
 if(bookmarkTimer){clearTimeout(bookmarkTimer);saveReadingPoint();}
});
queueUpdate();
// A language reflow is not a user scrolling past a music cue.
let localeTransition = 0;
window.OBSIDIA_LOCALE?.start({
 beforeChange(){localizing=true;},
 afterChange(){
  invalidateGeometry();
  lastScrollY=scrollY;
  if(volume.title)updateVolumeTitle();
  if(current)status();
  const transition=++localeTransition;
  requestAnimationFrame(()=>{
   if(transition!==localeTransition)return;
   lastScrollY=scrollY;
   localizing=false;
   queueUpdate();
  });
 }
});
