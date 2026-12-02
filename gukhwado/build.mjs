import { readFile, writeFile } from 'node:fs/promises';
import { chapters, filmCaptions, places, sources, visuals } from './src/story.mjs';
import { harborExplore, harborReading } from './src/harbor-explore.mjs';
import { tideExplore, tideReading } from './src/tide-explore.mjs';
import { coastExplore, coastReading } from './src/coast-explore.mjs';

const publicDir = new URL('./public/', import.meta.url);
const [template, coastline] = await Promise.all([
  readFile(new URL('./src/page.html', import.meta.url), 'utf8'),
  readFile(new URL('media/coastline.json', publicDir), 'utf8').then(JSON.parse),
]);
const escape = value => String(value).replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const number = value => String(value).padStart(2, '0');
const sound = '<button class="sound-control" type="button" aria-label="소리 켜기" aria-pressed="false" hidden><svg viewBox="0 0 24 16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M2 7v2m5-5v8m5-11v14m5-11v8m5-5v2"/></svg><span>소리 켜기</span></button>';
const mark = '<svg class="brand-mark" viewBox="0 0 44 36" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 22c4-2 7-6 11-6 4 0 6 3 9 3s6-5 10-5c2 0 4 1 6 2M4 27c5 0 8-5 13-5 4 0 6 3 10 2s7-5 13-4M4 32c6 0 10-5 15-4s7 3 13 0l8-3M9 14l6-6 6 2 5-7 8 5"/></svg>';
function sourceLink(key) {
  const [title, url] = sources[key];
  return '<a href="' + escape(url) + '" target="_blank" rel="noopener">' + escape(title) + '</a>';
}
function mapSvg(mode) {
  const interactive = mode === 'atlas';
  const land = Object.entries(coastline.islands).map(([id, points]) =>
    '<polygon class="land land-' + id + '" points="' + points.map(p => p.join(',')).join(' ') + '"/>').join('');
  const labels = [
    [267,251,293,243,'매박섬','north'], [304,388,331,372,'국화도',null],
    [195,573,224,572,'도지섬','south'], [356,427,374,444,'국화항','landing'],
  ].map(([x,y,tx,ty,name,place]) => {
    const content = '<path class="leader" d="M'+x+' '+y+' L'+(tx-6)+' '+ty+'"/><text x="'+tx+'" y="'+(ty+4)+'">'+name+'</text>';
    return interactive && place ? '<a href="#place-'+place+'" data-place="'+place+'" aria-label="'+name+' 장소 읽기">'+content+'</a>' : '<g>'+content+'</g>';
  }).join('');
  return '<svg class="coast-map map-'+mode+'" viewBox="138 175 315 450" '+(interactive?'role="group"':'role="img"')+' aria-label="북쪽 매박섬, 가운데 국화도, 남쪽 도지섬의 상대 위치">' +
    '<g class="chart-guides"><path d="M142 270H445M142 400H445M142 530H445M196 198V611M281 198V611M366 198V611"/></g>'+
    '<g class="banks"><path class="bank bank-north" d="M255 286 Q270 331 294 365"/><path class="bank bank-south" d="M202 556 Q214 530 232 501"/></g>'+
    '<g class="islands">'+land+'</g><circle class="harbor-point" cx="'+coastline.harbor[0]+'" cy="'+coastline.harbor[1]+'" r="3"/>'+labels+
    '<g class="north-arrow"><path d="M404 229v-26m-4 8 4-8 4 8"/><text x="400" y="195">N</text></g></svg>';
}
function buildFold() {
  const center=[];
  const curves=[
    [[-120,196],[190,239],[419,135],[683,158]],
    [[683,158],[922,179],[945,390],[680,392]],
    [[680,392],[408,395],[202,305],[-120,350]],
  ];
  for(const [a,b,c,d] of curves)for(let i=0;i<=80;i++){
    if(i===0&&center.length)continue;
    const t=i/80,u=1-t;
    center.push([0,1].map(k=>u*u*u*a[k]+3*u*u*t*b[k]+3*u*t*t*c[k]+t*t*t*d[k]));
  }
  function point(i,offset){
    const p=center[i],a=center[Math.max(0,i-1)],b=center[Math.min(i+1,center.length-1)];
    const dx=b[0]-a[0],dy=b[1]-a[1],norm=Math.hypot(dx,dy);
    const grain=offset+1.8*Math.sin(i*.31+offset*.035)+1.1*Math.sin(i*1.61+offset*.17);
    return (p[0]-dy*grain/norm).toFixed(1)+' '+(p[1]+dx*grain/norm).toFixed(1);
  }
  const palette=['#5a655e','#a09980','#88866f','#485654','#737a70','#b0a28a','#5f6a65'];
  const layers=Array.from({length:37},(_,i)=>{
    const offset=(i-18)*4.3, points=center.filter((_,j)=>j%2===0).map((_,n)=>point(n*2,offset));
    return '<path d="M'+points.join(' L')+'" fill="none" stroke="'+palette[i%palette.length]+'" stroke-width="'+(3.7+1.7*Math.sin(i*3.8)).toFixed(1)+'"/>';
  }).join('');
  const line='M'+center.map((_,i)=>point(i,-18)).join(' L');
  return {background:'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1080 600"><rect width="1080" height="600" fill="#354440"/>'+layers+'</svg>',line};
}
const fold=buildFold();
function foldSvg(){
  return '<svg viewBox="0 0 1080 600" role="img" aria-label="옆으로 누운 습곡의 한 층을 따라가는 단면 원리도"><image href="./fold-field.svg" width="1080" height="600"/><path class="fold-trace" d="'+fold.line+'" fill="none" pathLength="1" stroke="#f5cb88" stroke-width="4.5" stroke-linecap="round"/></svg>';
}
function compare() {
  return '<div class="compare-pair"><figure><img src="'+visuals.pebbles.poster+'" alt="둥근 돌 사이에 껍질 파편이 섞인 남쪽 풀등의 창작 영상 정지 화면" loading="lazy"><figcaption>남쪽 GH3<span class="coast-caption-detail"> · 풀등 표면</span></figcaption></figure><figure><img src="'+visuals.beach.poster+'" alt="얇은 조가비와 파편이 겹친 북쪽 해변의 창작 영상 정지 화면" loading="lazy"><figcaption>북쪽 GH8<span class="coast-caption-detail"> · 조개껍질 해변</span></figcaption></figure></div>';
}
const scenePlaces = [
  ['landing','quay','landing'], ['ritual','school','school'], ['oyster','oyster','south'], ['south','south','south'],
  ['fold','fold','north'], ['north','beach','beach'], ['lookout','lookout','lookout'], ['water','quay','landing'],
];
const sceneSources=[
  ['tourism','harbor','harbor'],['ritual','school','school'],['song','song','geography'],['beach','beach','beach'],
  ['geology','geology','geography'],['geography','geography','geography'],['geography','tale','tale'],['water','harbor','ferry'],
];
const chapterMarkup = chapters.map((c, index) => {
  const prefix = number(index + 1);
  const first = index===0 ? visuals.wake : visuals[c.beats[0][4]];
  const fallback = first.fold ? foldSvg() : first.map ? mapSvg('static') : '<img loading="lazy" src="'+first.poster+'" alt="'+escape(first.label)+'">';
  const fallbackKind=first.fold?'지층 원리도':first.map?'해안선 원리 도해':first.kind;
  const beats = c.beats.map(([start,end,title,copy,visual], i) => {
    const [captionStyle,caption,detailLine='']=filmCaptions[index*3+i];
    let detail = '';
    if (visual==='school' && i===2) detail='<figure class="chapter-fallback"><img loading="lazy" src="'+visuals.school.poster+'" alt="창빛이 빈 교실의 나무 바닥을 비추는 상징 장면"><figcaption>옛 분교 공연 기록에 따른 교실 재구성</figcaption></figure>';
    if (start===8) detail=harborReading(mapSvg('study'));
    if (start===31) detail=tideReading(mapSvg('study'));
    if (visual==='pebbles' && i===1) detail='<figure class="chapter-fallback"><img loading="lazy" src="'+visuals.pebbles.poster+'" alt="남쪽 풀등의 조약돌과 조가비를 가까이 본 창작 영상 정지 화면"><figcaption>남쪽 GH3 · 로컬 창작 영상의 정지 화면</figcaption></figure>';
    if (visual==='compare') detail=coastReading(visuals);
    const [sourceName,sourceUrl]=sources[sceneSources[index][i]];
    return '<div class="beat" data-caption-style="'+captionStyle+'" data-caption="'+escape(caption)+'" data-detail-line="'+escape(detailLine)+'" data-start="'+start+'" data-end="'+end+'" data-visual="'+visual+'" data-place="'+scenePlaces[index][i]+'" data-source="'+escape(sourceUrl)+'" data-source-name="'+escape(sourceName)+'" id="scene-'+prefix+'-'+(i+1)+'"><h4>'+escape(title)+'</h4><p>'+escape(copy)+'</p>'+detail+'</div>';
  }).join('\n');
  return '<article id="chapter-'+c.id+'" class="chapter" data-index="'+index+'"><header><p class="eyebrow"><span class="folio">'+prefix+' / 08</span> '+escape(c.place)+'</p><h3>'+escape(c.title)+'</h3></header><figure class="chapter-fallback">'+fallback+'<figcaption>'+escape(fallbackKind)+'</figcaption></figure>'+beats+
    '<details class="citations"><summary>이 장의 자료</summary><ul>'+c.sources.map(k=>'<li>'+sourceLink(k)+'</li>').join('')+'</ul></details></article>';
}).join('\n');
function archivePhoto(photo, onStage=false){
  return `<figure class="${onStage?'harbor-memory':'place-photo'}"${onStage?' hidden':''}>
    <img src="${escape(photo.src)}" width="${photo.width}" height="${photo.height}" alt="${escape(photo.alt)}" loading="lazy" decoding="async">
    <figcaption>${escape(photo.caption)} · <a href="${escape(photo.sourceUrl)}" target="_blank" rel="noopener">${escape(photo.publisher)}</a> · <a href="${escape(photo.licenseUrl)}" target="_blank" rel="noopener">${escape(photo.license)}</a></figcaption>
  </figure>`;
}
const placeGroups = [
  ['village', '포구와 마을', ['landing', 'quay', 'ritual', 'school', 'water']],
  ['coast', '본섬의 해안', ['oyster', 'fold', 'lookout']],
  ['crossings', '두 섬의 바닷길', ['south', 'north', 'beach']],
];
const timestamp=seconds=>number(Math.floor(seconds/60))+':'+number(seconds%60);
// Repeated places open on the cut that most directly illustrates the record.
const featuredBeats={school:2, oyster:1, south:1, lookout:1};
const placeExplorations={
  landing:['#scene-01-3','주민 그림지도를 비교하는 장면'],
  north:['#scene-03-3','두 바닷길의 물높이를 바꾸는 장면'],
  south:['#scene-03-3','두 바닷길의 물높이를 바꾸는 장면'],
  beach:['#scene-06-3','남북 해안 영상을 비교하는 장면']
};
const placeRows = new Map(places.map(([id,name,region,precision,copy,chapter,source,photo]) => {
  const n=chapters.findIndex(c=>c.id===chapter);
  const beat=featuredBeats[id]??scenePlaces[n].indexOf(id);
  if(beat<0||scenePlaces[n][beat]!==id)throw new Error('No related scene for '+id);
  const [start,,title,,visualId]=chapters[n].beats[beat];
  const visual=visuals[visualId];
  const still=visual.map?mapSvg('still'):`<img src="${escape(visual.poster)}" alt="" width="160" height="94" loading="lazy" decoding="async">`;
  const format=visual.map?'해안선 원리 도해':visual.kind;
  const anchor='#scene-'+number(n+1)+'-'+(beat+1);
  const photograph = photo ? archivePhoto(photo) : '';
  const exploration=placeExplorations[id];
  const related=exploration&&exploration[0]!==anchor?`<a class="explore-scene-link" href="${exploration[0]}">${exploration[1]} <span aria-hidden="true">→</span></a>`:'';
  return [id,`<details id="place-${id}" class="place-item" data-key="${id}" data-region="${escape(region)}" data-precision="${escape(precision)}">
    <summary><strong>${escape(name)}</strong><span class="place-region">${escape(precision)}</span><i aria-hidden="true"></i></summary>
    <div class="place-body"><p class="place-context">${escape(region)} <span>·</span> ${escape(precision)}</p><p class="place-copy">${escape(copy)}</p>${photograph}
      <div class="place-actions"><a class="place-scene" href="${anchor}">
        <span class="scene-still" aria-hidden="true">${still}</span>
        <span class="scene-description"><small>${number(n+1)}장 · ${timestamp(start)} · 관련 장면</small><strong>${escape(title)}</strong><span>${escape(format)}</span></span>
        <span class="scene-arrow" aria-hidden="true">→</span></a>${related}${sourceLink(source)}</div>
    </div></details>`];
}));
const regionNav=`<nav class="region-jumps" aria-label="장소 권역 바로가기">${placeGroups.map(([id,title])=>`<a href="#region-${id}">${title}</a>`).join('')}</nav>`;
const placeMarkup=regionNav+placeGroups.map(([id,title,keys])=>`<section class="place-group" tabindex="-1" id="region-${id}" aria-labelledby="heading-${id}">
  <h3 id="heading-${id}">${title} <span>${keys.length}곳</span></h3>${keys.map(key=>placeRows.get(key)).join('\n')}</section>`).join('\n');
