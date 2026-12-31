// Recorre el formulario de contacto en un Android por USB y en cinco tamaños: nada debe salirse del panel,
// la casilla es obligatoria, Google se pide solo al enviar y un envío fallido debe avisar. No envía nada. Uso: node tools/probar-formulario.js
const {abrir} = require('./ver-movil');
const TAMANOS = [['móvil real'], ['móvil estrecho', 360, 740, true], ['tableta', 820, 1100, true], ['vista de escritorio', 980, 1700, false], ['portátil', 1366, 700, false]];
(async () => {
  const p = await abrir(); let mal = 0;
  const comprobar = (que, bien, detalle = '') => { if (!bien) mal++; console.log(bien ? 'ok ' : 'MAL', que, bien ? '' : detalle); };
  const clic = async (s, ms = 1300) => { await p.ev(`document.querySelector(${JSON.stringify(s)}).click()`); await p.espera(ms); };
  const fuera = () => p.ev(`(() => { const w = document.querySelector('#wizard').getBoundingClientRect(); return [...document.querySelectorAll('#wizard, #wizard *')].filter((e) => { const r = e.getBoundingClientRect(); return r.width && (r.right > w.right + 1 || r.left < w.left - 1 || r.right > innerWidth + 1); }).map((e) => e.id || e.className || e.tagName).join(', '); })()`);
  try {
    for (const [i, [nombre, w, h, movil]] of TAMANOS.entries()) {
      if (w) await p.talla(w, h, movil);
      await p.ir(`?${i}#contacto`); await p.espera(2500);
      await clic('.opts[data-field=tipo] .opt', 1500); await clic('.opts[data-field=plazo] .opt', 1500);
      comprobar(`${nombre}: sin canal no se avanza`, await p.ev(`document.querySelector('#wNext').disabled`));
      for (const c of ['#chWa', '#chIg', '#chMail']) await clic(c, 200);
      await p.ev(`document.querySelector('#fWa').value = '9 1234 5678'; document.querySelector('#fIg').value = 'https://www.instagram.com/un_negocio.de.nombre.largo.123/?hl=es'; document.querySelector('#fMail').value = 'un.correo.bastante.largo.de.prueba@ejemplo-largo.cl'`);
      let c = await fuera(); comprobar(`${nombre}: los canales caben`, !c, c); await clic('#wNext');
      await p.ev(`document.querySelector('#fName').value = 'Prueba'`);
      await clic('#wNext', 300); comprobar(`${nombre}: la casilla es obligatoria`, /casilla/.test(await p.ev(`document.querySelector('#wErr').textContent`)));
      let f = await fuera(); comprobar(`${nombre}: los datos caben`, !f, f);
      await clic('#fPriv', 100); await clic('#wNext'); if (i === 1) console.log(await p.foto('revisar')); f = await fuera(); comprobar(`${nombre}: el resumen cabe`, !f, f);
      const r = await p.ev(`document.querySelector('#summary').textContent`); comprobar(`${nombre}: los tres canales salen ordenados`, r.includes('+56912345678') && r.includes('@un_negocio.de.nombre.largo.123') && r.includes('ejemplo-largo.cl'), r);
    }
    // lo que se escribe de otra forma se arregla; lo que no vale, no pasa
    await p.ir('?canales#contacto'); await p.espera(2500); await clic('.opts[data-field=tipo] .opt', 1500); await clic('.opts[data-field=plazo] .opt', 1500);
    for (const [caja, campo, escrito, espera] of [
      ['#chWa', '#fWa', '+56 9 1234 5678', '+56912345678'], ['#chWa', '#fWa', '(09) 1234-5678', '+56912345678'], ['#chWa', '#fWa', '+54 9 11 1234 5678', '+5491112345678'], ['#chWa', '#fWa', '0034 612 345 678', '+34612345678'], ['#chWa', '#fWa', '1234 5678', ''], ['#chWa', '#fWa', '+56 9 1234 567', ''], ['#chWa', '#fWa', '', ''],
      ['#chIg', '#fIg', '@Mi.Negocio', '@Mi.Negocio'], ['#chIg', '#fIg', 'instagram.com/negocio', '@negocio'], ['#chIg', '#fIg', 'mi negocio', ''], ['#chMail', '#fMail', 'a@b', ''],
    ]) {
      await p.ev(`['#chWa', '#chIg', '#chMail'].forEach(q => { const e = document.querySelector(q); if (e.checked !== (q === '${caja}')) e.click(); }); document.querySelector('${campo}').value = ${JSON.stringify(escrito)}; document.querySelector('#wNext').click()`); await p.espera(1000);
      const paso = await p.ev(`document.querySelector('#wCount').textContent`), aviso = await p.ev(`document.querySelector('#chErr').textContent`);
      if (!espera) { comprobar(`«${escrito}» no pasa y avisa`, /3 DE/.test(paso) && aviso, `${paso} ${aviso}`); continue; }
      await p.ev(`document.querySelector('#fName').value = 'Prueba'; document.querySelector('#fPriv').checked = true; document.querySelector('#wNext').click()`); await p.espera(1000);
      const res = await p.ev(`[...document.querySelectorAll('#summary b')].map(b => b.textContent)`); comprobar(`«${escrito}» queda como ${espera}`, res.includes(espera), res.join(' | '));
      await clic('#wBack', 1000); await clic('#wBack', 1000);
    }
    await clic('#chMail', 200); await p.ev(`document.querySelector('#fMail').value = 'prueba@example.com'`); await p.ev(`document.querySelector('#chIg').checked && document.querySelector('#chIg').click(); document.querySelector('#chWa').checked && document.querySelector('#chWa').click(); if (!document.querySelector('#chMail').checked) document.querySelector('#chMail').click()`); await clic('#wNext'); await clic('#wNext');
    // Entrada con Google simulada: ni abre la ventana ni envía nada
    comprobar('el correo alternativo lleva el mensaje', /^mailto:.+body=.*prueba%40example\.com/.test(await p.ev(`document.querySelector('#byMail').href`)));
    const envio = (codigo) => p.ev(`document.body.dataset.firebase = ${JSON.stringify('data:text/javascript,' + encodeURIComponent(`export const enviarMensaje = async () => { ${codigo} }`))}`);
    for (const [que, codigo, aviso] of [['cerrar la ventana de Google', `throw {code: 'auth/popup-closed-by-user'}`, /falta entrar/], ['ventana bloqueada', `throw {code: 'auth/popup-blocked'}`, /bloqueó/], ['envío fallido', `throw new Error('red')`, /No pudimos enviar/]]) {
      await envio(codigo); await clic('#wNext', 800); comprobar(`${que}: avisa y no pierde nada`, aviso.test(await p.ev(`document.querySelector('#wSendErr').textContent`)) && /5 DE/.test(await p.ev(`document.querySelector('#wCount').textContent`)));
    }
    await envio(''); await clic('#wNext', 1500); comprobar('al entrar con Google se envía', /ENVIADO/.test(await p.ev(`document.querySelector('#wCount').textContent`)));
  } finally { await p.cerrar(); }
  console.log(mal ? 'formulario: HAY FALLOS' : 'formulario: correcto'); process.exit(mal ? 1 : 0);
})().catch((e) => { console.error('ERROR', e.message); process.exit(1); });
