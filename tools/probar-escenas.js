// Prueba las escenas en el Android conectado por USB: gestos, toques, terminal, inclinación, precios y movimiento reducido. No envía nada.
//   node tools/probar-escenas.js
const {execFileSync} = require('node:child_process');
const {abrir} = require('./ver-movil');
(async () => {
  const p = await abrir(); let mal = 0;
  const ok = (bien, texto, dato = '') => { if (!bien) mal++; console.log((bien ? '✓ ' : '✗ ') + texto, dato); };
  const toque = (type, x, y) => p.cdp('Input.dispatchTouchEvent', {type, touchPoints: type === 'touchEnd' ? [] : [{x, y}]});
  const vertical = async (y0, dy) => { await toque('touchStart', 200, y0); for (let i = 1; i <= 8; i++) { await toque('touchMove', 200, y0 + dy * i / 8); await p.espera(14); } await toque('touchEnd'); };
  // el deslizamiento horizontal lo hace Android, en píxeles de pantalla: el simulado no lleva inercia
  const horizontal = (x0, x1, y = 1100, ms = 120) => execFileSync('adb', ['shell', 'input', 'swipe', x0, y, x1, y, ms].map(String));
  // altura en la pantalla real del centro de un elemento: la barra de Chrome queda por encima de la página
  const altura = (sel) => p.ev(`(() => { const r = document.querySelector('${sel}').getBoundingClientRect(); return Math.round((screen.height - innerHeight - 24 + r.top + r.height / 2) * devicePixelRatio); })()`);
  const texto = (sel) => p.ev(`document.querySelector('${sel}').textContent.trim()`), cuantos = (sel) => p.ev(`document.querySelectorAll('${sel}').length`), ir = async (h) => { await p.ev(`goScene('${h}')`); await p.espera(2400); };
  const tocar = async (sel) => { const [x, y] = await p.ev(`(() => { const r = document.querySelector('${sel}').getBoundingClientRect(); return [r.left + r.width / 2, r.top + Math.min(r.height / 2, 24)]; })()`); await toque('touchStart', x, y); await p.espera(40); await toque('touchEnd'); };
  const tecla = async (key, n) => { for (const type of ['keyDown', 'keyUp']) await p.cdp('Input.dispatchKeyEvent', {type, key, code: key, windowsVirtualKeyCode: n}); };
  const escena = () => p.ev(`document.querySelector('.scene.active').dataset.hash`), cual = () => p.ev(`document.querySelector('#pIdx').textContent + ' ' + document.querySelector('#pName').textContent`);
  const capa = (sel) => p.ev(`(() => { const m = new DOMMatrix(getComputedStyle(document.querySelector('${sel}').closest('.layer')).transform); return m.a; })()`);
  try {
    await p.tema(false); await p.ir('index.html?' + Date.now()); await p.espera(5000);
    // el sensor real sigue enviando datos: la inclinación de prueba se repite para imponerse
    const inclina = (gamma) => p.ev(`new Promise((r) => { const t = setInterval(() => dispatchEvent(new DeviceOrientationEvent('deviceorientation', {beta: 40, gamma: ${gamma}})), 8); setTimeout(() => { clearInterval(t); r(new DOMMatrix(getComputedStyle(document.querySelector('.tape').closest('.layer')).transform).e); }, 450); })`);
    const izq = await inclina(-20), der = await inclina(20); ok(der - izq > 4, 'inclinar mueve las capas de la portada', `${izq} → ${der} px`);
    await p.ev(`document.querySelector('#termIn').focus({preventScroll: true})`); ok(await p.ev(`(() => { document.querySelector('#termIn').dispatchEvent(new InputEvent('input', {data: 's'})); return document.querySelector('#lapDeck [data-k=s]').classList.contains('on'); })()`), 'la tecla se ilumina al escribir');
    await p.cdp('Input.insertText', {text: 'servicios'}); await tecla('Enter', 13); await p.espera(1900); ok(await escena() === 'servicios', 'la terminal abre «servicios»');
    await p.ev(`document.activeElement.blur(); goScene('inicio')`); await p.espera(2000); ok(await capa('#lapLid') === 1, 'la portada vuelve en reposo');
    await vertical(620, -240); await p.espera(1700); ok(await escena() === 'portafolio', 'deslizar entra en el portafolio', await cual());

    horizontal(750, 480); await p.espera(1000); ok((await cual()).startsWith('02'), 'un deslizamiento corto avanza uno', await cual());
    horizontal(850, 250); await p.espera(1000); ok((await cual()).startsWith('03'), 'uno largo también avanza solo uno', await cual());
    horizontal(300, 600); await p.espera(1000); ok((await cual()).startsWith('02'), 'y vuelve atrás', await cual());
    await tocar('#nextBtn'); await p.espera(900); ok((await cual()).startsWith('03'), 'flecha siguiente', await cual());
    await p.ev(`document.querySelector('#pjTrack').focus()`); await tecla('ArrowRight', 39); await p.espera(900); ok((await cual()).startsWith('04'), 'teclado', await cual());
    await p.ev(`(async () => { for (let i = 0; i < 12; i++) { document.querySelector('.pj').dispatchEvent(new WheelEvent('wheel', {deltaX: 50, deltaY: 5, bubbles: true, cancelable: true})); await new Promise(r => setTimeout(r, 16)); } })()`); await p.espera(1500); ok(await escena() === 'portafolio', 'la rueda de lado no cambia de sección');
    await tocar('#filters [data-k=tiendas]'); await p.espera(900); ok(await p.ev(`document.querySelectorAll('.pj:not([hidden])').length === PROJECTS.filter(q => q.k === 'tiendas').length`) && (await cual()).startsWith('01'), 'filtro Tiendas', await cual());
    ok(await p.ev(`document.querySelectorAll('#pjIndex button:not([hidden])').length === document.querySelectorAll('.pj:not([hidden])').length`), 'el índice sigue al filtro');
    await p.ev(`document.querySelector('#filters [data-k=all]').click()`);
    ok(await p.ev(`[...document.querySelectorAll('.pj')].every(el => (!el.p.url || el.querySelector('a').href === new URL(el.p.url).href) && el.querySelector('.pj-art'))`), 'cada proyecto tiene su enlace y su dibujo');
    await vertical(560, 220); await p.espera(1900); ok(await escena() === 'inicio', 'deslizar hacia abajo vuelve al portátil');
    await tocar('.peek-a'); await p.espera(1900); ok((await cual()).includes('SIGEDUAL') && await p.ev(`Math.abs(PROJECTS.findIndex(q => q.name === 'SIGEDUAL') * document.querySelector('.pj').offsetWidth - document.querySelector('#pjTrack').scrollLeft) < 3`), 'tocar SIGEDUAL en la portada lo deja centrado', await cual());

    // Servicios: la línea del boceto al producto
    const linea = () => p.ev(`+document.querySelector('#wipe').getAttribute('aria-valuenow')`);
    await ir('servicios'); await p.espera(1200); ok(await linea() === 36, 'Servicios: la línea se queda en su sitio', await linea());
    const yc = await altura('#compoBox'); horizontal(400, 800, yc, 500); await p.espera(900); const d = await linea(); ok(d > 60, 'arrastrar la mueve hacia el boceto', d);
    await p.ev(`document.querySelector('#wipe').focus()`); await tecla('ArrowLeft', 37); ok(await linea() === d - 10, 'y con el teclado', await linea());
    await tocar('.tab[data-k=wb]'); await p.espera(2600); ok(await linea() === 36 && await p.ev(`[...document.querySelectorAll('.set:not([hidden])')].every(s => s.dataset.set === 'wb')`), 'otro servicio cambia el boceto y el producto a la vez');
    ok(await p.ev(`new Promise(r => { let n = 0; const f = requestAnimationFrame; window.requestAnimationFrame = c => { n++; return f(c); }; setTimeout(() => { window.requestAnimationFrame = f; r(n); }, 800); })`) === 0, 'en reposo no hay animación en marcha');
    await p.ev(`document.querySelector('.scene.active .inner').scrollTop = 9999`); const ys = await p.ev(`Math.round(document.querySelector('#compoBox').getBoundingClientRect().top) + 90`); await vertical(Math.max(ys, 330), -230); await p.espera(1700); ok(await escena() === 'planes', 'deslizar en vertical sobre la composición sigue cambiando de sección', await escena());

    // Planes: todas las combinaciones suman lo que dice content.js y caben en los 80 caracteres que admite la base
    const malas = await p.ev(`(() => {
      const S = PLANS.servicios, K = PACKS[0], n = t => +(t.match(/\\$([\\d.]+)/) || [0, '0'])[1].replace(/\\./g, ''), fila = i => document.querySelector('.piece[data-i="' + i + '"]'), malas = []; let hechas = 0;
      for (let m = 0; m < 1 << S.length; m++) {
        const ids = S.map((_, i) => i).filter(i => m >> i & 1); if (new Set(ids.map(i => S[i].grupo || i)).size < ids.length) continue;
        S.forEach((_, i) => { if (fila(i).getAttribute('aria-pressed') === 'true') fila(i).click(); }); ids.forEach(i => fila(i).click());
        hechas++; const pack = K.incluye.every(x => ids.some(i => S[i].name === x)), mes = i => /mes/.test(S[i].period), suma = f => ids.filter(f).reduce((a, i) => a + n(S[i].price), 0);
        const once = suma(i => !mes(i)) - (pack ? S.filter(p => K.incluye.includes(p.name)).reduce((a, p) => a + n(p.price), 0) - n(K.price) : 0), month = suma(mes), t = document.querySelector('#kitSay').textContent, v = [...t.matchAll(/\\$([\\d.]+)/g)].map(x => +x[1].replace(/\\./g, ''));
        const espera = [once, month, pack ? n(K.save) : 0].filter(Boolean);
        if (v.join() !== espera.join() || (ids.length && !v.length) || t.split(':')[0].length > 80) malas.push(t + ' ≠ ' + espera);
      } return malas.length ? malas : hechas; })()`);
    ok(malas === 24, 'Planes: las 24 combinaciones suman bien', malas); await p.espera(800);
    await p.ev(`[...document.querySelectorAll('.piece[data-i][aria-pressed=true]')].forEach(b => b.click())`); await tocar('.piece[data-i="1"]'); await p.espera(300); await tocar('.piece[data-i="0"]'); await p.espera(900);
    ok(await cuantos('.slab.on') === 1 && await texto('.slab.on b') === 'Sitio web informativo', 'el sitio reemplaza a la tienda');
    await tocar('.piece[data-i="3"]'); await p.espera(900); ok((await texto('#kitSum b')) === '$110.000' && await p.ev(`document.querySelector('[data-pack]').getAttribute('aria-pressed')`) === 'true', 'sitio e identidad activan el pack', await texto('#kitSum b'));
    await p.ev(`document.querySelector('.slab.on .slab-top[data-front="0"]').click()`); ok(await p.ev(`[...document.querySelectorAll('.slab.on')].sort((a, b) => b.style.getPropertyValue('--z') - a.style.getPropertyValue('--z'))[0].querySelector('b').textContent`) === 'Sitio web informativo', 'tocar una capa la trae delante');
    await p.ev(`document.querySelector('#kitGo').click()`); await p.espera(2600); ok(await escena() === 'contacto' && await texto('.wl b') === 'Pack Emprende', 'Cotizar lleva el plan al formulario', await texto('.wl b'));

    // Contacto: las respuestas quedan como capas
    await p.ev(`document.querySelector('.opts[data-field=plazo] .opt').click()`); await p.espera(1500); ok(await cuantos('.wl') === 2, 'Contacto: cada respuesta es una capa');
    await tocar('.wl:nth-child(1)'); await p.espera(1500); ok(await cuantos('.wl') === 0 && await p.ev(`!document.querySelector('.wstep[data-step="0"]').hidden`), 'tocar una capa vuelve a su pregunta');

    // Nosotros: baraja y nombre del negocio
    const delante = () => p.ev(`[...document.querySelectorAll('#team .member')].find(m => m.style.getPropertyValue('--p') === '0').querySelector('h3').textContent`);
    await ir('nosotros'); const uno = await delante(), yb = await altura('#team'); horizontal(700, 620, yb, 300); await p.espera(900); ok(await delante() === uno, 'Nosotros: un arrastre corto no pasa la tarjeta');
    horizontal(800, 300, yb, 250); await p.espera(1200); const dos = await delante(); ok(dos !== uno, 'uno largo pasa a la siguiente', `${uno} → ${dos}`);
    await tocar('#deckNext'); await p.espera(1200); await p.ev(`document.querySelector('.member.join .btn').click()`); await p.espera(1900); ok(await escena() === 'contacto', 'el botón de la última tarjeta funciona');
    await ir('nosotros'); await p.ev(`showAbout('proposito')`); await p.espera(1000); await tocar('#bizName'); await p.espera(700); await p.cdp('Input.insertText', {text: 'Café <b>Ñu</b>'}); await p.espera(300);
    ok(await texto('.idt-hero .nm') === 'Café <b>Ñu</b>' && !await cuantos('.idt .nm b'), 'Propósito: el nombre se escribe como texto', await texto('.idt-card .ini')); await tecla('Enter', 13);
    await p.ev(`document.querySelector('#bizGo').click()`); await p.espera(1900); ok(/Café/.test(await p.ev(`document.querySelector('#fMsg').value`)), 'y pasa al mensaje del formulario');
    await ir('nosotros'); await p.ev(`(() => { const i = document.querySelector('#bizName'); i.value = 'Otro nombre'; i.dispatchEvent(new Event('input')); document.querySelector('#bizGo').click(); })()`); await p.espera(1900);
    ok(await p.ev(`document.querySelector('#fMsg').value.trim()`) === 'Mi negocio se llama Otro nombre.', 'cambiar el nombre lo cambia también en el mensaje');
    await p.ev(`(async () => { const q = s => document.querySelector(s), pausa = ms => new Promise(r => setTimeout(r, ms)); q('.opts[data-field=tipo] .opt').click(); await pausa(900); q('.opts[data-field=plazo] .opt').click(); await pausa(900); q('#chMail').click(); q('#fMail').value = 'prueba@example.com'; q('#wNext').click(); await pausa(900); q('#fName').value = 'Prueba'; q('#fPriv').checked = true; q('#wNext').click(); await pausa(900); })()`);
    await p.ev(`(() => { document.querySelectorAll('.piece[data-i][aria-pressed=true]').forEach(b => b.click()); document.querySelector('.piece[data-i="1"]').click(); document.querySelector('#kitGo').click(); })()`); await p.espera(1900);
    const resumen = await texto('#summary'); ok(/Tienda online/.test(resumen) && /Otro nombre/.test(resumen), 'elegir otro plan actualiza el resumen', resumen);
    await ir('nosotros'); await p.ev(`showAbout('equipo')`); await p.espera(1300); await p.ev(`showAbout('proposito'); setTimeout(() => showAbout('equipo'), 120)`); await p.espera(2000);
    ok(await p.ev(`[...document.querySelector('#panelEquipo').children].every(c => getComputedStyle(c).opacity === '1')`), 'cambiar rápido de pestaña no deja el panel vacío');

    // portafolio en computador: cabe entero, el índice lleva a cada proyecto y las flechas no pisan los puntos de sección
    for (const [w, h] of [[1920, 940], [1366, 650], [1280, 600], [970, 600]]) {
      await p.talla(w, h, false); await p.ir('index.html?' + Date.now() + '#portafolio'); await p.espera(1800);
      const mal = await p.ev(`(async () => { const q = (s) => document.querySelector(s), caja = q('#s-portafolio .inner'), carril = q('#pjTrack'), mal = [];
        if (caja.scrollHeight > caja.clientHeight) mal.push('se desplaza ' + (caja.scrollHeight - caja.clientHeight));
        if (q('#nextBtn').getBoundingClientRect().right > q('.dots').getBoundingClientRect().left) mal.push('la flecha pisa los puntos');
        for (const b of [...document.querySelectorAll('#pjIndex button')].reverse()) { b.click(); await new Promise((r) => setTimeout(r, 750));
          const el = [...document.querySelectorAll('.pj')].find((x) => x.p.name === b.textContent), r = el.getBoundingClientRect();
          if (Math.abs((r.left + r.right) / 2 - innerWidth / 2) > 3 || b.getAttribute('aria-current') !== 'true' || document.querySelectorAll('#pjIndex [aria-current=true]').length !== 1) mal.push(b.textContent);
          if (el.querySelector('.pj-info').offsetHeight > carril.clientHeight) mal.push(b.textContent + ' no cabe'); }
        document.activeElement.blur(); return mal; })()`);
      ok(!mal.length, `portafolio en computador ${w}×${h}`, mal.join(', '));
      await tecla('ArrowRight', 39); await p.espera(900); ok((await cual()).startsWith('02'), 'la flecha del teclado funciona sin tocar antes el carrusel', await cual());
    }
    await p.cdp('Emulation.setEmulatedMedia', {features: [{name: 'prefers-reduced-motion', value: 'reduce'}]}); await p.ir('index.html?' + Date.now()); await p.espera(1500); await p.ev(`goScene('portafolio')`); await p.espera(600);
    ok(await escena() === 'portafolio' && await p.ev(`getComputedStyle(document.querySelector('.pj-info')).opacity`) === '1', 'con movimiento reducido no hay viaje y se lee todo');
    await p.ev(`goScene('planes')`); await p.espera(500); await p.ev(`document.querySelector('[data-pack]').click()`); await p.ev(`goScene('nosotros')`); await p.espera(500); const antes = await delante(); await p.ev(`document.querySelector('#deckNext').click()`);
    ok(await delante() !== antes && await linea() === 36, 'las secciones nuevas también funcionan sin movimiento');
    ok(!p.errores.length, 'sin errores en la consola', p.errores.join(' · '));
  } finally { await p.cdp('Emulation.setEmulatedMedia', {features: []}).catch(() => {}); await p.cerrar(); }
  process.exitCode = mal ? 1 : 0;
})().catch((e) => { console.error('ERROR', e.message); process.exit(1); });
