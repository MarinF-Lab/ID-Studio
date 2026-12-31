// ── App de clientes · ID Studio ──
// Va dentro de la app de Android; `Android` es el puente de MainActivity.kt.
// Solo entran las cuentas que estén en `autorizados/` (se añaden en la consola de Firebase). Quien decide es
// firestore.rules, no esta página. El mensaje original no se toca: la ficha va en clientes/<mismo id>.
// Todo lo que escribió el visitante se pinta con textContent, nunca como HTML.
import {initializeApp} from './firebase-app.js';
import {initializeAuth, indexedDBLocalPersistence, onAuthStateChanged, signInWithCredential, GoogleAuthProvider, signOut} from './firebase-auth.js';
import {getFirestore, collection, doc, getDoc, getDocs, setDoc, addDoc, writeBatch, onSnapshot, query, orderBy, serverTimestamp} from './firebase-firestore.js';

// La misma configuración pública de firebase.js
const app = initializeApp({apiKey: 'AIzaSyAjCxtWTbctqsXX3ohIcbcFeDe8-jFxcnk', projectId: 'id-studio-53f5a', appId: '1:240572086932:web:e683693942f0e32f4f9281'});
const auth = initializeAuth(app, {persistence: indexedDBLocalPersistence}), db = getFirestore(app);

const $ = id => document.getElementById(id);
const h = (tag, props = {}, ...kids) => { const el = Object.assign(document.createElement(tag), props); el.append(...kids.filter(k => k != null)); return el; };
const attr = (el, o) => { for (const [k, v] of Object.entries(o)) el.setAttribute(k, v); return el; };
const icon = d => { const t = document.createElement('template'); t.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`; return t.content.firstChild; };
const STATES = {nuevo: 'Nuevo', contactado: 'Contactado', propuesta: 'Propuesta', ganado: 'Ganado', perdido: 'Perdido'};
const day = d => d.toLocaleDateString('es-CL', {day: 'numeric', month: 'short', year: 'numeric'});
const when = d => `${day(d)}, ${d.toLocaleTimeString('es-CL', {hour: '2-digit', minute: '2-digit'})}`;
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

let catalog = null, me = null, stops = [], msgs = null, cards = null, filter = 'todas', openId = '', stopNotes = null, sync = null;
const card = id => ({estado: 'nuevo', paso: '', fecha: '', ...cards.get(id)});
// La web promete borrar a los 12 meses a quien no llegó a ser cliente
const expired = m => { const d = new Date(); d.setFullYear(d.getFullYear() - 1); return m.creado < d && card(m.id).estado !== 'ganado'; };

let toastTimer;
function toast(text, label, action) {
  const box = $('toast'); box.replaceChildren(h('span', {textContent: text}));
  if (label) box.append(h('button', {type: 'button', textContent: label, onclick: () => { box.hidden = true; action(); }}));
  box.hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => { box.hidden = true; }, label ? 12000 : 4000);
}
const failed = err => { console.error(err); toast('No se pudo guardar. Inténtalo de nuevo.'); };

/* ── Contactar ── */
const greeting = m => `Hola ${m.nombre}, soy ${(me.displayName || '').split(' ')[0] || 'del equipo'} de ID Studio. Recibimos tu consulta${/^Otro/.test(m.tipo) && !m.plan ? '' : ` sobre ${m.plan || m.tipo}`} y queremos ayudarte.`;
const CHANNELS = [
  {k: 'whatsapp', name: 'WhatsApp', icon: '<path d="M3 21l1.7-5A9 9 0 1 1 8 19.3z"/><path d="M9 8.5c0 3.5 3 6.5 6.5 6.5l.8-1.7-2.2-1-1 1a6 6 0 0 1-2.4-2.4l1-1-1-2.2z"/>',
    href: m => `https://wa.me/${m.whatsapp.replace(/\D/g, '')}?text=${encodeURIComponent(greeting(m))}`},
  {k: 'instagram', name: 'Instagram', icon: '<rect x="3.5" y="3.5" width="17" height="17" rx="5"/><circle cx="12" cy="12" r="4"/><path d="M17 7h.01"/>',
    href: m => `https://www.instagram.com/${encodeURIComponent(m.instagram.replace(/^@/, ''))}/`},
  {k: 'correo', name: 'Correo', icon: '<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="M4 7.5l8 6 8-6"/>',
    href: m => `mailto:${encodeURIComponent(m.correo).replace('%40', '@')}?subject=${encodeURIComponent('Tu consulta en ID Studio')}&body=${encodeURIComponent(greeting(m))}`},
];
function contactLinks(m, make) {
  return CHANNELS.filter(c => m[c.k]).map(c => {
    const a = make(c); a.href = c.href(m);
    a.addEventListener('click', () => {
      // Instagram no admite un texto ya escrito: el saludo va al portapapeles
      const text = c.k === 'instagram' ? 'Saludo copiado: pégalo en el mensaje.' : ''; if (text) Android.copiar(greeting(m));
      if (card(m.id).estado === 'nuevo') toast(text || '¿Ya le escribiste?', 'Marcar contactado', () => save(m.id, {estado: 'contactado'})); else if (text) toast(text);
    });
    return a;
  });
}

