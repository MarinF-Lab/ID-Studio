// Edita planes en la app de demostración y comprueba que la web muestra eso mismo. Android por USB; no toca la base real. Uso: node tools/probar-planes.js
const {abrir} = require('./ver-movil');
(async () => {
  const p = await abrir(); let mal = 0;
  const ok = (que, bien, detalle = '') => { if (!bien) mal++; console.log(bien ? 'ok ' : 'MAL', que, bien ? '' : JSON.stringify(detalle)); };
  const txt = (s) => p.ev(`document.querySelector(${JSON.stringify(s)})?.textContent ?? ''`), clic = async (s, ms = 500) => { await p.ev(`document.querySelector(${JSON.stringify(s)}).click()`); await p.espera(ms); };
  const abre = (n) => p.ev(`[...document.querySelectorAll('#list .who')].find((a) => a.textContent === ${JSON.stringify(n)}).click()`).then(() => p.espera(500));
  const pon = (etiqueta, v) => p.ev(`(() => { const l = [...document.querySelectorAll('.form label')].find((x) => x.firstChild.textContent === ${JSON.stringify(etiqueta)} || x.textContent === ${JSON.stringify(etiqueta)}), e = l.querySelector('input, textarea, select'); if (e.type === 'checkbox') e.checked = ${JSON.stringify(v)}; else e.value = ${JSON.stringify(v)}; e.dispatchEvent(new Event('input', {bubbles: true})); })()`);
  const publica = () => clic('.form .ids-btn--primary', 700), datos = async () => JSON.parse(await p.ev('leePlanes()')), nombres = () => p.ev(`[...document.querySelectorAll('#list .who')].map((a) => a.textContent).join('|')`);
  const cabe = () => p.ev(`document.documentElement.scrollWidth <= innerWidth + 1 && [...document.querySelectorAll('#side, #detail')].every((e) => e.scrollWidth <= e.clientWidth + 1)`);
  let guardado;
  try {
    await p.ir('tools/panel-demo.html?quieto'); await p.espera(1500); await clic('#enter', 1000);
    await clic('#navPlans'); ok('la sección Planes lista los servicios', (await nombres()).startsWith('Sitio web informativo|Tienda online|'), await nombres()); ok('la lista cabe', await cabe()); console.log(await p.foto('planes'));
    await abre('Sitio web informativo'); ok('el formulario cabe', await cabe()); console.log(await p.foto('editar'));
    await pon('Precio', '75.000'); await publica(); ok('un precio sin $ no se publica', /con \$ y puntos/.test(await txt('#formErr')) && (await datos()).servicios[0].price === 'desde $75.000', await txt('#formErr'));
    await pon('Enlace de pago (opcional)', 'javascript:alert(1)'); await pon('Precio', 'desde $90.000'); await publica(); ok('un enlace que no es https no se publica', /https/.test(await txt('#formErr'))); await pon('Enlace de pago (opcional)', '');
    await p.ev(`window.confirm = () => false; location.hash = ''`); await p.espera(400); ok('salir sin publicar pregunta y no pierde lo escrito', /^#planes\//.test(await p.ev('location.hash')) && !!(await txt('.form')));
    await p.ev(`otroSocio((d) => { d.servicios[4].price = 'desde $18.000'; })`); await p.espera(200); ok('un cambio del otro socio no borra lo que escribo', await p.ev(`[...document.querySelectorAll('.form input')].some((i) => i.value === 'desde $90.000')`));
    await pon('Nombre', 'Página web'); await publica(); let d = await datos();
    ok('se publica sin pisar al otro socio', d.servicios[0].price === 'desde $90.000' && d.servicios[4].price === 'desde $18.000', d.servicios); ok('el pack sigue al servicio que cambió de nombre', d.packs[0].incluye.includes('Página web'), d.packs);
    ok('avisa y vuelve a la lista', /Publicado/.test(await txt('#toast')) && await p.ev('location.hash') === '#planes');
    await clic('#addItem'); await pon('Nombre', '<b>Fotografía</b>'); await pon('Precio', 'desde $30.000'); await pon('Qué incluye, una línea por punto', 'Diez fotos\nEdición'); await pon('Marcar como «Más elegido»', true); await publica(); d = await datos();
    ok('añadir uno nuevo, y solo uno es el más elegido', d.servicios.length === 6 && d.servicios[5].features.length === 2 && d.servicios.filter((s) => s.featured).length === 1, d.servicios[5]);
    await clic('#list .card:nth-child(6) .go', 600); d = await datos(); ok('subirlo cambia el orden', d.servicios[4].name === '<b>Fotografía</b>');
    await p.ev(`[...document.querySelectorAll('#filters button')].find((b) => /^Productos/.test(b.textContent)).click()`); await p.espera(300);
    await p.ev('window.confirm = () => true'); for (let i = 0; i < 3; i++) { await clic('#list .who'); await clic('#detail .danger', 700); } d = await datos(); ok('borrar los tres productos', d.productos.length === 0);
    await p.ev(`[...document.querySelectorAll('#filters button')].find((b) => /^Página/.test(b.textContent)).click()`); await p.espera(300); await abre('Webs y tiendas'); await pon('Etiquetas, una por línea', 'Landing\nTiendas'); await publica(); guardado = await p.ev('leePlanes()');
    ok('cambiar la página Servicios', JSON.parse(guardado).escena[1].tags.join() === 'Landing,Tiendas');
    await p.ev(`location.hash = 'planes'`); await p.espera(300); ok('Atrás: de Planes a Consultas y luego sale', await p.ev(`atras() && location.hash === ''`)); await p.espera(300); ok('y vuelven las consultas', /Camila/.test(await nombres()));
    await p.talla(1366, 768, false); await p.ev(`location.hash = 'planes'`); await p.espera(300); await p.ev(`[...document.querySelectorAll('#filters button')][0].click()`); await abre('Tienda online'); ok('en computador, lista y formulario a la vez', await cabe()); console.log(await p.foto('computador')); await p.cdp('Emulation.clearDeviceMetricsOverride');

    // La web recibe lo que quedó guardado
    const {identifier} = await p.cdp('Page.addScriptToEvaluateOnNewDocument', {source: `{ const f = window.fetch; window.fetch = (u, o) => /documents\\/publico\\/planes/.test(u) ? Promise.resolve(new Response(${JSON.stringify(JSON.stringify({fields: {datos: {stringValue: guardado}}}))})) : f(u, o); }`});
    await p.ir('index.html#planes'); await p.espera(3000);
    ok('la web muestra los planes de la app', /Página web/.test(await txt('.piece')) && /\$90\.000/.test(await txt('.piece')), await txt('.piece')); ok('conserva su dibujo aunque cambie de nombre', await p.ev(`!!document.querySelector('.slab svg')`));
    ok('lo escrito no se ejecuta', await p.ev(`document.querySelector('#plans').textContent.includes('<b>Fotografía</b>')`)); ok('sin productos no hay pestañas', await p.ev(`document.querySelector('#planSeg').hidden`)); console.log(await p.foto('web'));
    for (const [w, h] of [[1366, 768], [360, 740]]) { await p.talla(w, h, w < 961); await p.ir(`index.html?${w}#planes`); await p.espera(3000); ok(`seis servicios y un pack caben en ${w}`, await p.ev(`(() => { const s = document.querySelector('.scene.active .inner'); return document.documentElement.scrollWidth <= innerWidth + 1 && [...s.querySelectorAll('.piece, .slab, #kitGo')].every((e) => { const b = e.getBoundingClientRect(); return getComputedStyle(e).opacity === '0' || (b.left >= 0 && b.right <= innerWidth); }); })()`)); console.log(await p.foto('web' + w)); } await p.cdp('Emulation.clearDeviceMetricsOverride');
    await p.ir('index.html?textos#servicios'); await p.espera(2500); ok('y los textos de Servicios', await txt('.tab[data-k=wb] .tags') === 'LandingTiendas', await txt('.tab[data-k=wb] .tags'));
    await p.cdp('Page.removeScriptToEvaluateOnNewDocument', {identifier}); await p.ir('index.html?respaldo#planes'); await p.espera(2500); ok('sin conexión con la base quedan los de la página', /Sitio web informativo/.test(await txt('.piece')) && !(await p.ev(`document.querySelector('#planSeg').hidden`)));
    const e = p.errores.filter((x) => !/sin permiso/.test(x)); ok('sin errores de consola', !e.length, e);
  } finally { await p.cerrar(); }
  console.log(mal ? 'planes: HAY FALLOS' : 'planes: correcto'); process.exit(mal ? 1 : 0);
})().catch((e) => { console.error('ERROR', e.message); process.exit(1); });
