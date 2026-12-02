import { enableSurf } from './sound.js';
import { observeProjection } from './observation.js';

document.documentElement.classList.add('has-script');
const qs = selector => document.querySelector(selector);
const all = selector => Array.from(document.querySelectorAll(selector));
const clamp = (value,min=0,max=1) => Math.max(min,Math.min(max,value));
const clock = value => String(Math.floor(value/60)).padStart(2,'0')+':'+String(Math.floor(value%60)).padStart(2,'0');
function setText(node,value){if(node.textContent!==value)node.textContent=value;}

const contents=qs('#chapters');
const filmEdition=qs('#film-edition'), fullFilm=qs('#full-film');
for(const a of all('a[href="#film-edition"]'))a.addEventListener('click',event=>{
  if(event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
  filmEdition.open=true;fullFilm.play().catch(()=>{});
});
filmEdition.addEventListener('toggle',()=>{
  if(!filmEdition.open)fullFilm.pause();
  layoutDirty=true;schedule();
});
if('IntersectionObserver' in window){
  new IntersectionObserver(([entry])=>{
    if(!entry.isIntersecting&&!fullFilm.paused&&document.pictureInPictureElement!==fullFilm&&fullFilm.webkitPresentationMode!=='picture-in-picture')fullFilm.pause();
  }).observe(fullFilm);
}
const setShore=enableSurf(all('.sound-control'));
fullFilm.addEventListener('play',()=>setShore.setFilmPlaying?.(true));
for(const type of ['pause','ended'])fullFilm.addEventListener(type,()=>setShore.setFilmPlaying?.(false));

const modal=qs('#place-dialog'), modalBody=qs('#dialog-content'), modalTitle=qs('#dialog-title');
const exploreDialog=qs('#explore-dialog'), exploreButton=qs('#explore-trigger');
const explorations={
  harbor:{scene:'scene-01-3',start:8,label:'주민 지도 펼치기',heading:'누가 그린 포구일까?',place:'국화항'},
  tide:{scene:'scene-03-3',start:31,label:'물높이 바꾸기',heading:'물높이를 바꾸면',place:'두 바닷길'}
};
const explorationByScene=new Map(Object.entries(explorations).map(([key,info])=>[info.scene,key]));
let exploreReturn=null;
function showReadingExploration(key,choice){
  const details=qs('#'+explorations[key].scene+' details');
  if(!details)return;
  const selected=Array.from(details.querySelectorAll('input[type="radio"]')).find(input=>input.value===choice);
  if(selected)selected.checked=true;
  details.open=true;
  details.scrollIntoView({block:'start'});
  details.querySelector('summary').focus({preventScroll:true});
}
function openExploration(key,time,push){
  const info=explorations[key];
  if(!info||typeof exploreDialog.showModal!=='function')return;
  const panel=qs('[data-investigation="'+key+'"]');
  if(push)history.pushState({investigation:key,time,choice:panel.querySelector('input:checked')?.value},'','#'+info.scene);
  else{
    const selected=Array.from(panel.querySelectorAll('input')).find(input=>input.value===history.state?.choice);
    if(selected)selected.checked=true;
  }
  exploreReturn={key,time};
  setText(qs('#explore-heading'),info.heading);
  setText(qs('#explore-clock'),info.place+'　·　'+clock(time));
  for(const panel of all('[data-investigation]'))panel.hidden=panel.dataset.investigation!==key;
  holdFrame.set(null);
  if(!exploreDialog.open)exploreDialog.showModal();
  exploreDialog.scrollTop=0;
  qs('#explore-heading').focus({preventScroll:true});
}
function restoreExploration(){
  const origin=exploreReturn;
  exploreReturn=null;
  if(exploreDialog.open)exploreDialog.close();
  if(!origin)return;
  requestAnimationFrame(()=>{
    if(exploreDialog.open)return;
    if(useMotion){
      seekStory(origin.time);
      exploreButton.focus({preventScroll:true});
    }else{
      showReadingExploration(origin.key,qs('[data-investigation="'+origin.key+'"] input:checked')?.value);
    }
  });
}
function dismissExploration(){
  if(history.state?.investigation)history.back();
  else restoreExploration();
}
exploreButton.addEventListener('click',()=>openExploration(exploreButton.dataset.key,displayTime,true));
qs('#close-explore').addEventListener('click',dismissExploration);
exploreDialog.addEventListener('change',event=>{
  if(history.state?.investigation&&event.target.matches('input[type="radio"]')){
    history.replaceState({...history.state,choice:event.target.value},'');
  }
});
exploreDialog.addEventListener('cancel',event=>{event.preventDefault();dismissExploration();});
exploreDialog.addEventListener('click',event=>{
  if(event.target!==exploreDialog)return;
  const box=exploreDialog.getBoundingClientRect();
  if(event.clientX<box.left||event.clientX>box.right||event.clientY<box.top||event.clientY>box.bottom)dismissExploration();
});
const entries=new Map(all('.place-item').map(item=>[item.dataset.key,item]));
let fallbackFocus=null,placeReturnY=null;
let listPosition=0,lastPlace='',closingDeep=false;
let panelSequence=0;
const panelSession=Date.now().toString(36);
function placesHash(key) {return key?'#place-'+key:'#locations';}
function focusPath(node){
  if(!node)return null;
  if(node.id)return '#'+CSS.escape(node.id);
  if(node.matches('summary')&&node.parentElement.id)return '#'+CSS.escape(node.parentElement.id)+' > summary';
  const host=node.closest('#chapters,#film-rail,#film-panel,.main-nav,.hero-actions,.place-item,.atlas-map');
  const href=node.getAttribute('href');
  if(!host||!href)return null;
  const parent=host.id?'#'+CSS.escape(host.id):'.'+CSS.escape(host.classList[0]);
  return parent+' a[href="'+CSS.escape(href)+'"]';
}
function rememberPanelLink(hash){
  history.replaceState({...history.state,panelSelection:hash,panelScroll:modal.scrollTop},'');
}
function renderPlaces(key) {
  const item=entries.get(key);
  const area=item?.closest('.place-group').querySelector('h3').firstChild.textContent.trim();
  qs('.dialog-top .eyebrow').textContent=item?'장소 기록 · '+area:'장소 탐색';
  modal.dataset.panel=item?'place':'locations';
  modalBody.replaceChildren();
  if(!item) {
    modalTitle.textContent='열한 곳의 장소';
    const list=document.createElement('div');
    list.className='dialog-places';
    const jumps=qs('#places .region-jumps').cloneNode(true);
    for(const link of jumps.querySelectorAll('a'))link.hash='#panel-'+link.hash.slice(1);
    for(const group of all('#places .place-group')){
      const section=document.createElement('section');
      section.className='dialog-region';
      const heading=group.querySelector('h3').cloneNode(true);
      heading.id='panel-'+group.id;heading.tabIndex=-1;
      section.append(heading);
      for(const row of group.querySelectorAll('.place-item')){
        const link=document.createElement('a'),name=document.createElement('strong'),precision=document.createElement('small');
        const icon=document.createElement('i');icon.setAttribute('aria-hidden','true');
        link.href=placesHash(row.dataset.key);link.dataset.place=row.dataset.key;link.className='dialog-place';
        name.textContent=row.querySelector('summary strong').textContent;precision.textContent=row.dataset.precision;
        link.append(name,precision,icon);section.append(link);
      }
      list.append(section);
    }
    modalBody.append(jumps,list);
  } else {
    modalTitle.textContent=item.querySelector('summary strong').textContent;
    const body=item.querySelector('.place-body').cloneNode(true);
    const back=document.createElement('a');
    back.href='#locations';back.className='dialog-back';back.textContent='장소 목록으로';
    modalBody.append(body,back);
  }
}
function openPanel(hash,render,push,trigger) {
  if(typeof modal.showModal!=='function')return false;
  const wasOpen=modal.open;
  let position=history.state?.screenPosition;
  if(push&&!wasOpen){
    const scene=inReader&&trigger?.closest('.story-stage,.site-head')?beats[activeIndex]:null;
    position=scene?{chapter:scene.chapter.id,number:String(+scene.chapter.dataset.index+1).padStart(2,'0'),title:scene.el.querySelector('h4').textContent,time:clock(displayTime)}:null;
  }
  if(!wasOpen){
    lastPlace='';listPosition=0;
    if(!push&&history.state?.origin){
      const state=history.state;
      fallbackFocus=state.originFocus?qs(state.originFocus):null;placeReturnY=state.originY??null;
    }
  }
  if(wasOpen&&modal.dataset.panel==='locations')listPosition=modal.scrollTop;
  if(push) {
    if(!wasOpen) {
      fallbackFocus=trigger||document.activeElement;
      placeReturnY=scrollY;
      history.pushState({islandDialog:true,origin:location.href,originFocus:focusPath(fallbackFocus),originY:placeReturnY,screenPosition:position,depth:1},'',hash);
    } else if(location.hash!==hash){
      rememberPanelLink(hash);
      const previous=history.state;
      history.pushState({islandDialog:true,origin:previous?.origin||null,originFocus:previous?.originFocus,originY:previous?.originY,screenPosition:position,depth:(previous?.depth||0)+1,previous:location.hash},'',hash);
    }
  }
  if(!history.state?.panelKey)history.replaceState({...history.state,panelKey:panelSession+'-'+(++panelSequence)},'');
  modal.dataset.entry=history.state.panelKey;
  render(position);
  const status=qs('#dialog-position');
  status.hidden=!position;
  status.textContent=position?'보던 장면　'+position.number+'장 · '+position.time+'　'+position.title:'';
  if(position)modal.setAttribute('aria-describedby',status.id);
  else modal.removeAttribute('aria-describedby');
  if(!wasOpen)modal.showModal();
  holdFrame.set(null);
  const remembered=!push&&history.state?.panelSelection;
  const row=remembered?Array.from(modalBody.querySelectorAll('a')).find(a=>a.hash===remembered):
    modal.dataset.panel==='locations'&&lastPlace?modalBody.querySelector('[data-place="'+lastPlace+'"]'):null;
  modal.scrollTop=row?(remembered?history.state.panelScroll:listPosition):0;
  if(row){
    row.focus({preventScroll:true});
    const region=modal.getBoundingClientRect(),box=row.getBoundingClientRect();
    const toolbar=modal.querySelector('.dialog-top').getBoundingClientRect();
    if(box.top<toolbar.bottom)modal.scrollTop-=toolbar.bottom-box.top+8;
    else if(box.bottom>region.bottom)modal.scrollTop+=box.bottom-region.bottom+8;
  }else modalTitle.focus({preventScroll:true});
  if(!push){
    // Fragment navigation can move focus outside the dialog after popstate.
    const target=row||modalTitle;
    requestAnimationFrame(()=>{
      if(modal.open&&target.isConnected&&!modal.contains(document.activeElement))target.focus({preventScroll:true});
    });
  }
  return true;
}
function openPlaces(key,push=true,trigger){
  return openPanel(placesHash(key),()=>{if(key)lastPlace=key;renderPlaces(key);},push,trigger);
}
function openChapters(push=true,trigger){
  return openPanel('#contents',position=>{
    modal.dataset.panel='chapters';
    qs('.dialog-top .eyebrow').textContent='8장 목차';
    modalTitle.textContent='장면 목차';
    const nav=contents.querySelector('.film-index').cloneNode(true);nav.className='dialog-chapters film-index';
    for(const link of nav.querySelectorAll('a')){
      if(position&&link.hash==='#'+position.chapter)link.setAttribute('aria-current','location');
      else link.removeAttribute('aria-current');
    }
    modalBody.replaceChildren(nav,contents.querySelector('.index-routes').cloneNode(true));
  },push,trigger);
}
function closeDirect() {
  const chaptersOpen=modal.dataset.panel==='chapters';
  const target=chaptersOpen?contents:qs('#places');
  if(chaptersOpen)contents.open=true;
  const focusTarget=chaptersOpen?contents.querySelector('summary'):qs('#places-title');
  if(!chaptersOpen)focusTarget.setAttribute('tabindex','-1');
  fallbackFocus=focusTarget;placeReturnY=null;
  modal.close();history.replaceState(null,'','#'+target.id);target.scrollIntoView();
}
function dismiss() {
  if(!modal.open)return;
  const state=history.state;
  if(state?.islandDialog){
    closingDeep=!state.origin;
    history.go(-Math.max(1,state.depth||1));
  }else closeDirect();
}
function showPageTarget(dest){
  if(modal.open){fallbackFocus=null;placeReturnY=null;modal.close();}
  if(dest.id==='visit'){
    dest.scrollIntoView({block:'start',behavior:'instant'});
    const heading=qs('#visit-title');heading.tabIndex=-1;heading.focus({preventScroll:true});
  }else alignStory(dest,true);
}
qs('#close-dialog').addEventListener('click',dismiss);
modal.addEventListener('cancel',event=>{event.preventDefault();dismiss();});
modal.addEventListener('click',event=>{if(event.target===modal){const r=modal.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)dismiss();}});
modal.addEventListener('close',()=>{
  if(modal.open)return;
  const target=fallbackFocus,y=placeReturnY;
  fallbackFocus=null;placeReturnY=null;
  if(target?.isConnected)target.focus({preventScroll:true});
  if(y!==null)requestAnimationFrame(()=>{if(!modal.open){window.scrollTo({top:y,behavior:'instant'});layoutDirty=true;schedule();}});
});
document.addEventListener('click',event=>{
  if(event.defaultPrevented||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
  const summary=event.target.closest('summary');
  if(summary?.parentElement.matches('.place-item')){
    if(openPlaces(summary.parentElement.dataset.key,true,summary))event.preventDefault();
    return;
  }
  const a=event.target.closest('a');
  if(!a)return;
  if(a.closest('#place-dialog .region-jumps')){
    event.preventDefault();
    const heading=modal.querySelector(a.hash);
    heading.focus({preventScroll:true});
    const top=heading.getBoundingClientRect().top-modal.querySelector('.dialog-top').getBoundingClientRect().bottom;
    modal.scrollTo({top:modal.scrollTop+top-12,behavior:'instant'});
  }else if(a.hash==='#chapters'&&useMotion){
    if(openChapters(true,a))event.preventDefault();else contents.open=true;
  }else if(a.hash==='#locations'){
    if(modal.open&&history.state?.previous==='#locations'){event.preventDefault();history.back();}
    else if(openPlaces(undefined,true,a))event.preventDefault();
  }else if(a.hasAttribute('data-explore')||a.dataset.place) {
    if(openPlaces(a.dataset.place||undefined,true,a))event.preventDefault();
  }else if(a.hash==='#credits'&&a.origin===location.origin){
    qs('#credits').open=true;
  } else if((a.hash==='#visit'&&a.closest('.index-routes'))||(useMotion&&a.hash==='#story')||a.hash?.startsWith('#chapter-')||a.hash?.startsWith('#scene-')) {
    const dest=a.hash==='#story'?beats[0].el:document.getElementById(a.hash.slice(1));
    if(!dest)return;
    event.preventDefault();
    if(modal.open){
      rememberPanelLink(a.hash);
      history.pushState({fromPanel:modal.dataset.entry},'',a.hash);
    }else if(location.hash!==a.hash){
      const origin=focusPath(a);
      if(origin)history.replaceState({...history.state,readingReturn:{selector:origin,y:scrollY}},'');
      history.pushState(null,'',a.hash);
    }
    showPageTarget(dest);
  }
});
function syncLocation(initial=false,afterBrowserScroll=false) {
  const investigation=history.state?.investigation;
  if(explorations[investigation]){
    if(!useMotion){showReadingExploration(investigation,history.state.choice);return;}
    const time=history.state.time??explorations[investigation].start;
    seekStory(time);
    update();
    openExploration(investigation,time,false);
    return;
  }
  if(closingDeep){closingDeep=false;closeDirect();return;}
  const key=location.hash.replace(/^#place-/,'');
  if(location.hash==='#contents')openChapters(false);
  else if(location.hash==='#locations'||(location.hash.startsWith('#place-')&&entries.has(key))){
    if(initial && entries.has(key))entries.get(key).open=true;
    openPlaces(entries.has(key)?key:undefined,false);
  } else if(modal.open)modal.close();
  else if(initial&&((/^#(scene|chapter)-/).test(location.hash)||location.hash==='#story')){
    const dest=location.hash==='#story'?beats[0].el:document.getElementById(location.hash.slice(1));
    if(dest){
      if(afterBrowserScroll){
        // The browser's fragment scroll runs after popstate, using the page header offset.
        const hash=location.hash;
        requestAnimationFrame(()=>{
          if(location.hash===hash&&!modal.open&&!exploreDialog.open)alignStory(dest,false);
        });
      }else alignStory(dest,false);
    }
  }else if(location.hash==='#film-edition')filmEdition.open=true;
  else if(location.hash==='#chapters')contents.open=true;
  else if(location.hash==='#credits')qs('#credits').open=true;
}
window.addEventListener('popstate',()=>{
  if(exploreDialog.open&&!history.state?.investigation){restoreExploration();return;}
  if(modal.open&&history.state?.fromPanel===modal.dataset.entry){
    const dest=document.getElementById(location.hash.slice(1));
    if(dest){showPageTarget(dest);return;}
  }
  const origin=history.state?.readingReturn;
  if(origin&&!modal.open&&!history.state?.islandDialog){
    const link=qs(origin.selector);
    if(link){link.focus({preventScroll:true});requestAnimationFrame(()=>{window.scrollTo({top:origin.y,behavior:'instant'});schedule();});return;}
  }
  syncLocation(!modal.open,true);
});

function scrubber(video,onFrame,onFailure) {
  let requested=0, file='', busy=false, disabled=false, pendingFrame=null;
  function presentedFrame(){
    if(pendingFrame!==null||!video.requestVideoFrameCallback)return;
    pendingFrame=video.requestVideoFrameCallback(()=>{
      pendingFrame=null;
      if(!disabled&&file)onFrame();
    });
  }
  function cancelFrame(){
    if(pendingFrame!==null)video.cancelVideoFrameCallback?.(pendingFrame);
    pendingFrame=null;
  }
  function seek() {
    if(disabled||!file||busy||video.seeking||!Number.isFinite(video.duration)||video.readyState<1)return;
    const target=clamp(requested)*Math.max(0,video.duration-1/24);
    if(Math.abs(video.currentTime-target)<1/36){if(video.readyState>=2)onFrame();return;}
    busy=true;
    try{video.currentTime=target;presentedFrame();}catch{busy=false;onFailure();}
  }
  video.addEventListener('loadedmetadata',seek);
  video.addEventListener('loadeddata',()=>{if(!disabled){onFrame();seek();}});
  video.addEventListener('seeked',()=>{busy=false;if(!disabled){onFrame();seek();}});
  video.addEventListener('error',()=>{busy=false;disabled=true;onFailure();});
  return {
    set(source,progress) {
      if(file!==source) {
        cancelFrame();
        file=source;busy=false;disabled=false;
        video.preload='auto';
        video.src=source;
        video.load();
      }
      requested=clamp(progress);seek();
    },
    release() {
      if(!file)return;
      cancelFrame();
      file='';disabled=true;busy=false;
      video.preload='none';
      video.removeAttribute('src');video.load();
    },
  };
}

const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const shortLandscape=matchMedia('(max-height:520px) and (orientation:landscape)');
const mode=qs('#reading-mode');
const hero=qs('.hero'),heroVideo=qs('.hero-video');
const arrival=qs('#arrival-loop');
let openingCommitted=false,openingPhase=0;
function releaseArrival(){
  arrival.classList.remove('ready');
  if(arrival.hasAttribute('src')){arrival.pause();arrival.removeAttribute('src');arrival.load();}
}
arrival.addEventListener('playing',()=>{if(!openingCommitted)arrival.classList.add('ready');});
function approachOcean(entry){
  if(scrollY<=1 && !navigator.connection?.saveData){
    if(openingCommitted){
      openingCommitted=false;
      heroPlayer.release();
      heroVideo.classList.remove('ready');
    }
    if(!arrival.hasAttribute('src'))arrival.src=arrival.dataset.src;
    if(arrival.paused&&!document.hidden){arrival.muted=true;arrival.play().catch(()=>{});}
    return;
  }
  if(!openingCommitted){
    openingCommitted=true;
    const frame=Math.min(78,Math.floor(arrival.currentTime*24));
    openingPhase=arrival.readyState>=2?(frame<70?frame+18:frame-61)/96:0;
    arrival.pause();
  }
  heroPlayer.set(heroVideo.dataset.src,openingPhase+(.38-openingPhase)*entry);
}
const heroPlayer=scrubber(heroVideo,()=>{
  heroVideo.classList.add('ready');if(openingCommitted)releaseArrival();
},()=>heroVideo.classList.remove('ready'));
const header=qs('.site-head'), stage=qs('#media-frame'), canvas=qs('#island-gl');
const stageVideo=qs('#stage-video'), image=qs('#stage-image'), frameLabel=qs('#frame-label'), frameType=qs('#frame-type');
const reader=qs('#reader'), count=qs('#scene-count'), captionTime=qs('#frame-clock');
const stages=all('.stage-plate'), stagePlace=qs('#stage-place');
const beatNodes=all('.beat'), slider=qs('#story-scrub');
const liveMap=qs('.live-map-labels'), landLabels=all('[data-land]'), mapReading=qs('.map-reading');
const gauge=qs('.tide-gauge');
const menuLinks=all('.main-nav a'), chapterLinks=all('#chapters nav a,.chapter-rail a');
const projection=qs('.story-stage'), words=qs('.screen-story'), preview=qs('#cut-preview');
const titleLine=qs('#screen-title'),bodyLine=qs('#screen-copy'),numberLine=qs('#screen-number'),regionLine=qs('#screen-region');
const sourceLink=qs('#scene-source');
const toolsToggle=qs('#film-tools'), filmPanel=qs('#film-panel'),filmRail=qs('#film-rail');
const archive=qs('.harbor-memory');
const fieldView=qs('#field-view');
let inspecting=-1;
fieldView.addEventListener('click',()=>{
  inspecting=inspecting===activeIndex?-1:activeIndex;
  holdFrame.set(null);
  schedule();
});
function setTools(open){
  projection.dataset.tools=open?'open':'closed';document.body.classList.toggle('tools-open',open);
  toolsToggle.setAttribute('aria-expanded',String(open));toolsToggle.querySelector('span').textContent=open?'도구 닫기':'감상 도구';
  filmPanel.inert=!open;filmRail.inert=!open;
}
toolsToggle.addEventListener('click',()=>setTools(filmPanel.inert));
document.addEventListener('keydown',event=>{
  if(event.key==='Escape'&&!modal.open&&!exploreDialog.open&&!filmPanel.inert&&!location.hash.startsWith('#place-')){
    setTools(false);toolsToggle.focus({preventScroll:true});
  }
});
const holdFrame=observeProjection(projection,stageVideo,(shot,look)=>{
  if(!useMotion||!inReader)return;
  if(shot.kind==='school'){schoolRender?.hold?.(look.still);return;}
  if(!gl)return;
  try{
    if(shot.kind==='surface')gl.renderSurface(shot.key,shot.progress,look);
    else if(shot.kind==='map')gl.renderMap(shot.key,shot.time,shot.progress,look.still);
    else gl.renderVideo(shot.time,shot.key,look.still,look);
  }catch{holdFrame.set(null);dropGL();schedule();}
});
let schoolRender=null,schoolLoading=false,previewSignature='';
const smooth=p=>{const t=clamp(p);return t*t*(3-2*t);};
const beats=beatNodes.map((el,index)=>{
  const chapter=el.closest('.chapter'),scenes=chapter.querySelectorAll('.beat');
  return {el,index,chapter,chapterStart:+scenes[0].dataset.start,chapterEnd:+scenes[scenes.length-1].dataset.end,start:+el.dataset.start,end:+el.dataset.end,key:el.dataset.visual};
});
for(const b of beats)b.el.style.setProperty('--scroll-distance',(12*(b.end-b.start))+'svh');
for(let i=0;i<beats.length;){
  let j=i+1;while(j<beats.length && beats[j].key===beats[i].key)j++;
  for(let k=i;k<j;k++){beats[k].clipStart=beats[i].start;beats[k].clipEnd=beats[j-1].end;}
  i=j;
}
let visuals=null, gl=null, glLoading=false, glFailed=false, queued=false, layoutDirty=true;
let useMotion=false, activeIndex=-1, currentFilm='', currentVisual='', currentPlate='', displayTime=0, inReader=false;
let starts=[],endOfStory=0;
function dropGL(){
  canvas.classList.remove('show');
  liveMap.hidden=true;
  glFailed=true;
  gl?.dispose();gl=null;
}
const stagePlayer=scrubber(stageVideo,drawVideo,()=>{
  stageVideo.classList.remove('show');canvas.classList.remove('show');
});
const pairPlayers=all('.comparison-plate figure').map(frame=>{
  const video=document.createElement('video');
  video.muted=true;video.playsInline=true;video.preload='none';video.setAttribute('aria-hidden','true');
  frame.insertBefore(video,frame.querySelector('figcaption'));
  const player=scrubber(video,()=>{video.hidden=false;},()=>{video.hidden=true;});
  video.hidden=true;
  return {video,player};
});
const compareHandle=qs('#compare-handle'), coastTray=qs('#coast-live');
const coastViews={south:75,both:50,north:25};
function setCoastShare(value){
  compareHandle.value=value;
  stage.style.setProperty('--south-share',value+'%');
  compareHandle.setAttribute('aria-valuetext','남쪽 '+value+'%, 북쪽 '+(100-value)+'%');
  for(const button of coastTray.querySelectorAll('[data-coast-focus]')){
    button.setAttribute('aria-pressed',String(coastViews[button.dataset.coastFocus]===value));
  }
}
coastTray.addEventListener('click',event=>{
  const choice=event.target.closest('button[data-coast-focus]');
  if(choice)setCoastShare(coastViews[choice.dataset.coastFocus]);
});
compareHandle.addEventListener('input',()=>setCoastShare(compareHandle.valueAsNumber));
setCoastShare(compareHandle.valueAsNumber);
function releasePair(){
  for(const {player,video} of pairPlayers){player.release();video.hidden=true;}
}
function drawVideo(){
  if(!useMotion||!inReader||!currentFilm||stageVideo.readyState<2)return;
  stageVideo.classList.add('show');
  if(gl){
    try {canvas.classList.toggle('show',gl.renderVideo(displayTime,currentVisual));}
    catch {dropGL();}
  }
}
async function loadGL() {
  if(gl||glFailed||glLoading||!useMotion)return;
  glLoading=true;
  try{
    const {makeVisual}=await import('./visual.js');
    gl=await makeVisual(canvas,stageVideo);
    schedule();
  } catch {glFailed=true;canvas.classList.remove('show');}
  finally {glLoading=false;}
}
canvas.addEventListener('webglcontextlost',e=>{
  e.preventDefault();dropGL();schedule();
});
canvas.addEventListener('webglcontextrestored',()=>{glFailed=false;loadGL();});
function getPreference(){try{return localStorage.getItem('gukhwa-reading');}catch{return null;}}
let preference=getPreference();
function updateMode(){
  const fixedReading=reduced.matches||shortLandscape.matches;
  const saving=Boolean(navigator.connection?.saveData) && preference!=='cinema';
  useMotion=Boolean(visuals)&&!fixedReading&&!saving&&preference!=='text';
  document.body.classList.toggle('cinema',useMotion);
  mode.hidden=!visuals||fixedReading;
  mode.setAttribute('aria-pressed',String(!useMotion));
  mode.querySelector('.mode-label').textContent=useMotion?'글로 보기':'영상으로 보기';
  mode.title=mode.querySelector('.mode-label').textContent;
  mode.setAttribute('aria-label',mode.title);
  if(!useMotion){
    if(exploreDialog.open)dismissExploration();
    holdFrame.set(null);setTools(false);setShore.cue?.('',-1);
    releaseArrival();
    heroPlayer.release();stagePlayer.release();releasePair();
    if(schoolRender){schoolRender.destroy();schoolRender=null;schoolLoading=false;}
    heroVideo.classList.remove('ready');stageVideo.classList.remove('show');canvas.classList.remove('show');
    currentVisual='';currentFilm='';currentPlate='';
  }
  layoutDirty=true;schedule();
}
mode.addEventListener('click',()=>{
  const here=beats[Math.max(0,activeIndex)]?.el;
  const wasReading=inReader;
  preference=useMotion?'text':'cinema';
  try{localStorage.setItem('gukhwa-reading',preference);}catch{}
  updateMode();
  if(wasReading&&here)requestAnimationFrame(()=>alignStory(here,false));
});
reduced.addEventListener('change',updateMode);
shortLandscape.addEventListener('change',updateMode);
navigator.connection?.addEventListener('change',updateMode);
function measure() {
  const line=useMotion?0:innerHeight*.47;
  starts=beats.map(b=>b.el.getBoundingClientRect().top+scrollY-line);
  endOfStory=beats.at(-1).el.getBoundingClientRect().bottom+scrollY-line;
  layoutDirty=false;
}
function alignStory(dest,focus){
  const beat=dest.classList.contains('beat')?dest:dest.querySelector('.beat');
  const index=beatNodes.indexOf(beat);
  if(useMotion&&index>=0){
    measure();window.scrollTo({top:Math.ceil(starts[index]),behavior:'instant'});
  }else dest.scrollIntoView({block:'start'});
  if(focus){dest.setAttribute('tabindex','-1');dest.focus({preventScroll:true});}
  schedule();
}
function schedule(){if(!queued){queued=true;requestAnimationFrame(update);}}
function schoolAt(progress){
  if(schoolRender){schoolRender(progress);return;}
  if(schoolLoading)return;
  schoolLoading=true;
  const space=qs('#school-space');
  import('./school-memory.js').then(module=>{
    if(!useMotion){schoolLoading=false;return;}
    schoolRender=module.mountSchool(space);schedule();
  }).catch(()=>{space.textContent='옛 국화분교 · 1995 — 2011. 9. 1.';});
}
// The incoming poster is a frame from the next film, so the cut also works before decoding.
function visualFor(beat){return beat.index===0?visuals.wake:visuals[beat.key];}
function updateCut(b,fraction){
  const next=beats[b.index+1];
  const mix=(fraction-.76)/.24;
  if(!next||mix<=0||next.key===b.key||inspecting===b.index){preview.hidden=true;return;}
  const width=stage.clientWidth,height=stage.clientHeight;
  if(previewSignature!==next.index){
    const v=visualFor(next);
    let node;
    if(v.comparison){
      node=stages.find(p=>p.dataset.plate==='compare').cloneNode(true);
      node.querySelectorAll('video').forEach(video=>video.remove());
    }else{
      node=document.createElement('img');node.alt='';node.src=v.poster;
    }
    preview.replaceChildren(node);previewSignature=next.index;
  }
  const f=smooth(mix);
  preview.hidden=false;
  if(b.key==='shoal'){
    // The macro surface opens from the shoal the camera has just approached.
    const reach=f*175-14;
    preview.style.maskImage='radial-gradient(ellipse at '+(width/height>1.18?'64% 53%':'50% 43%')+',#000 '+reach+'%,transparent '+(reach+14)+'%)';
    preview.style.opacity='1';
  }else if(b.key==='village'&&next.key==='school'){
    const edge=f*165-25;
    preview.style.maskImage='linear-gradient(102deg,#000 '+edge+'%,transparent '+(edge+25)+'%)';
    preview.style.opacity='1';
  }else if(b.key==='pebbles'&&next.key==='rock'){
    const edge=f*162-20;
    preview.style.maskImage='linear-gradient(168deg,#000 '+edge+'%,transparent '+(edge+20)+'%)';
    preview.style.opacity='1';
  }else if(b.key==='tide'||b.key==='oysters'){
    const edge=f*145-23;
    preview.style.maskImage='linear-gradient(0deg,#000 '+edge+'%,transparent '+(edge+23)+'%)';
    preview.style.opacity='1';
  }else{
    preview.style.maskImage='none';preview.style.opacity=String(f);
  }
}
function setMapLabels(projected){
  for(const label of landLabels){
    const [x,y]=projected[label.dataset.land];
    label.hidden=x<6||x>91||y<6||y>82;
    label.style.left=x+'%';label.style.top=y+'%';
  }
  liveMap.hidden=false;
}
function showStage(b, fraction,time) {
  const v=visualFor(b);
  const clipProgress=clamp((time-b.clipStart)/(b.clipEnd-b.clipStart));
  const surface=b.key==='pebbles'?'pebbles':b.key==='beach'?'shells':'';
  const field=v.map?'map':v.fold?'rock':surface?'material':'';
  const inspectingField=inspecting===b.index&&!!field;
  const plate=inspectingField?field:v.map?'chart':v.record?'school':v.comparison?'compare':'';
  const film=inspectingField?'':v.video||'';
  const visualKey=b.index===0?'wake':b.key;
  fieldView.hidden=!field;
  fieldView.setAttribute('aria-pressed',String(inspectingField));
  setText(fieldView,inspectingField?'영상으로 돌아가기':surface?'재질 모형 보기':v.fold?'지층 단면 보기':'수위 원리도 보기');
  updateCut(b,fraction);
  if(visualKey!==currentVisual||plate!==currentPlate){
    currentVisual=visualKey;currentPlate=plate;currentFilm=film;
    stageVideo.classList.remove('show');canvas.classList.remove('show');liveMap.hidden=true;
    if(!film)stagePlayer.release();
    if(plate!=='compare')releasePair();
    image.src=inspectingField&&surface?'./media/studies/'+(surface==='pebbles'?'south':'north')+'-material.webp':v.poster;
    stages.forEach(p=>p.classList.toggle('show',p.dataset.plate===(plate==='chart'?'map':plate)));
    setText(frameLabel,v.label);
    setText(frameType,inspectingField?({map:'수위 원리도 · © OpenStreetMap',rock:'지층 단면 원리도',material:'재질 원리 모형'})[field]:v.kind);
    stage.dataset.mode=plate||(film?'film':'still');
  }
  let hold=null;
  if(preview.hidden&&!modal.open&&!navigator.connection?.saveData){
    if(plate==='school')hold={kind:'school',key:'school',time};
    else if(plate==='material'&&gl)hold={kind:'surface',key:surface,progress:clipProgress,time};
    else if(plate==='map'&&gl)hold={kind:'map',key:b.key,progress:fraction,time};
    else if(film)hold={kind:'film',key:visualKey,water:!!gl&&['approach','tide','pine'].includes(visualKey),gaze:!!gl&&!!(surface||v.fold),time};
  }
  holdFrame.set(hold);
  const chart=plate==='map'||plate==='chart';
  mapReading.hidden=!chart;
  if(chart){
    const exposure=time>=68?1-clamp((time-68)/3):time>=31?clamp((time-31)/4):.28;
    stage.style.setProperty('--exposure',exposure);
    setText(mapReading,b.key==='shoal'?'GH3 · 도지섬 풀등':b.key==='north'?'GH7 · 매박섬 바닷길':
      time>=68?'밀물 · 길이 잠길 때':time>=31?'썰물 · 길이 드러날 때':'주민이 그린 생활권');
    if(plate==='map'&&gl){
      try{setMapLabels(gl.renderMap(b.key,time,fraction));canvas.classList.add('show');}catch{dropGL();}
    }
  }
  if(film){
    if(!holdFrame.playing)stagePlayer.set(film,b.index===0?.38+.62*clipProgress:clipProgress);
  }else if(plate==='material'&&gl){
    try{gl.renderSurface(surface,clipProgress);canvas.classList.add('show');}catch{dropGL();}
  }else if(plate==='rock'){
    stage.style.setProperty('--fold',clamp(.03+clipProgress*1.13));
  }else if(plate==='school'){
    const performance=time>=19;
    schoolAt(clipProgress);
    setText(qs('#school-time'),performance?'18:40':'1995');
    setText(qs('#school-date'),performance?'2011년 9월 1일':'국화분교 폐교');
    setText(frameLabel,performance?'2011년 9월 1일 · 옛 분교 2층, 오후 6시 40분':'1995년 · 국화분교 폐교');
  }
  gauge.hidden=plate!=='map'||!(time>=31&&time<39||time>=68&&time<71);
  if(plate==='compare'){
    pairPlayers[0].player.set(visuals.pebbles.video,fraction);
    pairPlayers[1].player.set(visuals.beach.video,fraction);
  }
  image.style.transform='scale('+(1+(plate||currentFilm?0:clipProgress*.075))+')';
  stage.style.setProperty('--shot-scale',b.index===0?1+.18*(1-smooth(clipProgress)):1);
}
function update(){
  queued=false;
  if(document.hidden||exploreDialog.open)return;
  if(layoutDirty)measure();
  const heroBottom=hero.getBoundingClientRect().bottom;
  const bounds=reader.getBoundingClientRect();
  projection.classList.toggle('pinned',useMotion&&bounds.top<=0&&bounds.bottom>=projection.offsetHeight);
  const entry=clamp(scrollY/Math.max(1,hero.offsetHeight*.60));
  if(useMotion&&heroBottom>0){
    hero.style.setProperty('--opening-scale',(1+.18*smooth(entry)).toFixed(3));
    hero.style.setProperty('--opening-rise',(-84*smooth(entry))+'px');
    hero.style.setProperty('--opening-ink',1-smooth((entry-.12)/.73));
  }
  projection.style.setProperty('--projection-in',smooth((entry-.55)/.45));
  projection.style.setProperty('--projection-hit',entry>.75?'auto':'none');
  header.classList.toggle('scrolled',heroBottom<=header.offsetHeight);
  header.classList.toggle('projecting',useMotion&&bounds.top<=header.offsetHeight&&bounds.bottom>header.offsetHeight);
  if(useMotion && heroBottom>0){
    approachOcean(entry);
  }else if(heroBottom < -innerHeight){
    releaseArrival();
    heroPlayer.release();heroVideo.classList.remove('ready');
  }
  inReader=(!useMotion||entry>.22)&&bounds.top<(useMotion?innerHeight*.7:innerHeight)&&bounds.bottom>header.offsetHeight;
  const section=qs('#visit').getBoundingClientRect().top<innerHeight*.45?'visit':
    qs('#places').getBoundingClientRect().top<innerHeight*.45?'places':'story';
  for(const a of menuLinks){
    if((a.hash==='#'+section||(a.hash==='#locations'&&section==='places'))&&heroBottom<=header.offsetHeight)a.setAttribute('aria-current','location');
    else a.removeAttribute('aria-current');
  }
  if(!inReader){
    exploreButton.hidden=true;coastTray.hidden=true;compareHandle.hidden=true;
    holdFrame.set(null);releasePair();setShore.cue?.('',-1);
    if(currentFilm){stagePlayer.release();stageVideo.classList.remove('show');canvas.classList.remove('show');}
    return;
  }
  let index=0;
  while(index+1<starts.length&&scrollY>=starts[index+1])index++;
  const b=beats[index], next=starts[index+1]??endOfStory;
  const exploration=explorationByScene.get(b.el.id);
  exploreButton.hidden=!useMotion||!exploration||typeof exploreDialog.showModal!=='function';
  if(exploration){
    exploreButton.dataset.key=exploration;setText(exploreButton,explorations[exploration].label);
  }
  coastTray.hidden=compareHandle.hidden=!useMotion||b.key!=='compare';
  const fraction=clamp((scrollY-starts[index])/Math.max(1,next-starts[index]));
  displayTime=b.start+(b.end-b.start)*fraction;
  if(index!==activeIndex){
    const previous=beats[activeIndex]?.el;
    previous?.classList.remove('active');previous?.removeAttribute('aria-current');
    b.el.classList.add('active');activeIndex=index;
    b.el.setAttribute('aria-current','step');
    inspecting=-1;
    const style=b.el.dataset.captionStyle;
    projection.dataset.caption=style;
    setText(titleLine,style==='title'||style==='lyric'?b.el.dataset.caption:'');
    setText(bodyLine,style==='line'?b.el.dataset.caption:b.el.dataset.detailLine);
    setText(qs('#frame-notes'),b.el.querySelector('p').textContent);
    setText(numberLine,String(Number(b.chapter.dataset.index)+1).padStart(2,'0'));
    setText(regionLine,b.chapter.querySelector('header .eyebrow').lastChild.textContent.trim());
    qs('#stage-index').setAttribute('aria-label',numberLine.textContent+'장 '+regionLine.textContent+' · 장면 목차 열기');
    sourceLink.href=b.el.dataset.source;sourceLink.target='_blank';sourceLink.rel='noopener';
    sourceLink.setAttribute('aria-label',b.el.dataset.sourceName+' 새 창에서 보기');
    projection.dataset.subject=b.key;projection.dataset.opening=String(index%3===0);
    projection.dataset.beat=String(index+1);
    qs('#end-visit').hidden=index!==beats.length-1;
    count.textContent=(index+1)+' / 24';
    stagePlace.dataset.place=b.el.dataset.place;
    const selected=entries.get(b.el.dataset.place);
    stagePlace.href='#place-'+b.el.dataset.place;
    stagePlace.setAttribute('aria-label',selected.querySelector('strong').textContent+' 장소 열기');
    for(const link of chapterLinks){
      if(link.hash==='#'+b.chapter.id)link.setAttribute('aria-current','location');
      else link.removeAttribute('aria-current');
    }
    const shoreScene=['pebbles','beach','north','shoal','tide','pine','oysters'].includes(b.key);
    setShore(shoreScene ? .94 : b.key==='school' ? .12 : .55);
  }
  if(!useMotion)return;
  setShore.cue?.(b.key,displayTime);
  archive.hidden=index!==22;
  if(!archive.hidden)archive.style.setProperty('--archive-opacity',smooth(fraction/.21)*(1-smooth((fraction-.83)/.17)));
  const enter=smooth(fraction/.19),leave=smooth((fraction-.8)/.2);
  words.style.setProperty('--words-alpha',(.19+.81*enter)*(1-.9*leave));
  words.style.setProperty('--body-alpha',.15+.85*smooth((fraction-.07)/.2));
  words.style.setProperty('--words-rise',(18*(1-enter)-12*leave)+'px');
  projection.style.setProperty('--chapter-progress',(100*(displayTime-b.chapterStart)/(b.chapterEnd-b.chapterStart))+'%');
  b.el.style.setProperty('--read',fraction);
  loadGL();
  showStage(b,fraction,displayTime);
  setText(captionTime,clock(displayTime)+' / 01:28');
  slider.value=displayTime.toFixed(1);
  slider.setAttribute('aria-valuetext',clock(displayTime)+' · '+b.el.querySelector('h4').textContent);
  slider.style.setProperty('--progress',(displayTime/88*100)+'%');
}
function seekStory(time){
  if(layoutDirty)measure();
  const b=beats.find(beat=>time<beat.end)||beats.at(-1);
  const end=starts[b.index+1]??endOfStory;
  const y=starts[b.index]+(end-starts[b.index])*clamp((time-b.start)/(b.end-b.start));
  window.scrollTo({top:Math.ceil(y),behavior:'instant'});schedule();
}
slider.addEventListener('input',()=>seekStory(slider.valueAsNumber));
window.addEventListener('scroll',schedule,{passive:true});
window.addEventListener('resize',()=>{layoutDirty=true;schedule();});
contents.addEventListener('toggle',()=>{layoutDirty=true;schedule();});
for(const d of all('.citations'))d.addEventListener('toggle',()=>{layoutDirty=true;schedule();});
document.fonts?.ready.then(()=>{layoutDirty=true;schedule();});
document.addEventListener('visibilitychange',()=>{if(document.hidden)arrival.pause();else schedule();});
if(typeof ResizeObserver!=='undefined')new ResizeObserver(()=>{layoutDirty=true;schedule();}).observe(reader);
try{
  const res=await fetch('./visuals.json');
  if(res.ok)visuals=await res.json();
}catch{}
updateMode();
syncLocation(true);
