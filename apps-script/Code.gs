/**
 * OrderFlow · registro de la prueba en Google Sheet.
 * Pegar en Extensiones > Apps Script de una hoja nueva y publicar como aplicación web
 * (Ejecutar como: yo · Quién tiene acceso: cualquier usuario). Ver LEEME.md.
 */
var HOJA = 'Eventos';
var PARTICIPANTES = ['1', '2', '3', '4', '5', '6', '7', '8', 'piloto'];
var EVENTOS = ['envio', 'abrio', 'confirmo'];

function hoja_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(HOJA);
  if (!sh) {
    sh = ss.insertSheet(HOJA);
    sh.appendRow(['hora_servidor', 'participante', 'evento', 'hora_cliente', 'ms_desde_carga', 'pantalla', 'navegador']);
    sh.setFrozenRows(1);
  }
  return sh;
}

function respuesta_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function doPost(e) {
  var d = {};
  try { d = JSON.parse((e && e.postData && e.postData.contents) || '{}'); } catch (err) { return respuesta_({ ok: false }); }
  var p = String(d.participante || ''), ev = String(d.evento || '');
  if (PARTICIPANTES.indexOf(p) < 0 || EVENTOS.indexOf(ev) < 0) return respuesta_({ ok: false });
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    hoja_().appendRow([new Date(), p, ev, String(d.horaCliente || '').slice(0, 40),
      Number(d.ms) || '', String(d.pantalla || '').slice(0, 20), String(d.ua || '').slice(0, 200)]);
  } finally { lock.releaseLock(); }
  return respuesta_({ ok: true });
}

function doGet() {
  var v = hoja_().getDataRange().getValues().slice(1);
  var eventos = v.map(function (r) {
    return { hora: r[0] instanceof Date ? r[0].toISOString() : String(r[0]), participante: String(r[1]), evento: String(r[2]) };
  });
  return respuesta_({ ok: true, eventos: eventos });
}

/** Menú "OrderFlow > Armar resumen": una fila por participante con los segundos entre envío y Confirmar. */
function onOpen() {
  SpreadsheetApp.getUi().createMenu('OrderFlow').addItem('Armar resumen', 'armarResumen').addToUi();
}

function armarResumen() {
  var v = hoja_().getDataRange().getValues().slice(1);
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName('Resumen') || ss.insertSheet('Resumen');
  sh.clear();
  var filas = [['participante', 'ultimo_envio', 'primera_apertura', 'primer_confirmar', 'segundos_envio_a_confirmar', 'dentro_de_2_min']];
  PARTICIPANTES.forEach(function (p) {
    var envio = null, abrio = null, conf = null;
    v.forEach(function (r) {
      if (String(r[1]) !== p) return;
      var t = r[0];
      if (r[2] === 'confirmo' && (!conf || t < conf)) conf = t;
      if (r[2] === 'abrio' && (!abrio || t < abrio)) abrio = t;
    });
    v.forEach(function (r) {
      // último envío anterior a la primera confirmación (o el último, si no confirmó)
      if (String(r[1]) === p && r[2] === 'envio' && (!conf || r[0] <= conf) && (!envio || r[0] > envio)) envio = r[0];
    });
    var seg = envio && conf ? Math.round((conf - envio) / 1000) : '';
    filas.push([p, envio || '', abrio || '', conf || '', seg, seg === '' ? 'no' : (seg <= 120 ? 'sí' : 'no')]);
  });
  sh.getRange(1, 1, filas.length, filas[0].length).setValues(filas);
  sh.setFrozenRows(1);
}