/* ── Guardar: solo el campo que cambia, para no pisar lo que edite el otro socio ── */
const save = (id, change) => setDoc(doc(db, 'clientes', id), {...change, cambiado: serverTimestamp(), por: me.uid}, {merge: true}).catch(failed);
async function remove(m) {
  if (!confirm(`¿Borrar para siempre la consulta de ${m.nombre}, su ficha y sus notas? No se puede deshacer.`)) return;
  try {
    const notes = await getDocs(collection(db, 'clientes', m.id, 'notas')), batch = writeBatch(db);
    // shortcut: un lote admite 500 borrados; repartir en varios si una ficha llega a tener tantas notas
    notes.docs.forEach(n => batch.delete(n.ref)); batch.delete(doc(db, 'clientes', m.id)); batch.delete(doc(db, 'mensajes', m.id));
    await batch.commit(); location.hash = ''; toast('Consulta borrada.');
  } catch (err) { console.error(err); toast('No se pudo borrar. Inténtalo de nuevo.'); }
}
async function download() {
  $('copy').disabled = true;
  try {
    const all = await Promise.all(msgs.map(async m => ({...m, ficha: cards.get(m.id) || null, notas: (await getDocs(collection(db, 'clientes', m.id, 'notas'))).docs.map(n => { const d = n.data(); return {...d, creado: d.creado.toDate()}; })})));
    Android.guardarCopia(`clientes-id-studio-${today()}.json`, JSON.stringify({consultas: all, planes: catalog?.data ?? null}, (k, v) => k === 'cambiado' && v?.seconds ? new Date(v.seconds * 1000) : v, 2));
  } catch (err) { console.error(err); toast('No se pudo preparar la copia.'); }
  $('copy').disabled = false;
}

window.copiaGuardada = r => toast(r === 'ok' ? 'Copia guardada. Contiene datos personales: no la compartas.' : 'No se pudo guardar la copia.');

