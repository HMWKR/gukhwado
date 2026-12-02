const WIDTH = 1280;
const HEIGHT = 704;
const CLOCK_CHANGE = 3 / 7;
const asset = (name) => new URL('./media/school/' + name, import.meta.url).href;
const mounted = new WeakMap();
let loadedArt;

function clamp(value) {
  return Math.max(0, Math.min(1, value));
}

function rise(from, to, progress) {
  const x = clamp((progress - from) / (to - from));
  return x * x * (3 - 2 * x);
}

async function loadArt() {
  if (!loadedArt) {
    const files = {
      room: 'room.webp', panes: 'window-glass.webp', frame: 'window-frame.webp',
      light: 'floor-light.webp', people: 'audience-shadows.webp',
    };
    loadedArt = Promise.all(Object.entries(files).map(async ([key, filename]) => {
      const image = new Image();
      const ready = new Promise((resolve, reject) => {
        image.onload = resolve;
        image.onerror = () => reject(new Error('School scene asset unavailable: ' + filename));
      });
      image.src = asset(filename);
      await ready;
      return [key, image];
    })).then(Object.fromEntries).catch((error) => {
      loadedArt = undefined;
      throw error;
    });
  }
  return loadedArt;
}

function surface(canvas, progress, clear) {
  const ctx = canvas.getContext('2d');
  const w = canvas.width, h = canvas.height;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  if (clear) ctx.clearRect(0, 0, w, h);

  const gathering = rise(CLOCK_CHANGE - .035, .82, progress);
  const scale = Math.max(w / WIDTH, h / HEIGHT) * (1.018 - .012 * gathering);
  const focus = w / h < 1.05 ? .56 - .037 * gathering : .5;
  ctx.setTransform(scale, 0, 0, scale, (w - WIDTH * scale) * focus, (h - HEIGHT * scale) * .56);
  return ctx;
}

function roomLayer(ctx, art, frame, progress) {
  const gathering = rise(CLOCK_CHANGE - .045, .82, progress);
  ctx.drawImage(frame || art.room, 0, 0, WIDTH, HEIGHT);

  // The glazing sits behind a cutout of the original timber mullions.
  ctx.save();
  ctx.globalAlpha = .91;
  ctx.drawImage(art.panes, 65, 0);
  ctx.restore();
  ctx.save();
  ctx.globalCompositeOperation = 'multiply';
  ctx.fillStyle = 'rgba(91,132,153,' + (.37 * (1 - gathering)).toFixed(3) + ')';
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  ctx.restore();
  ctx.save();
  ctx.globalCompositeOperation = 'soft-light';
  ctx.fillStyle = 'rgba(227,159,87,' + (.28 * gathering).toFixed(3) + ')';
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  ctx.restore();

  // This alpha plate follows the actual boards and the mullion shadows in the still.
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  ctx.globalAlpha = .055 + .22 * gathering;
  ctx.drawImage(art.light, 0, 325);
  ctx.restore();
}

// Foot positions and cast lengths are expressed in the coordinates of the floor.
const spectators = [
  { index: 0, from: .432, to: .648, x0: -135, x1: 271, y: 368, dx: 346, dy: 177, width: 158, side: -55, settle: 28 },
  { index: 2, from: .475, to: .758, x0: 42, x1: 449, y: 350, dx: 313, dy: 189, width: 151, side: -57, settle: -12 },
  { index: 1, from: .575, to: .878, x0: 198, x1: 609, y: 352, dx: 278, dy: 143, width: 129, side: -47, settle: 17 },
];

function castSpectator(ctx, atlas, person, progress) {
  const entry = rise(person.from, person.to, progress);
  if (entry === 0) return;
  const rhythm = Math.max(0, (progress - .623) * 7);
  const sine = Math.sin(2 * Math.PI * 1.66 * rhythm + .40 * person.index);
  const clap = sine * rise(.62, .78, progress);
  const step = Math.sin(entry * 3.5 * Math.PI) * Math.sin(entry * Math.PI);
  const footX = person.x0 + (person.x1 - person.x0) * entry + person.settle * rise(.84, 1, progress);
  const footY = person.y + 13 * (1 - entry) + 1.6 * step;
  const dx = person.dx + 7 * step + 8 * clap;
  const dy = person.dy + 3.6 * step + 4 * clap;
  const side = person.side;
  const cellW = atlas.width / 3, cellH = atlas.height;
  ctx.save();
  ctx.globalAlpha = .86 * rise(person.from, person.from + .060, progress);
  ctx.transform(person.width / cellW, side / cellW, -dx / cellH, -dy / cellH,
    footX + dx - person.width / 2, footY + dy - side / 2);
  // A lateral movement of the elbows at chest height leaves the feet planted.
  const strips = 14;
  for (let band = 0; band < strips; band++) {
    const y = band * cellH / strips;
    const next = (band + 1) * cellH / strips;
    const height = next - y;
    const chest = Math.exp(-Math.pow(((band + .5) / strips - .36) / .155, 2));
    const shift = chest * clap * (person.index === 1 ? -10 : 10);
    ctx.drawImage(atlas, person.index * cellW, y, cellW, height,
      shift, y, cellW, height + .3);
  }
  ctx.restore();
}

