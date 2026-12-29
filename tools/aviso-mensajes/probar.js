// Prueba Codigo.gs con servicios de Google simulados: node tools/aviso-mensajes/probar.js
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const codigo = fs.readFileSync(__dirname + '/Codigo.gs', 'utf8');

function entorno(base) {
  const e = {base, correos: [], props: {}, cuota: 100, falla: false, triggers: 0};
  const clave = (d) => d.creado + '|' + d.id;
  vm.createContext(Object.assign(e, {
    JSON,
    LockService: {getScriptLock: () => ({tryLock: () => true, releaseLock() {}})},
    PropertiesService: {getScriptProperties: () => ({getProperty: (k) => e.props[k] ?? null, setProperty: (k, v) => { e.props[k] = v; }})},
    MailApp: {getRemainingDailyQuota: () => e.cuota, sendEmail: (...a) => { if (e.falla) throw new Error('corte'); e.correos.push(a); }},
    Session: {getEffectiveUser: () => ({getEmail: () => 'cuenta@ejemplo.cl'})},
    ScriptApp: {
      getOAuthToken: () => 't', getProjectTriggers: () => [], deleteTrigger() {},
      newTrigger: () => ({timeBased: () => ({everyMinutes: () => ({create: () => { e.triggers++; }})})}),
    },
    UrlFetchApp: {fetch: (_u, o) => {
      const q = JSON.parse(o.payload).structuredQuery;
      assert.deepEqual(q.select.fields, [{fieldPath: 'creado'}], 'solo pide la fecha');
      const tras = q.startAt && q.startAt.values[0].timestampValue + '|' + q.startAt.values[1].referenceValue;
      const r = e.base.slice().sort((a, b) => (clave(a) < clave(b) ? -1 : 1)).filter((d) => !tras || clave(d) > tras).slice(0, q.limit);
      return {getContentText: () => JSON.stringify(r.length ? r.map((d) => ({document: {name: d.id, fields: {creado: {timestampValue: d.creado}}}})) : [{readTime: 'x'}])};
    }},
  }));
  vm.runInContext(codigo, e);
  return e;
}
const m = (creado, id) => ({creado: `2026-12-29T10:00:0${creado}Z`, id});

let e = entorno([]);
e.instalar();
assert.equal(e.correos.length, 0, 'buzón vacío: sin correo');
assert.equal(e.triggers, 1);

e = entorno([m(1, 'a')]);
e.revisar();
e.base.push(m(1, 'b'), m(2, 'c'));
e.revisar();
assert.match(e.correos[1][1], /2 mensajes nuevos/, 'no salta el que tiene la misma fecha');
e.revisar();
assert.equal(e.correos.length, 2, 'sin novedades no repite');

e = entorno([m(1, 'a')]);
e.falla = true;
assert.throws(() => e.revisar());
assert.equal(e.props.marca, undefined, 'si el envío falla, la marca no avanza');
e.falla = false; e.cuota = 0; e.revisar();
assert.equal(e.correos.length, 0);
assert.equal(e.props.marca, undefined, 'sin cuota tampoco avanza');
e.cuota = 100; e.revisar();
assert.match(e.correos[0][1], /1 mensaje nuevo /, 'al recuperarse avisa');

e = entorno(Array.from({length: 130}, (_, i) => m(1, 'x' + String(i).padStart(3, '0'))));
e.revisar(); e.revisar();
assert.deepEqual(e.correos.map((c) => c[1].match(/\d+/)[0]), ['100', '30'], 'más de una vuelta sin huecos');
console.log('aviso-mensajes: correcto');