/* ── Lista ── */
const badge = st => { const el = h('span', {className: 'st', textContent: STATES[st]}); el.dataset.st = st; return el; };
function paintList() {
  const GROUPS = [['todas', 'Todas', () => true], ...Object.entries(STATES).map(([k, t]) => [k, t, m => card(m.id).estado === k]), ['vencidas', 'Por borrar (12 meses)', expired]];
  const shown = GROUPS.filter(([k, , f]) => k !== 'vencidas' || msgs.some(f)); if (!shown.some(([k]) => k === filter)) filter = 'todas';
  $('filters').replaceChildren(...shown.map(([k, t, f]) => attr(h('button', {type: 'button', className: 'chip', onclick: () => { filter = k; paintList(); $('filters').querySelector('[aria-pressed=true]').focus(); }}, t, h('b', {textContent: msgs.filter(f).length})), {'aria-pressed': k === filter})));
  const rows = msgs.filter(shown.find(([k]) => k === filter)[2]), top = $('list').scrollTop;
  $('list').replaceChildren(...rows.map(m => {
    const c = card(m.id), late = c.fecha && c.fecha <= today() && !['ganado', 'perdido'].includes(c.estado), who = h('a', {className: 'who', href: '#' + m.id, textContent: m.nombre});
    if (m.id === openId) who.setAttribute('aria-current', 'true');
    return h('li', {className: 'card'},
      h('div', {className: 'row'}, who, badge(c.estado)),
      h('small', {textContent: `${m.plan || m.tipo}${m.plazo ? ' · ' + m.plazo : ''}`}),
      c.paso || c.fecha ? h('small', {className: late ? 'late' : '', textContent: `${late ? 'Pendiente: ' : 'Próximo: '}${c.paso || 'sin detalle'}${c.fecha ? ' · ' + day(new Date(c.fecha + 'T12:00')) : ''}`}) : null,
      h('div', {className: 'row'}, h('small', {textContent: when(m.creado)}), ...contactLinks(m, ch => attr(h('a', {className: 'go'}, icon(ch.icon)), {'aria-label': `${ch.name}: ${m.nombre}`, title: ch.name}))));
  }));
  if (!rows.length) $('list').append(h('li', {className: 'empty', textContent: msgs.length ? 'No hay consultas en este estado.' : 'Aún no hay consultas. Aparecerán aquí cuando alguien escriba desde la web.'}));
  $('list').scrollTop = top;
  const n = msgs.filter(m => card(m.id).estado === 'nuevo').length; document.title = `${n ? `(${n}) ` : ''}Clientes · ID Studio`;
}

