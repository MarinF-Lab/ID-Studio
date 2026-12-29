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
  const frame = now => { const dt = clamp((now - last) / 1000 || 0, 0, .05); last = now; tick(dt, now / 1000); raf = requestAnimationFrame(frame); };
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
        L.animate([{opacity: 0, translate: `0 ${dir * (36 + 40 * d) * dist}px`, scale: .94}, {opacity: 1, offset: .3}, {opacity: 1, translate: '0 0', scale: 1}],
          {duration: 1000, delay: base + 120 + i * 95, easing: EASE_OUT, fill: 'backwards'});
      });
      return;
    }
    el.getAnimations().forEach(a => a.cancel());
    el.animate([{transform: `translate3d(0,${dir * (70 + 230 * z) * dist}px,0)`, opacity: 0}, {transform: 'translate3d(0,0,0)', opacity: 1}],
      {duration: REDUCED ? 220 : 980, delay: REDUCED ? 120 : base + z * 120, easing: REDUCED ? 'linear' : EASE_OUT, fill: 'backwards'});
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
function countUp(el, to, dur = 1400, delay = 0) {
  const fmt = n => Math.round(n).toLocaleString('es-CL');
  if (REDUCED) { el.textContent = fmt(to); return; }
  el.textContent = fmt(0); const t0 = performance.now() + delay;
  const step = now => { const k = clamp((now - t0) / dur, 0, 1); el.textContent = fmt(to * (1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(step); };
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
  if (innerWidth <= 960) return;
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
  busy = true;
  from.leave();
  leaveLayers([...from.el.querySelectorAll('.t')], dir);
  from.lenis?.stop();
  next.el.hidden = false; next.inner.scrollTop = 0; fitScene(next); next.lenis?.resize(); next.lenis?.scrollTo(0, {immediate: true, force: true}); next.lenis?.start();
  from.el.classList.remove('active'); next.el.classList.add('active');
  enterLayers([...next.el.querySelectorAll('.t')], dir);
  revealWords(next.el, 300);
  cur = to; updateChrome();
  try { history.replaceState(null, '', '#' + next.hash); } catch {}
  next.enter();
  window.setBackdrop(next.hash === 'portafolio' ? window.pfState?.() : {});
  // accesibilidad: el foco acompaña a la escena (lectores de pantalla leen su nombre)
  if (!next.el.contains(document.activeElement)) next.el.focus({preventScroll: true});
  setTimeout(() => { from.el.hidden = true; from.el.querySelectorAll('.t').forEach(e => e.getAnimations().forEach(a => a.cancel())); }, REDUCED ? 260 : 820);
  setTimeout(() => { busy = false; }, REDUCED ? 300 : 950);
  // volver a medir cuando las capas ya llegaron (durante la entrada están desplazadas)
  setTimeout(() => { if (scenes[cur] === next) next.lenis?.resize(); }, REDUCED ? 320 : 1500);
}
window.goScene = go;
// Fondo de marca: el globo del logo cambia de lugar y giro con cada escena
const BD = {inicio: [64, 50, 1, 0], portafolio: [50, 52, .95, 0], servicios: [78, 58, .95, 0], planes: [50, 104, 1.35, 0], nosotros: [16, 62, 1.05, 0], contacto: [84, 46, 1.1, 0]};
const bd = $('backdrop');
window.setBackdrop = (opts = {}) => {
  const [x, y, sc, r] = BD[scenes[cur].hash] || BD.inicio;
  bd.style.setProperty('--bx', x + 'vw'); bd.style.setProperty('--by', y + 'vh'); bd.style.setProperty('--bs', sc);
  bd.style.setProperty('--br', r + 'deg');
  bd.classList.toggle('off', scenes[cur].hash === 'portafolio');  // en el portafolio el fondo queda limpio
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
    if (!REDUCED) {
      menuSheet.animate([{transform: 'translateY(-12px)', opacity: 0}, {transform: 'none', opacity: 1}], {duration: 420, easing: EASE_OUT});
      [...menuSheet.querySelectorAll('a')].forEach((a, i) => a.animate([{transform: 'translateY(14px)', opacity: 0}, {transform: 'none', opacity: 1}], {duration: 520, delay: 40 + i * 45, easing: EASE_OUT, fill: 'backwards'}));
    }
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
  if (e.target.closest('.track,.arc')) { if (Math.abs(dx) > 30) return; }
  if (dy > 0 && atEdge.down) go(cur + 1); else if (dy < 0 && atEdge.up) go(cur - 1);
}, {passive: true});
// Teclado
addEventListener('keydown', e => {
  if (e.target.closest('input,textarea,select,[role="slider"]')) return;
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
  const box = $('stageBox'), stage = $('stage');
  fitScale(box, 620, 560);
  const layers = [...stage.querySelectorAll('.layer')].map((el, i) => ({el, d: parseFloat(el.dataset.depth), rot: parseFloat(el.dataset.rot || 0), ph: i * 1.7, x: new Spring(0, 90, 16), y: new Spring(0, 90, 16)}));
  const tiltX = new Spring(0, 60, 14), tiltY = new Spring(0, 60, 14);
  const ptr = {x: 0, y: 0};
  if (FINE) addEventListener('pointermove', e => { ptr.x = e.clientX / innerWidth * 2 - 1; ptr.y = e.clientY / innerHeight * 2 - 1; }, {passive: true});
  const loop = makeLoop((dt, t) => {
    tiltX.t = -ptr.y * 4; tiltY.t = ptr.x * 6; tiltX.step(dt); tiltY.step(dt);
    stage.style.transform = `translate(-50%,-50%) scale(var(--s,1)) rotateX(${tiltX.x}deg) rotateY(${tiltY.x}deg)`;
    layers.forEach(L => {
      L.x.t = ptr.x * 22 * L.d; L.y.t = ptr.y * 16 * L.d + (REDUCED ? 0 : Math.sin(t * .7 + L.ph) * 5 * L.d);
      L.x.step(dt); L.y.step(dt);
      L.el.style.transform = `translate3d(${L.x.x.toFixed(2)}px,${L.y.x.toFixed(2)}px,0) rotate(${L.rot}deg)`;
    });
  });
  layers.forEach(L => { L.el.style.transform = `rotate(${L.rot}deg)`; });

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
      const [c, s] = INTRO[li]; ci++;
      const partial = `<span class="${c}">${esc(s.slice(0, ci))}</span>`;
      if (ci === 1) lines.push(partial); else lines[lines.length - 1] = partial;
      out.innerHTML = lines.join('\n');
      if (ci >= s.length) { li++; ci = 0; introTimer = setTimeout(tickType, 260); } else introTimer = setTimeout(tickType, 34);
    };
    introTimer = setTimeout(tickType, document.documentElement.classList.contains('is-boot') ? 1500 : 450);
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
  input.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); run(input.value); input.value = ''; } });
  $('termCard').addEventListener('click', () => input.focus({preventScroll: true}));
  document.querySelectorAll('[data-cmd]').forEach(b => b.addEventListener('click', () => {
    if (b.dataset.cmd === 'ayuda') { input.focus({preventScroll: true}); }
    // escribe el comando letra por letra y lo ejecuta
    const c = b.dataset.cmd; let i = 0; input.value = '';
    if (REDUCED) return run(c);
    const typeIt = () => { input.value = c.slice(0, ++i); if (i < c.length) setTimeout(typeIt, 55); else setTimeout(() => { run(c); input.value = ''; }, 180); };
    typeIt();
  }));
  playIntro();
  const kpis = [...document.querySelectorAll('#stage .kpis b')].map(b => [b, +b.textContent]);
  const countKpis = () => kpis.forEach(([b, n], i) => countUp(b, n, 1300, 500 + i * 120));
  byHash('inicio').enter = () => { if (FINE || !REDUCED) loop.start(); countKpis(); };
  byHash('inicio').leave = () => loop.stop();
}

