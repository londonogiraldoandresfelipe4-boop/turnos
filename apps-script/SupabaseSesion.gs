/**
 * Etapa 3 · Lecturas desde Supabase (solo el tablero del administrador por ahora).
 * Registra en Supabase el HASH (SHA-256) del token del administrador; el token en claro nunca sale de Apps Script.
 * Si Supabase falla, el inicio de sesión sigue igual y la app lee el tablero de la hoja (respaldo automático).
 * Usa la misma URL y clave del espejo (propiedades EP_URL y EP_CLAVE): no hay que configurar nada nuevo.
 *
 * INSTALACIÓN (ver también PARCHE_CODIGO_GS.md):
 *  1) Pegar este archivo como «SupabaseSesion.gs».
 *  2) En Código.gs, función firmar_: reemplazar la última línea  «return cuerpo + '.' + firma;»  por
 *        var tok = cuerpo + '.' + firma;
 *        if (obj.r === 'A') sbRegistrarSesion_(tok, obj.e);
 *        return tok;
 *  3) En Código.gs, función cambiarClaveAdmin_: antes de «return { ok: true, token: firmar_(» agregar  «sbRevocarTodasA_();»
 *  4) Ejecutar sbProbarSesion_() una vez: debe escribir true y true.
 */
function sbBase_() {
  var c = espejoCfg_();
  if (!c.url || !c.clave) return null;
  return { url: String(c.url).replace(/\/espejo\/?$/, '/sesion'), clave: c.clave };
}
function sbHash_(token) {
  var b = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(token), Utilities.Charset.UTF_8);
  return b.map(function (x) { return ('0' + (x & 0xff).toString(16)).slice(-2); }).join('');
}
function sbLlamar_(cuerpo) {
  var b = sbBase_(); if (!b) return false;
  var r = UrlFetchApp.fetch(b.url, { method: 'post', contentType: 'application/json', muteHttpExceptions: true, headers: { 'x-clave': b.clave }, payload: JSON.stringify(cuerpo) });
  return r.getResponseCode() === 200;
}
/** Nunca lanza error: un fallo aquí no debe impedir iniciar sesión. Solo rol A (administrador). */
function sbRegistrarSesion_(token, venceMs) {
  try { return sbLlamar_({ hash: sbHash_(token), rol: 'A', escoltaid: '', venceMs: Number(venceMs) }); } catch (e) { return false; }
}
function sbRevocarTodasA_() {
  try { return sbLlamar_({ op: 'revocarTodas' }); } catch (e) { return false; }
}
/** Prueba manual: debe escribir true y true en el registro de ejecución. */
function sbProbarSesion_() {
  var t = 'prueba-' + new Date().getTime();
  Logger.log('registrar: ' + sbRegistrarSesion_(t, new Date().getTime() + 600000));
  Logger.log('revocar todas: ' + sbRevocarTodasA_());
}
