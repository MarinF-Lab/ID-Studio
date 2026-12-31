'use strict';
// ID Studio — escenas, transiciones por capas e interacciones. Datos en projects.js
(() => {
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
const FINE = matchMedia('(hover:hover) and (pointer:fine)').matches;
const $ = id => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const EASE_OUT = 'cubic-bezier(.16,1,.3,1)', EASE_IN = 'cubic-bezier(.55,0,.75,.2)';

class Spring {
  constructor(v = 0, k = 140, c = 20) { this.x = v; this.t = v; this.v = 0; this.k = k; this.c = c; }
  step(dt) { if (!(dt > 0)) return this.x; let n = Math.min(24, Math.ceil(dt * 240)); const h = dt / n; while (n-- > 0) { const f = -this.k * (this.x - this.t) - this.c * this.v; this.v += f * h; this.x += this.v * h; } return this.x; }
}
// Bucle por escena: corre solo mientras la escena está activa y la pestaña visible
function makeLoop(tick) {
  let raf = 0, last = 0, on = false;
  const frame = now => { const dt = clamp((now - last) / 1000 || 0, 0, .05); last = now; tick(dt, now / 1000); if (on) raf = requestAnimationFrame(frame); };
  return {
    start() { if (on) return; on = true; last = performance.now(); raf = requestAnimationFrame(frame); },
    stop() { on = false; cancelAnimationFrame(raf); },
    get on() { return on; }
  };
}
// Transición de un grupo de capas (salida o entrada) según profundidad
function leaveLayers(els, dir, dist = 1) {
  els.forEach(el => {
    const z = parseFloat(el.dataset.z || .5);
    el.getAnimations().forEach(a => a.cancel());
    el.animate([{transform: 'translate3d(0,0,0)', opacity: 1}, {transform: `translate3d(0,${-dir * (50 + 190 * z) * dist}px,0)`, opacity: 0}],
      {duration: REDUCED ? 180 : 520 + z * 160, easing: REDUCED ? 'linear' : EASE_IN, fill: 'forwards'});
  });
}
function enterLayers(els, dir, base = 260, dist = 1) {
  els.forEach(el => {
    const z = parseFloat(el.dataset.z || .5);
    // composición por capas: cada capa entra sola, de atrás hacia adelante (sin bloques semitransparentes encimados)
    if (el.dataset.enter === 'layers') {
      el.getAnimations().forEach(a => a.cancel());
      if (REDUCED) { el.animate([{opacity: 0}, {opacity: 1}], {duration: 220, delay: 120, fill: 'backwards'}); return; }
      [...el.querySelectorAll('.layer')].sort((a, b) => parseFloat(a.dataset.depth) - parseFloat(b.dataset.depth)).forEach((L, i) => {
        L.getAnimations().forEach(a => a.cancel());
        const d = parseFloat(L.dataset.depth) || .5;
        // las de atrás llegan desde lejos y las de delante, desde detrás de quien mira
        L.animate([{opacity: 0, translate: `0 ${dir * (36 + 40 * d) * dist}px`, scale: 1 + (d - .52) * .5}, {opacity: 1, offset: .3}, {opacity: 1, translate: '0 0', scale: 1}],
          {duration: 1100, delay: base + 120 + i * 95, easing: EASE_OUT, fill: 'backwards'});
      });
      return;
    }
    el.getAnimations().forEach(a => a.cancel());
    el.animate([{transform: `translate3d(0,${dir * (70 + 230 * z) * dist}px,0)`, opacity: 0}, {transform: 'translate3d(0,0,0)', opacity: 1}],
      {duration: REDUCED ? 220 : 980, delay: REDUCED ? 120 : base + z * 120, easing: REDUCED ? 'linear' : EASE_OUT, fill: 'backwards'});
  });
}
// Entrar en la pantalla del portátil y salir de ella: todo crece o se aleja desde el centro
function zoomLayers(els, enter, delay) {
  els.forEach(el => {
    const z = parseFloat(el.dataset.z || .5), far = {transform: `scale(${(.62 + .2 * z).toFixed(2)})`, opacity: 0}, near = {transform: 'none', opacity: 1};
    el.getAnimations().forEach(a => a.cancel());
    el.animate(enter ? [far, near] : [near, far], enter ? {duration: 700, delay: delay + z * 100, easing: EASE_OUT, fill: 'backwards'} : {duration: 320, easing: EASE_IN, fill: 'forwards'});
  });
}
// Títulos que se revelan por palabras al entrar a una escena
function splitWords(el) {
  if (el.dataset.split) return; el.dataset.split = '1';
  const walk = node => [...node.childNodes].forEach(n => {
    if (n.nodeType === 3) {
      const parts = n.textContent.split(/(\s+)/); if (parts.length < 2 && !parts[0].trim()) return;
      const frag = document.createDocumentFragment();
      parts.forEach(t => { if (!t) return; if (/^\s+$/.test(t)) frag.append(t); else { const w = document.createElement('span'); w.className = 'w'; w.textContent = t; frag.append(w); } });
      n.replaceWith(frag);
    } else if (n.nodeType === 1 && !n.classList.contains('w')) walk(n);
  });
  walk(el);
}
function revealWords(root, base = 260) {
  if (REDUCED) return;
  root.querySelectorAll('.disp').forEach(h => {
    if (h.closest('[hidden]')) return;
    splitWords(h);
    h.querySelectorAll('.w').forEach((w, i) => { w.getAnimations().forEach(a => a.cancel()); w.animate([{transform: 'translateY(.5em)', opacity: 0, filter: 'blur(6px)'}, {transform: 'none', opacity: 1, filter: 'blur(0)'}], {duration: 820, delay: base + i * 70, easing: EASE_OUT, fill: 'backwards'}); });
  });
}
// Números que cuentan hasta su valor
function countUp(el, to, dur = 1400, delay = 0, from = 0) {
  const fmt = n => Math.round(n).toLocaleString('es-CL');
  if (REDUCED) { el.textContent = fmt(to); return; }
  el.textContent = fmt(from); const t0 = performance.now() + delay;
  const step = now => { const k = clamp((now - t0) / dur, 0, 1); el.textContent = fmt(from + (to - from) * (1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}
// Escala una composición para que quepa en su caja, por ancho y por alto
function fitScale(box, w0, h0, max = 1) { const fit = () => box.style.setProperty('--s', Math.min(max, box.clientWidth / w0, box.clientHeight / h0 || max)); new ResizeObserver(fit).observe(box); fit(); }

/* ═══ Escenas ═══ */
const scenes = [...document.querySelectorAll('.scene')].map(el => ({el, inner: el.querySelector('.inner'), name: el.dataset.name, hash: el.dataset.hash, enter() {}, leave() {}}));
let cur = 0, busy = false;
const byHash = h => scenes.find(s => s.hash === h);
// acepta índice o nombre de escena ('portafolio', 'contacto', …)
const sceneIdx = t => typeof t === 'number' ? t : /^\d+$/.test(t) ? +t : scenes.findIndex(s => s.hash === t);
// Encaje en escritorio: si a una escena le sobran pocos píxeles de alto, se reduce
// con zoom (hasta un 85 %) para que se vea completa sin desplazarse dentro.
function fitScene(sc) {
  const f = sc.inner.firstElementChild, n = sc.inner;
  f.style.zoom = ''; f.style.paddingBottom = '';
  if (innerWidth <= 960 || sc.hash === 'portafolio') return;  // el portafolio encaja solo, por CSS
  const top = n.getBoundingClientRect().top, room = n.clientHeight - 80;  // franja libre abajo para el contador de escena
  const bottom = () => Math.max(...[...f.children].map(c => c.getBoundingClientRect().bottom)) - top;
  let z = 1;
  for (let i = 0; i < 5; i++) {
    const b = bottom();
    if (b <= room + 1) break;
    z *= room / b;
    if (z < .85) { f.style.zoom = ''; return; }  // demasiado: mejor desplazarse dentro
    f.style.zoom = z.toFixed(3);
  }
  // si solo sobra el margen inferior vacío, se recorta para que la escena no se desplace
  const extra = n.scrollHeight - n.clientHeight;
  if (extra > 0) f.style.paddingBottom = Math.max(0, parseFloat(getComputedStyle(f).paddingBottom) - extra / (z || 1) - 1) + 'px';
}
window.fitScene = () => { fitScene(scenes[cur]); scenes[cur].lenis?.resize(); };
// Scroll suave dentro de cada escena (solo si el contenido es más alto que la pantalla)
if (window.Lenis && !REDUCED && FINE) {  // en pantallas táctiles se usa el desplazamiento nativo
  scenes.forEach(s => {
    s.lenis = new Lenis({wrapper: s.inner, content: s.inner.firstElementChild, eventsTarget: s.inner, lerp: .09, smoothWheel: true, syncTouch: false, autoRaf: false});
    s.lenis.stop();
  });
  const lraf = t => { scenes[cur].lenis?.raf(t); requestAnimationFrame(lraf); };
  requestAnimationFrame(lraf);
}
function updateChrome() {
  document.querySelectorAll('[data-go]').forEach(b => { if (b.closest('.nav-links,.dots,.menu-sheet')) b.setAttribute('aria-current', String(b.dataset.go === scenes[cur].hash)); });
  $('hudTot').textContent = String(scenes.length).padStart(2, '0');
  $('progress').style.width = ((cur + 1) / scenes.length * 100) + '%';
  $('hudN').textContent = String(cur + 1).padStart(2, '0'); $('hudName').textContent = scenes[cur].name;
}
function go(to) {
  to = sceneIdx(to); if (to < 0) return;
  to = clamp(to, 0, scenes.length - 1);
  if (busy || to === cur) return;
  setMenu(false);
  const from = scenes[cur], next = scenes[to], dir = to > cur ? 1 : -1;
  const dive = !REDUCED && [from.hash, next.hash].sort().join() === 'inicio,portafolio';  // entre Inicio y Portafolio se pasa por la pantalla del portátil
  busy = true;
  const veil = from.leave(dive);
  if (!dive) leaveLayers([...from.el.querySelectorAll('.t')], dir);
  else if (dir < 0) { from.el.style.zIndex = 3; zoomLayers([...from.el.querySelectorAll('.t')], false); }
  from.lenis?.stop();
  next.el.hidden = false; next.inner.scrollTop = 0; fitScene(next); next.lenis?.resize(); next.lenis?.scrollTo(0, {immediate: true, force: true}); next.lenis?.start();
  from.el.classList.remove('active'); next.el.classList.add('active');
  if (!dive) enterLayers([...next.el.querySelectorAll('.t')], dir);
  else if (dir > 0) {
    zoomLayers([...next.el.querySelectorAll('.t')], true, veil + 60);
    next.inner.style.visibility = 'hidden';  // se dibuja cuando la pantalla ya lo cubre todo: así no frena la cámara
    setTimeout(() => { next.inner.style.visibility = ''; }, veil + 20);
  }
  if (!dive || dir > 0) revealWords(next.el, dive ? veil + 120 : 300);
  cur = to; updateChrome();
  try { history.replaceState(null, '', '#' + next.hash); } catch {}
  next.enter(dive);
  window.setBackdrop();
  // accesibilidad: el foco acompaña a la escena (lectores de pantalla leen su nombre)
  if (!next.el.contains(document.activeElement)) next.el.focus({preventScroll: true});
  setTimeout(() => { from.el.hidden = true; from.el.style.zIndex = ''; from.el.querySelectorAll('.t').forEach(e => e.getAnimations().forEach(a => a.cancel())); }, REDUCED ? 260 : dive ? 900 : 820);
  setTimeout(() => { busy = false; }, REDUCED ? 300 : dive ? 1000 : 950);
  // volver a medir cuando las capas ya llegaron (durante la entrada están desplazadas)
  setTimeout(() => { if (scenes[cur] === next) next.lenis?.resize(); }, REDUCED ? 320 : 1500);
}
window.goScene = go;
// Fondo de marca: el globo del logo cambia de lugar y giro con cada escena
const BD = {inicio: [64, 50, 1, 0], portafolio: [50, 52, .95, 0], servicios: [78, 58, .95, 0], planes: [50, 104, 1.35, 0], nosotros: [16, 62, 1.05, 0], contacto: [84, 46, 1.1, 0]};
const bd = $('backdrop');
window.setBackdrop = () => {
  const [x, y, sc, r] = BD[scenes[cur].hash] || BD.inicio;
  bd.style.setProperty('--bx', x + 'vw'); bd.style.setProperty('--by', y + 'vh'); bd.style.setProperty('--bs', sc);
  bd.style.setProperty('--br', r + 'deg');
  bd.classList.toggle('off', ['inicio', 'portafolio'].includes(scenes[cur].hash));  // la portada trae su propio globo por capas; el portafolio queda limpio
};
if (FINE && !REDUCED) { let pe = null, praf = 0;
  addEventListener('pointermove', e => { pe = e; if (!praf) praf = requestAnimationFrame(() => { praf = 0; bd.style.setProperty('--px', ((pe.clientX / innerWidth - .5) * -26).toFixed(1) + 'px'); bd.style.setProperty('--py', ((pe.clientY / innerHeight - .5) * -18).toFixed(1) + 'px'); }); }, {passive: true}); }
scenes.forEach(s => { s.el.tabIndex = -1; });
// Menú móvil
const menuBtn = $('menuBtn'), menuSheet = $('menuSheet');
function setMenu(open) {
  if (open === !menuSheet.hidden) return;
  menuBtn.setAttribute('aria-expanded', String(open)); menuBtn.setAttribute('aria-label', open ? 'Cerrar menú' : 'Abrir menú');
  if (open) {
    menuSheet.hidden = false;
    (menuSheet.querySelector('a[aria-current="true"]') || menuSheet.querySelector('a')).focus({preventScroll: true});
  } else {
    menuSheet.hidden = true;
  }
}
menuBtn.addEventListener('click', () => setMenu(menuSheet.hidden));
document.addEventListener('click', e => {
  if (!menuSheet.hidden && !e.target.closest('#menuSheet,#menuBtn')) setMenu(false);
  const b = e.target.closest('[data-go]'); if (!b) return;
  e.preventDefault(); setMenu(false); go(b.dataset.go);
});
addEventListener('keydown', e => { if (e.key === 'Escape' && !menuSheet.hidden) { setMenu(false); menuBtn.focus(); } });

// Rueda / trackpad: un gesto = una escena (ignora la inercia que sigue)
const scrollIn = (el, dy) => { const l = scenes[cur].lenis; if (l) l.scrollTo(el.scrollTop + dy); else el.scrollBy({top: dy, behavior: REDUCED ? 'auto' : 'smooth'}); };
const canScroll = (el, dy) => dy > 0 ? el.scrollTop + el.clientHeight < el.scrollHeight - 2 : el.scrollTop > 2;
let acc = 0, lastWheel = 0, tail = false;
addEventListener('wheel', e => {
  if (e.ctrlKey) return;
  const now = performance.now(), gap = now - lastWheel; lastWheel = now;
  if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;  // de lado: es del carrusel
  if (e.target.closest('textarea')) return;
  // ¿queda contenido en esa dirección? (incluye el destino al que Lenis aún se dirige)
  const sc = scenes[cur], l = sc.lenis;
  const overflow = sc.inner.scrollHeight - sc.inner.clientHeight > 2;
  const more = overflow && (canScroll(sc.inner, e.deltaY) || (l ? (e.deltaY > 0 ? l.targetScroll < l.limit - 2 : l.targetScroll > 2) : false));
  if (more) { acc = 0; return; }
  if (busy || (tail && gap < 220)) { acc = 0; return; }
  tail = false;
  acc += e.deltaY;
  if (Math.abs(acc) > 45) { const d = Math.sign(acc); acc = 0; tail = true; go(cur + d); }
}, {passive: true});
// Deslizar en pantallas táctiles
let ty0 = null, tx0 = 0, atEdge = {up: false, down: false};
addEventListener('touchstart', e => { const t = e.touches[0]; ty0 = t.clientY; tx0 = t.clientX; const i = scenes[cur].inner; atEdge = {up: !canScroll(i, -1), down: !canScroll(i, 1)}; }, {passive: true});
addEventListener('touchend', e => {
  if (ty0 === null) return; const t = e.changedTouches[0]; const dy = ty0 - t.clientY, dx = tx0 - t.clientX; ty0 = null;
  if (Math.abs(dy) < 70 || Math.abs(dx) > Math.abs(dy)) return;
  if (e.target.closest('.track,.pj-track,.compo-box,.deck')) { if (Math.abs(dx) > 30) return; }
  if (dy > 0 && atEdge.down) go(cur + 1); else if (dy < 0 && atEdge.up) go(cur - 1);
}, {passive: true});
// Teclado
addEventListener('keydown', e => {
  if (e.defaultPrevented || e.target.closest('input,textarea,select,[role="slider"]')) return;
  if (e.altKey || e.metaKey || e.ctrlKey) return;
  const i = scenes[cur].inner;
  const page = Math.max(120, i.clientHeight * .7);
  if (['ArrowDown', 'PageDown'].includes(e.key) || (e.key === ' ' && !e.target.closest('button,a'))) { e.preventDefault(); if (canScroll(i, 1)) scrollIn(i, page); else go(cur + 1); }
  else if (['ArrowUp', 'PageUp'].includes(e.key)) { e.preventDefault(); if (canScroll(i, -1)) scrollIn(i, -page); else go(cur - 1); }
  else if (e.key === 'Home') go(0); else if (e.key === 'End') go(scenes.length - 1);
});
function fromHash() { const h = location.hash.slice(1); const i = scenes.findIndex(s => s.hash === h); return i; }
addEventListener('hashchange', () => { const i = fromHash(); if (i >= 0) go(i); });

/* ═══ 1 · Inicio: capas + terminal interactiva ═══ */
{
  const scene = byHash('inicio'), stage = $('stage'), lid = $('lapLid'), text = $('heroText');
  // Capas planas a distinta distancia de la cámara. El texto también es una capa, sin parallax
  const layers = [...stage.querySelectorAll('.layer')].map(el => ({el, d: +el.dataset.depth, z: +el.dataset.far}));
  layers.push({el: text, d: 0, z: .85});
  const px = new Spring(0, 90, 16), py = new Spring(0, 90, 16), cam = new Spring(0, 190, 26);  // cam: 0 = portada, 1 = dentro de la pantalla
  const BIG = 3.2;  // ninguna capa se amplía más: antes de llegar ya no se ve
  let S = 3, dx = 0, dy = 0, tween = null;
  // Centro de la pantalla del portátil: punto de fuga de todas las capas
  function measure() {
    const r = stage.getBoundingClientRect(); if (!r.width) return;
    const k = r.width / stage.offsetWidth, w = lid.offsetWidth, h = lid.offsetHeight, ox = lid.offsetLeft + w / 2, oy = lid.offsetTop + h * .37;
    const p = text.parentElement.getBoundingClientRect(), v = scene.el.getBoundingClientRect(), x = r.left + ox * k, y = r.top + oy * k;
    stage.style.setProperty('--ox', ox + 'px'); stage.style.setProperty('--oy', oy + 'px');
    text.style.transformOrigin = `${(x - p.left) / k}px ${(y - p.top) / k}px`;
    dx = (innerWidth / 2 - x) / k; dy = (v.top + v.height / 2 - y) / k;
    S = clamp(Math.max(innerWidth / (w * .775 * k), v.height / (h * .629 * k)) * .75, 1.8, BIG);
  }
  // warm: portada en reposo bajo el velo, para que Chrome la dibuje antes de mover la cámara
  function render(warm) {
    const x = warm ? 0 : cam.x, c = 1 - Math.pow(S, -x), q = c / (1 - 1 / S), amp = FINE ? 22 : 15;
    layers.forEach(L => {
      const s = L.z - c < L.z / BIG ? BIG : L.z / (L.z - c), m = q / S * s / L.z;
      L.el.style.opacity = L.z < 1 ? clamp((BIG - s) / 1.4, 0, 1) : '';
      L.el.style.transform = `translate3d(${(px.x * amp * L.d + dx * m).toFixed(2)}px,${(py.x * amp * .7 * L.d + dy * m).toFixed(2)}px,0) scale(${s.toFixed(4)})`;
    });
    $('heroHint').style.opacity = clamp(1 - x * 5, 0, 1);
    $('termBody').style.opacity = clamp(1 - (x - .07) / .28, 0, 1);
    $('lapSplash').style.opacity = clamp((x - .17) / .2, 0, 1);
    $('lapWipe').style.opacity = warm ? .99 : clamp((x - .62) / .38, 0, 1);  // el color de la pantalla acaba cubriéndolo todo
  }
  const rest = s => Math.abs(s.x - s.t) < .001 && Math.abs(s.v) < .004;
  // Solo dibuja mientras algo se mueve
  const loop = makeLoop(dt => {
    if (tween) { tween.t0 ||= performance.now(); const t = clamp((performance.now() - tween.t0) / tween.ms, 0, 1); cam.x = cam.t = tween.a + (tween.b - tween.a) * tween.fn(t); cam.v = 0; if (t === 1) tween = null; }
    else cam.step(dt);
    px.step(dt); py.step(dt); render();
    if (!tween && rest(px) && rest(py) && rest(cam)) loop.stop();
  });
  const wake = () => { if (scenes[cur] === scene || tween) loop.start(); };
  const look = (x, y) => { x = clamp(x, -1, 1); y = clamp(y, -1, 1); if (Math.abs(x - px.t) + Math.abs(y - py.t) < .012) return; px.t = x; py.t = y; if (!warming) wake(); };
  // La cámara avanza entre las capas hasta la pantalla (1) o vuelve (0). Devuelve los ms que tarda.
  // t0 se fija en el primer fotograma: preparar la otra escena no le roba recorrido
  let warming = 0;
  function dive(to) {
    clearTimeout(warming); warming = 0; measure();
    const a = to ? cam.x : 1;
    tween = {a, b: to, t0: 0, ms: to ? 620 * (1 - a) : 800, fn: !to ? t => 1 - Math.pow(1 - t, 3) : a > .04 ? t => t * (1.4 - .4 * t) : t => t * t * (2 - t)};
    if (to) loop.start();
    else { loop.stop(); render(true); warming = setTimeout(() => { warming = 0; loop.start(); }, 230); }
    return tween.ms;
  }
  new ResizeObserver(() => { measure(); if (!tween) render(); }).observe(stage);
  if (FINE && !REDUCED) addEventListener('pointermove', e => look(e.clientX / innerWidth * 2 - 1, e.clientY / innerHeight * 2 - 1), {passive: true});
  if (!REDUCED) {
    // Con el dedo: las capas siguen el gesto y la cámara empieza a entrar antes de soltar
    let t0 = null;
    scene.el.addEventListener('touchstart', e => { const t = e.touches[0]; t0 = {x: t.clientX, y: t.clientY, edge: !canScroll(scene.inner, 1)}; }, {passive: true});
    scene.el.addEventListener('touchmove', e => { if (!t0 || busy) return; const t = e.touches[0], up = t0.y - t.clientY; look((t.clientX - t0.x) / innerWidth * 2, -up / innerHeight * 2); cam.t = t0.edge ? clamp(up / innerHeight, 0, 1) * .6 : 0; wake(); }, {passive: true});
    ['touchend', 'touchcancel'].forEach(n => scene.el.addEventListener(n, () => { t0 = null; px.t = py.t = cam.t = 0; wake(); }, {passive: true}));
    // Al inclinar el teléfono (el iPhone no avisa sin pedir permiso: ahí queda el gesto con el dedo)
    if (!FINE) {
      let g0 = null, b0 = 0;
      addEventListener('deviceorientation', e => {
        if (e.gamma === null || t0 || scenes[cur] !== scene) return;
        if (g0 === null) { g0 = e.gamma; b0 = e.beta; }
        g0 += (e.gamma - g0) * .01; b0 += (e.beta - b0) * .01;  // se adapta a cómo se sostiene el teléfono
        look((e.gamma - g0) / 16, (e.beta - b0) / 16);
      }, {passive: true});
    }
  }

  // Teclado del portátil: cada tecla se ilumina con lo que se escribe
  const deck = $('lapDeck'), keys = {};
  {
    const half = y => 250 + (y - 332) / 92 * 58, quad = (a, b, y0, y1) => `M${(320 + a * half(y0)).toFixed(1)} ${y0.toFixed(1)}L${(320 + b * half(y0)).toFixed(1)} ${y0.toFixed(1)} ${(320 + b * half(y1)).toFixed(1)} ${y1.toFixed(1)} ${(320 + a * half(y1)).toFixed(1)} ${y1.toFixed(1)}Z`;
    const ROWS = ['esc f1 f2 f3 f4 f5 f6 f7 f8 f9 f10 f11 f12 del', '| 1 2 3 4 5 6 7 8 9 0 - ¿ back:1.8', 'tab:1.5 q w e r t y u i o p ´ + enter:1.4', 'caps:1.8 a s d f g h j k l ñ { }:2', 'shift:2.2 z x c v b n m , . _ shift2:2.6', 'fn ctrl win alt space:5.6 altgr c2 left up right'];
    let y = 341, out = '';
    ROWS.forEach((row, i) => {
      const ks = row.split(' ').map(k => k.split(':')), u = 1.8 / ks.reduce((n, k) => n + +(k[1] || 1), 0), h = i ? 7.6 + i * .5 : 5.5; let x = -.9;
      ks.forEach(([k, w = 1]) => { out += `<path data-k="${k}" d="${quad(x + .005, x + u * w - .005, y, y + h)}"/>`; x += u * w; });
      y += h + 1.5;
    });
    deck.innerHTML = `<defs><linearGradient id="lpDeck" x1="0" y1="0" x2="1" y2="1"><stop offset="0" style="stop-color:var(--lp-1)"/><stop offset="1" style="stop-color:var(--lp-2)"/></linearGradient><linearGradient id="lpHinge" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5E7284"/><stop offset=".35" stop-color="#E2EAF0"/><stop offset="1" stop-color="#33475A"/></linearGradient></defs>
      <rect x="66" y="319" width="508" height="15" rx="4" fill="#0A1420"/><rect x="96" y="318" width="86" height="15" rx="6" fill="url(#lpHinge)"/><rect x="458" y="318" width="86" height="15" rx="6" fill="url(#lpHinge)"/>
      <path d="M70 332H570L628 424H12Z" fill="url(#lpDeck)"/><path d="M70 332.8H570" style="stroke:var(--lp-rim)" stroke-width="1.4"/>
      <path class="well" d="${quad(-.92, .92, 339, y + .8)}"/><g class="keys">${out}</g>
      <path class="pad" d="${quad(-.27, .27, y + 4, 420)}"/>
      <path d="M12 424H628V430Q628 442 614 442H26Q12 442 12 430Z" style="fill:var(--lp-2)"/><path d="M12 424.7H628" style="stroke:var(--lp-rim)" stroke-width="1.4"/><path d="M272 424H368L362 430H278Z" fill="#0A1420" opacity=".6"/>`;
    deck.querySelectorAll('[data-k]').forEach(k => { keys[k.dataset.k] = k; });
  }
  const press = ch => { const k = keys[{' ': 'space', '"': '2', '✓': 'enter', '◐': 'enter', '$': '4'}[ch] || String(ch ?? '').toLowerCase()]; if (!k || REDUCED) return; k.classList.add('on'); setTimeout(() => k.classList.remove('on'), 130); };
  // La tapa se abre, se ve el símbolo y arranca la terminal
  function openLid(delay) {
    if (REDUCED) return;
    lid.animate([{transform: 'scaleY(.02)'}, {transform: 'none'}], {duration: 900, delay, easing: EASE_OUT, fill: 'backwards'});
    $('lapSplash').animate([{opacity: 0, transform: 'scale(.8)'}, {opacity: 1, transform: 'none', offset: .25}, {opacity: 1, transform: 'none', offset: .75}, {opacity: 0, transform: 'scale(.5) translate(-60%,-60%)'}], {duration: 1300, delay: delay + 350, easing: 'ease-in-out', fill: 'backwards'});
  }
  document.querySelectorAll('[data-proj]').forEach(b => b.addEventListener('click', () => { window.pfShow?.(b.dataset.proj); go('portafolio'); }));

  // Terminal
  const out = $('termOut'), input = $('termIn');
  const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const lines = [];
  const print = (html) => { lines.push(html); while (lines.length > 8) lines.shift(); out.innerHTML = lines.join('\n'); };
  const INTRO = [['p', '$ id-studio status'], ['warn', '◐ id-contable   beta'], ['warn', '◐ sigedual      en desarrollo'], ['ok', `✓ ${(window.PROJECTS || []).filter(x => x.status === 'live').length} sistemas   online`], ['dim', 'escribe "ayuda" para ver comandos']];
  let introTimer = null, userTook = false;
  function playIntro() {
    if (REDUCED) { INTRO.forEach(([c, s]) => print(`<span class="${c}">${esc(s)}</span>`)); return; }
    let li = 0, ci = 0; lines.length = 0;
    const tickType = () => {
      if (userTook || li >= INTRO.length) return;
      const [c, s] = INTRO[li]; ci++; if (li !== 1 && li !== 2) press(s[ci - 1]);
      const partial = `<span class="${c}">${esc(s.slice(0, ci))}</span>`;
      if (ci === 1) lines.push(partial); else lines[lines.length - 1] = partial;
      out.innerHTML = lines.join('\n');
      if (ci >= s.length) { li++; ci = 0; introTimer = setTimeout(tickType, 260); } else introTimer = setTimeout(tickType, 34);
    };
    introTimer = setTimeout(tickType, document.documentElement.classList.contains('is-boot') ? 2300 : 1400);
  }
  const CMDS = {
    ayuda: () => { print('<span class="dim">comandos:</span> portafolio · servicios · planes · nosotros · proceso · contacto · proyectos · tema · limpiar'); },
    help: () => CMDS.ayuda(),
    inicio: () => print('<span class="ok">✓ ya estás en inicio</span>'),
    servicios: () => nav('servicios'),
    portafolio: () => nav('portafolio'),
    planes: () => nav('planes'),
    precios: () => nav('planes'),
    nosotros: () => nav('nosotros'),
    equipo: () => nav('nosotros'),
    proyectos: () => { { const PJ = window.PROJECTS || [], n = st => PJ.filter(x => x.status === st).length; print(`<span class="ok">${n('live')} en producción · ${n('beta')} beta · ${n('dev')} en desarrollo</span>`); } print('<span class="dim">escribe "portafolio" para verlos</span>'); },
    proceso: () => { window.showAbout?.('proceso'); nav('nosotros', 'cómo trabajamos'); },
    contacto: () => nav('contacto'),
    tema: () => { window.toggleTheme?.(); print(`<span class="ok">✓ modo ${document.documentElement.dataset.theme === 'light' ? 'claro' : 'oscuro'}</span>`); },
    limpiar: () => { lines.length = 0; out.innerHTML = ''; },
    clear: () => CMDS.limpiar(),
  };
  function nav(h, label = h) { print(`<span class="ok">→ abriendo ${label}…</span>`); setTimeout(() => go(h), 420); }
  function run(raw) {
    const cmd = raw.trim().toLowerCase();
    if (!cmd) return;
    userTook = true; clearTimeout(introTimer);
    print(`<span class="p">$</span> ${esc(cmd)}`);
    (CMDS[cmd] || (() => print(`<span class="warn">comando no encontrado: ${esc(cmd)}</span> · escribe <span class="p">ayuda</span>`)))();
  }
  input.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); press('enter'); run(input.value); input.value = ''; } });
  input.addEventListener('input', e => press((e.data || '').slice(-1)));
  $('termCard').addEventListener('click', () => input.focus({preventScroll: true}));
  document.querySelectorAll('[data-cmd]').forEach(b => b.addEventListener('click', () => {
    if (b.dataset.cmd === 'ayuda') { input.focus({preventScroll: true}); }
    // escribe el comando letra por letra y lo ejecuta
    const c = b.dataset.cmd; let i = 0; input.value = '';
    if (REDUCED) return run(c);
    const typeIt = () => { press(c[i]); input.value = c.slice(0, ++i); if (i < c.length) setTimeout(typeIt, 55); else setTimeout(() => { run(c); input.value = ''; }, 180); };
    typeIt();
  }));
  playIntro();
  scene.enter = fromScreen => {
    if (fromScreen) return dive(0);
    tween = null; cam.x = cam.t = cam.v = 0; measure(); render();
    openLid(document.documentElement.classList.contains('is-boot') ? 900 : 250);
  };
  scene.leave = intoScreen => intoScreen ? dive(1) : loop.stop();
}

/* ═══ 2 · Servicios: selector que recompone la escena y línea del boceto al producto ═══ */
{
  const box = $('compoBox'), wipe = $('wipe'), real = $('compo'), W = 560, REST = .36;
  fitScale(box, 580, 470, 1.22);
  const bars = $('bars'); for (let i = 0; i < 30; i++) { const h = i === 17 ? 62 : 82 + Math.round(Math.abs(Math.sin(i * 1.7)) * 18); bars.insertAdjacentHTML('beforeend', `<i class="${i === 17 ? 'w' : ''}" style="height:${h}%"></i>`); }
  // El boceto es la misma composición dibujada en líneas (.draft); la línea decide cuánto se ve de cada una
  const draft = real.cloneNode(true); draft.classList.add('draft'); draft.querySelectorAll('[id]').forEach(el => el.removeAttribute('id')); draft.removeAttribute('id');
  wipe.before(draft);
  const layers = [real, draft].flatMap(f => [...f.querySelectorAll('.set > *')]);
  const x = new Spring(REDUCED ? REST : 1, 26, 10), cx = new Spring(0, 70, 14), cy = new Spring(0, 70, 14);  // x: parte de boceto a la vista
  let drag = null;
  function apply() {
    const X = clamp(x.x, 0, 1) * W, far = (x.x - REST) * 26;
    real.style.clipPath = `inset(-90px -90px -90px ${X.toFixed(1)}px)`; draft.style.clipPath = `inset(-90px ${(W - X).toFixed(1)}px -90px -90px)`;
    wipe.style.transform = `translateX(${X.toFixed(1)}px)`;
    layers.forEach(el => { const z = +el.dataset.z; el.style.translate = `${((cx.x + far) * z).toFixed(1)}px ${(cy.x * z).toFixed(1)}px`; });
  }
  const still = s => Math.abs(s.v) < .004 && Math.abs(s.t - s.x) < .002;
  const loop = makeLoop(dt => { [x, cx, cy].forEach(s => s.step(dt)); apply(); if (!drag && [x, cx, cy].every(still)) loop.stop(); });
  function move(to, fast) {
    x.t = clamp(to, 0, 1); x.k = fast ? 420 : 26; x.c = fast ? 40 : 10;
    const n = Math.round(x.t * 100); wipe.setAttribute('aria-valuenow', n); wipe.setAttribute('aria-valuetext', `${n} % boceto, ${100 - n} % producto terminado`);
    if (REDUCED) { x.x = x.t; apply(); } else loop.start();
  }
  const at = e => { const r = real.parentElement.getBoundingClientRect(); return (e.clientX - r.left) / r.width; };
  box.addEventListener('pointerdown', e => { if (!e.button) drag = {x: e.clientX, from: x.t, w: real.parentElement.getBoundingClientRect().width, on: false}; });
  box.addEventListener('pointermove', e => {
    if (!drag) return;
    if (!drag.on && Math.abs(e.clientX - drag.x) > 6) { drag.on = true; box.setPointerCapture(e.pointerId); }
    if (drag.on) move(drag.from + (e.clientX - drag.x) / drag.w, true);
  });
  box.addEventListener('pointerup', e => { if (drag && !drag.on) move(at(e)); drag = null; });
  box.addEventListener('pointercancel', () => { drag = null; });
  addEventListener('pointerup', () => { drag = null; });
  wipe.addEventListener('keydown', e => { const d = {ArrowRight: .1, ArrowUp: .1, ArrowLeft: -.1, ArrowDown: -.1}[e.key]; if (d) { e.preventDefault(); move(x.t + d, true); } });
  const tabs = [...document.querySelectorAll('.tab')], sets = k => [real, draft].map(f => f.querySelector(`[data-set=${k}]`));
  const COL = {sw: 'var(--signal)', wb: 'var(--violet)', mt: 'var(--online)'};
  let curK = 'sw', switching = false;
  function select(k, focus) {
    if (k === curK || switching) return;
    const idx = tabs.findIndex(t => t.dataset.k === k), prevIdx = tabs.findIndex(t => t.dataset.k === curK), dir = idx > prevIdx ? 1 : -1;
    tabs.forEach(t => { const on = t.dataset.k === k; t.setAttribute('aria-selected', on); t.tabIndex = on ? 0 : -1; });
    if (focus) tabs[idx].focus();
    $('svcGlow').style.setProperty('--svc', COL[k]);
    const a = sets(curK), b = sets(k); switching = true;
    const outEls = a.flatMap(s => [...s.children]);
    outEls.forEach(el => { const z = +el.dataset.z; el.getAnimations().forEach(x => x.cancel()); el.animate([{transform: 'none', opacity: 1}, {transform: `translate3d(${-dir * (40 + 120 * z)}px,${-10 * z}px,0) rotate(${-dir * 4 * z}deg)`, opacity: 0}], {duration: REDUCED ? 150 : 380 + z * 120, easing: EASE_IN, fill: 'forwards'}); });
    setTimeout(() => {
      a.forEach(s => { s.hidden = true; }); outEls.forEach(el => el.getAnimations().forEach(x => x.cancel()));
      b.forEach(s => { s.hidden = false; });
      if (!REDUCED) { x.x = 1; x.v = 0; } move(REST);  // cada servicio empieza en boceto y llega a producción
      b.flatMap(s => [...s.children]).forEach(el => { const z = +el.dataset.z; el.animate([{transform: `translate3d(${dir * (60 + 160 * z)}px,${14 * z}px,0) rotate(${dir * 5 * z}deg)`, opacity: 0}, {transform: 'none', opacity: 1}], {duration: REDUCED ? 180 : 900, delay: REDUCED ? 0 : z * 110, easing: EASE_OUT, fill: 'backwards'}); });
      curK = k; switching = false;
      setTimeout(() => window.fitScene(), 650);  // la pestaña abierta cambia el alto
    }, REDUCED ? 150 : 420);
  }
  tabs.forEach((t, i) => {
    t.addEventListener('click', e => {
      const q = e.target.closest('.quote');
      if (q && t.getAttribute('aria-selected') === 'true') { window.presetWizard?.(q.dataset.quote); go('contacto'); return; }
      select(t.dataset.k);
    });
    t.addEventListener('keydown', e => {
      if (e.key === 'ArrowDown' || e.key === 'ArrowRight') { e.preventDefault(); select(tabs[(i + 1) % 3].dataset.k, true); }
      if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') { e.preventDefault(); select(tabs[(i + 2) % 3].dataset.k, true); }
    });
    t.tabIndex = i === 0 ? 0 : -1;
  });
  // Con ratón, las capas acompañan al cursor
  if (FINE && !REDUCED) addEventListener('pointermove', e => { if (scenes[cur] !== byHash('servicios')) return; cx.t = (.5 - e.clientX / innerWidth) * 22; cy.t = (.5 - e.clientY / innerHeight) * 14; loop.start(); }, {passive: true});
  byHash('servicios').enter = () => { if (!REDUCED) { x.x = 1; x.v = 0; apply(); } setTimeout(() => move(REST), REDUCED ? 0 : 900); };
  byHash('servicios').leave = () => loop.stop();
  apply(); move(REST); loop.stop();
}

/* ═══ 3 · Portafolio: carrusel nativo con tres capas por proyecto ═══ */
const P = window.PROJECTS || [];
{
  const track = $('pjTrack');
  const CATS = [['all', 'Todos'], ['gestion', 'Gestión'], ['tiendas', 'Tiendas'], ['apps', 'Apps'], ['webs', 'Webs']];
  $('filters').innerHTML = CATS.map(([k, l]) => `<button aria-pressed="${k === 'all'}" data-k="${k}">${l}<sup>${k === 'all' ? P.length : P.filter(p => p.k === k).length}</sup></button>`).join('');
  const r = (x, y, w, h, c = 'n', rx = 5) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" class="${c}"/>`, o = (x, y, R, c = 'c') => `<circle cx="${x}" cy="${y}" r="${R}" class="${c}"/>`, p = (d, c = 's') => `<path d="${d}" class="${c}"/>`;
  const rep = (n, f) => Array.from({length: n}, (_, i) => f(i)).join('');
  // Ventana: esquema de la interfaz según el tipo, sin cifras
  const WIN = {
    gestion: r(0, 0, 84, 260, 'b', 0) + r(18, 20, 30, 30, 'c', 8) + r(18, 68, 48, 9, 'c') + rep(4, i => r(18, 90 + i * 22, 48, 9)) + r(106, 24, 130, 14) + r(306, 20, 74, 22, 'c', 11) + rep(6, i => r(106, 62 + i * 30, 274, 20, 'b') + r(114, 68 + i * 30, 70 + i * 23 % 50, 8) + r(318, 68 + i * 30, 50, 8, i % 3 ? 'n' : 'c2')),
    tiendas: r(20, 20, 90, 14, 'c') + rep(3, i => r(250 + i * 46, 22, 34, 9)) + rep(6, i => r(20 + i % 3 * 124, 54 + (i / 3 | 0) * 104, 112, 70, i % 4 ? 'b' : 'c2', 10) + r(20 + i % 3 * 124, 131 + (i / 3 | 0) * 104, 66, 8)),
    apps: r(14, 18, 40, 190, 'b', 12) + rep(5, i => o(34, 40 + i * 34, 9, i ? 'n' : 'c')) + rep(40, i => o(84 + i % 10 * 32, 34 + (i / 10 | 0) * 48, 2, 'n')) + r(110, 50, 120, 84, 'c2', 14) + r(196, 98, 130, 90, 'b', 14),
    webs: r(0, 0, 400, 150, 'c2', 0) + r(28, 40, 190, 18, 'c') + r(28, 68, 140, 12) + r(28, 98, 82, 26, 'c', 13) + rep(3, i => r(28 + i * 120, 172, 104, 60, 'b', 10)),
  };
  // Detalle que sale de la ventana: lo que hace cada sistema
  const ART = {
    'ID Contable': r(24, 22, 152, 16, 'c') + p('M100 50V122', 'l') + rep(4, i => r(24, 54 + i * 17, 60 - i * 9, 8) + r(116, 54 + i * 17, 34 + i * 8, 8, i > 2 ? 'c' : 'n')) + p('M24 128H176', 's'),
    Carnets: r(22, 24, 156, 102, 'b', 12) + r(36, 42, 46, 58, 'c2', 8) + o(59, 62, 11) + p('M41 100C41 80 77 80 77 100Z', 'c') + r(94, 46, 66, 9) + r(94, 64, 48, 9) + r(94, 82, 58, 9) + p('M14 112H186'),
    Asistencia: rep(20, i => r(26 + i % 5 * 31, 24 + (i / 5 | 0) * 27, 24, 20, [3, 8, 19].includes(i) ? 'n' : i % 7 === 4 ? 'c' : 'c2')),
    'Consultas Cosechas': p('M64 92C66 60 88 36 122 26C116 52 118 70 128 88') + p('M122 26C142 18 164 24 172 38C152 46 132 42 122 26Z', 'c2') + o(62, 104, 25) + o(130, 104, 25),
    STRIDE: p('M30 92C28 74 34 58 46 54L78 50C92 68 112 76 140 80C162 83 174 90 174 106H30Z', 'c') + r(26, 108, 152, 13, 'n', 6) + p('M88 60 100 52M100 69 112 60M113 75 124 67', 'l'),
    'Eternal Garden': rep(6, i => `<ellipse cx="100" cy="44" rx="15" ry="25" class="${i % 2 ? 'c2' : 'c'}" transform="rotate(${i * 60} 100 72)"/>`) + o(100, 72, 13, 'b') + rep(4, i => o(58 + i * 28, 132, 7, ['c', 'c2', 'n', 'b'][i])),
    Prisma: ['#4F86E8', '#3EE6C4', '#FFB547', '#F95A8A', '#9B6BFF'].map((f, i) => `<rect x="84" y="22" width="32" height="102" rx="8" fill="${f}" transform="rotate(${i * 22 - 44} 100 124)"/>`).join('') + o(100, 112, 5, 'b'),
    Kinetic: p('M100 24 146 50 100 76 54 50Z', 'c') + p('M54 50 100 76V128L54 102Z', 'c2') + p('M146 50 100 76V128L146 102Z', 'n') + p('M20 118H40L54 102M146 102 160 118H180', 'l') + o(20, 118, 6) + o(180, 118, 6),
    'Gestor de Ventas': r(40, 22, 120, 84, 'c', 6) + r(48, 30, 49, 68, 'b', 2) + r(103, 30, 49, 68, 'b', 2) + p('M58 84 84 46M114 84 140 46', 'l') + p('M40 124H160M40 116V132M160 116V132'),
    Inventario: `<circle cx="74" cy="66" r="31" class="s" style="stroke-width:14;stroke-linecap:butt;stroke-dasharray:12.17 12.17"/><circle cx="74" cy="66" r="21" class="s" style="stroke-width:12"/>` + r(112, 78, 56, 46, 'c2', 6) + r(134, 78, 12, 18, 'c', 2) + r(28, 118, 76, 7) + r(124, 48, 44, 24, 'n', 6),
    'fly_vision.cl': p('M62 44 138 106M138 44 62 106') + rep(4, i => `<circle cx="${i % 2 ? 144 : 56}" cy="${i > 1 ? 110 : 40}" r="21" class="s"/>`) + r(80, 56, 40, 38, 'n', 12) + o(100, 75, 10),
    SIGEDUAL: p('M100 52V74M50 96V74H150V96', 'l') + r(72, 24, 56, 30, 'c', 9) + r(24, 96, 52, 30, 'c2', 9) + r(124, 96, 52, 30, 'c2', 9) + r(84, 35, 32, 8, 'b') + r(36, 107, 28, 8) + r(136, 107, 28, 8),
    'LF Acceso Style': p('M74 28 36 46 48 76 62 70V126H138V70L152 76 164 46 126 28C120 44 80 44 74 28Z', 'c') + r(88, 74, 24, 24, 'b', 6),
  };
  const ST = {live: ['st-live', 'En producción'], beta: ['st-beta', 'Beta'], dev: ['st-dev', 'En desarrollo']};
  const e = t => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;'), btn = (u, k, t) => `<a class="btn btn-${k}" href="${e(u)}" target="_blank" rel="noopener">${t}</a>`;
  const all = P.map(q => {
    const el = document.createElement('article'), [cls, txt] = ST[q.status];
    el.className = 'pj'; el.style.setProperty('--c', q.color); el.setAttribute('role', 'group'); el.p = q;
    el.innerHTML = `<div class="pj-stage" aria-hidden="true">
        <div class="pj-far"><b></b><svg viewBox="0 0 100 100" preserveAspectRatio="none"><ellipse cx="50" cy="66" rx="54" ry="25" transform="rotate(-7 50 66)" fill="none" stroke="currentColor" stroke-width="2" vector-effect="non-scaling-stroke"/></svg></div>
        <div class="pj-win"><div class="winbar"><i></i><i></i><i></i><span>${q.url ? e(q.url.replace(/^https?:\/\/(www\.)?|\/$/g, '')) : e(q.name)}</span></div><svg viewBox="0 0 400 240" preserveAspectRatio="xMidYMin slice">${WIN[q.k] || WIN.gestion}</svg></div>
        ${ART[q.name] ? `<svg class="pj-art" viewBox="0 0 200 150">${ART[q.name]}</svg>` : ''}
      </div>
      <div class="pj-info"><span class="p-status ${cls}"><i></i>${txt}</span><h3 class="p-name">${e(q.name)}</h3><p class="p-desc">${e(q.desc)}</p><div class="p-stack">${e([q.cat, ...q.stack].join(' · '))}</div>
        <div class="p-links">${q.url ? btn(q.url, 'primary', 'Ver en vivo <span class="arr">↗</span>') : '<span class="btn btn-ghost">Próximamente</span>'}${q.repo ? btn(q.repo, 'ghost', 'Código') : ''}</div></div>`;
    return el;
  });
  track.append(...all);
  const index = $('pjIndex');
  index.innerHTML = P.map(q => `<button style="--c:${e(q.color)}"><i></i>${e(q.name)}</button>`).join('');
  const swap = () => { if (!REDUCED) track.animate([{opacity: 0, translate: '40px 0'}, {opacity: 1, translate: '0 0'}], {duration: 520, easing: EASE_OUT}); };
  let list = all, at = 0;
  function mark(i) {
    at = i; $('pIdx').textContent = String(i + 1).padStart(2, '0'); $('pTot').textContent = list.length; $('pName').textContent = '· ' + list[i].p.name;
    $('prevBtn').disabled = i === 0; $('nextBtn').disabled = i === list.length - 1;
    all.forEach((el, n) => index.children[n].setAttribute('aria-current', String(el === list[i])));
  }
  function show(i, smooth = !REDUCED) {
    i = clamp(i, 0, list.length - 1); const el = list[i]; mark(i);
    track.scrollTo({left: el.offsetLeft - (track.clientWidth - el.offsetWidth) / 2, behavior: smooth ? 'smooth' : 'instant'});
  }
  function setFilter(k) {
    document.querySelectorAll('#filters button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.k === k)));
    list = k === 'all' ? all : all.filter(el => el.p.k === k);
    all.forEach((el, n) => { el.hidden = index.children[n].hidden = !list.includes(el); });
    list.forEach((el, i) => { el.querySelector('.pj-far b').textContent = String(i + 1).padStart(2, '0'); el.setAttribute('aria-label', `${el.p.name}, ${i + 1} de ${list.length}`); });
    show(0, false); swap();
  }
  const seen = new IntersectionObserver(es => es.forEach(x => { if (x.isIntersecting) mark(list.indexOf(x.target)); }), {root: track, rootMargin: '0px -50%'});
  all.forEach(el => seen.observe(el));
  setFilter('all');
  window.pfShow = name => { setFilter('all'); show(Math.max(0, list.findIndex(el => el.p.name === name)), false); };
  $('filters').addEventListener('click', ev => { const b = ev.target.closest('button'); if (b) setFilter(b.dataset.k); });
  index.addEventListener('click', ev => {
    const i = list.indexOf(all[[...index.children].indexOf(ev.target.closest('button'))]); if (i < 0 || i === at) return;
    if (Math.abs(i - at) === 1) show(i); else { show(i, false); swap(); }  // de lejos se salta directo, sin pasar por los de en medio
  });
  $('prevBtn').onclick = () => show(at - 1);
  $('nextBtn').onclick = () => show(at + 1);
  addEventListener('keydown', ev => {  // en toda la sección, no solo con el foco en el carrusel
    const d = {ArrowLeft: -1, ArrowRight: 1}[ev.key];
    if (d && scenes[cur].hash === 'portafolio' && menuSheet.hidden && !ev.altKey && !ev.ctrlKey && !ev.metaKey) { ev.preventDefault(); show(at + d); }
  });
  track.addEventListener('click', ev => { const i = list.indexOf(ev.target.closest('.pj')); if (i >= 0 && i !== at) { ev.preventDefault(); show(i); } });  // tocar el proyecto que asoma lo trae al centro
  byHash('portafolio').enter = () => show(at, false);
}

/* ═══ 4 · Proceso: línea de tiempo arrastrable ═══ */
{
  const STEPS = [
    {t: 'Descubrir', d: 'Entendemos tu negocio, tus procesos y qué tiene que resolver el sistema.', items: [['01', 'Reunión inicial', 'Conversamos sobre tu negocio'], ['02', 'Mapa de procesos', 'Cómo trabajas hoy'], ['03', 'Propuesta y alcance', 'Qué haremos y en qué orden']]},
    {t: 'Diseñar', d: 'Prototipos navegables que apruebas antes de escribir una línea de código.', items: [['◧', 'Prototipo navegable', 'Lo pruebas como si fuera real'], ['◐', 'Diseño visual', 'Con tu marca y tus colores'], ['✓', 'Tu aprobación', 'Antes de programar']]},
    {t: 'Construir', d: 'Desarrollo por etapas, con versiones de prueba que puedes usar desde el celular.', items: [['⌁', 'Versiones de prueba', 'Un enlace para probar avances'], ['↻', 'Avances semanales', 'Siempre sabes en qué va'], ['▣', 'Pruebas en tu celular', 'Como lo usará tu equipo']]},
    {t: 'Operar', d: 'Publicamos, monitoreamos y mejoramos. Tu sistema sigue en línea.', items: [['↗', 'Publicación', 'En tu dominio y en la nube'], ['●', 'Monitoreo', 'Detectamos fallas antes que tú'], ['+', 'Mejoras continuas', 'El sistema crece con tu negocio']]}
  ];
  const track = $('track'), handle = $('handle'), fill = $('fill'), deliv = $('deliv');
  const v = new Spring(0, 38, 12.4); let shown = -1, drag = false;
  const labels = [...$('labels').children];
  function render(idx) {
    const s = STEPS[idx];
    $('procNum').innerHTML = `<b>0</b>${idx + 1}`; $('procTitle').textContent = s.t; $('procDesc').textContent = s.d;
    deliv.innerHTML = s.items.map(([ic, b, sm], k) => `<div class="dcard" data-k="${k}"><i>${ic}</i><div><b>${b}</b><small>${sm}</small></div></div>`).join('');
    labels.forEach((l, k) => l.setAttribute('aria-current', String(k === idx)));
    track.setAttribute('aria-valuenow', idx + 1); track.setAttribute('aria-valuetext', `Etapa ${idx + 1}: ${s.t}`);
    track.querySelectorAll('.stop').forEach((st, k) => st.classList.toggle('on', k <= idx));
    if (!REDUCED && shown !== -1) {
      [...deliv.children].forEach((c, k) => c.animate([{transform: 'translate3d(28px,14px,0) scale(.98)', opacity: 0}, {transform: 'none', opacity: 1}], {duration: 1150, delay: 120 + k * 140, easing: 'cubic-bezier(.22,1,.36,1)', fill: 'backwards'}));
      [...$('procText').children].forEach((c, k) => c.animate([{transform: 'translate3d(0,12px,0)', opacity: 0}, {transform: 'none', opacity: 1}], {duration: 900, delay: k * 90, easing: 'cubic-bezier(.22,1,.36,1)', fill: 'backwards'}));
    }
  }
  function apply() {
    const x = clamp(v.x, 0, 3), pct = x / 3 * 100;
    handle.style.left = pct + '%'; fill.style.width = pct + '%';
    const idx = Math.round(x);
    if (idx !== shown) { shown = idx; render(idx); }
    const f = x - idx;  // desplazamiento fraccional: las capas se separan según su profundidad
    [...deliv.children].forEach((c, k) => { c.style.translate = `${(-f * (30 + k * 40)).toFixed(1)}px 0`; });
    $('procText').style.translate = `${(-f * 24).toFixed(1)}px 0`;
  }
  const toVal = clientX => { const r = track.getBoundingClientRect(); return clamp((clientX - r.left) / r.width * 3, 0, 3); };
  track.addEventListener('pointerdown', e => { drag = true; track.setPointerCapture(e.pointerId); v.t = toVal(e.clientX); if (REDUCED) { v.x = Math.round(v.t); v.t = v.x; } });
  track.addEventListener('pointermove', e => { if (drag) v.t = toVal(e.clientX); });
  const up = () => { if (!drag) return; drag = false; v.t = Math.round(v.t); };
  track.addEventListener('pointerup', up); track.addEventListener('pointercancel', up);
  track.addEventListener('keydown', e => {
    if (['ArrowRight', 'ArrowUp'].includes(e.key)) { e.preventDefault(); v.t = clamp(Math.round(v.t) + 1, 0, 3); }
    if (['ArrowLeft', 'ArrowDown'].includes(e.key)) { e.preventDefault(); v.t = clamp(Math.round(v.t) - 1, 0, 3); }
    if (REDUCED) { v.x = v.t; apply(); }
  });
  labels.forEach((l, k) => l.addEventListener('click', () => { v.t = k; if (REDUCED) { v.x = k; apply(); } }));
  const loop = makeLoop(dt => { v.step(dt); apply(); });
  render(0); shown = 0; apply();
  window.procLoop = loop;
}

/* ═══ Utilidades de contenido ═══ */
const escH = v => String(v ?? '').replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
// Control segmentado (pestañas): clic y flechas izquierda/derecha
function segmented(root, onChange) {
  const btns = [...root.querySelectorAll('[role="tab"]')];
  const set = (b, focus) => { btns.forEach(x => { const on = x === b; x.setAttribute('aria-selected', String(on)); x.tabIndex = on ? 0 : -1; }); if (focus) b.focus(); onChange(b.dataset.k); };
  btns.forEach((b, i) => {
    b.addEventListener('click', () => { if (b.getAttribute('aria-selected') !== 'true') set(b); });
    b.addEventListener('keydown', e => {
      if (e.key === 'ArrowRight') { e.preventDefault(); set(btns[(i + 1) % btns.length], true); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); set(btns[(i - 1 + btns.length) % btns.length], true); }
    });
  });
  return k => { const b = btns.find(x => x.dataset.k === k); if (b && b.getAttribute('aria-selected') !== 'true') set(b); };
}
// Cambia el contenido de un panel con un deslizamiento por capas
function swapIn(el, dir) {
  if (REDUCED) return;
  [...el.children].forEach((c, i) => c.animate([{transform: `translate3d(${dir * 46}px,10px,0)`, opacity: 0}, {transform: 'none', opacity: 1}], {duration: 760, delay: i * 60, easing: EASE_OUT, fill: 'backwards'}));
}

/* ═══ 4 · Planes: cada servicio elegido es una capa más de la pila ═══ */
{
  let PL = window.PLANS || {servicios: [], productos: []}, PACKS = window.PACKS || [], touched = false;
  const list = $('plans'), pile = $('pile'), goBtn = $('kitGo');
  let k = 'servicios', picked = [], shown = 0;  // picked: posiciones elegidas; la última está delante
  const clp = t => +(/\$([\d.]+)/.exec(t)?.[1] || '0').replace(/\./g, ''), money = n => '$' + n.toLocaleString('es-CL');
  const packs = () => k === 'servicios' ? PACKS.map(q => ({...q, ids: (q.incluye || []).map(n => PL[k].findIndex(p => p.name === n))})).filter(q => q.ids.length && !q.ids.includes(-1)) : [];
  const has = q => q.ids.every(i => picked.includes(i));
  const same = (i, j) => k === 'productos' || (PL[k][i].grupo && PL[k][i].grupo === PL[k][j].grupo);
  // Dibujo de cada servicio: por su nombre en content.js, o por `art` si se le cambió el nombre desde la app
  const ART = {
    'Sitio web informativo': ['var(--blue)', '<rect x="4" y="4" width="112" height="76" rx="8" class="b"/><path d="M4 18V12a8 8 0 0 1 8-8H108a8 8 0 0 1 8 8V18Z" class="n"/><rect x="16" y="30" width="56" height="9" rx="4" class="c"/><rect x="16" y="45" width="40" height="6" rx="3" class="n"/><rect x="16" y="58" width="28" height="11" rx="5.5" class="c"/><rect x="80" y="30" width="26" height="39" rx="5" class="c2"/>'],
    'Tienda online': ['var(--signal)', '<path d="M46 32V24a14 14 0 0 1 28 0V32" class="l"/><path d="M32 28H88L94 80H26Z" class="c"/><rect x="46" y="44" width="28" height="7" rx="3.5" class="b"/><rect x="78" y="52" width="38" height="20" rx="6" class="n" transform="rotate(-10 97 62)"/>'],
    'Aplicación a medida': ['var(--online)', '<rect x="4" y="4" width="88" height="76" rx="8" class="b"/><rect x="12" y="12" width="14" height="60" rx="4" class="n"/><rect x="36" y="48" width="9" height="24" rx="3" class="c2"/><rect x="49" y="36" width="9" height="36" rx="3" class="c"/><rect x="62" y="24" width="9" height="48" rx="3" class="c"/><rect x="82" y="26" width="34" height="54" rx="7" class="n"/><rect x="88" y="33" width="22" height="16" rx="4" class="c"/><rect x="88" y="55" width="22" height="5" rx="2.5" class="b"/><rect x="88" y="65" width="14" height="5" rx="2.5" class="b"/>'],
    'Identidad visual': ['var(--amber)', '<circle cx="36" cy="42" r="30" class="c"/><path d="M28 30 41 42 28 54" fill="none" stroke="var(--bg)" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/><rect x="76" y="12" width="40" height="16" rx="5" class="c"/><rect x="76" y="34" width="40" height="16" rx="5" class="c2"/><rect x="76" y="56" width="40" height="16" rx="5" class="n"/>'],
    Mantenimiento: ['var(--steel)', '<path d="M60 4 94 17V42C94 61 79 74 60 81 41 74 26 61 26 42V17Z" class="c2"/><path d="M45 43 56 54 77 31" class="s"/>'],
  };
  const art = p => ART[p.art || p.name], color = p => (art(p) || ['var(--signal)'])[0];
  function quote() {
    const ps = [...picked].sort((a, b) => a - b).map(i => PL[k][i]), pack = packs().find(has);
    let once = pack ? clp(pack.price) - pack.ids.reduce((s, i) => s + clp(PL[k][i].price), 0) : 0, month = 0;
    ps.forEach(p => { if (/mes/.test(p.period)) month += clp(p.price); else once += clp(p.price); });
    const names = [...(pack ? [pack.name] : []), ...ps.map(p => p.name).filter(n => !pack || !pack.incluye.includes(n))];
    return {ps, pack, once, month, names};
  }
  function paint(btn) {
    const {ps, pack, once, month, names} = quote(), p0 = ps[0];
    list.querySelectorAll('[data-i]').forEach(b => b.setAttribute('aria-pressed', String(picked.includes(+b.dataset.i))));
    list.querySelectorAll('[data-pack]').forEach(b => b.setAttribute('aria-pressed', String(has(packs()[b.dataset.pack]))));
    pile.style.setProperty('--n', Math.max(1, picked.length));
    [...pile.children].forEach((el, i) => {
      const z = picked.indexOf(i), was = el.classList.contains('on');
      el.classList.toggle('on', z >= 0); if (z < 0) return;
      el.style.setProperty('--z', z);
      if (was || !btn || REDUCED) return;
      // la capa nueva sale de la fila que se tocó y cae encima de la pila
      const a = btn.getBoundingClientRect(), b = pile.getBoundingClientRect();
      el.animate([{translate: `${(a.left - b.left).toFixed()}px ${(a.top - b.top - z * 44).toFixed()}px`, scale: .82, opacity: 0}, {opacity: 1, offset: .35}, {translate: '0 0', scale: 1, opacity: 1}], {duration: 720, easing: EASE_OUT});
    });
    const main = once || month, extra = [once && month ? `+ ${money(month)} al mes` : '', main && !once ? 'al mes' : '', pack ? pack.save : ''].filter(Boolean);
    $('kitSum').innerHTML = !p0 ? '<small>Tu proyecto</small><b>Toca lo que necesitas</b>' : main ? `<small>Tu proyecto, desde</small><b>$<i></i></b>${extra.map(t => `<span${t === pack?.save ? ' class="save"' : ''}>${escH(t)}</span>`).join('')}` : `<small>${escH(p0.name)}</small><b>${escH(p0.price)}</b><span>${escH(p0.period)}</span>`;
    if (p0 && main) countUp($('kitSum').querySelector('i'), main, 520, 0, shown || main);
    shown = main;
    $('kitSay').textContent = !p0 ? 'No has elegido nada' : `${names.join(' + ')}: ${main ? ['desde ' + money(main), ...extra].join(', ') : p0.price}`;
    goBtn.innerHTML = p0?.payUrl && ps.length === 1 ? 'Contratar <span class="arr">↗</span>' : p0 ? 'Cotizar <span class="arr">→</span>' : 'Cuéntanos tu caso <span class="arr">→</span>';
  }
  function pick(ids, btn) {
    touched = true;
    const off = ids.every(i => picked.includes(i));
    picked = picked.filter(i => !ids.includes(i) && (off || !ids.some(j => same(i, j)))); if (!off) picked.push(...ids);
    paint(btn);
  }
  function render(to, dir = 0) {
    const kit = $('planPanel'), h = dir && to === 'productos' && innerWidth > 960 ? kit.offsetHeight : 0;
    k = to; const L = PL[k] || []; shown = 0;
    list.innerHTML = L.map((p, i) => `<button class="piece" type="button" data-i="${i}" style="--c:${color(p)}"><i aria-hidden="true"></i><b>${escH(p.name)}${p.featured ? '<em>Más elegido</em>' : ''}${p.provisional ? '<em class="ex">Ejemplo</em>' : ''}</b><span>${escH(p.price)}${/mes/.test(p.period) ? '<small>al mes</small>' : ''}</span></button>`).join('')
      + packs().map((q, i) => `<button class="piece" type="button" data-pack="${i}" style="--c:var(--signal)"><i aria-hidden="true"></i><b>${escH(q.name)}<small>${escH(q.incluye.join(' + '))}</small></b><span>${escH(q.price)}<small class="save">${escH(q.save)}</small></span></button>`).join('');
    pile.innerHTML = L.map((p, i) => `<article class="slab" style="--c:${color(p)}"><button class="slab-top" type="button" data-front="${i}"><i aria-hidden="true"></i><b>${escH(p.name)}</b><span>${escH(p.price)}</span></button>
      <div class="slab-in">${art(p) ? `<svg viewBox="0 0 120 84" aria-hidden="true">${art(p)[1]}</svg>` : ''}<p>${escH(p.desc)}</p><ul>${(p.features || []).map(f => `<li>${escH(f)}</li>`).join('')}</ul></div></article>`).join('');
    pile.style.setProperty('--max', k === 'productos' ? 1 : new Set(L.map(p => p.grupo || p.name)).size);
    picked = L.length ? [Math.max(0, L.findIndex(p => p.featured))] : [];
    paint(); if (dir) { swapIn(list, dir); pile.animate([{translate: `${dir * 46}px 0`, opacity: 0}, {translate: '0 0', opacity: 1}], {duration: REDUCED ? 1 : 760, easing: EASE_OUT}); }
    kit.nextElementSibling.style.marginBottom = h ? h - kit.offsetHeight + 'px' : '';  // en escritorio, Productos conserva el alto y la escena no se mueve
    if (!h) setTimeout(() => window.fitScene(), 0);
  }
  segmented($('planSeg'), to => render(to, to === 'productos' ? 1 : -1));
  list.addEventListener('click', e => { const b = e.target.closest('.piece'); if (b) pick(b.dataset.i ? [+b.dataset.i] : packs()[b.dataset.pack].ids, b); });
  // tocar una capa de atrás la trae al frente
  pile.addEventListener('click', e => { const b = e.target.closest('[data-front]'); if (!b) return; const i = +b.dataset.front; picked = [...picked.filter(j => j !== i), i]; paint(); });
  goBtn.addEventListener('click', e => {
    const {ps, pack, names} = quote();
    if (ps.length === 1 && ps[0].payUrl) { goBtn.href = ps[0].payUrl; goBtn.target = '_blank'; goBtn.rel = 'noopener'; return; }
    e.preventDefault();
    if (ps.length) window.presetWizard?.((pack || ps[0]).tipo || 'Otro / aún no sé', names.join(' + ').slice(0, 80));  // la base admite 80 caracteres
    go('contacto');
  });
  render('servicios');
  // Cambia la lista sin perder lo que el visitante ya había elegido
  window.setPlans = (plans, newPacks) => {
    const names = picked.map(i => PL[k][i].name);
    PL = plans; PACKS = newPacks; $('planSeg').hidden = !PL.productos.length; render(PL[k].length ? k : 'servicios');
    if (touched) { picked = names.map(n => PL[k].findIndex(p => p.name === n)).filter(i => i >= 0); paint(); }
  };
}

/* ═══ Planes y servicios editados desde la app de clientes ═══ */
// Si no se pueden leer, quedan los de content.js y los textos de index.html
{
  const DOC = 'https://firestore.googleapis.com/v1/projects/id-studio-53f5a/databases/(default)/documents/publico/planes?key=AIzaSyAjCxtWTbctqsXX3ohIcbcFeDe8-jFxcnk';
  const https = u => /^https:\/\//.test(u) ? u : null;
  fetch(DOC, {cache: 'no-store'}).then(r => r.ok ? r.json() : Promise.reject(r.status)).then(d => {
    const c = JSON.parse(d.fields.datos.stringValue), items = l => l.filter(p => p.name).map(p => ({...p, payUrl: https(p.payUrl)}));
    window.setPlans({servicios: items(c.servicios), productos: items(c.productos)}, c.packs);
    c.escena.forEach(t => {
      const tab = document.querySelector(`.tab[data-k="${CSS.escape(t.k)}"]`); if (!tab) return;
      tab.querySelector('h3').textContent = t.name; tab.querySelector('p').textContent = t.desc;
      tab.querySelector('.tags').replaceChildren(...t.tags.map(x => Object.assign(document.createElement('span'), {textContent: x})));
    });
    window.fitScene();
  }).catch(err => console.warn('Planes: se usan los de la página.', err));
}

/* ═══ 5 · Nosotros: equipo, testimonios y proceso ═══ */
{
  const TEAM = window.TEAM || [], QUOTES = window.TESTIMONIALS || [];
  $('team').innerHTML = TEAM.map(m => `<article class="member" style="--c:${escH(m.color || '#F95A8A')}">
      <div class="avatar">${m.photo ? `<img src="${escH(m.photo)}" alt="" width="72" height="72" loading="lazy">` : escH(m.initials || (m.name || '?').split(' ').map(w => w[0]).join('').slice(0, 2))}</div>
      <div><div class="member-top"><h3>${escH(m.name)}</h3>${m.provisional ? '<span class="ex">Ejemplo</span>' : ''}</div><div class="role">${escH(m.role)}</div></div>
      <p>${escH(m.bio)}</p>
    </article>`).join('');
  const JOIN = window.JOIN;
  if (JOIN) $('team').insertAdjacentHTML('beforeend', `<article class="member join"><div class="avatar" aria-hidden="true">+</div><div><h3>${escH(JOIN.title)}</h3><p>${escH(JOIN.text)}</p>${JOIN.note ? `<small class="join-note">${escH(JOIN.note)}</small>` : ''}</div><button class="btn btn-ghost" type="button" data-go="contacto">Escríbenos <span class="arr">→</span></button></article>`);
  // Baraja: la tarjeta de delante se arrastra y pasa atrás; tocar otra la trae al frente
  const deck = $('team'), cards = [...deck.children]; let front = 0, grab = null;
  const place = () => cards.forEach((c, i) => { c.style.setProperty('--p', (i - front + cards.length) % cards.length); c.querySelector('button')?.setAttribute('tabindex', i === front ? 0 : -1); });
  const turn = to => { front = (to + cards.length) % cards.length; place(); };
  function toss(dir, dx = 0) {
    const c = cards[front], out = {translate: `${dir * 72}% -4%`, rotate: `${dir * 9}deg`}; c.style.translate = c.style.rotate = '';
    if (REDUCED) return setTimeout(() => turn(front + 1));  // después del clic que sigue al arrastre
    c.animate([{translate: `${dx}px 0`, rotate: `${dx * .03}deg`}, out], {duration: 200, easing: 'ease-out', fill: 'forwards'}).onfinish = e => { turn(front + 1); e.target.cancel(); c.animate([out, {translate: '0 0', rotate: '0deg'}], {duration: 620, easing: EASE_OUT}); };
  }
  deck.addEventListener('pointerdown', e => { if (!e.button && e.target.closest('.member') === cards[front]) grab = {x: e.clientX, dx: 0}; });
  deck.addEventListener('pointermove', e => {
    if (!e.buttons) grab = null;  // se soltó fuera de la baraja
    if (!grab) return; const dx = e.clientX - grab.x, c = cards[front];
    if (!grab.on) { if (Math.abs(dx) < 8) return; grab.on = true; c.setPointerCapture(e.pointerId); }
    grab.dx = dx; c.style.translate = `${dx}px 0`; c.style.rotate = `${dx * .03}deg`;
  });
  const drop = e => {
    if (!grab?.on) { grab = null; return; }
    const {dx} = grab, c = cards[front]; grab = null;
    if (e.type === 'pointerup' && Math.abs(dx) > 60) return toss(Math.sign(dx), dx);
    c.style.translate = c.style.rotate = ''; if (!REDUCED) c.animate([{translate: `${dx}px 0`, rotate: `${dx * .03}deg`}, {translate: '0 0', rotate: '0deg'}], {duration: 520, easing: EASE_OUT});
  };
  deck.addEventListener('pointerup', drop); deck.addEventListener('pointercancel', drop);
  deck.addEventListener('click', e => { const i = cards.indexOf(e.target.closest('.member')); if (i >= 0 && i !== front) { e.stopPropagation(); turn(i); } });
  deck.addEventListener('keydown', e => { if (e.key === 'ArrowRight') { e.preventDefault(); toss(1); } if (e.key === 'ArrowLeft') { e.preventDefault(); turn(front - 1); } });
  $('deckNext').onclick = () => toss(1);
  place();
  const P = window.PROJECTS || [];
  const STATS = [[P.length, 'proyectos en el portafolio'], [P.filter(x => x.status === 'live').length, 'sistemas en producción'], [2, 'socios fundadores']];
  $('stats').innerHTML = STATS.map(([n, t]) => `<div class="stat"><b data-n="${n}">${n}</b><span>${escH(t)}</span></div>`).join('');
  const countStats = () => $('stats').querySelectorAll('b').forEach((b, i) => countUp(b, +b.dataset.n, 1200, 450 + i * 120));
  if (QUOTES.length) {
    $('quotes').innerHTML = QUOTES.map(q => `<figure class="quote-card"><blockquote>“${escH(q.quote)}”</blockquote><figcaption><b>${escH(q.name)}</b> · ${escH(q.company)}</figcaption></figure>`).join('');
    $('quotes').hidden = false;
  }
  // Propósito: el nombre del visitante, puesto en una web, una tarjeta y un celular. No se guarda ni se envía
  {
    const idt = $('idt'), input = $('bizName'), COLORS = [['#F95A8A', 'Rosa'], ['#7FA8F0', 'Azul'], ['#3EE6C4', 'Verde'], ['#FFB547', 'Ámbar']];
    const pop = () => { if (!REDUCED) [...idt.children].forEach((el, i) => el.animate([{translate: `0 ${-5 - i * 6}px`}, {translate: '0 0'}], {duration: 520, delay: i * 40, easing: EASE_OUT})); };
    const write = () => {
      const name = input.value.trim() || 'Tu negocio', w = name.split(/\s+/).filter(x => !/^(de|del|la|las|el|los|y|e)$/i.test(x));
      idt.querySelectorAll('.nm').forEach(el => { el.textContent = name; }); idt.style.setProperty('--len', Math.max(8, name.length));
      idt.querySelectorAll('.ini').forEach(el => { el.textContent = (w.length ? w : [name]).slice(0, 2).map(x => [...x][0]).join('').toUpperCase(); });
    };
    $('bizColors').innerHTML = COLORS.map(([c, n], i) => `<button type="button" style="--c:${c}" data-c="${c}" aria-label="${n}" aria-pressed="${!i}"></button>`).join('');
    $('bizColors').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; [...$('bizColors').children].forEach(x => x.setAttribute('aria-pressed', String(x === b))); idt.style.setProperty('--c', b.dataset.c); pop(); });
    input.addEventListener('input', () => { write(); pop(); });
    input.addEventListener('keydown', e => { if (e.key === 'Enter') input.blur(); });
    $('bizGo').onclick = () => { const name = input.value.trim(); if (name) window.presetName?.(name); go('contacto'); };
    write();
  }
  const panels = {equipo: $('panelEquipo'), proposito: $('panelProposito'), proceso: $('panelProceso')}, ORDER = Object.keys(panels);
  let curK = 'equipo';
  function show(k) {
    if (k === curK) return;
    const dir = ORDER.indexOf(k) > ORDER.indexOf(curK) ? 1 : -1, from = panels[curK], to = panels[k]; curK = k;
    // ambos paneles ocupan el mismo lugar: el que sale se desvanece mientras entra el otro
    from.inert = true; to.inert = false; to.classList.remove('off');
    [...from.children, ...to.children].forEach(c => c.getAnimations().forEach(a => a.cancel()));
    if (REDUCED) from.classList.add('off');
    else {
      const outs = [...from.children].map((c, i) => c.animate([{transform: 'none', opacity: 1}, {transform: `translate3d(${-dir * 36}px,0,0)`, opacity: 0}], {duration: 340, delay: i * 30, easing: EASE_IN, fill: 'forwards'}));
      Promise.all(outs.map(a => a.finished.catch(() => {}))).then(() => { if (panels[curK] === from) return; from.classList.add('off'); outs.forEach(a => a.cancel()); });
      [...to.children].forEach((c, i) => c.animate([{transform: `translate3d(${dir * 46}px,10px,0)`, opacity: 0}, {transform: 'none', opacity: 1}], {duration: 760, delay: 160 + i * 60, easing: EASE_OUT, fill: 'backwards'}));
    }
    if (k === 'proceso' && scenes[cur] === byHash('nosotros')) window.procLoop?.start(); else window.procLoop?.stop();
    if (k === 'equipo' && scenes[cur] === byHash('nosotros')) countStats();
  }
  const select = segmented($('aboutSeg'), show);
  window.showAbout = k => select(k);
  byHash('nosotros').enter = () => { if (curK === 'proceso') window.procLoop?.start(); countStats(); };
  byHash('nosotros').leave = () => window.procLoop?.stop();
}