function peopleLayer(ctx, art, buffer, progress) {
  if (progress <= CLOCK_CHANGE) return;
  const mask = buffer.getContext('2d');
  mask.setTransform(1, 0, 0, 1, 0, 0);
  mask.globalCompositeOperation = 'source-over';
  mask.clearRect(0, 0, WIDTH, HEIGHT);
  for (const person of spectators) castSpectator(mask, art.people, person, progress);
  // A body only obscures the light received by the floor, never the desk or the wall.
  mask.globalCompositeOperation = 'destination-in';
  mask.drawImage(art.light, 0, 325);
  mask.globalCompositeOperation = 'source-over';
  ctx.save();
  ctx.globalCompositeOperation = 'multiply';
  ctx.globalAlpha = .84;
  ctx.filter = 'blur(2.8px)';
  ctx.drawImage(buffer, 0, 0);
  ctx.restore();
}

function timberLayer(ctx, art, progress) {
  const drift = rise(0, .44, progress) - .5;
  const light = rise(.40, .83, progress);
  ctx.save();
  ctx.drawImage(art.frame, 65 + .9 * drift, .25 * drift);
  ctx.globalCompositeOperation = 'screen';
  ctx.fillStyle = 'rgba(251,228,182,' + (.04 + .065 * light).toFixed(3) + ')';
  // Sparse light catches on the pane. Their paths depend only on scroll position.
  for (let i = 0; i < 22; i++) {
    const x = 165 + (i * 107.5 % 362) + 9 * progress;
    const y = 37 + (i * 83.7 % 139) - 12 * progress;
    ctx.beginPath();
    ctx.arc(x, y, i % 4 === 0 ? 1.4 : .75, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function makeBuffer() {
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  return canvas;
}

// The standalone film and the web view call the same three passes.
export async function schoolFrameRenderer() {
  const art = await loadArt();
  const buffer = makeBuffer();
  return (target, frame, value) => {
    const progress = clamp(Number(value) || 0);
    const ctx = surface(target, progress, true);
    roomLayer(ctx, art, frame, progress);
    peopleLayer(ctx, art, buffer, progress);
    timberLayer(ctx, art, progress);
  };
}

export function mountSchool(element) {
  if (mounted.has(element)) return mounted.get(element);
  const root = document.createElement('div');
  root.dataset.schoolMemory = '';
  root.setAttribute('role', 'img');
  root.setAttribute('aria-label', '문헌에 따른 상징 연출. 빈 교실의 창빛이 마루를 비추고, 공연을 보러 모이는 사람들의 그림자가 그 위를 건넙니다.');
  root.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;padding:0;margin:0;border:0;overflow:hidden;isolation:isolate;pointer-events:none;background:#28302c;';
  const hostPosition = element.style.position;
  if (getComputedStyle(element).position === 'static') element.style.position = 'relative';
  const poster = new Image();
  poster.alt = '';
  poster.src = asset('room.webp');
  poster.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:56% 56%;';
  root.append(poster);
  const layers = ['room-and-glazing', 'cast-shadows', 'timber-frame'].map((label) => {
    const canvas = document.createElement('canvas');
    canvas.dataset.schoolLayer = label;
    canvas.setAttribute('aria-hidden', 'true');
    canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;';
    root.append(canvas);
    return canvas;
  });
  layers[1].style.mixBlendMode = 'multiply';
  const floorGlow = new Image();
  floorGlow.alt = '';
  floorGlow.setAttribute('aria-hidden', 'true');
  floorGlow.dataset.schoolHold = '';
  floorGlow.style.cssText = 'position:absolute;inset:auto;display:block;max-width:none;max-height:none;object-fit:fill;pointer-events:none;mix-blend-mode:screen;opacity:0;';
  layers[0].after(floorGlow);
  element.replaceChildren(root);

  const buffer = makeBuffer();
  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.preload = 'auto';
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  let art, progress = 0, visible = !('IntersectionObserver' in window);
  let lightVisible = visible, lightGain = 0;
  let disposed = false, brokenVideo = false, requested = false;
  function setLight(gain) {
    if (gain === lightGain) return;
    lightGain = gain;
    floorGlow.style.opacity = String(gain);
  }
  function sceneTime() {
    return reduce.matches ? (progress < CLOCK_CHANGE ? .16 : .86) : progress;
  }
  function draw() {
    if (!art || disposed || !layers[0].width) return;
    const time = sceneTime();
    const moving = !reduce.matches && !brokenVideo && video.readyState >= 2;
    const base = surface(layers[0], time, true);
    roomLayer(base, art, moving ? video : art.room, time);
    // Project the same cropped alpha plate into CSS space beneath the audience shadows.
    // Percentages preserve the stage alignment at every display size and pixel ratio.
    const view = base.getTransform(), w = layers[0].width, h = layers[0].height;
    floorGlow.style.left = (100 * view.e / w) + '%';
    floorGlow.style.top = (100 * (view.f + 325 * view.d) / h) + '%';
    floorGlow.style.width = (100 * art.light.naturalWidth * view.a / w) + '%';
    floorGlow.style.height = (100 * art.light.naturalHeight * view.d / h) + '%';
    const middle = surface(layers[1], time, true);
    peopleLayer(middle, art, buffer, time);
    const near = surface(layers[2], time, true);
    timberLayer(near, art, time);
  }
  function seek() {
    if (disposed || !visible || reduce.matches || brokenVideo) return;
    if (!requested) {
      requested = true;
      video.src = asset('room.mp4');
      video.load();
      return;
    }
    if (!Number.isFinite(video.duration) || video.readyState < 1 || video.seeking) return;
    const target = Math.round(progress * Math.round((video.duration - 1 / 24) * 24)) / 24;
    if (Math.abs(video.currentTime - target) > 1 / 60) video.currentTime = target;
  }
  video.onloadeddata = () => { draw(); seek(); };
  video.onseeked = () => { draw(); seek(); };
  video.onerror = () => { brokenVideo = true; draw(); };
  function resize() {
    if (disposed) return;
    const bounds = root.getBoundingClientRect();
    if (bounds.width < 1 || bounds.height < 1) return;
    const ratio = Math.min(window.devicePixelRatio || 1, 1.5, 2080 / bounds.width);
    for (const layer of layers) {
      const width = Math.max(1, Math.round(bounds.width * ratio));
      const height = Math.max(1, Math.round(bounds.height * ratio));
      if (layer.width !== width || layer.height !== height) {
        layer.width = width;
        layer.height = height;
      }
    }
    draw();
  }
  const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(resize) : null;
  observer?.observe(root);
  if (!observer) window.addEventListener('resize', resize);
  const intersection = 'IntersectionObserver' in window ? new IntersectionObserver((entries) => {
    visible = entries[0].isIntersecting;
    if (visible) { resize(); seek(); }
  }, { rootMargin: '160px' }) : null;
  intersection?.observe(root);
  const lightIntersection = 'IntersectionObserver' in window ? new IntersectionObserver(([entry]) => {
    lightVisible = entry.isIntersecting && entry.intersectionRatio > 0;
    if (!lightVisible) setLight(0);
  }) : null;
  lightIntersection?.observe(root);
  function onVisibility() { if (document.hidden) setLight(0); }
  document.addEventListener('visibilitychange', onVisibility);
  function preference() { setLight(0); draw(); seek(); }
  reduce.addEventListener?.('change', preference);
  const update = (value) => {
    if (disposed) return;
    setLight(0);
    const next = clamp(Number(value) || 0);
    if (Math.abs(progress - next) < .0001) return;
    progress = next;
    draw();
    seek();
  };
  update.hold = (seconds) => {
    if (disposed) return;
    if (!art || !lightVisible || reduce.matches || document.hidden || video.seeking ||
        !Number.isFinite(seconds) || seconds <= 0) {
      setLight(0);
      return;
    }
    // Only the brightness of the sunlit boards changes. No seek, redraw or internal timer.
    const phase = (seconds % (Math.PI * 2 / .36)) * .36;
    const wave = .70 * (.5 - .5 * Math.cos(phase * 2)) + .30 * (.5 - .5 * Math.cos(phase));
    const strength = .040 + .014 * rise(CLOCK_CHANGE, .83, progress);
    const gain = rise(0, 1.25, seconds) * wave * strength;
    setLight(Math.round(gain * 512) / 512);
  };
  update.ready = loadArt().then((images) => {
    if (!disposed) { art = images; floorGlow.src = art.light.src; resize(); seek(); }
  }).catch(() => { /* The original still and the chapter text remain readable. */ });
  update.destroy = () => {
    disposed = true;
    observer?.disconnect();
    intersection?.disconnect();
    lightIntersection?.disconnect();
    document.removeEventListener('visibilitychange', onVisibility);
    if (!observer) window.removeEventListener('resize', resize);
    reduce.removeEventListener?.('change', preference);
    video.onloadeddata = video.onseeked = video.onerror = null;
    video.removeAttribute('src');
    video.load();
    root.remove();
    element.style.position = hostPosition;
    mounted.delete(element);
  };
  mounted.set(element, update);
  resize();
  seek();
  return update;
}
