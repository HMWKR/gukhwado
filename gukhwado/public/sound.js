// Original score. Each note has a MIDI pitch, onset and duration in seconds.
const phrases = {
  arrival: {wave:'sine', attack:.08, level:.15, notes:[[62,0,.86],[69,.51,.94],[64,1.14,1.32]]},
  reunion: {wave:'triangle', attack:.018, level:.12, notes:[[74,0,.25],[81,.32,.20],[76,.78,.66]]},
  return: {wave:'sine', attack:.12, level:.15, notes:[[64,0,.94],[69,.67,1.02],[62,1.42,1.56]]},
};

function scoreAt(key, time){
  if(key==='approach' && time>=0 && time<4)return 'arrival';
  if(key==='school' && time>=19 && time<23)return 'reunion';
  if(key==='tide' && time>=23 && time<27)return 'tide';
  if((key==='harbor' || key==='approach') && time>=82 && time<=88)return 'return';
  return null;
}

function makeSurf(engine) {
  const master=engine.createGain();
  master.gain.value=0;
  master.connect(engine.destination);
  const seconds=19;
  const buffer=engine.createBuffer(2,engine.sampleRate*seconds,engine.sampleRate);
  let seed=539;
  for(let ch=0;ch<2;ch++){
    const data=buffer.getChannelData(ch);
    for(let i=0;i<data.length;i++){
      seed=(Math.imul(1664525,seed)+1013904223)>>>0;
      const position=i/data.length;
      const envelope=.44+.25*Math.cos(position*Math.PI*6+ch*.12)+.16*Math.sin(position*Math.PI*10+.7);
      data[i]=(seed/2147483648-1)*envelope;
    }
    // Taper the loop seam to zero over six milliseconds.
    const edge=Math.round(engine.sampleRate*.006);
    for(let i=0;i<edge;i++){data[i]*=i/edge;data[data.length-i-1]*=i/edge;}
  }
  const source=engine.createBufferSource();
  source.buffer=buffer;source.loop=true;
  const surf=engine.createBiquadFilter();
  surf.type='lowpass';surf.frequency.value=510;surf.Q.value=.58;
  const breeze=engine.createBiquadFilter();
  breeze.type='bandpass';breeze.frequency.value=1630;breeze.Q.value=.68;
  const foam=engine.createGain();foam.gain.value=.10;
  source.connect(surf).connect(master);
  source.connect(breeze).connect(foam).connect(master);
  source.start();
  return {master,foam,buffer};
}

function track(group, source, ...nodes){
  group.sources.add(source);
  source.onended=()=>{
    source.disconnect();
    for(const node of nodes)node.disconnect();
    group.sources.delete(source);
    if(!group.sources.size){
      group.bus.disconnect();
    }
  };
}
function playCue(engine, surf, name, start){
  const group={bus:engine.createGain(),sources:new Set()};
  group.bus.connect(surf.master);
  if(name==='tide'){
    const swell=engine.createBufferSource(), filter=engine.createBiquadFilter(), volume=engine.createGain();
    swell.buffer=surf.buffer;
    filter.type='lowpass';filter.Q.value=.55;
    filter.frequency.setValueAtTime(420,start);
    filter.frequency.exponentialRampToValueAtTime(1350,start+.62);
    filter.frequency.exponentialRampToValueAtTime(530,start+1.8);
    volume.gain.setValueAtTime(.0001,start);
    volume.gain.linearRampToValueAtTime(.44,start+.64);
    volume.gain.exponentialRampToValueAtTime(.0001,start+1.82);
    swell.connect(filter).connect(volume).connect(group.bus);
    track(group,swell,filter,volume);
    swell.start(start,2.2,1.84);
    return group;
  }
  const phrase=phrases[name];
  for(const [pitch,offset,duration] of phrase.notes){
    const note=engine.createOscillator(), volume=engine.createGain();
    const onset=start+offset, end=onset+duration;
    note.type=phrase.wave;
    note.frequency.value=440*2**((pitch-69)/12);
    volume.gain.setValueAtTime(.0001,onset);
    volume.gain.linearRampToValueAtTime(phrase.level,onset+phrase.attack);
    volume.gain.exponentialRampToValueAtTime(.0001,end);
    note.connect(volume).connect(group.bus);
    track(group,note,volume);
    note.start(onset);note.stop(end+.01);
  }
  return group;
}

const shoreline=new Set(['pebbles','beach','north','shoal','tide','pine','oysters']);

export function shoreLevel(visualKey){
  if(shoreline.has(visualKey))return .94;
  return visualKey==='school' ? .12 : .55;
}

