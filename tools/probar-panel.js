// Recorre el panel de la app de clientes con datos inventados en un Android por USB. No toca la base real. Uso: node tools/probar-panel.js
const {abrir} = require('./ver-movil');
(async () => {
  const p = await abrir(); let mal = 0;
  const comprobar = (que, bien, detalle = '') => { if (!bien) mal++; console.log(bien ? 'ok ' : 'MAL', que, bien ? '' : detalle); };
  const $ = (s) => `document.querySelector(${JSON.stringify(s)})`, txt = (s) => p.ev(`${$(s)}?.textContent ?? ''`), clic = async (s, ms = 500) => { await p.ev(`${$(s)}.click()`); await p.espera(ms); };
  const abre = async (q = 'quieto') => { await p.ir('tools/panel-demo.html?' + q); await p.espera(1500); };
  const fuera = () => p.ev(`document.documentElement.scrollWidth > innerWidth + 1 ? 'la página se desborda' : [...document.querySelectorAll('#side, #detail')].filter((e) => e.offsetWidth && e.scrollWidth > e.clientWidth + 1).map((e) => e.id).join(', ')`);
  const boton = (t) => `[...document.querySelectorAll('#detail button, #toast button')].find((b) => b.textContent === ${JSON.stringify(t)})`;
  try {
    await abre('quieto&cuenta=ajena'); comprobar('sin entrar no hay datos', !(await txt('#list')) && await p.ev(`${$('#app')}.hidden`));
    await clic('#enter', 800); comprobar('una cuenta ajena no entra y ve su código', /no tiene acceso/.test(await txt('#loginMsg')) && /^ajena-/.test(await txt('#uid')) && await p.ev(`${$('#app')}.hidden`));
    await p.ev(`window.sinRecargar = true; ${$('#enter')}.click()`); await p.espera(2500); comprobar('repetir la misma cuenta vuelve a mirar el permiso', await p.ev(`!window.sinRecargar && !${$('#enter')}.disabled`));
    await abre(); await clic('#enter', 1000);
    comprobar('lista completa y ordenada', await p.ev(`document.querySelectorAll('.card').length === 5 && document.querySelector('.who').textContent === 'Camila Rojas'`));
    comprobar('lo escrito por el visitante no se ejecuta', await p.ev(`!document.querySelector('#list img') && document.body.textContent.includes('<img src=x')`));
    const enlaces = await p.ev(`[...document.querySelectorAll('.card')].map((c) => [...c.querySelectorAll('.go')].map((a) => a.href))`);
    comprobar('un botón por cada canal que dejó', enlaces.map((e) => e.length).join() === '3,1,1,1,1', JSON.stringify(enlaces));
    comprobar('enlaces de contacto', enlaces[0][0].startsWith('https://wa.me/56900000001?text=Hola%20Camila') && enlaces[0][1] === 'https://www.instagram.com/panaderia.ejemplo/' && enlaces[0][2].startsWith('mailto:camila@ejemplo.cl?subject='), enlaces[0].join(' '));
    comprobar('próximo paso atrasado, señalado', /Pendiente: Enviar presupuesto/.test(await txt('.late')));
    comprobar('avisa de las de 12 meses', /Por borrar \(12 meses\)1/.test(await txt('#filters')), await txt('#filters'));
    let f = await fuera(); comprobar('la lista cabe', !f, f); console.log(await p.foto('lista'));
    await clic('a.who[href="#m1"]'); f = await fuera(); comprobar('la ficha cabe', !f, f); comprobar('la ficha muestra la cuenta de Google', /camila@ejemplo\.cl/.test(await txt('.facts'))); console.log(await p.foto('ficha'));
    await p.ev(`document.querySelectorAll('.contact a').forEach((a) => a.addEventListener('click', (e) => e.preventDefault())); document.querySelector('.contact a').click()`); await p.espera(300);
    await p.ev(`${boton('Marcar contactado')}.click()`); await p.espera(400); comprobar('tras contactar, se marca con un toque', await p.ev(`document.querySelector('.states [data-st=contactado]').getAttribute('aria-pressed') === 'true'`));
    await p.ev(`(() => { const i = document.querySelector('.next input'); i.value = 'Llamar el lunes'; i.dispatchEvent(new Event('change')); document.querySelector('.note-form textarea').value = 'Nota <i>uno</i>'; document.querySelector('.note-form').requestSubmit(); })()`); await p.espera(600);
    comprobar('la nota queda con autor y como texto', /Socio de ejemplo.*Nota <i>uno<\/i>/.test(await txt('#notes')), await txt('#notes')); comprobar('el próximo paso sale en la lista', /Llamar el lunes/.test(await txt('#list')));
    await p.ev(`window.confirm = () => false; ${boton('Borrar consulta')}.click()`); await p.espera(400); comprobar('cancelar no borra', /Camila/.test(await txt('#list')));
    await p.ev(`window.confirm = () => true; ${boton('Borrar consulta')}.click()`); await p.espera(700); comprobar('borrar quita la consulta', !/Camila/.test(await txt('#list')));
    await p.ev(`document.querySelector('a.who[href="#m3"]').click()`); await p.espera(400); await p.ev(`document.querySelector('.contact a').addEventListener('click', (e) => e.preventDefault()); document.querySelector('.contact a').click()`);
    comprobar('Instagram copia el saludo', /^Hola Diego Prueba, soy Socio/.test(await p.ev('window.copiado')) && /Saludo copiado/.test(await txt('#toast')));
    const modo = () => p.ev(`[document.documentElement.dataset.theme, String(window.claro), localStorage.getItem('tema'), document.querySelector('header img').src.match(/marca-(\\w+)/)[1]].join()`);
    await p.ev(`setTheme('light')`); await clic('#theme', 300); comprobar('el botón de color cambia a oscuro', await modo() === 'dark,false,dark,dark', await modo());
    await clic('#gear', 600); comprobar('configuración: cuenta, versión y aspecto marcado', /Socio de ejemplo · socio@ejemplo\.cl/.test(await txt('#account')) && /demo/.test(await txt('#version')) && await txt('#themes [aria-pressed=true]') === 'Oscuro'); console.log(await p.foto('configuracion'));
    await clic('#themes [value=light]', 300); comprobar('se elige claro', await modo() === 'light,true,light,light', await modo()); console.log(await p.foto('configuracion-clara'));
    await clic('#themes [value=""]', 300); comprobar('automático sigue al teléfono', await p.ev(`localStorage.getItem('tema') === null && (document.documentElement.dataset.theme === 'light') === matchMedia('(prefers-color-scheme: light)').matches`));
    comprobar('Atrás cierra la configuración y luego la ficha', await p.ev(`(() => { const a = atras(), s = document.querySelector('#settings').open, f = location.hash; const b = atras(); return a && !s && f === '#m3' && b && location.hash === '' && !atras(); })()`));
    await clic('#gear', 300); await clic('#copy', 600); comprobar('la copia lleva consultas, fichas y notas', await p.ev(`(() => { const {consultas: c, planes} = JSON.parse(copia.json), t = c.find((x) => x.id === 'm2'); return planes.servicios.length === 5 && c.length === 4 && t.ficha.estado === 'propuesta' && t.notas.length === 1 && !isNaN(Date.parse(t.creado)); })()`));
    await clic('#gear', 300); await clic('#leave', 600); comprobar('al salir no quedan datos en la página', !(await txt('#list')) && !(await txt('#detail')));
    await abre('quieto&fallo'); await clic('#enter', 1000); await clic('a.who[href="#m1"]'); await p.ev(`document.querySelector('.note-form textarea').value = 'No me pierdas'; document.querySelector('.note-form').requestSubmit()`); await p.espera(500);
    comprobar('si guardar falla, avisa y conserva la nota', /No se pudo guardar/.test(await txt('#toast')) && await p.ev(`document.querySelector('.note-form textarea').value === 'No me pierdas'`));
    await p.talla(1366, 768, false); await abre('demo'); await clic('#enter', 1000); await clic('a.who[href="#m2"]'); f = await fuera(); comprobar('en computador cabe, con lista y ficha a la vez', !f && await p.ev(`!!document.querySelector('#side').offsetWidth && !!document.querySelector('#detail').offsetWidth`), f); console.log(await p.foto('computador'));
    await p.espera(24000); comprobar('una consulta nueva aparece sola y avisa', /Valentina/.test(await txt('#list')) && /Consulta nueva de Valentina/.test(await txt('#toast')));
    // Las piezas reales de Firebase que lleva la app cargan con su política de seguridad y sin pedir datos
    await p.ir('android/app/src/main/assets/index.html'); await p.espera(3000); comprobar('el panel real arranca y pide entrar', /Entra con tu cuenta/.test(await txt('#loginMsg')) && await p.ev(`!${$('#enter')}.hidden && !!window.entrarConToken`), await txt('#loginMsg'));
    const e = p.errores.filter((x) => !/sin permiso/.test(x)); comprobar('sin errores de consola', !e.length, e.join(' | '));
  } finally { await p.cerrar(); }
  console.log(mal ? 'panel: HAY FALLOS' : 'panel: correcto'); process.exit(mal ? 1 : 0);
})().catch((e) => { console.error('ERROR', e.message); process.exit(1); });