const thumbnails = [visuals.wake.poster, visuals.school.poster, visuals.oysters.poster, visuals.pebbles.poster, visuals.rock.poster, visuals.beach.poster, visuals.pine.poster, visuals.harbor.poster];
const indexMarkup = chapters.map((c,i)=>{
  const first=c.beats[0][0], end=c.beats.at(-1)[1];
  return `<a class="index-entry" href="#chapter-${c.id}">
    <span class="index-still"><img src="${thumbnails[i]}" loading="lazy" decoding="async" alt="" width="320" height="180"></span>
    <span class="index-info"><span class="index-place"><span>${number(i+1)}</span> ${escape(c.label)}</span><strong>${escape(c.title)}</strong><span class="index-clock">${timestamp(first)}–${timestamp(end)}</span></span>
  </a>`;
}).join('\n');
const sourceGroups=[
  ['지형과 지명', ['geography','geology','beach','name']],
  ['마을의 기록', ['harbor','ritual','song','tale','school','water']],
  ['방문과 운항', ['tourism','forecast','ferry']],
];
const creditMarkup=sourceGroups.map(([title,keys])=>'<section class="source-group"><h3>'+title+'</h3><ul>'+keys.map(k=>'<li>'+sourceLink(k)+'</li>').join('')+'</ul></section>').join('');
const replacements = {MARK:mark, SOUND:sound, STAGE_MAP:mapSvg('stage'), ATLAS_MAP:mapSvg('atlas'), FOLD:foldSvg(), COMPARE:compare(), INDEX:indexMarkup, FILM_POSTER:escape(visuals.wake.poster), CHAPTERS:chapterMarkup, PLACES:placeMarkup, CREDITS:creditMarkup};
replacements.HARBOR_EXPLORE=harborExplore(mapSvg('study'));
replacements.TIDE_EXPLORE=tideExplore(mapSvg('study'));
replacements.COAST_EXPLORE=coastExplore();
const html = template.replace(/%%([A-Z_]+)%%/g, (_, name) => {
  if(name==='ARCHIVE')return archivePhoto(places.find(place=>place[0]==='landing')[7],true);
  if(name==='RAIL')return chapters.map((c,i)=>'<a href="#chapter-'+c.id+'" aria-label="'+(i+1)+'장 '+escape(c.label)+'"><span>'+number(i+1)+'</span><i></i><b>'+escape(c.label)+'</b></a>').join('');
  if (!(name in replacements)) throw new Error('Unknown template field '+name);
  return replacements[name];
});
await Promise.all([
  writeFile(new URL('index.html',publicDir),html),
  writeFile(new URL('fold-field.svg',publicDir),fold.background),
  writeFile(new URL('visuals.json',publicDir),JSON.stringify(visuals,null,2)+'\n'),
  writeFile(new URL('mark.svg',publicDir),mark.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" color="#164749" ')),
]);
console.log('Built 8 chapters, 24 scenes, and 11 places.');