/* ── Ficha: se construye al abrirla; los cambios que llegan después no borran lo que se está escribiendo ── */
function openCard() {
  if (!msgs || !cards) return;
  const id = decodeURIComponent(location.hash.slice(1)), m = msgs.find(x => x.id === id), box = $('detail');
  if (m && id === openId) return sync();
  stopNotes?.(); stopNotes = sync = null; openId = m ? id : ''; $('app').classList.toggle('open', !!m);
  if (!m) { delete $('bg').dataset.st; return box.replaceChildren(h('p', {className: 'empty', textContent: msgs.length ? 'Elige una consulta para ver su ficha.' : ''})); }
  const states = h('div', {className: 'states'}), step = h('input', {className: 'ids-input', maxLength: 200, placeholder: 'Ej.: enviar propuesta'}), date = h('input', {className: 'ids-input', type: 'date'});
  const text = h('textarea', {className: 'ids-input', maxLength: 2000, placeholder: 'Qué hablaron, qué quedó pendiente…'}), notes = h('ul', {id: 'notes'}), add = h('button', {className: 'ids-btn ids-btn--secondary', textContent: 'Guardar nota'});
  states.append(...Object.entries(STATES).map(([k, t]) => { const b = h('button', {type: 'button', className: 'chip', textContent: t, onclick: () => save(id, {estado: k})}); b.dataset.st = k; return b; }));
  step.onchange = () => save(id, {paso: step.value.trim()}); date.onchange = () => save(id, {fecha: date.value});
  const sec = (title, ...kids) => h('section', {className: 'box'}, h('h3', {textContent: title}), ...kids);
  const links = contactLinks(m, c => h('a', {}, icon(c.icon), h('span', {}, h('b', {textContent: `Contactar por ${c.name === 'Correo' ? 'correo' : c.name}`}), h('small', {textContent: m[c.k]}))));
  box.replaceChildren(...[
    h('button', {id: 'back', type: 'button', className: 'ids-btn ids-btn--ghost', textContent: '← Consultas', onclick: () => { location.hash = ''; }}),
    h('p', {className: 'dim', style: 'margin:0', textContent: when(m.creado)}), h('h2', {textContent: m.nombre}),
    links.length ? h('div', {className: 'contact'}, ...links) : h('p', {textContent: 'No dejó datos de contacto.'}),
    sec('Estado', attr(states, {role: 'group', 'aria-label': 'Estado'})),
    sec('Qué pidió', h('dl', {className: 'facts'}, ...[['Necesita', m.tipo], ['Plan', m.plan], ['Plazo', m.plazo], ['Cuenta de Google', m.cuenta]].filter(([, v]) => v).flatMap(([k, v]) => [h('dt', {textContent: k}), h('dd', {textContent: v})])),
    m.mensaje ? h('p', {className: 'msg', textContent: m.mensaje}) : null),
    sec('Próximo paso', h('div', {className: 'next'}, h('label', {}, 'Qué hacer', step), h('label', {}, 'Fecha', date))),
    sec('Notas', h('form', {className: 'note-form', onsubmit: async e => {
      e.preventDefault(); const texto = text.value.trim(); if (!texto) return; add.disabled = true;
      try { await addDoc(collection(db, 'clientes', id, 'notas'), {texto, autor: (me.displayName || 'Sin nombre').slice(0, 100), uid: me.uid, creado: serverTimestamp()}); if (text.value.trim() === texto) text.value = ''; } catch (err) { failed(err); }
      add.disabled = false;
    }}, h('label', {}, 'Nota nueva', text), add), notes),
    h('button', {type: 'button', className: 'ids-btn danger', textContent: 'Borrar consulta', onclick: () => remove(m)})].filter(Boolean));
  box.scrollTop = 0; box.focus({preventScroll: true});
  sync = () => {
    const c = card(id); $('bg').dataset.st = c.estado; [...states.children].forEach(b => b.setAttribute('aria-pressed', b.dataset.st === c.estado));
    if (document.activeElement !== step) step.value = c.paso; if (document.activeElement !== date) date.value = c.fecha;
  };
  stopNotes = onSnapshot(query(collection(db, 'clientes', id, 'notas'), orderBy('creado', 'desc')), snap => notes.replaceChildren(...snap.docs.map(d => { const n = d.data({serverTimestamps: 'estimate'}); return h('li', {}, h('small', {textContent: `${n.autor} · ${when(n.creado.toDate())}`}), n.texto); })), console.error);
  sync();
}

