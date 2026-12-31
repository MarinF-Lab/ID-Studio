// Firebase de mentira para tools/panel-demo.html: todo vive en memoria y los contactos son inventados.
// ?cuenta=ajena entra con una cuenta sin permiso; ?fallo hace que guardar falle.
const url = new URLSearchParams(location.search), wait = ms => new Promise(r => setTimeout(r, ms));
const ts = d => ({toDate: () => d, seconds: d / 1000}), ago = h => ts(new Date(Date.now() - h * 36e5));
const db = new Map(), subs = new Set(), NOW = Symbol('hora');
const put = (p, d) => { db.set(p, d); subs.forEach(f => f()); };
const c = (id, h, d) => db.set('mensajes/' + id, {origen: 'web', creado: ago(h), ...d});
c('m1', 1, {tipo: 'Web o tienda online', plan: 'Tienda online', plazo: 'Lo antes posible', nombre: 'Camila Rojas', whatsapp: '+56900000001', instagram: '@panaderia.ejemplo', correo: 'camila@ejemplo.cl', cuenta: 'camila@ejemplo.cl', mensaje: 'Tengo una panadería y quiero vender por internet.\nTambién necesito despacho en Talca.'});
c('m2', 20, {tipo: 'Software a medida', plazo: 'En 1 a 3 meses', nombre: 'Transportes Ejemplo', correo: 'contacto@transportes-ejemplo.cl', cuenta: 'contacto@transportes-ejemplo.cl', mensaje: 'Necesitamos controlar las rutas y los choferes.'});
c('m3', 75, {tipo: 'Otro / aún no sé', plazo: 'Aún no lo sé', nombre: 'Diego Prueba', instagram: '@diego.prueba', cuenta: 'diego@ejemplo.cl'});
c('m4', 200, {tipo: 'Mantenimiento', plazo: 'Sin apuro', nombre: '<img src=x onerror=alert(1)> Nombre larguísimo de prueba para ver si cabe', whatsapp: '+56900000004', mensaje: '<b>esto</b> debe verse como texto'});
c('m5', 24 * 380, {tipo: 'Web o tienda online', plazo: 'Sin apuro', nombre: 'Consulta antigua', correo: 'antigua@ejemplo.cl'});
db.set('clientes/m2', {estado: 'propuesta', paso: 'Enviar presupuesto', fecha: '2026-12-29'}); db.set('clientes/m4', {estado: 'ganado'});
db.set('clientes/m2/notas/n1', {texto: 'Hablamos por teléfono: son 12 camiones.', autor: 'Socio de ejemplo', uid: 'demo', creado: ago(10)});
db.set('publico/planes', {datos: JSON.stringify(window.planes), version: 1, cambiado: ago(1)});
if (!url.has('quieto')) setTimeout(() => put('mensajes/m6', {origen: 'web', creado: ago(0), tipo: 'Web o tienda online', plazo: 'En 1 a 3 meses', nombre: 'Valentina Nueva', whatsapp: '+56900000006', cuenta: 'valentina@ejemplo.cl', mensaje: 'Acabo de escribir desde la web.'}), 25000);

let listen, user = null; const setUser = u => { const same = u?.uid === user?.uid; user = u; if (!same) listen(u); return {user}; };  // como Firebase: con la misma cuenta no avisa
export const indexedDBLocalPersistence = {}, initializeApp = () => ({}), initializeAuth = () => ({get currentUser() { return user; }}), getFirestore = () => ({});
export const onAuthStateChanged = (_, f) => { listen = f; setTimeout(() => f(user), 200); };
export const GoogleAuthProvider = {credential: t => t};
export const signInWithCredential = async () => setUser({uid: url.get('cuenta') === 'ajena' ? 'ajena-1234567890' : 'demo', displayName: 'Socio de ejemplo', email: 'socio@ejemplo.cl'});
export const signOut = async () => setUser(null);
export const collection = (_, ...p) => ({path: p.join('/')}), doc = (_, ...p) => ({path: p.join('/')});
export const orderBy = (k, dir) => ({k, dir}), query = (col, o) => ({...col, o}), serverTimestamp = () => NOW;
const snapDoc = p => ({id: p.split('/').pop(), ref: {path: p}, exists: () => p === 'autorizados/demo' || db.has(p), data: () => db.get(p)});
const list = q => { const n = q.path.split('/').length + 1, docs = [...db.keys()].filter(k => k.startsWith(q.path + '/') && k.split('/').length === n).map(snapDoc); if (q.o) docs.sort((a, b) => (b.data()[q.o.k].seconds - a.data()[q.o.k].seconds) * (q.o.dir === 'desc' ? 1 : -1)); return {docs}; };
const stamp = d => Object.fromEntries(Object.entries(d).map(([k, v]) => [k, v === NOW ? ago(0) : v]));
const save = async () => { await wait(80); if (url.has('fallo')) throw Object.assign(new Error('sin permiso'), {code: 'permission-denied'}); };
export const getDoc = async r => snapDoc(r.path), getDocs = async q => list(q);
export const setDoc = async (r, d) => { await save(); if (d.version && d.version !== db.get(r.path).version + 1) throw Object.assign(new Error('sin permiso'), {code: 'permission-denied'}); put(r.path, {...db.get(r.path), ...stamp(d)}); };
window.leePlanes = () => db.get('publico/planes').datos;
window.otroSocio = cambia => { const v = db.get('publico/planes'), d = JSON.parse(v.datos); cambia(d); put('publico/planes', {...v, datos: JSON.stringify(d), version: v.version + 1}); };  // para las pruebas
export const addDoc = async (col, d) => { await save(); put(`${col.path}/${Date.now()}`, stamp(d)); };
export const writeBatch = () => { const paths = []; return {delete: r => paths.push(r.path), commit: async () => { await save(); paths.forEach(p => db.delete(p)); subs.forEach(f => f()); }}; };
export const onSnapshot = (q, f) => { let last; const one = q.path.split('/').length % 2 === 0, run = () => { const s = one ? snapDoc(q.path) : list(q), key = JSON.stringify(one ? s.data() : s.docs.map(d => [d.id, d.data()])); if (key !== last) { last = key; f(s); } }; subs.add(run); setTimeout(run, 100); return () => subs.delete(run); };
