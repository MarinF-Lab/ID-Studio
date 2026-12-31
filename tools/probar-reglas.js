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
const bueno = {tipo: 'Mantenimiento', plazo: 'Sin apuro', nombre: 'Prueba', correo: 'prueba@ejemplo.cl', mensaje: 'Hola', origen: 'web', privacidad: '2026-12-29', uid: 'ajena', cuenta: 'otra@ejemplo.cl', creado: AHORA};
const ajena = {uid: 'ajena', token: {email: 'otra@ejemplo.cl', email_verified: true}};
const sin = (k) => { const d = {...bueno}; delete d[k]; return d; };
const crear = (que, espera, data, auth = ajena) => ({que, espera, method: 'create', data, auth});
const socio = {uid: 'socio', token: {email: 'socio@ejemplo.cl', email_verified: true}};
const ficha = {estado: 'contactado', cambiado: AHORA, por: 'socio'}, nota = {texto: 'Hablamos', autor: 'Socio', uid: 'socio', creado: AHORA};
const planes = {datos: '{}', version: 1, cambiado: AHORA};
const panel = (que, espera, method, ruta, data, {auth = socio, hay = ['autorizados/socio', 'mensajes/x'], queda = true, antes} = {}) => ({que, espera, method, ruta, data, auth, hay, queda, antes});
const RAIZ = '/databases/(default)/documents/';
const simula = ({hay = [], queda = true}) => ['autorizados/socio', 'autorizados/ajena', 'mensajes/x'].flatMap((d) => [['exists', hay.includes(d)], ['existsAfter', queda && hay.includes(d)]].map(([f, value]) => ({function: f, args: [{exactValue: RAIZ + d}], result: {value}})));
const CASOS = [
  crear('mensaje completo', 'ALLOW', bueno),
  crear('sin entrar con Google', 'DENY', bueno, null),
  crear('con el uid de otro', 'DENY', {...bueno, uid: 'socio'}),
  crear('con el correo de otro', 'DENY', {...bueno, cuenta: 'socio@ejemplo.cl'}),
  crear('sin decir la cuenta', 'DENY', sin('cuenta')),
  crear('nombre de 100', 'ALLOW', {...bueno, nombre: 'a'.repeat(100)}),
  crear('nombre de 101', 'DENY', {...bueno, nombre: 'a'.repeat(101)}),
  crear('mensaje de 2001', 'DENY', {...bueno, mensaje: 'a'.repeat(2001)}),
  crear('correo sin dominio', 'DENY', {...bueno, correo: 'prueba@ejemplo'}),
  crear('sin ningún canal', 'DENY', sin('correo')),
  crear('solo WhatsApp', 'ALLOW', {...sin('correo'), whatsapp: '+56912345678'}),
  crear('solo Instagram', 'ALLOW', {...sin('correo'), instagram: '@mi.negocio_1'}),
  crear('los tres canales', 'ALLOW', {...bueno, whatsapp: '+56912345678', instagram: '@negocio'}),
  crear('WhatsApp con texto', 'DENY', {...sin('correo'), whatsapp: 'llámame'}),
  crear('WhatsApp de 16 cifras', 'DENY', {...sin('correo'), whatsapp: '+' + '1'.repeat(16)}),
  crear('WhatsApp como número', 'DENY', {...sin('correo'), whatsapp: 56912345678}),
  crear('Instagram con enlace', 'DENY', {...sin('correo'), instagram: 'https://ejemplo.cl'}),
  crear('Instagram de 31', 'DENY', {...sin('correo'), instagram: '@' + 'a'.repeat(31)}),
  crear('WhatsApp bueno y correo malo', 'DENY', {...bueno, whatsapp: '+56912345678', correo: 'no'}),
  crear('campo de más', 'DENY', {...bueno, admin: true}),
  crear('privacidad larga', 'DENY', {...bueno, privacidad: 'a'.repeat(11)}),
  crear('fecha inventada', 'DENY', {...bueno, creado: '2020-01-01T00:00:00Z'}),
  ...['get', 'list', 'update', 'delete'].flatMap((method) => [null, ajena].map((auth) => ({que: `${method} ${auth ? 'cuenta ajena' : 'anónimo'}`, espera: 'DENY', method, data: bueno, auth}))),
  // Panel: `hay` son los documentos que existen; `queda`, si el mensaje sigue ahí tras el borrado
  ...['get', 'list', 'delete'].map((m) => panel(`socio: ${m} de mensajes`, 'ALLOW', m, 'mensajes/x', bueno)),
  panel('socio: modificar un mensaje', 'DENY', 'update', 'mensajes/x', bueno),
  panel('retirada: leer mensajes', 'DENY', 'list', 'mensajes/x', bueno, {hay: ['mensajes/x']}),
  panel('socio: ver si tiene acceso', 'ALLOW', 'get', 'autorizados/socio', {}),
  panel('ver el acceso de otro', 'DENY', 'get', 'autorizados/ajena', {}),
  panel('listar quién tiene acceso', 'DENY', 'list', 'autorizados/socio', {}),
  panel('autorizarse sin ser socio', 'DENY', 'create', 'autorizados/ajena', {}, {auth: ajena}),
  panel('socio: autorizar a otro', 'DENY', 'create', 'autorizados/ajena', {}),
  panel('socio: crear ficha', 'ALLOW', 'create', 'clientes/x', ficha),
  panel('socio: cambiar ficha', 'ALLOW', 'update', 'clientes/x', {...ficha, paso: 'Llamar', fecha: '2027-01-05'}),
  panel('socio: ficha sin mensaje', 'DENY', 'create', 'clientes/x', ficha, {hay: ['autorizados/socio']}),
  panel('ajena: crear ficha', 'DENY', 'create', 'clientes/x', {...ficha, por: 'ajena'}, {auth: ajena}),
  panel('ajena: leer fichas', 'DENY', 'list', 'clientes/x', ficha, {auth: ajena}),
  panel('anónimo: leer ficha', 'DENY', 'get', 'clientes/x', ficha, {auth: null}),
  panel('ficha con estado inventado', 'DENY', 'update', 'clientes/x', {...ficha, estado: 'vip'}),
  panel('ficha con campo de más', 'DENY', 'update', 'clientes/x', {...ficha, precio: 1}),
  panel('ficha con fecha mala', 'DENY', 'update', 'clientes/x', {...ficha, fecha: 'mañana'}),
  panel('ficha a nombre de otro', 'DENY', 'update', 'clientes/x', {...ficha, por: 'ajena'}),
  panel('borrar ficha y dejar el mensaje', 'DENY', 'delete', 'clientes/x', ficha),
  panel('borrar ficha con su mensaje', 'ALLOW', 'delete', 'clientes/x', ficha, {queda: false}),
  panel('socio: escribir nota', 'ALLOW', 'create', 'clientes/x/notas/n', nota),
  panel('nota vacía', 'DENY', 'create', 'clientes/x/notas/n', {...nota, texto: ''}),
  panel('nota a nombre de otro', 'DENY', 'create', 'clientes/x/notas/n', {...nota, uid: 'ajena'}),
  panel('reescribir una nota', 'DENY', 'update', 'clientes/x/notas/n', nota),
  panel('borrar solo una nota', 'DENY', 'delete', 'clientes/x/notas/n', nota),
  panel('borrar nota con su mensaje', 'ALLOW', 'delete', 'clientes/x/notas/n', nota, {queda: false}),
  panel('ajena: leer notas', 'DENY', 'list', 'clientes/x/notas/n', nota, {auth: ajena}),
  panel('cualquiera lee los planes', 'ALLOW', 'get', 'publico/planes', planes, {auth: null}),
  panel('nadie lista la carpeta pública', 'DENY', 'list', 'publico/planes', planes, {auth: null}),
  panel('socio: primeros planes', 'ALLOW', 'create', 'publico/planes', planes),
  panel('socio: cambiar planes', 'ALLOW', 'update', 'publico/planes', {...planes, version: 2}, {antes: planes}),
  panel('planes sobre una versión vieja', 'DENY', 'update', 'publico/planes', {...planes, version: 2}, {antes: {...planes, version: 2}}),
  panel('ajena: cambiar planes', 'DENY', 'update', 'publico/planes', {...planes, version: 2}, {antes: planes, auth: ajena}),
  panel('sin entrar: cambiar planes', 'DENY', 'update', 'publico/planes', {...planes, version: 2}, {antes: planes, auth: null}),
  panel('planes con campos de más', 'DENY', 'create', 'publico/planes', {...planes, otro: 1}),
  panel('planes enormes', 'DENY', 'create', 'publico/planes', {...planes, datos: 'a'.repeat(30001)}),
  panel('borrar los planes', 'DENY', 'delete', 'publico/planes', planes),
  panel('otro documento público', 'DENY', 'create', 'publico/otro', planes),
  panel('otra colección', 'DENY', 'create', 'otra/x', {}),
];

