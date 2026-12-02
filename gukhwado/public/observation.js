// The scroll position owns the story. A held shot only moves the light, gaze or a few seconds of silent footage.
export function observeProjection(projection, video, paint) {
  let shot=null, timer=0, stillSince=0, lastFrame=0, motionEndsAt=0;
  let desiredX=0, desiredY=0, x=0, y=0, touchStart=null, playing=false, observing=false;
  function followGaze(){
    if(shot?.gaze&&observing&&!timer){lastFrame=performance.now();timer=setTimeout(tick,0);}
  }
  const resetGaze=()=>{desiredX=0;desiredY=0;followGaze();};
  function point(event){
    if(!shot||(!shot.gaze&&shot.kind!=='surface')||event.target.closest('a,button,input'))return;
    if(event.pointerType==='touch'){
      if(!touchStart)return;
      const dx=Math.abs(event.clientX-touchStart.x),dy=Math.abs(event.clientY-touchStart.y);
      if(dx<8||dx<dy)return;
    }
    const rect=projection.getBoundingClientRect();
    desiredX=Math.max(-1,Math.min(1,2*(event.clientX-rect.left)/rect.width-1));
    desiredY=Math.max(-1,Math.min(1,2*(event.clientY-rect.top)/rect.height-1));
    followGaze();
  }
  projection.addEventListener('pointermove',point,{passive:true});
  projection.addEventListener('pointerdown',event=>{if(event.pointerType==='touch')touchStart={x:event.clientX,y:event.clientY};},{passive:true});
  projection.addEventListener('pointerleave',resetGaze);
  for(const event of ['pointerup','pointercancel'])projection.addEventListener(event,()=>{touchStart=null;resetGaze();},{passive:true});
  function stop(){
    clearTimeout(timer);timer=0;
    if(playing)video.pause();
    playing=false;observing=false;
  }
  function tick(){
    timer=0;
    if(!shot||document.hidden||document.querySelector('dialog[open]')){stop();return;}
    const now=performance.now(),elapsed=(now-stillSince)/1000;
    const amount=1-Math.exp(-Math.min(now-lastFrame,100)/160);
    x+=(desiredX-x)*amount;y+=(desiredY-y)*amount;lastFrame=now;
    if(playing&&(video.currentTime>=motionEndsAt||video.ended||video.paused)){video.pause();playing=false;}
    paint(shot,{x,y,still:elapsed});
    if(shot.kind==='film'&&!playing&&!shot.water&&(!shot.gaze||Math.abs(x-desiredX)+Math.abs(y-desiredY)<.001))return;
    timer=setTimeout(tick,playing?42:58);
  }
  function begin(){
    if(!shot||document.hidden||document.querySelector('dialog[open]'))return;
    observing=true;stillSince=performance.now();lastFrame=stillSince;
    if(shot.kind==='film'&&video.readyState>=2&&!video.seeking&&Number.isFinite(video.duration)){
      motionEndsAt=Math.min(video.duration-.05,video.currentTime+1.45);
      if(motionEndsAt>video.currentTime+.08){
        playing=true;
        const identity=shot;
        video.play().catch(()=>{if(shot===identity)playing=false;});
      }
    }
    tick();
  }
  function set(next){
    if(next&&shot&&next.kind===shot.kind&&next.key===shot.key&&next.gaze===shot.gaze&&next.water===shot.water&&Math.abs(shot.time-next.time)<.012)return;
    const changed=next?.key!==shot?.key;
    stop();shot=next;
    if(changed){resetGaze();x=0;y=0;}
    if(shot&&!document.hidden)timer=setTimeout(begin,650);
  }
  document.addEventListener('visibilitychange',()=>{if(document.hidden)set(null);});
  return {set,get playing(){return playing;}};
}
