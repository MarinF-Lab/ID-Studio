// Recorre el formulario de contacto en un Android por USB y en cinco tamaños: nada debe salirse del panel,
// la casilla es obligatoria y un envío fallido debe avisar. No envía nada. Uso: node tools/probar-formulario.js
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
      await p.ev(`document.querySelector('#fName').value = 'Prueba'; document.querySelector('#fMail').value = 'un.correo.bastante.largo.de.prueba@ejemplo-largo.cl'`);
      await clic('#wNext', 300); comprobar(`${nombre}: la casilla es obligatoria`, /casilla/.test(await p.ev(`document.querySelector('#wErr').textContent`)));
      let f = await fuera(); comprobar(`${nombre}: los datos caben`, !f, f);
      await clic('#fPriv', 100); await clic('#wNext'); f = await fuera(); comprobar(`${nombre}: el resumen cabe`, !f, f);
    }
    await clic('#wNext', 6000); comprobar('un envío fallido avisa', /No pudimos enviar/.test(await p.ev(`document.querySelector('#wSendErr').textContent`)));
  } finally { await p.cerrar(); }
  console.log(mal ? 'formulario: HAY FALLOS' : 'formulario: correcto'); process.exit(mal ? 1 : 0);
})().catch((e) => { console.error('ERROR', e.message); process.exit(1); });
