// Contenido inicial de publico/planes, sacado de content.js y de las pestañas de index.html.
// En el navegador lo usa la demostración (planesIniciales). Con node lo sube UNA vez; si ya existe, no toca nada:
//   FIREBASE_TOOLS=<carpeta del paquete> node tools/planes-iniciales.js [--subir]
function planesIniciales({PLANS, PACKS}, html) {
  let n = 0; const id = x => ({id: 'p' + ++n, ...x}), text = (t, re) => t.match(re)[1];
  return {
    servicios: PLANS.servicios.map(p => id({...p, art: p.name})), productos: PLANS.productos.map(id), packs: PACKS.map(id),
    escena: [...html.matchAll(/<button class="tab" .*?data-k="(\w+)"[\s\S]*?<\/button>/g)].map(([t, k]) => id({k, name: text(t, /<h3>(.*?)<\/h3>/), desc: text(t, /<p>(.*?)<\/p>/), tags: [...text(t, /class="tags">(.*?)<\/span><span class="quote"/).matchAll(/<span>(.*?)<\/span>/g)].map(m => m[1])})),
  };
}
if (typeof module !== 'undefined') (async () => {
  const fs = require('node:fs'), path = require('node:path'), lee = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
  const w = {}; new Function('window', lee('content.js'))(w);
  const datos = JSON.stringify(planesIniciales(w, lee('index.html')));
  if (!process.argv.includes('--subir')) return console.log(JSON.stringify(JSON.parse(datos), null, 1), datos.length + ' caracteres; sin subir');
  const T = process.env.FIREBASE_TOOLS, auth = require(T + '/lib/auth'), {requireAuth} = require(T + '/lib/requireAuth'), {Client} = require(T + '/lib/apiv2');
  const op = {project: 'id-studio-53f5a', nonInteractive: true}; auth.setActiveAccount(op, auth.getGlobalDefaultAccount()); await requireAuth(op);
  const c = new Client({urlPrefix: 'https://firestore.googleapis.com', apiVersion: 'v1'});
  await c.post('/projects/id-studio-53f5a/databases/(default)/documents/publico', {fields: {datos: {stringValue: datos}, version: {integerValue: '1'}, cambiado: {timestampValue: new Date().toISOString()}}}, {queryParams: {documentId: 'planes'}});
  console.log('subido');
})().catch(e => { console.error(e.status === 409 ? 'Ya existe: no se toca.' : e.message); process.exit(1); });