/* ═══ 6 · Contacto: formulario por pasos → Firestore ═══ */
{
  const steps = [...document.querySelectorAll('.wstep')];
  const PRIVACIDAD = '2026-12-30'; // fecha de privacidad.html que acepta quien escribe
  const REVIEW = 4, SENT = 5;
  const blank = () => ({tipo: '', plazo: '', plan: '', whatsapp: '', instagram: '', correo: '', nombre: '', mensaje: '', privacidad: ''});
  let data = blank(), s = 0, sending = false;
  // Canales: read devuelve lo escrito como lo guarda la base, o '' si no vale
  const CHANNELS = [
    {k: 'whatsapp', name: 'WhatsApp', box: $('chWa'), input: $('fWa'), err: 'Escribe tu número de WhatsApp completo. Si no es de Chile, empieza con + y el código del país.',
      read: v => { const n = v.replace(/\D/g, '').replace(/^0+/, ''); return /^(56)?9\d{8}$/.test(n) ? '+56' + n.slice(-9) : /^\s*(\+|00)/.test(v) && !n.startsWith('56') && /^\d{8,15}$/.test(n) ? '+' + n : ''; }},
    {k: 'instagram', name: 'Instagram', box: $('chIg'), input: $('fIg'), err: 'Escribe tu usuario de Instagram, por ejemplo @tunegocio.',
      read: v => { const u = v.replace(/^(https?:\/\/)?(www\.)?instagram\.com\//i, '').replace(/[/?#].*$/, '').replace(/^@/, ''); return /^[\w.]{1,30}$/.test(u) ? '@' + u : ''; }},
    {k: 'correo', name: 'Correo', box: $('chMail'), input: $('fMail'), err: 'Escribe un correo válido.', read: v => $('fMail').checkValidity() ? v : ''},
  ];
  const chosen = () => CHANNELS.filter(c => data[c.k]);
  const back = $('wBack'), next = $('wNext'), mail = () => $('mailTxt').textContent.trim();
  const WA = (window.SITE || {}).whatsapp;
  const waLink = text => `https://wa.me/${String(WA).replace(/\D/g, '')}?text=${encodeURIComponent(text)}`;
  const resumen = () => `Hola ID Studio, soy ${data.nombre}.\nNecesito: ${data.tipo}${data.plan ? ` (plan ${data.plan})` : ''}\nPlazo: ${data.plazo || '—'}\n${chosen().map(c => `${c.name}: ${data[c.k]}`).join('\n')}${data.mensaje ? `\n\n${data.mensaje}` : ''}`;
  if (WA) { $('waLeft').href = waLink('Hola ID Studio, quiero cotizar un proyecto.'); $('waLeft').hidden = false; }

  function valid() {
    if (s === 0) return !!data.tipo;
    if (s === 1) return !!data.plazo;
    if (s === 2) return CHANNELS.some(c => c.box.checked);
    return true;
  }
  // Cada respuesta queda como una capa detrás del formulario; tocarla permite cambiarla
  const pile = $('wLayers'), live = [];
  const rise = (el, delay = 0) => { if (!REDUCED) el.animate([{translate: '0 60px', opacity: 0}, {translate: '0 0', opacity: 1}], {duration: 700, delay, easing: EASE_OUT, fill: 'backwards'}); };
  function layers() {
    const sent = s === SENT, rows = sent ? [] : [['Necesito', data.plan || data.tipo], ['Plazo', data.plazo], ['Contacto', chosen().map(c => c.name).join(' · ')]].slice(0, s);
    while (live.length > rows.length) {
      const el = live.pop(), i = live.length; el.inert = true;
      if (REDUCED) el.remove(); else el.animate([{translate: '0 0', opacity: 1}, {translate: sent ? '0 -90px' : '0 60px', opacity: 0}], {duration: 420, delay: sent ? i * 90 : 0, easing: EASE_IN, fill: 'both'}).onfinish = () => el.remove();
    }
    rows.forEach(([name, v], i) => {
      let el = live[i];
      if (!el) { el = document.createElement('button'); el.type = 'button'; el.className = 'wl'; el.innerHTML = '<span></span><b></b><i>Cambiar</i>'; el.onclick = () => { if (!sending) show(i); }; pile.append(el); live.push(el); rise(el, 200); }
      el.querySelector('span').textContent = name; el.querySelector('b').textContent = v; el.style.setProperty('--up', rows.length - i);
    });
    document.querySelector('.contact').classList.toggle('busy', s > 0);
  }
  byHash('contacto').enter = () => live.forEach((el, i) => rise(el, 700 + i * 120));
  function chrome() {
    layers();
    [...$('wSteps').children].forEach((i, k) => i.classList.toggle('on', k <= s));
    $('wCount').textContent = s === SENT ? 'ENVIADO' : `PASO ${s + 1} DE 5`;
    document.querySelector('.w-nav').hidden = s === SENT;
    back.disabled = s === 0 || sending;
    next.innerHTML = sending ? 'Enviando…' : s === REVIEW ? 'Enviar <span class="arr">→</span>' : s === 3 ? 'Revisar <span class="arr">→</span>' : 'Siguiente <span class="arr">→</span>';
    next.disabled = sending || !valid();
  }
  function show(to) {
    const dir = to > s ? 1 : -1, a = steps[s], b = steps[to];
    a.getAnimations().forEach(x => x.cancel());
    if (REDUCED) { a.hidden = true; b.hidden = false; }
    else {
      a.animate([{transform: 'none', opacity: 1}, {transform: `translate3d(${-dir * 50}px,0,0)`, opacity: 0}], {duration: 260, easing: EASE_IN, fill: 'forwards'}).onfinish = () => { a.hidden = true; a.getAnimations().forEach(x => x.cancel()); b.hidden = false;
        b.animate([{transform: `translate3d(${dir * 60}px,0,0)`, opacity: 0}, {transform: 'none', opacity: 1}], {duration: 700, easing: EASE_OUT}); };
    }
    s = to; if (s === REVIEW) { summary(); loadFirebase().catch(() => {}); } chrome();  // cargado antes de pulsar: si no, algunos navegadores bloquean la ventana de Google
    setTimeout(() => window.fitScene(), 750);
  }
  function summary() {
    const rows = [['Necesito', data.tipo], ...(data.plan ? [['Plan', data.plan]] : []), ['Plazo', data.plazo], ...chosen().map(c => [c.name, data[c.k]]), ['Nombre', data.nombre], ['Mensaje', data.mensaje || '—']];
    $('summary').innerHTML = rows.map(() => '<div><span></span><b></b></div>').join('');
    [...$('summary').children].forEach((d, i) => { d.querySelector('span').textContent = rows[i][0]; d.querySelector('b').textContent = rows[i][1]; });
    $('wSendErr').textContent = '';
    $('byMail').href = `mailto:${mail()}?subject=${encodeURIComponent('Consulta desde la web')}&body=${encodeURIComponent(resumen())}`;
  }
  function markOpts(field, v) { document.querySelectorAll(`.opts[data-field="${field}"] .opt`).forEach(x => x.setAttribute('aria-checked', String(x.dataset.v === v))); }
  document.querySelectorAll('.opts').forEach(g => g.addEventListener('click', e => {
    const o = e.target.closest('.opt'); if (!o) return;
    data[g.dataset.field] = o.dataset.v; markOpts(g.dataset.field, o.dataset.v);
    if (g.dataset.field === 'tipo') data.plan = '';
    chrome();
    setTimeout(() => { if (s < 2 && valid()) show(s + 1); }, REDUCED ? 0 : 280);
  }));
  CHANNELS.forEach(c => c.box.addEventListener('change', () => {
    c.input.hidden = !c.box.checked; $('chErr').textContent = ''; chrome();
    window.fitScene();
  }));
  const loadFirebase = () => import(new URL(document.body.dataset.firebase || 'firebase.js', location.href).href);
  async function send() {
    sending = true; chrome();
    try {
      const fb = await loadFirebase();
      await fb.enviarMensaje(data);
      $('sentName').textContent = data.nombre; $('sentTo').textContent = chosen().map(c => data[c.k]).join(' o ');
      if (WA) { $('waSent').href = waLink(resumen()); $('waSent').hidden = false; }
      sending = false; show(SENT);
    } catch (err) {
      sending = false; chrome();
      const closed = /popup-closed|cancelled-popup/.test(err.code), blocked = /popup-blocked/.test(err.code);
      $('wSendErr').textContent = closed ? 'Aún no se ha enviado: falta entrar con tu cuenta de Google.' : blocked ? 'Tu navegador bloqueó la ventana de Google. Permítela y vuelve a pulsar Enviar.' : `No pudimos enviar el mensaje. Revisa tu conexión e inténtalo de nuevo, o escríbenos a ${mail()}.`;
    }
  }
  next.addEventListener('click', () => {
    if (sending) return;
    if (s === 2) {
      CHANNELS.forEach(c => { data[c.k] = c.box.checked ? c.read(c.input.value.trim()) : ''; });
      const bad = CHANNELS.find(c => c.box.checked && !data[c.k]);
      $('chErr').textContent = bad ? bad.err : ''; if (bad) return bad.input.focus();
      return show(3);
    }
    if (s === 3) {
      data.nombre = $('fName').value.trim(); data.mensaje = $('fMsg').value.trim();
      if (!data.nombre) { $('wErr').textContent = 'Escribe tu nombre para continuar.'; return; }
      if (data.mensaje.length > 2000) { $('wErr').textContent = 'El mensaje puede tener hasta 2000 caracteres.'; return; }
      if (!$('fPriv').checked) { $('wErr').textContent = 'Marca la casilla para que podamos usar tus datos y responderte.'; return; }
      data.privacidad = PRIVACIDAD;
      $('wErr').textContent = ''; return show(REVIEW);
    }
    if (s === REVIEW) return send();
    if (valid()) show(s + 1);
  });
  back.addEventListener('click', () => { if (s > 0 && s < SENT) show(s - 1); });
  function reset() {
    data = blank(); markOpts('tipo', ''); markOpts('plazo', '');
    ['fName', 'fMsg'].forEach(id => { $(id).value = ''; }); $('fPriv').checked = false;
    CHANNELS.forEach(c => { c.box.checked = false; c.input.value = ''; c.input.hidden = true; });
    steps.forEach((st, i) => { st.getAnimations().forEach(x => x.cancel()); st.hidden = i !== 0; });
    s = 0; chrome();
  }
  $('wAgain').addEventListener('click', () => { reset(); setTimeout(() => window.fitScene(), 50); });
  // Desde Servicios o Planes: preselecciona lo que el visitante eligió
  window.presetWizard = (tipo, plan = '') => {
    if (s === SENT) reset();
    data.tipo = tipo; data.plan = plan; markOpts('tipo', tipo);
    if (s === 0) { steps[0].hidden = true; steps[1].hidden = false; s = 1; }
    if (s === REVIEW) summary();
    chrome();
  };
  // Desde Propósito: el nombre entra en el mensaje mientras el visitante no haya escrito otra cosa
  let autoMsg = '';
  window.presetName = name => {
    if (s === SENT) reset();
    if (!['', autoMsg].includes($('fMsg').value.trim())) return;
    autoMsg = `Mi negocio se llama ${name}.`; $('fMsg').value = autoMsg + ' ';
    if (s === REVIEW) { data.mensaje = autoMsg; summary(); }
  };
  chrome();
  $('copyMail').addEventListener('click', async e => {
    try { await navigator.clipboard.writeText(mail()); e.target.textContent = 'Copiado'; }
    catch { const r = document.createRange(); r.selectNodeContents($('mailTxt')); const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r); e.target.textContent = 'Seleccionado'; }
    setTimeout(() => e.target.textContent = 'Copiar', 1800);
  });
  $('year').textContent = new Date().getFullYear();
}

/* ═══ Modo claro / oscuro ═══ */
{
  const root = document.documentElement, btn = $('themeBtn'), meta = document.querySelector('meta[name="theme-color"]');
  const sync = () => { const light = root.dataset.theme === 'light'; btn.setAttribute('aria-label', light ? 'Cambiar a modo oscuro' : 'Cambiar a modo claro'); btn.setAttribute('aria-pressed', String(light)); meta.content = light ? '#D9DDE2' : '#121F30'; };
  window.toggleTheme = () => {
    const t = root.dataset.theme === 'light' ? 'dark' : 'light';
    const apply = () => { root.dataset.theme = t; sync(); };
    try { localStorage.setItem('ids-theme', t); } catch {}
    if (document.startViewTransition && !REDUCED) document.startViewTransition(apply); else apply();
  };
  btn.addEventListener('click', window.toggleTheme);
  // si la persona no eligió, sigue el modo del sistema
  matchMedia('(prefers-color-scheme: light)').addEventListener('change', e => { let saved = null; try { saved = localStorage.getItem('ids-theme'); } catch {} if (!saved) { root.dataset.theme = e.matches ? 'light' : 'dark'; sync(); } });
  sync();
}

/* ═══ Recargar desde el logo y aviso de versión nueva ═══ */
{
  // Recarga la página (trae lo último publicado) y vuelve al inicio
  const reloadHome = () => {
    const mark = document.querySelector('.brand .mark');
    try { history.replaceState(null, '', location.pathname); } catch {}
    if (!REDUCED && mark) mark.animate([{transform: 'rotate(0)'}, {transform: 'rotate(-360deg)'}], {duration: 450, easing: EASE_IN});
    setTimeout(() => location.reload(), REDUCED ? 0 : 380);
  };
  $('brandLink').addEventListener('click', e => { e.preventDefault(); reloadHome(); });
  // Compara la versión de esta página con la publicada (version.json)
  const mine = document.querySelector('meta[name="app-version"]')?.content;
  let lastCheck = 0;
  const check = async () => {
    if (!mine || Date.now() - lastCheck < 30000) return; lastCheck = Date.now();
    try {
      const r = await fetch('version.json?t=' + Date.now(), {cache: 'no-store'}); if (!r.ok) return;
      const {v} = await r.json();
      if (v && v !== mine) $('updateBar').hidden = false;
    } catch {}
  };
  $('updateBtn').addEventListener('click', reloadHome);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') check(); });
  addEventListener('pageshow', e => { if (e.persisted) check(); });
  setInterval(check, 10 * 60 * 1000);
  setTimeout(check, 4000);
}

/* ═══ Arranque ═══ */
{
  const start = fromHash();
  if (start > 0) { scenes[0].el.hidden = true; scenes[0].el.classList.remove('active'); scenes[start].el.hidden = false; scenes[start].el.classList.add('active'); cur = start; }
  fitScene(scenes[cur]); updateChrome(); window.setBackdrop(); scenes[cur].lenis?.resize(); scenes[cur].lenis?.start(); scenes[cur].enter();
  let rz; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { fitScene(scenes[cur]); scenes[cur].lenis?.resize(); }, 150); });
  // Arranque de la app instalada: la pantalla de carga se transforma en la página
  const boot = $('boot'), booting = document.documentElement.classList.contains('is-boot');
  const heroIn = (delay) => { if (cur === 0) enterLayers([...scenes[0].el.querySelectorAll('.t')], 1, delay, .35); };
  if (booting && boot) {
    const bgTo = getComputedStyle(document.body).backgroundColor, m = boot.querySelector('.mark'), target = document.querySelector('.brand .mark');
    const done = () => document.documentElement.classList.remove('is-boot');
    if (REDUCED || !target) { boot.animate([{opacity: 1}, {opacity: 0}], {duration: 260, delay: 150, fill: 'forwards'}).finished.then(done); heroIn(200); }
    else {
      const a = m.getBoundingClientRect(), b2 = target.getBoundingClientRect();
      const dx = (b2.left + b2.width / 2) - (a.left + a.width / 2), dy = (b2.top + b2.height / 2) - (a.top + a.height / 2), k = b2.width / a.width;
      m.animate([{transform: 'none'}, {transform: `translate(${dx}px,${dy}px) scale(${k})`}], {duration: 850, delay: 260, easing: 'cubic-bezier(.65,0,.25,1)', fill: 'forwards'});
      m.animate([{opacity: 1}, {opacity: 1, offset: .85}, {opacity: 0}], {duration: 850, delay: 260, fill: 'forwards'});
      boot.animate([{backgroundColor: '#121F30'}, {backgroundColor: bgTo, offset: .55}, {backgroundColor: bgTo, opacity: 1, offset: .7}, {backgroundColor: bgTo, opacity: 0}], {duration: 1000, delay: 180, easing: 'ease-in-out', fill: 'forwards'}).finished.then(done);
      heroIn(620);
    }
  } else if (!REDUCED) heroIn(80);
  if (cur !== 0) revealWords(scenes[cur].el, 160);  // en el inicio el titular ya entra con su capa (no retrasa el LCP)
}
})();
