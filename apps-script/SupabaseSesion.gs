/**
 * Etapa 3 · Lecturas desde Supabase (solo el tablero del administrador por ahora).
 *
 * QUÉ HACE: cuando el administrador inicia sesión, registra en Supabase el HASH (SHA-256) de su token.
 * Así la función `lectura` de Supabase puede dejarle ver el tablero sin pasar por la hoja.
 * El token en claro nunca sale de Apps Script. Si Supabase falla, el inicio de sesión sigue igual
 * y la app lee el tablero de la hoja como siempre (respaldo automático).
 *
 * CÓMO INSTALARLO (2 pasos, en el editor de Apps Script):
 *  1) Pega este archivo como «SupabaseSesion.gs».
 *  2) En tu función de inicio de sesión, justo DESPUÉS de crear el token y antes de responder, agrega UNA línea:
 *        sbRegistrarSesion_(token, rol, escoltaId, venceMs);
 *     (rol: 'A' administrador o 'E' escolta; escoltaId: '' para el administrador; venceMs: la misma
 *      fecha de vencimiento del token, en milisegundos). Solo se registran sesiones de rol 'A'.
 *  3) En tu función de cerrar sesión (si existe), agrega:  sbRevocarSesion_(token);
 *
 * La clave compartida es la MISMA que ya usa tu espejo (propiedad de script ESPEJO_CLAVE).
 * Si en tu proyecto la guardas con otro nombre, cámbialo en SB_CLAVE_PROP.
 */
var SB_BASE = 'https://rlyehokmetshurddykvf.supabase.co/functions/v1';
var SB_CLAVE_PROP = 'ESPEJO_CLAVE';

function sbHash_(token) {
  var b = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(token), Utilities.Charset.UTF_8);
  return b.map(function (x) { return ('0' + (x & 0xff).toString(16)).slice(-2); }).join('');
}

function sbLlamar_(cuerpo) {
  var clave = PropertiesService.getScriptProperties().getProperty(SB_CLAVE_PROP);
  if (!clave) return false;
  var r = UrlFetchApp.fetch(SB_BASE + '/sesion', {
    method: 'post', contentType: 'application/json', muteHttpExceptions: true,
    headers: { 'x-clave': clave }, payload: JSON.stringify(cuerpo)
  });
  return r.getResponseCode() === 200;
}

/** Nunca lanza error: un fallo aquí no debe impedir iniciar sesión. */
function sbRegistrarSesion_(token, rol, escoltaId, venceMs) {
  try {
    if (rol !== 'A') return false;   // etapa 3: solo administrador
    return sbLlamar_({ hash: sbHash_(token), rol: rol, escoltaid: escoltaId || '', venceMs: Number(venceMs) });
  } catch (e) { return false; }
}

function sbRevocarSesion_(token) {
  try { return sbLlamar_({ op: 'revocar', hash: sbHash_(token) }); } catch (e) { return false; }
}

/** Prueba manual (Ejecutar): registra y revoca una sesión falsa. Debe escribir true y true en el registro. */
function sbProbarSesion_() {
  var t = 'prueba-' + new Date().getTime();
  Logger.log('registrar: ' + sbRegistrarSesion_(t, 'A', '', new Date().getTime() + 600000));
  Logger.log('revocar: ' + sbRevocarSesion_(t));
}
