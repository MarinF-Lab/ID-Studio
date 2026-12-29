// Prueba firestore.rules con el servicio de pruebas de Google, sin emulador y sin tocar datos.
// Necesita firebase-tools con sesión iniciada: FIREBASE_TOOLS=<carpeta del paquete> node tools/probar-reglas.js
const fs = require('node:fs');
const T = process.env.FIREBASE_TOOLS || 'firebase-tools';
const P = 'id-studio-53f5a';
const auth = require(T + '/lib/auth');
const {requireAuth} = require(T + '/lib/requireAuth');
const {Client} = require(T + '/lib/apiv2');
const {rulesOrigin} = require(T + '/lib/api');

const AHORA = '2026-12-29T12:00:00Z';
const bueno = {tipo: 'Mantenimiento', plazo: 'Sin apuro', nombre: 'Prueba', correo: 'prueba@ejemplo.cl', mensaje: 'Hola', origen: 'web', privacidad: '2026-12-29', creado: AHORA};
const sin = (k) => { const d = {...bueno}; delete d[k]; return d; };
const crear = (que, espera, data, auth = null) => ({que, espera, method: 'create', data, auth});
const ajena = {uid: 'ajena', token: {email: 'otra@ejemplo.cl', email_verified: true}};
const CASOS = [
  crear('mensaje completo', 'ALLOW', bueno),
  crear('web anterior, sin campo de privacidad', 'ALLOW', sin('privacidad')),
  crear('nombre de 100', 'ALLOW', {...bueno, nombre: 'a'.repeat(100)}),
  crear('nombre de 101', 'DENY', {...bueno, nombre: 'a'.repeat(101)}),
  crear('mensaje de 2001', 'DENY', {...bueno, mensaje: 'a'.repeat(2001)}),
  crear('correo sin dominio', 'DENY', {...bueno, correo: 'prueba@ejemplo'}),
  crear('sin correo', 'DENY', sin('correo')),
  crear('campo de más', 'DENY', {...bueno, admin: true}),
  crear('privacidad larga', 'DENY', {...bueno, privacidad: 'a'.repeat(11)}),
  crear('fecha inventada', 'DENY', {...bueno, creado: '2020-01-01T00:00:00Z'}),
  ...['get', 'list', 'update', 'delete'].flatMap((method) => [null, ajena].map((auth) => ({que: `${method} ${auth ? 'cuenta ajena' : 'anónimo'}`, espera: 'DENY', method, data: bueno, auth}))),
  {que: 'otra colección', espera: 'DENY', method: 'create', data: bueno, auth: null, ruta: 'clientes/x'},
];

(async () => {
  const op = {project: P, nonInteractive: true};
  auth.setActiveAccount(op, auth.getGlobalDefaultAccount());
  await requireAuth(op);
  // El servicio convierte en fecha los textos con formato de fecha: se prueban las reglas tal cual.
  const content = fs.readFileSync(__dirname + '/../firestore.rules', 'utf8');
  const testCases = CASOS.map((c) => {
    const resource = {data: c.data};
    return {expectation: c.espera, request: {auth: c.auth, method: c.method, path: `/databases/(default)/documents/${c.ruta || 'mensajes/x'}`, time: AHORA, ...(['create', 'update'].includes(c.method) ? {resource} : {})}, ...(c.method === 'create' ? {} : {resource})};
  });
  const r = await new Client({urlPrefix: rulesOrigin(), apiVersion: 'v1'}).post(`/projects/${P}:test`, {source: {files: [{name: 'firestore.rules', content}]}, testSuite: {testCases}});
  const {issues = [], testResults = []} = r.body;
  issues.forEach((i) => console.log(i.severity, i.description, JSON.stringify(i.sourcePosition)));
  let mal = testResults.length !== CASOS.length || issues.some((i) => i.severity === 'ERROR') ? 1 : 0;
  testResults.forEach((t, i) => { const ok = t.state === 'SUCCESS'; if (!ok) mal++; console.log(ok ? 'ok ' : 'MAL', CASOS[i].espera.padEnd(5), CASOS[i].que); });
  console.log(mal ? 'reglas: HAY FALLOS' : `reglas: ${testResults.length} casos correctos`);
  process.exit(mal ? 1 : 0);
})().catch((e) => { console.error('ERROR', e.message); process.exit(1); });