/* ── Planes y servicios: un solo documento público que la web lee al abrirse ── */
const GROUPS = {servicios: 'Servicios', productos: 'Productos', packs: 'Packs', escena: 'Página Servicios'}, NEW = {servicios: 'servicio', productos: 'producto', packs: 'pack'};
const TYPES = ['Software a medida', 'Web o tienda online', 'Mantenimiento', 'Producto: ID Contable', 'Otro / aún no sé'];
let group = 'servicios', editing = null, dirty = false;
const find = (data, id) => { for (const g in GROUPS) { const i = data[g].findIndex(x => x.id === id); if (i >= 0) return {g, i, item: data[g][i]}; } return null; };
// Parte siempre de lo último publicado y toca solo un elemento. Si el otro socio guardó a la vez, las reglas lo rechazan.
async function publish(change, done) {
  if (!navigator.onLine) return toast('Sin conexión: los planes solo se cambian con internet.');
  const data = structuredClone(catalog.data); if (change(data) === false) return toast('Ese elemento ya no existe: lo borraron desde otro teléfono.');
  try {
    await setDoc(doc(db, 'publico', 'planes'), {datos: JSON.stringify(data), version: catalog.version + 1, cambiado: serverTimestamp()});
    done?.(); toast('Publicado en la web.');
  } catch (err) { console.error(err); toast('No se publicó. Puede que el otro socio acabe de cambiar los planes: revisa y vuelve a intentarlo.'); }
}
function paintPlans() {
  stopNotes?.(); stopNotes = sync = null; openId = ''; delete $('bg').dataset.st; document.title = 'Planes · ID Studio';
  if (!catalog) { $('filters').replaceChildren(); editing = null; $('detail').replaceChildren(); $('app').classList.remove('open'); return $('list').replaceChildren(h('li', {className: 'empty', textContent: catalog === null ? 'Cargando planes…' : 'No se pudieron cargar los planes.'})); }
  $('filters').replaceChildren(...Object.entries(GROUPS).map(([k, t]) => attr(h('button', {type: 'button', className: 'chip', onclick: () => { group = k; paintPlans(); $('filters').querySelector('[aria-pressed=true]').focus(); }}, t, h('b', {textContent: catalog.data[k].length})), {'aria-pressed': k === group})));
  const L = catalog.data[group], id = location.hash.slice(8), top = $('list').scrollTop;
  const move = (item, step) => publish(d => { const f = find(d, item.id), to = f && f.i + step; if (!f || !d[f.g][to]) return false; d[f.g].splice(to, 0, d[f.g].splice(f.i, 1)[0]); });
  const arrow = (item, step, name, d, off) => attr(h('button', {type: 'button', className: 'go', disabled: off, onclick: () => move(item, step)}, icon(d)), {'aria-label': `${name}: ${item.name}`});
  $('list').replaceChildren(...L.map((p, i) => {
    const who = h('a', {className: 'who', href: '#planes/' + p.id, textContent: p.name}), lost = (p.incluye || []).filter(n => !catalog.data.servicios.some(s => s.name === n));
    if (p.id === id) who.setAttribute('aria-current', 'true');
    return h('li', {className: 'card'}, h('div', {className: 'row'}, who, p.price ? h('b', {textContent: p.price}) : null),
      lost.length ? h('small', {className: 'late', textContent: `No se ve en la web: falta «${lost.join('», «')}»`}) : h('small', {textContent: p.incluye ? p.incluye.join(' + ') : p.desc}),
      h('div', {className: 'row'}, h('small', {className: 'marks'}, p.featured ? h('span', {textContent: 'Más elegido'}) : null, p.provisional ? h('span', {textContent: 'Ejemplo'}) : null),
        ...(group === 'escena' ? [] : [arrow(p, -1, 'Subir', '<path d="M12 19V5M6 11l6-6 6 6"/>', !i), arrow(p, 1, 'Bajar', '<path d="M12 5v14M6 13l6 6 6-6"/>', i === L.length - 1)])));
  }));
  if (NEW[group]) $('list').append(h('li', {}, h('button', {id: 'addItem', type: 'button', className: 'ids-btn ids-btn--secondary', textContent: `Añadir ${NEW[group]}`, disabled: L.length >= 8, onclick: () => { location.hash = 'planes/nuevo-' + group; }})));
  $('list').scrollTop = top;
  if (id !== editing) { editing = id; openItem(id); }
}
function openItem(id) {
  const box = $('detail'), isNew = id.startsWith('nuevo-') && NEW[id.slice(6)], found = isNew ? {g: id.slice(6), item: {id: crypto.randomUUID(), name: '', price: '', tipo: TYPES[0]}} : find(catalog.data, id);
  dirty = false; $('app').classList.toggle('open', !!found);
  if (!found) return box.replaceChildren(h('p', {className: 'empty', textContent: 'Elige un plan o servicio para editarlo.'}));
  const {g, item} = found, F = {}, err = h('p', {id: 'formErr'}); err.setAttribute('role', 'alert');
  const field = (k, label, el, hint) => { F[k] = el; el.className = 'ids-input'; return h('label', {}, label, el, hint ? h('small', {className: 'dim', textContent: hint}) : null); };
  const line = (k, label, max, hint, more = {}) => field(k, label, h('input', {maxLength: max, value: item[k] || '', ...more}), hint);
  const area = (k, label, max, hint, value = item[k] || '') => field(k, label, h('textarea', {maxLength: max, value}), hint);
  const check = (k, label, checked) => { F[k] = h('input', {type: 'checkbox', checked}); return h('label', {className: 'check'}, F[k], label); };
  const price = () => line('price', 'Precio', 40, 'Con $ y puntos, como «desde $75.000»: así la web puede sumarlo.', {required: true});
  const type = () => { F.tipo = h('select', {className: 'ids-input'}, ...[...new Set([...TYPES, item.tipo].filter(Boolean))].map(t => h('option', {value: t, textContent: t, selected: t === item.tipo}))); return h('label', {}, 'Al cotizar, marca en el formulario', F.tipo); };
  const parts = [line('name', 'Nombre', 60, '', {required: true})];
  if (g === 'escena') parts.push(area('desc', 'Descripción', 220), area('tags', 'Etiquetas, una por línea', 120, 'Hasta 4, cortas.', item.tags.join('\n')));
  else if (g === 'packs') {
    const boxes = catalog.data.servicios.map(s => h('input', {type: 'checkbox', value: s.name, checked: (item.incluye || []).includes(s.name)})); F.incluye = boxes;
    parts.push(price(), line('save', 'Ahorro', 40, 'Se ve junto al precio, como «Ahorras $10.000».'), h('fieldset', {}, h('legend', {textContent: 'Servicios que incluye'}), ...boxes.map(b => h('label', {className: 'check'}, b, b.value))), type());
  } else parts.push(price(), line('period', 'Detalle del precio', 60, 'Si contiene «mes», se suma como pago mensual.'), area('desc', 'Descripción', 240), area('features', 'Qué incluye, una línea por punto', 500, 'Hasta 6 puntos.', (item.features || []).join('\n')), type(),
    line('payUrl', 'Enlace de pago (opcional)', 300, 'Si lo pones, el botón «Cotizar» pasa a ser «Contratar».', {type: 'url', placeholder: 'https://'}), check('featured', 'Marcar como «Más elegido»', !!item.featured), check('provisional', 'Mostrar la etiqueta «Ejemplo»', !!item.provisional));
  const lines = k => F[k].value.split('\n').map(t => t.trim()).filter(Boolean);
  const problem = v => !v.name ? ['name', 'Falta el nombre.'] : catalog.data[g].some(x => x.id !== item.id && x.name === v.name) ? ['name', 'Ya hay otro con ese nombre.']
    : F.price && !v.price ? ['price', 'Falta el precio.'] : /\d/.test(v.price || '') && !/\$(\d{1,3}(\.\d{3})+|\d+)(?![\d.,]*\d)/.test(v.price) ? ['price', 'Escribe el precio con $ y puntos, como «desde $75.000».']
    : v.payUrl && !/^https:\/\/\S+$/.test(v.payUrl) ? ['payUrl', 'El enlace de pago tiene que empezar por https://'] : v.features?.length > 6 ? ['features', 'Son más de 6 puntos.'] : v.tags?.length > 4 ? ['tags', 'Son más de 4 etiquetas.']
    : v.incluye && v.incluye.length < 2 ? ['incluye', 'Un pack necesita al menos dos servicios.'] : null;
  const save = h('button', {className: 'ids-btn ids-btn--primary', textContent: 'Publicar en la web'});
  const form = h('form', {className: 'form box', noValidate: true, oninput: () => { dirty = true; err.textContent = ''; }, onsubmit: async e => {
    e.preventDefault(); const v = {};
    for (const k in F) v[k] = k === 'incluye' ? F[k].filter(b => b.checked).map(b => b.value) : k === 'features' || k === 'tags' ? lines(k) : F[k].type === 'checkbox' ? F[k].checked : F[k].value.trim();
    if ('payUrl' in v) v.payUrl ||= null;
    const bad = problem(v); form.querySelectorAll('.bad').forEach(x => x.classList.remove('bad'));
    if (bad) { err.textContent = bad[1]; const el = [F[bad[0]]].flat()[0]; el?.classList.add('bad'); el?.focus(); return; }
    save.disabled = true;
    await publish(d => {
      const f = find(d, item.id); if (!f && !isNew) return false;
      if (f) Object.assign(f.item, v); else d[g].push({...item, ...v});
      if (v.featured) d[g].forEach(x => { if (x.id !== item.id) x.featured = false; });
      if (g === 'servicios' && f && item.name !== v.name) d.packs.forEach(q => { q.incluye = q.incluye.map(n => n === item.name ? v.name : n); });  // los packs los buscan por su nombre
    }, () => { dirty = false; group = g; location.hash = 'planes'; });
    save.disabled = false;
  }}, ...parts, h('div', {className: 'bar'}, err, save));
  box.replaceChildren(...[
    h('button', {id: 'back', type: 'button', className: 'ids-btn ids-btn--ghost', textContent: '← Planes', onclick: () => { location.hash = 'planes'; }}),
    h('p', {className: 'dim', style: 'margin:0', textContent: GROUPS[g]}), h('h2', {textContent: isNew ? `Nuevo ${NEW[g]}` : item.name}), form,
    isNew || g === 'escena' ? null : h('button', {type: 'button', className: 'ids-btn danger', textContent: `Borrar ${NEW[g]}`, onclick: () => { if (confirm(`¿Borrar «${item.name}» de la web?`)) publish(d => { const f = find(d, item.id); if (!f) return false; d[f.g].splice(f.i, 1); }, () => { dirty = false; location.hash = 'planes'; }); }})].filter(Boolean));
  box.scrollTop = 0; box.focus({preventScroll: true});
}
let section = '';
const paint = () => {
  const now = /^#planes(\/|$)/.test(location.hash) ? 'navPlans' : 'navMsgs';
  if (now !== section) { section = now; $('list').scrollTop = 0; editing = null; for (const id of ['navMsgs', 'navPlans']) id === now ? $(id).setAttribute('aria-current', 'page') : $(id).removeAttribute('aria-current'); }
  if (now === 'navPlans') paintPlans(); else if (msgs && cards) { openCard(); paintList(); }
};
addEventListener('hashchange', e => {
  if (dirty && !confirm('¿Salir sin publicar los cambios?')) return history.replaceState(null, '', e.oldURL);
  dirty = false; paint();
});