function setFoam(surf, level, time){
  surf.foam.gain.setTargetAtTime(.06+.16*level,time,.25);
}

// The standalone film uses the same buffers, pitches, envelopes and cue boundaries.
export async function renderIslandScore(chapters){
  const beats=chapters.flatMap(chapter=>chapter.beats);
  const duration=beats.at(-1)[1], rate=48000;
  const engine=new OfflineAudioContext(2,Math.round(duration*rate),rate);
  const surf=makeSurf(engine), played=new Set();
  surf.master.gain.setTargetAtTime(.28,0,.24);
  for(const beat of beats){
    const start=beat[0], key=beat[4];
    setFoam(surf,shoreLevel(key),start);
    const name=scoreAt(key,start);
    if(name && !played.has(name)){
      played.add(name);
      playCue(engine,surf,name,start);
    }
  }
  surf.master.gain.setValueAtTime(.28,duration-2);
  surf.master.gain.linearRampToValueAtTime(0,duration-.08);
  return engine.startRendering();
}

export function enableSurf(controls) {
  const AudioEngine=window.AudioContext || window.webkitAudioContext;
  if(!AudioEngine || !controls.length){
    const silent=()=>{};
    silent.cue=silent;
    silent.setFilmPlaying=silent;
    return silent;
  }
  let engine=null, surf=null, shore=.55, enabled=false, suspension=0;
  let voices=null, cueTimer=0, currentCue=null, previousTime=null;
  let reachedEnd=false, filmPlaying=false, syncVersion=0;
  const played=new Set();
  function setShore(value){
    if(!Number.isFinite(value))return;
    shore=Math.max(0,Math.min(1,value));
    if(surf)setFoam(surf,shore,engine.currentTime);
  }
  function releaseCue(){
    clearTimeout(cueTimer);cueTimer=0;
    if(!voices)return;
    const group=voices;
    voices=null;
    const now=engine.currentTime;
    group.bus.gain.setTargetAtTime(0,now,.012);
    for(const source of group.sources)source.stop(now+.05);
  }
  function armCue(){
    if(!enabled || document.hidden || filmPlaying || engine?.state!=='running' || !currentCue || played.has(currentCue) || cueTimer)return;
    // A brief dwell lets a fast scroll pass an intermediate scene silently.
    const name=currentCue;
    cueTimer=setTimeout(()=>{
      cueTimer=0;
      if(!enabled || document.hidden || filmPlaying || engine.state!=='running' || currentCue!==name)return;
      played.add(name);
      voices=playCue(engine,surf,name,engine.currentTime+.015);
    },150);
  }
  setShore.cue=(visualKey,narrativeTime)=>{
    const next=scoreAt(visualKey,narrativeTime);
    if(reachedEnd && next==='arrival' && narrativeTime<.5){played.clear();reachedEnd=false;}
    if(next==='return' && narrativeTime>=87.5)reachedEnd=true;
    const jumped=previousTime!==null && Math.abs(narrativeTime-previousTime)>2.5;
    previousTime=narrativeTime;
    if(next!==currentCue || jumped){releaseCue();currentCue=next;}
    armCue();
  };
  setShore.setFilmPlaying=playing=>{
    if(filmPlaying===Boolean(playing))return;
    filmPlaying=Boolean(playing);
    sync();
  };
  function paint(){
    for(const control of controls){
      const label=enabled?'소리 끄기':'소리 켜기';
      control.hidden=false;
      control.setAttribute('aria-pressed',String(enabled));
      control.setAttribute('aria-label',label);
      control.querySelector('span').textContent=label;
    }
  }
  function sync(){
    const version=++syncVersion;
    clearTimeout(suspension);
    if(!engine)return;
    if(enabled&&!document.hidden&&!filmPlaying){
      engine.resume().then(()=>{if(version===syncVersion)armCue();}).catch(()=>{
        if(version===syncVersion){enabled=false;paint();releaseCue();}
      });
      surf.master.gain.setTargetAtTime(.28,engine.currentTime,.24);
    }else{
      releaseCue();
      surf.master.gain.setTargetAtTime(0,engine.currentTime,.065);
      suspension=setTimeout(()=>{
        if(!enabled||document.hidden||filmPlaying)engine.suspend().catch(()=>{});
      },320);
    }
  }
  for(const control of controls)control.addEventListener('click',()=>{
    try{
      if(!engine){engine=new AudioEngine();surf=makeSurf(engine);setShore(shore);}
      enabled=!enabled;paint();sync();
    }catch{enabled=false;paint();controls.forEach(button=>button.hidden=true);}
  });
  document.addEventListener('visibilitychange',sync);
  paint();
  return setShore;
}
