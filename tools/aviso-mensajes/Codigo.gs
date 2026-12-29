/**
 * Aviso de mensajes nuevos de la web de ID Studio (Google Apps Script).
 *
 * Cada 5 minutos mira si hay mensajes nuevos en Firestore y manda UN correo a la cuenta
 * que lo ejecuta, sin datos del contacto. Solo pide la fecha y el identificador.
 * La marca avanza después de enviar: si algo falla, se reintenta en la siguiente vuelta.
 *
 * Instalar: script.google.com con la cuenta que recibe los avisos → pegar este archivo y
 * appsscript.json → ejecutar `instalar` y aceptar los permisos. Desinstalar: borrar el proyecto.
 */
const PROYECTO = 'id-studio-53f5a';
const POR_VUELTA = 100;
const BUZON = 'https://console.firebase.google.com/project/' + PROYECTO + '/firestore/databases/-default-/data/~2Fmensajes';

function instalar() {
  ScriptApp.getProjectTriggers().forEach((t) => ScriptApp.deleteTrigger(t));
  revisar(); // la primera vez avisa de los que ya hay; si falta un permiso, falla aquí
  ScriptApp.newTrigger('revisar').timeBased().everyMinutes(5).create();
}

function revisar() {
  const candado = LockService.getScriptLock();
  if (!candado.tryLock(1000)) return;
  try {
    const memoria = PropertiesService.getScriptProperties();
    const nuevos = leerNuevos(JSON.parse(memoria.getProperty('marca') || 'null'));
    if (!nuevos.length || MailApp.getRemainingDailyQuota() < 1) return;
    const cuantos = nuevos.length === 1 ? '1 mensaje nuevo' : nuevos.length + ' mensajes nuevos';
    MailApp.sendEmail(
      Session.getEffectiveUser().getEmail(),
      'ID Studio: ' + cuantos + ' en la web',
      'Hay ' + cuantos + ' en el formulario de la web. Prometemos responder en menos de 24 horas.\n\nLeer: ' + BUZON
    );
    memoria.setProperty('marca', JSON.stringify(nuevos[nuevos.length - 1]));
  } finally {
    candado.releaseLock();
  }
}

/** Mensajes posteriores a la marca, por fecha e identificador para no saltar fechas iguales. */
function leerNuevos(marca) {
  const consulta = {
    from: [{collectionId: 'mensajes'}],
    select: {fields: [{fieldPath: 'creado'}]},
    orderBy: [{field: {fieldPath: 'creado'}}, {field: {fieldPath: '__name__'}}],
    limit: POR_VUELTA,
  };
  if (marca) consulta.startAt = {before: false, values: [{timestampValue: marca.creado}, {referenceValue: marca.id}]};
  const r = UrlFetchApp.fetch(
    'https://firestore.googleapis.com/v1/projects/' + PROYECTO + '/databases/(default)/documents:runQuery',
    {
      method: 'post',
      contentType: 'application/json',
      headers: {Authorization: 'Bearer ' + ScriptApp.getOAuthToken(), 'x-goog-user-project': PROYECTO},
      payload: JSON.stringify({structuredQuery: consulta}),
    }
  );
  return JSON.parse(r.getContentText())
    .filter((x) => x.document)
    .map((x) => ({creado: x.document.fields.creado.timestampValue, id: x.document.name}));
}