/* ═══ 2 · Servicios: selector que recompone la escena ═══ */
{
  fitScale($('compoBox'), 580, 470, 1.22);
  const bars = $('bars'); for (let i = 0; i < 30; i++) { const h = i === 17 ? 62 : 82 + Math.round(Math.abs(Math.sin(i * 1.7)) * 18); bars.insertAdjacentHTML('beforeend', `<i class="${i === 17 ? 'w' : ''}" style="height:${h}%"></i>`); }
  const tabs = [...document.querySelectorAll('.tab')], sets = Object.fromEntries([...document.querySelectorAll('.set')].map(s => [s.dataset.set, s]));
  const COL = {sw: 'var(--signal)', wb: 'var(--violet)', mt: 'var(--online)'};
  let curK = 'sw', switching = false;
  function select(k, focus) {
    if (k === curK || switching) return;
    const idx = tabs.findIndex(t => t.dataset.k === k), prevIdx = tabs.findIndex(t => t.dataset.k === curK), dir = idx > prevIdx ? 1 : -1;
    tabs.forEach(t => { const on = t.dataset.k === k; t.setAttribute('aria-selected', on); t.tabIndex = on ? 0 : -1; });
    if (focus) tabs[idx].focus();
    $('svcGlow').style.setProperty('--svc', COL[k]);
    const a = sets[curK], b = sets[k]; switching = true;
    const outEls = [...a.children];
    outEls.forEach(el => { const z = +el.dataset.z; el.getAnimations().forEach(x => x.cancel()); el.animate([{transform: 'none', opacity: 1}, {transform: `translate3d(${-dir * (40 + 120 * z)}px,${-10 * z}px,0) rotate(${-dir * 4 * z}deg)`, opacity: 0}], {duration: REDUCED ? 150 : 380 + z * 120, easing: EASE_IN, fill: 'forwards'}); });
    setTimeout(() => {
      a.hidden = true; outEls.forEach(el => el.getAnimations().forEach(x => x.cancel()));
      b.hidden = false;
      [...b.children].forEach(el => { const z = +el.dataset.z; el.animate([{transform: `translate3d(${dir * (60 + 160 * z)}px,${14 * z}px,0) rotate(${dir * 5 * z}deg)`, opacity: 0}, {transform: 'none', opacity: 1}], {duration: REDUCED ? 180 : 900, delay: REDUCED ? 0 : z * 110, easing: EASE_OUT, fill: 'backwards'}); });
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
  // Capas de la composición con parallax suave al cursor
  const compo = $('compo'), cx = new Spring(0, 70, 14), cy = new Spring(0, 70, 14); const ptr = {x: 0, y: 0};
  if (FINE) addEventListener('pointermove', e => { ptr.x = e.clientX / innerWidth * 2 - 1; ptr.y = e.clientY / innerHeight * 2 - 1; }, {passive: true});
  let raf = 0;
  let lastC = '';
  const step = () => { cx.t = ptr.x * 5; cy.t = -ptr.y * 4; cx.step(1 / 60); cy.step(1 / 60); const k = cx.x.toFixed(3) + '|' + cy.x.toFixed(3); if (k !== lastC) { lastC = k; compo.style.transform = `translate(-50%,-50%) scale(var(--s,1)) perspective(1200px) rotateY(${cx.x}deg) rotateX(${cy.x}deg)`; } raf = requestAnimationFrame(step); };
  byHash('servicios').enter = () => { if (FINE) { cancelAnimationFrame(raf); raf = requestAnimationFrame(step); } };
  byHash('servicios').leave = () => cancelAnimationFrame(raf);
}

/* ═══ 3 · Portafolio: arco con filtros ═══ */
const P = window.PROJECTS || [];
{
  const arc = $('arc');
  const CATS = [['all', 'Todos'], ['gestion', 'Gestión'], ['tiendas', 'Tiendas'], ['apps', 'Apps'], ['webs', 'Webs']];
  $('filters').innerHTML = CATS.map(([k, l]) => `<button aria-pressed="${k === 'all'}" data-k="${k}">${l}<sup>${k === 'all' ? P.length : P.filter(p => p.k === k).length}</sup></button>`).join('');
  const spark = (i, c) => { let d = 'M0 ' + (60 - Math.abs(Math.sin(i)) * 20).toFixed(1); for (let k = 1; k <= 10; k++) d += ` L${k * 30} ${(66 - (Math.abs(Math.sin(k * .9 + i)) * 34 + k * 3)).toFixed(1)}`;
    return `<svg class="spark" viewBox="0 0 300 84" preserveAspectRatio="none"><defs><linearGradient id="pg${i}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c}" stop-opacity=".5"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></linearGradient></defs><path d="${d} L300 84 L0 84Z" fill="url(#pg${i})"/><path d="${d}" fill="none" stroke="${c}" stroke-width="2.5"/></svg>`; };
  const cardHTML = (p, i) => { const n = k => (i + 3) * (k + 2) * 7 + k * 113;
    return `<div class="glowc"></div><div class="card"><div class="winbar"><i></i><i></i><i></i><span>${p.name.toLowerCase().replace(/[^a-z0-9]/g, '')}.app</span></div><div class="app" style="--c:${p.color}"><div class="app-side"><div class="logo"></div><span class="on"></span><span></span><span></span><span></span></div><div class="app-main"><div class="app-title">${p.name}</div><div class="app-sub">${p.cat} · panel principal</div><div class="kpis"><div><small>Hoy</small><b>${n(0)}<em>▲4%</em></b></div><div><small>Semana</small><b>${n(1)}</b></div><div><small>Total</small><b>${n(2)}</b></div></div>${spark(i, p.color)}</div></div></div>`; };
  const all = P.map((p, i) => { const el = document.createElement('div'); el.className = 'pcard'; el.style.setProperty('--pc', p.color); el.innerHTML = cardHTML(p, i); el.p = p; return el; });
  let list = all.slice();
  const pos = new Spring(0, 52, 13.5), hx = new Spring(0, 80, 14), hy = new Spring(0, 80, 14);
  let startIdx = 0, cw = 420, R = 540, active = -1, dragging = false, lastX = 0, lastT = 0, vel = 0, moved = 0, lastUse = performance.now(), hovered = false;
  const ptr = {x: 0, y: 0};
  let cardK = 1, boost = .3, lastKey = '';  // tarjetas más pequeñas si el carrusel es bajo (laptops); boost: cuánto crece la del frente
  function size() { const w = arc.clientWidth; cw = Math.min(420, w * .74); R = Math.min(540, w * .5); cardK = clamp(arc.clientHeight / 372, .6, 1.08); boost = w < 720 ? .06 : .3; lastKey = ''; arc.style.setProperty('--cw', cw + 'px'); }
  new ResizeObserver(size).observe(arc); size();
  const ST = {live: ['st-live', 'En producción'], beta: ['st-beta', 'Beta'], dev: ['st-dev', 'En desarrollo']};
  let swapT;
  function info(i, instant) {
    const p = list[i].p;
    const apply = () => {
      const [cls, txt] = ST[p.status];
      $('pStatus').className = 'p-status ' + cls; $('pStatusTxt').textContent = txt;
      $('pName').textContent = p.name; $('pDesc').textContent = p.desc;
      $('pStack').textContent = p.cat + ' · ' + p.stack.join(' · ');
      $('pIdx').textContent = String(i + 1).padStart(2, '0'); $('pTot').textContent = list.length;
      const L = $('pLinks'); L.textContent = '';
      if (p.url) { const a = document.createElement('a'); a.className = 'btn btn-primary'; a.href = p.url; a.target = '_blank'; a.rel = 'noopener'; a.innerHTML = 'Ver en vivo <span class="arr">↗</span>'; L.append(a); }
      else { const s = document.createElement('span'); s.className = 'btn btn-ghost'; s.textContent = 'Próximamente'; L.append(s); }
      if (p.repo) { const a = document.createElement('a'); a.className = 'btn btn-ghost'; a.href = p.repo; a.target = '_blank'; a.rel = 'noopener'; a.textContent = 'Código'; L.append(a); }
      $('pGlow').style.setProperty('--pc', p.color);
      arc.style.setProperty('--pc', p.color);
      $('pSwap').classList.remove('out');
    };
    clearTimeout(swapT);
    if (instant || REDUCED) return apply();
    $('pSwap').classList.add('out'); swapT = setTimeout(apply, 200);
  }
  const N = () => list.length;
  window.pfState = () => { const p = list[wrapIdx(pos.x)]?.p; return p ? {color: p.color, spin: wrapIdx(pos.x) * 14} : {}; };
  const wrapIdx = v => ((Math.round(v) % N()) + N()) % N();
  const step = d => { pos.t = Math.round(pos.t) + d; lastUse = performance.now(); };
  function layout() {
    const n = N(), c = pos.x;
    list.forEach((el, j) => {
      let d = j - c; d = ((d % n) + n) % n; if (d > n / 2) d -= n;
      const a = Math.abs(d);
      if (a > 3.4) { el.style.visibility = 'hidden'; return; }
      el.style.visibility = 'visible';
      // la tarjeta del frente crece; las demás se achican y se acercan para rellenar
      const sgn = Math.sign(d), near = Math.min(a, 1), far = Math.max(0, a - 1);
      const x = sgn * (near * R * .66 + far * R * .36), z = -(near * 170 + far * 120);
      const sc = (1 + boost * Math.max(0, 1 - a)) * (1 - Math.min(a, 3) * .07) * cardK;
      const front = a < .5, tx = front ? hx.x : 0, ty = front ? hy.x : 0;
      el.style.transform = `translate(-50%,-50%) translate3d(${x.toFixed(1)}px,${(a * 14).toFixed(1)}px,${z.toFixed(1)}px) rotateY(${(clamp(-d * 24, -56, 56) + tx).toFixed(2)}deg) rotateX(${ty.toFixed(2)}deg) scale(${sc.toFixed(3)})`;
      el.style.opacity = clamp(1 - Math.max(0, a - 1.8) * .75, 0, 1).toFixed(3);
      el.style.setProperty('--dim', (Math.min(a, 2.5) * .22).toFixed(3));  // capa de niebla (más barata que filter)
      el.style.zIndex = String(100 - Math.round(a * 10));
      el.classList.toggle('front', front);
    });
    const i = wrapIdx(c);
    if (i !== active) { const first = active === -1; active = i; info(i, first); }
  }
  function setFilter(k) {
    document.querySelectorAll('#filters button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.k === k)));
    list.forEach(el => el.remove());
    list = k === 'all' ? all.slice() : all.filter(el => el.p.k === k);
    pos.x = pos.t = 0; pos.v = 0; active = -1;
    list.forEach((el, j) => { arc.append(el); const c = el.querySelector('.card'); c.getAnimations().forEach(a => a.cancel());
      c.animate([{transform: 'translateY(40px) scale(.96)', opacity: 0}, {transform: 'none', opacity: 1}], {duration: REDUCED ? 150 : 800, delay: REDUCED ? 0 : Math.min(j, 4) * 70, easing: EASE_OUT, fill: 'backwards'}); });
    layout();
  }
  $('filters').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { setFilter(b.dataset.k); lastUse = performance.now(); } });
  $('prevBtn').onclick = () => step(-1);
  $('nextBtn').onclick = () => step(1);
  arc.addEventListener('keydown', e => { if (e.key === 'ArrowLeft') { e.preventDefault(); step(-1); } else if (e.key === 'ArrowRight') { e.preventDefault(); step(1); } });
  arc.addEventListener('pointerenter', () => hovered = true);
  arc.addEventListener('pointerleave', () => { hovered = false; ptr.x = ptr.y = 0; });
  arc.addEventListener('pointermove', e => {
    const r = arc.getBoundingClientRect(); ptr.x = (e.clientX - r.left) / r.width * 2 - 1; ptr.y = (e.clientY - r.top) / r.height * 2 - 1;
    if (!dragging) return;
    const now = performance.now(), dx = e.clientX - lastX; moved += Math.abs(dx);
    pos.t -= dx / (cw * .85); pos.x = pos.t; pos.v = 0;
    vel = -dx / (cw * .85) / Math.max(.001, (now - lastT) / 1000); lastX = e.clientX; lastT = now;
  });
  arc.addEventListener('pointerdown', e => { if (e.button) return; dragging = true; startIdx = Math.round(pos.t); lastX = e.clientX; lastT = performance.now(); moved = 0; vel = 0; arc.setPointerCapture(e.pointerId); lastUse = performance.now(); });
  const end = e => {
    if (!dragging) return; dragging = false; lastUse = performance.now();
    if (moved < 6) {
      const c = document.elementFromPoint(e.clientX, e.clientY)?.closest('.pcard');
      if (c) { const j = list.indexOf(c), n = N(); let d = j - wrapIdx(pos.t); if (d > n / 2) d -= n; if (d < -n / 2) d += n; if (d) step(Math.sign(d)); }  // tocar una tarjeta lateral avanza de a una
      return;
    }
    // un deslizamiento avanza o retrocede exactamente una tarjeta (sin saltarse ninguna)
    const dirn = Math.abs(pos.t - startIdx) > .15 ? Math.sign(pos.t - startIdx) : Math.abs(vel) > .8 ? Math.sign(vel) : 0;
    pos.t = startIdx + dirn; pos.v = clamp(vel * .3, -3, 3); lastUse = performance.now();
  };
  arc.addEventListener('pointerup', end); arc.addEventListener('pointercancel', end);
  const loop = makeLoop(dt => {
    if (!REDUCED && !dragging && !hovered && N() > 1 && performance.now() - lastUse > 7000) step(1);
    if (!dragging) pos.step(dt);
    hx.t = hovered && FINE ? ptr.x * 7 : 0; hy.t = hovered && FINE ? -ptr.y * 5 : 0; hx.step(dt); hy.step(dt);
    const key = pos.x.toFixed(4) + '|' + hx.x.toFixed(3) + '|' + hy.x.toFixed(3);
    if (key !== lastKey) { lastKey = key; layout(); }  // en reposo no se redibuja
  });
  setFilter('all');
  byHash('portafolio').enter = () => { lastUse = performance.now(); size(); loop.start(); };
  byHash('portafolio').leave = () => loop.stop();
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

/* ═══ 4 · Planes ═══ */
{
  const PL = window.PLANS || {servicios: [], productos: []};
  const box = $('plans'), packBox = $('packs'), PACKS = window.PACKS || []; let curK = 'servicios';
  // "desde $75.000" → rótulo pequeño "desde" + cifra grande
  const priceHTML = pr => { const m = /^desde\s+/i.exec(pr || ''); return (m ? '<small>desde</small>' : '') + `<b>${escH(m ? pr.slice(m[0].length) : pr)}</b>`; };
  packBox.innerHTML = PACKS.map((k, i) => `<article class="pack"><span class="badge">${escH(k.name)}</span><p>${escH(k.desc)}</p><div class="price">${priceHTML(k.price)}${k.save ? `<span>${escH(k.save)}</span>` : ''}</div><button class="btn btn-primary" type="button" data-pack="${i}">Cotizar pack <span class="arr">→</span></button></article>`).join('');
  packBox.addEventListener('click', e => { const b = e.target.closest('[data-pack]'); if (!b) return; const k = PACKS[+b.dataset.pack]; window.presetWizard?.(k.tipo || 'Otro / aún no sé', k.name); go('contacto'); });
  function card(p, i) {
    const cta = p.payUrl
      ? `<a class="btn btn-primary" href="${escH(p.payUrl)}" target="_blank" rel="noopener">Contratar <span class="arr">↗</span></a>`
      : `<button class="btn ${p.featured ? 'btn-primary' : 'btn-ghost'}" type="button" data-plan="${i}">Cotizar este plan <span class="arr">→</span></button>`;
    return `<article class="plan${p.featured ? ' featured' : ''}">
      ${p.featured ? '<span class="badge">Más elegido</span>' : ''}
      <div class="plan-top"><h3>${escH(p.name)}</h3>${p.provisional ? '<span class="ex">Ejemplo</span>' : ''}</div>
      <div class="price">${priceHTML(p.price)}${p.period ? `<span>${escH(p.period)}</span>` : ''}</div>
      <div class="incl"><p>${escH(p.desc)}</p>
      <ul>${(p.features || []).map(f => `<li>${escH(f)}</li>`).join('')}</ul></div>
      <button class="incl-btn" type="button" aria-expanded="false">Ver qué incluye</button>
      ${cta}
    </article>`;
  }
  let token = 0, hServ = 0;
  function render(k, dir = 0) {
    const list = PL[k] || []; curK = k; const my = ++token;
    // en escritorio, Productos conserva el alto de Servicios para que la escena no se mueva
    if (dir && innerWidth > 960 && !packBox.hidden) hServ = box.offsetHeight + packBox.offsetHeight + parseFloat(getComputedStyle(packBox).marginTop);
    const draw = () => {
      if (my !== token) return;
      box.style.minHeight = k === 'servicios' || innerWidth <= 960 ? '' : hServ + 'px';
      box.style.setProperty('--n', Math.max(1, list.length));
      box.innerHTML = list.map(card).join('');
      packBox.hidden = k !== 'servicios' || !PACKS.length;
      if (dir) { swapIn(box, dir); if (!packBox.hidden) swapIn(packBox, dir); }
    };
    // primera vez: medir la escena; al cambiar de pestaña se mantiene el encaje (sin saltos)
    if (!dir) { draw(); setTimeout(() => window.fitScene(), 0); return; }
    if (REDUCED) return draw();
    // las tarjetas actuales salen hacia un lado y luego entran las nuevas desde el otro
    const outEls = [...box.children, ...(packBox.hidden ? [] : packBox.children)];
    const outs = outEls.map((c, i) => c.animate([{transform: 'none', opacity: 1}, {transform: `translate3d(${-dir * 40}px,0,0)`, opacity: 0}], {duration: 260, delay: Math.min(i, 5) * 25, easing: EASE_IN, fill: 'forwards'}));
    Promise.all(outs.map(a => a.finished.catch(() => {}))).then(draw);
  }
  segmented($('planSeg'), k => render(k, k === 'productos' ? 1 : -1));
  box.addEventListener('click', e => {
    const ib = e.target.closest('.incl-btn');
    if (ib) { const pl = ib.closest('.plan'), open = !pl.classList.contains('open'); box.querySelectorAll('.plan.open').forEach(x => { x.classList.remove('open'); x.querySelector('.incl-btn').setAttribute('aria-expanded', 'false'); }); pl.classList.toggle('open', open); ib.setAttribute('aria-expanded', String(open)); ib.textContent = open ? 'Ocultar' : 'Ver qué incluye'; return; }
    const b = e.target.closest('[data-plan]'); if (!b) return;
    const p = PL[curK][+b.dataset.plan];
    window.presetWizard?.(p.tipo || 'Otro / aún no sé', p.name);
    go('contacto');
  });
  render('servicios');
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
  $('team').style.setProperty('--n', Math.max(1, Math.min(TEAM.length, 4)));
  const P = window.PROJECTS || [];
  const STATS = [[P.length, 'proyectos en el portafolio'], [P.filter(x => x.status === 'live').length, 'sistemas en producción'], [2, 'socios fundadores']];
  $('stats').innerHTML = STATS.map(([n, t]) => `<div class="stat"><b data-n="${n}">${n}</b><span>${escH(t)}</span></div>`).join('');
  const countStats = () => $('stats').querySelectorAll('b').forEach((b, i) => countUp(b, +b.dataset.n, 1200, 450 + i * 120));
  if (QUOTES.length) {
    $('quotes').innerHTML = QUOTES.map(q => `<figure class="quote-card"><blockquote>“${escH(q.quote)}”</blockquote><figcaption><b>${escH(q.name)}</b> · ${escH(q.company)}</figcaption></figure>`).join('');
    $('quotes').hidden = false;
  }
  const panels = {equipo: $('panelEquipo'), proposito: $('panelProposito'), proceso: $('panelProceso')}, ORDER = Object.keys(panels);
  let curK = 'equipo';
  function show(k) {
    if (k === curK) return;
    const dir = ORDER.indexOf(k) > ORDER.indexOf(curK) ? 1 : -1, from = panels[curK], to = panels[k]; curK = k;
    // ambos paneles ocupan el mismo lugar: el que sale se desvanece mientras entra el otro
    from.inert = true; to.inert = false; to.classList.remove('off');
    [...from.children].forEach(c => c.getAnimations().forEach(a => a.cancel()));
    if (REDUCED) from.classList.add('off');
    else {
      const outs = [...from.children].map((c, i) => c.animate([{transform: 'none', opacity: 1}, {transform: `translate3d(${-dir * 36}px,0,0)`, opacity: 0}], {duration: 340, delay: i * 30, easing: EASE_IN, fill: 'forwards'}));
      Promise.all(outs.map(a => a.finished.catch(() => {}))).then(() => { if (curK !== k) return; from.classList.add('off'); outs.forEach(a => a.cancel()); });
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
  const PRIVACIDAD = '2026-12-29'; // fecha de privacidad.html que acepta quien escribe
  const blank = () => ({tipo: '', plazo: '', plan: '', nombre: '', correo: '', mensaje: '', privacidad: ''});
  let data = blank(), s = 0, sending = false;
  const back = $('wBack'), next = $('wNext'), mail = () => $('mailTxt').textContent.trim();
  const WA = (window.SITE || {}).whatsapp;
  const waLink = text => `https://wa.me/${String(WA).replace(/\D/g, '')}?text=${encodeURIComponent(text)}`;
  const resumen = () => `Hola ID Studio, soy ${data.nombre}.\nNecesito: ${data.tipo}${data.plan ? ` (plan ${data.plan})` : ''}\nPlazo: ${data.plazo || '—'}\nCorreo: ${data.correo}${data.mensaje ? `\n\n${data.mensaje}` : ''}`;
  if (WA) { $('waLeft').href = waLink('Hola ID Studio, quiero cotizar un proyecto.'); $('waLeft').hidden = false; }

  function valid() {
    if (s === 0) return !!data.tipo;
    if (s === 1) return !!data.plazo;
    return true;
  }
  function chrome() {
    [...$('wSteps').children].forEach((i, k) => i.classList.toggle('on', k <= s));
    $('wCount').textContent = s === 4 ? 'ENVIADO' : `PASO ${s + 1} DE 4`;
    document.querySelector('.w-nav').hidden = s === 4;
    back.disabled = s === 0 || sending;
    next.innerHTML = sending ? 'Enviando…' : s === 3 ? 'Enviar mensaje <span class="arr">→</span>' : s === 2 ? 'Revisar <span class="arr">→</span>' : 'Siguiente <span class="arr">→</span>';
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
    s = to; if (s === 3) summary(); chrome();
    setTimeout(() => window.fitScene(), 750);
  }
  function summary() {
    const rows = [['Necesito', data.tipo], ...(data.plan ? [['Plan', data.plan]] : []), ['Plazo', data.plazo], ['Nombre', data.nombre], ['Correo', data.correo], ['Mensaje', data.mensaje || '—']];
    $('summary').innerHTML = rows.map(() => '<div><span></span><b></b></div>').join('');
    [...$('summary').children].forEach((d, i) => { d.querySelector('span').textContent = rows[i][0]; d.querySelector('b').textContent = rows[i][1]; });
    $('wSendErr').textContent = '';
  }
  function markOpts(field, v) { document.querySelectorAll(`.opts[data-field="${field}"] .opt`).forEach(x => x.setAttribute('aria-checked', String(x.dataset.v === v))); }
  document.querySelectorAll('.opts').forEach(g => g.addEventListener('click', e => {
    const o = e.target.closest('.opt'); if (!o) return;
    data[g.dataset.field] = o.dataset.v; markOpts(g.dataset.field, o.dataset.v);
    if (g.dataset.field === 'tipo') data.plan = '';
    chrome();
    setTimeout(() => { if (s < 2 && valid()) show(s + 1); }, REDUCED ? 0 : 280);
  }));
  async function send() {
    sending = true; chrome();
    try {
      const fb = await import(new URL(document.body.dataset.firebase || 'firebase.js', location.href).href);
      await fb.enviarMensaje(data);
      $('sentName').textContent = data.nombre; $('sentMail').textContent = data.correo;
      if (WA) { $('waSent').href = waLink(resumen()); $('waSent').hidden = false; }
      sending = false; show(4);
    } catch (err) {
      sending = false; chrome();
      $('wSendErr').textContent = `No pudimos enviar el mensaje. Revisa tu conexión e inténtalo de nuevo, o escríbenos a ${mail()}.`;
    }
  }
  next.addEventListener('click', () => {
    if (sending) return;
    if (s === 2) {
      data.nombre = $('fName').value.trim(); data.correo = $('fMail').value.trim(); data.mensaje = $('fMsg').value.trim();
      if (!data.nombre || !data.correo || !$('fMail').checkValidity()) { $('wErr').textContent = 'Escribe tu nombre y un correo válido para continuar.'; return; }
      if (data.mensaje.length > 2000) { $('wErr').textContent = 'El mensaje puede tener hasta 2000 caracteres.'; return; }
      if (!$('fPriv').checked) { $('wErr').textContent = 'Marca la casilla para que podamos usar tus datos y responderte.'; return; }
      data.privacidad = PRIVACIDAD;
      $('wErr').textContent = ''; return show(3);
    }
    if (s === 3) return send();
    if (valid()) show(s + 1);
  });
  back.addEventListener('click', () => { if (s > 0 && s < 4) show(s - 1); });
  function reset() {
    data = blank(); markOpts('tipo', ''); markOpts('plazo', '');
    ['fName', 'fMail', 'fMsg'].forEach(id => { $(id).value = ''; }); $('fPriv').checked = false;
    steps.forEach((st, i) => { st.getAnimations().forEach(x => x.cancel()); st.hidden = i !== 0; });
    s = 0; chrome();
  }
  $('wAgain').addEventListener('click', () => { reset(); setTimeout(() => window.fitScene(), 50); });
  // Desde Servicios o Planes: preselecciona lo que el visitante eligió
  window.presetWizard = (tipo, plan = '') => {
    if (s === 4) reset();
    data.tipo = tipo; data.plan = plan; markOpts('tipo', tipo);
    if (s === 0) { steps[0].hidden = true; steps[1].hidden = false; s = 1; }
    chrome();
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
  fitScene(scenes[cur]); updateChrome(); window.setBackdrop(scenes[cur].hash === 'portafolio' ? window.pfState?.() : {}); scenes[cur].lenis?.resize(); scenes[cur].lenis?.start(); scenes[cur].enter();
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