// El globo del fondo se queda atrás al deslizar
if (!matchMedia('(prefers-reduced-motion: reduce)').matches) ['list', 'detail'].forEach(id => $(id).addEventListener('scroll', e => $('bg').style.setProperty('--y', `${-e.target.scrollTop * .12}px`), {passive: true}));

/* ── Entrada ── */
let retry = false;
function close(text, uid = '', again = false) {
  retry = again;
  stops.forEach(f => f()); stopNotes?.(); stops = []; stopNotes = sync = null; msgs = cards = catalog = null; openId = section = ''; dirty = false; editing = null;
  $('list').replaceChildren(); $('detail').replaceChildren(); $('toast').hidden = true; document.title = 'Clientes · ID Studio';  // al salir no queda ningún dato en la página
  $('app').hidden = true; $('settings').close(); $('account').textContent = ''; $('login').hidden = false; $('loginMsg').textContent = text; $('uid').textContent = uid; $('uid').hidden = !uid;
  $('enter').hidden = $('enter').disabled = false; $('enter').textContent = again ? 'Reintentar' : uid ? 'Entrar con otra cuenta' : 'Entrar con Google';
}
const lost = err => { console.error(err); close(err.code === 'permission-denied' ? 'Esta cuenta ya no tiene acceso.' : 'No se pudieron cargar las consultas. Comprueba la conexión.', '', true); };
onAuthStateChanged(auth, async user => {
  me = user; if (!user) return close('Entra con tu cuenta de socio.');
  let allowed; try { allowed = (await getDoc(doc(db, 'autorizados', user.uid))).exists(); } catch (err) { return lost(err); }
  if (me !== user) return;
  if (!allowed) return close('Esta cuenta no tiene acceso. Si eres socio, este es el código que hay que autorizar en Firebase:', user.uid);
  $('login').hidden = true; $('app').hidden = false; $('list').replaceChildren(h('li', {className: 'empty', textContent: 'Cargando consultas…'}));
  stops = [
    onSnapshot(query(collection(db, 'mensajes'), orderBy('creado', 'desc')), snap => {
      const before = msgs && new Set(msgs.map(m => m.id)); msgs = snap.docs.map(d => { const v = d.data(); return {...v, id: d.id, creado: v.creado.toDate()}; });
      const fresh = before ? msgs.filter(m => !before.has(m.id)) : []; paint();
      if (fresh.length) toast(fresh.length > 1 ? `${fresh.length} consultas nuevas` : `Consulta nueva de ${fresh[0].nombre}`, 'Ver', () => { location.hash = fresh[0].id; });
    }, lost),
    onSnapshot(doc(db, 'publico', 'planes'), snap => { const v = snap.data(); catalog = v ? {version: v.version, data: JSON.parse(v.datos)} : undefined; paint(); }, err => { console.error(err); catalog = undefined; paint(); }),
    onSnapshot(collection(db, 'clientes'), snap => { cards = new Map(snap.docs.map(d => [d.id, d.data()])); paint(); }, lost),
  ];
});
// Con un código de error en pantalla se sabe si falta registrar la firma de la app en Firebase
window.entradaFallida = why => { $('enter').disabled = false; $('loginMsg').textContent = why ? `No se pudo entrar. Comprueba la conexión e inténtalo de nuevo. (${why})` : 'Entra con tu cuenta de socio.'; };
window.entrarConToken = token => {
  const before = auth.currentUser?.uid;
  // Con la misma cuenta Firebase no avisa de ningún cambio: se recarga para volver a mirar si ya tiene permiso
  return signInWithCredential(auth, GoogleAuthProvider.credential(token)).then(({user}) => { if (user.uid === before) location.reload(); }).catch(err => entradaFallida(err.code));
};
$('enter').onclick = () => { if (retry) return location.reload(); $('enter').disabled = true; Android.entrar(); };
$('leave').onclick = () => signOut(auth);
$('copy').onclick = () => { $('settings').close(); download(); };  // el aviso sale debajo de una ventana abierta