(async () => {
  const op = {project: P, nonInteractive: true};
  auth.setActiveAccount(op, auth.getGlobalDefaultAccount());
  await requireAuth(op);
  // El servicio convierte en fecha los textos con formato de fecha: se prueban las reglas tal cual.
  const content = fs.readFileSync(__dirname + '/../firestore.rules', 'utf8');
  const testCases = CASOS.map((c) => {
    const resource = {data: c.data};
    return {functionMocks: simula(c), expectation: c.espera, request: {auth: c.auth, method: c.method, path: `/databases/(default)/documents/${c.ruta || 'mensajes/x'}`, time: AHORA, ...(['create', 'update'].includes(c.method) ? {resource} : {})}, ...(c.method === 'create' ? {} : {resource: c.antes ? {data: c.antes} : resource})};
  });
  const r = await new Client({urlPrefix: rulesOrigin(), apiVersion: 'v1'}).post(`/projects/${P}:test`, {source: {files: [{name: 'firestore.rules', content}]}, testSuite: {testCases}});
  const {issues = [], testResults = []} = r.body;
  issues.forEach((i) => console.log(i.severity, i.description, JSON.stringify(i.sourcePosition)));
  let mal = testResults.length !== CASOS.length || issues.some((i) => i.severity === 'ERROR') ? 1 : 0;
  testResults.forEach((t, i) => { const ok = t.state === 'SUCCESS'; if (!ok) mal++; console.log(ok ? 'ok ' : 'MAL', CASOS[i].espera.padEnd(5), CASOS[i].que); });
  console.log(mal ? 'reglas: HAY FALLOS' : `reglas: ${testResults.length} casos correctos`);
  process.exit(mal ? 1 : 0);
})().catch((e) => { console.error('ERROR', e.message); process.exit(1); });
