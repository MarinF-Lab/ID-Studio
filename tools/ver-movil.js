// Ver la web en un Android conectado por USB (adb), con su Chrome real. No necesita instalar nada.
//   node tools/ver-movil.js [ruta] [ancho alto]   → guarda una captura y dice dónde
// Como módulo: const {abrir} = require('./ver-movil'). La base real queda bloqueada: no se envía nada.
const fs = require('node:fs'), http = require('node:http'), os = require('node:os'), path = require('node:path');
const {execFileSync} = require('node:child_process');
const WEB = 8475, CDP = 9333, BASE = `http://127.0.0.1:${CDP}`;
const TIPOS = {txt: 'text/plain; charset=utf-8', html: 'text/html; charset=utf-8', js: 'text/javascript', css: 'text/css', svg: 'image/svg+xml', json: 'application/json', webmanifest: 'application/manifest+json', woff2: 'font/woff2', webp: 'image/webp', png: 'image/png', jpg: 'image/jpeg', ico: 'image/x-icon', mp4: 'video/mp4'};
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
const adb = (...a) => execFileSync('adb', a, {maxBuffer: 5e7, stdio: ['ignore', 'pipe', 'ignore']});

function servir(raiz) {
  const s = http.createServer((q, r) => {
    let f = path.join(raiz, path.normalize(decodeURIComponent(new URL(q.url, 'http://x').pathname)));
    if (f.endsWith(path.sep)) f += 'index.html';
    if (path.relative(raiz, f).split(path.sep).some((p) => p.startsWith('.')) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { r.writeHead(404); return r.end(); }
    r.writeHead(200, {'Content-Type': TIPOS[path.extname(f).slice(1)] || 'text/plain', 'Cache-Control': 'no-store'});
    fs.createReadStream(f).pipe(r);
  });
  return new Promise((ok, mal) => s.once('error', mal).listen(WEB, '127.0.0.1', () => ok(s)));
}

async function abrir({raiz = path.join(__dirname, '..'), salida = fs.mkdtempSync(path.join(os.tmpdir(), 'ver-movil-'))} = {}) {
  const servidor = await servir(raiz);
  adb('reverse', `tcp:${WEB}`, `tcp:${WEB}`); adb('forward', `tcp:${CDP}`, 'localabstract:chrome_devtools_remote');
  const mias = async () => (await (await fetch(BASE + '/json/list')).json()).filter((t) => t.type === 'page' && t.url.includes(`localhost:${WEB}`));
  // Este Chrome no admite /json/new: la pestaña la abre Android, y se cierran las de usos anteriores
  const marca = `http://localhost:${WEB}/privacidad.html?${Date.now()}`;
  adb('shell', 'am', 'start', '-a', 'android.intent.action.VIEW', '-d', marca, 'com.android.chrome');
  let t; for (let i = 0; i < 60 && !(t = (await mias().catch(() => [])).find((x) => x.url === marca)); i++) await espera(250);
  if (!t) throw new Error('Chrome no abrió la página: ¿está el móvil desbloqueado?');
  for (const x of await mias()) if (x.id !== t.id) await fetch(BASE + '/json/close/' + x.id);
  const ws = new WebSocket(t.webSocketDebuggerUrl);
  await new Promise((ok, mal) => { ws.onopen = ok; ws.onerror = () => mal(new Error('sin conexión con Chrome')); });
  let n = 0; const pend = new Map(), errores = [];
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data), p = pend.get(m.id);
    if (p) { pend.delete(m.id); clearTimeout(p.reloj); m.error ? p.mal(new Error(m.error.message)) : p.ok(m.result); }
    else if (m.method === 'Runtime.exceptionThrown') errores.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
    else if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error' && !/firestore\.googleapis\.com/.test(m.params.entry.url)) errores.push(`${m.params.entry.text} ${m.params.entry.url || ''}`);
  };
  const cdp = (method, params = {}) => new Promise((ok, mal) => { const id = ++n; pend.set(id, {ok, mal, reloj: setTimeout(() => mal(new Error('sin respuesta: ' + method)), 60000)}); ws.send(JSON.stringify({id, method, params})); });
  for (const d of ['Page', 'Runtime', 'Log', 'Network']) await cdp(d + '.enable');
  await cdp('Network.setBlockedURLs', {urls: ['*firestore.googleapis.com*']});
  const ev = async (expression) => { const r = await cdp('Runtime.evaluate', {expression, awaitPromise: true, returnByValue: true, userGesture: true}); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; };
  return {
    cdp, ev, espera, errores, salida,
    talla: (w, h, movil = true) => cdp('Emulation.setDeviceMetricsOverride', {width: w, height: h, deviceScaleFactor: Math.min(1, 1080 / w), mobile: movil}),
    tema: (claro) => cdp('Emulation.setEmulatedMedia', {features: [{name: 'prefers-color-scheme', value: claro ? 'light' : 'dark'}]}),
    ir: async (ruta) => { await cdp('Page.navigate', {url: `http://localhost:${WEB}/${ruta}`}); await espera(400); for (let i = 0; i < 80 && (await ev('document.readyState')) !== 'complete'; i++) await espera(250); },
    foto: async (nombre) => { const f = path.join(salida, nombre + '.jpg'); fs.writeFileSync(f, Buffer.from((await cdp('Page.captureScreenshot', {format: 'jpeg', quality: 80})).data, 'base64')); return f; },
    cerrar: async () => { ws.close(); await fetch(BASE + '/json/close/' + t.id).catch(() => {}); for (const [k, n] of [['reverse', WEB], ['forward', CDP]]) try { adb(k, '--remove', `tcp:${n}`); } catch { console.error('AVISO: el móvil se desconectó del USB durante la prueba'); }  // sin tapar el error de origen
      servidor.closeAllConnections(); servidor.close(); },
  };
}
module.exports = {abrir};

if (require.main === module) (async () => {
  const [ruta = '', w, h] = process.argv.slice(2), p = await abrir();
  try { if (w) await p.talla(+w, +h, +w < 961); await p.ir(ruta); await p.espera(3000); console.log(await p.foto('captura')); p.errores.forEach((e) => console.log('error:', e)); } finally { await p.cerrar(); }
})().catch((e) => { console.error('ERROR', e.message); process.exit(1); });