/* ── Aspecto y configuración ── */
$('theme').append(icon('<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z"/>'), icon('<circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2M12 19.5v2M4.6 4.6 6 6M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4 6 18M18 6l1.4-1.4"/>'));
$('gear').append(icon('<path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2.6"/><circle cx="8" cy="17" r="2.6"/>'));
$('closeSettings').append(icon('<path d="M6 6l12 12M18 6 6 18"/>'));
const paintThemes = () => $('themes').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.value === chosenTheme()));
$('themes').append(...[['', 'Automático'], ['light', 'Claro'], ['dark', 'Oscuro']].map(([value, textContent]) => h('button', {type: 'button', className: 'chip', value, textContent, onclick: () => { setTheme(value); paintThemes(); }})));
$('theme').onclick = () => setTheme(document.documentElement.dataset.theme === 'light' ? 'dark' : 'light');
$('gear').onclick = () => {
  paintThemes(); $('account').textContent = [me.displayName, me.email].filter(Boolean).join(' · ');
  $('version').textContent = `Clientes ID ${Android.version()}`; $('settings').showModal();
};
$('closeSettings').onclick = () => $('settings').close();
// Botón Atrás del teléfono: cierra la configuración o vuelve de la ficha a la lista; si no hay nada que cerrar, sale
window.atras = () => {
  if ($('settings').open) $('settings').close(); else if (location.hash.length > 1) location.hash = /^#planes\//.test(location.hash) ? 'planes' : ''; else return false;
  return true;
};
const net = () => { $('offline').hidden = navigator.onLine; }; addEventListener('online', net); addEventListener('offline', net); net();
setTheme();  // el logotipo a juego, ahora que ya está en la página
