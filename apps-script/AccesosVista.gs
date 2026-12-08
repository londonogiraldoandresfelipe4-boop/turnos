/* ================== ACCESOS DE CONSULTA: COORDINADORA (L) Y GERENCIA (G) ==================
 * Dos roles de SOLO LECTURA con clave propia:
 *   L = Luz (Coordinadora): caravanas, viáticos y recibos que suben los escoltas.
 *   G = Luis Aranda (Gerencia): toda la gestión, incluidos viáticos, plantilla fija, apoyo y caravanas.
 * El administrador entrega un CÓDIGO DE ACTIVACIÓN (8 dígitos, vale 72 h, un solo uso); la persona crea ahí su
 * propia clave. No pueden escribir nada: despachar_ solo deja pasar las acciones de lectura de VISTA_LECT.
 * Propiedades del script: VISTA_L_SALT / VISTA_L_HASH / VISTA_L_COD (y lo mismo con G).
 */
var VISTA_INFO = { L: { corto: 'Luz', titulo: 'Coordinadora' }, G: { corto: 'Luis Aranda', titulo: 'Gerencia' }, D: { corto: 'Diego Yamid', titulo: 'Jefe de Operaciones' } };
var VISTA_VIAT = { listarComisiones: 1, verComision: 1, verFoto: 1, exportarViaticos: 1 };   // para L actúan como administrador (solo leer)
var VISTA_LECT = (function () {
  function m(l) { var o = {}; l.forEach(function (x) { o[x] = 1; }); return o; }
  var base = ['pulso', 'tablero', 'tableroLectura', 'listarCaravanas', 'listarTurnos', 'listarParadas', 'listarMovimientos', 'listarEscoltas',
    'listarProgramacion', 'verRastro', 'listarComisiones', 'verComision', 'verFoto', 'exportarViaticos', 'cambiarClaveVista'];
  return {
    L: m(base),
    G: m(base.concat(['ejecutivo', 'resumenHoras', 'resumenPeso', 'reportePuntualidad', 'puntualidadEquipo', 'listarSolicitudes', 'listarDescanso',
      'verFondo', 'verCaja', 'exportarCaja', 'fotoCaja', 'pendientesCaja', 'verCuadre', 'exportarCuadre', 'exportar', 'eventosGeo']))
  };
})();

// D (Jefe de Operaciones): todo lo de Gerencia y además documentos y comparendos; sigue sin escribir y sin ver ajustes ni claves
VISTA_LECT.D = (function () { var o = {}; for (var k in VISTA_LECT.G) o[k] = 1; ['listarDocumentos', 'verDocFoto', 'listarComparendos', 'listarComparendosPlacas', 'listarComparendosDet', 'listarAutorizaciones', 'verFirmaAutorizacion', 'libroEstado', 'verArchivo'].forEach(function (x) { o[x] = 1; }); return o; })();
function vistaRol_(p) { var r = String(p.rol || '').toUpperCase(); return VISTA_INFO[r] ? r : ''; }
function vistaClaveError_(c) {
  c = String(c || '');
  if (c.length < 8) return 'La clave debe tener mínimo 8 caracteres.';
  if (!/[A-Za-z]/.test(c) || !/\d/.test(c)) return 'Usa letras y números en la clave.';
  return '';
}
function vistaGuardarClave_(r, clave) {
  var pr = props_(), salt = Utilities.getUuid();
  pr.setProperty('VISTA_' + r + '_SALT', salt);
  pr.setProperty('VISTA_' + r + '_HASH', hash_(salt, clave));
}
function vistaSesion_(r) {
  var h = String(props_().getProperty('VISTA_' + r + '_HASH'));
  return { ok: true, data: { token: firmar_({ r: r, i: 'VISTA' + r, n: VISTA_INFO[r].corto, ph: h.slice(0, 8) }), rol: r, nombre: VISTA_INFO[r].corto, titulo: VISTA_INFO[r].titulo, config: configCliente_() } };
}

/* Acciones públicas (sin token): activar con código y entrar */
function vistaPublica_(a, p) {
  var r = vistaRol_(p); if (!r) return { ok: false, error: 'Acceso no válido' };
  var pr = props_();
  bloqueo_('V' + r, p.dev);
  if (a === 'activarVista') {
    var cod = String(pr.getProperty('VISTA_' + r + '_COD') || '').split('|');   // sal|hash|vence
    var ok = cod.length === 3 && Number(cod[2]) > Date.now() && hash_(cod[0], String(p.codigo || '').replace(/\s/g, '')) === cod[1];
    if (!ok) { fallo_('V' + r, p.dev); return { ok: false, error: 'El código no es válido o ya venció. Pídele uno nuevo al administrador.' }; }
    var err = vistaClaveError_(p.clave); if (err) return { ok: false, error: err };
    vistaGuardarClave_(r, String(p.clave));
    pr.deleteProperty('VISTA_' + r + '_COD');
    limpiarFallos_('V' + r, p.dev);
    log_(VISTA_INFO[r].corto, 'Activó acceso de consulta', VISTA_INFO[r].titulo);
    try { pushA_('🔑 ' + VISTA_INFO[r].corto + ' activó su acceso', VISTA_INFO[r].titulo + ' ya creó su clave y puede consultar.', 3); } catch (e) {}
    return vistaSesion_(r);
  }
  // loginVista
  var hh = pr.getProperty('VISTA_' + r + '_HASH');
  if (!hh) return { ok: false, error: 'Este acceso aún no está activado. Pídele el código de activación al administrador.' };
  if (hash_(pr.getProperty('VISTA_' + r + '_SALT'), String(p.clave || '')) !== hh) { fallo_('V' + r, p.dev); return { ok: false, error: 'Clave incorrecta' }; }
  limpiarFallos_('V' + r, p.dev);
  return vistaSesion_(r);
}

/* Administrador: genera el código de activación (también sirve si la persona olvidó su clave) */
function vistaCodigo_(s, p) {
  var r = vistaRol_(p); if (!r) throw usuario_('Acceso no válido');
  var codigo = String(Math.floor(10000000 + Math.random() * 90000000)), sal = Utilities.getUuid(), vence = Date.now() + 72 * 3600 * 1000;
  props_().setProperty('VISTA_' + r + '_COD', sal + '|' + hash_(sal, codigo) + '|' + vence);
  log_(s.n, 'Código de acceso de consulta', VISTA_INFO[r].corto);
  return { codigo: codigo, vence: Utilities.formatDate(new Date(vence), 'America/Bogota', 'dd/MM HH:mm'), nombre: VISTA_INFO[r].corto };
}
function vistaEstados_() {
  var pr = props_(), o = {};
  ['L', 'G', 'D'].forEach(function (r) {
    var c = String(pr.getProperty('VISTA_' + r + '_COD') || '').split('|');
    o[r] = { nombre: VISTA_INFO[r].corto, titulo: VISTA_INFO[r].titulo, activado: !!pr.getProperty('VISTA_' + r + '_HASH'), codigoVigente: c.length === 3 && Number(c[2]) > Date.now() };
  });
  return o;
}
function vistaRevocar_(s, p) {
  var r = vistaRol_(p); if (!r) throw usuario_('Acceso no válido');
  var pr = props_(); ['SALT', 'HASH', 'COD'].forEach(function (k) { pr.deleteProperty('VISTA_' + r + '_' + k); });   // sin HASH las sesiones abiertas mueren
  log_(s.n, 'Acceso de consulta revocado', VISTA_INFO[r].corto);
  return { ok: true };
}
/* La persona cambia su propia clave (rol real en s.ro) */
function vistaCambiarClave_(s, p) {
  var r = s.ro; if (!VISTA_INFO[r]) throw usuario_('Sin permiso');
  var pr = props_();
  if (hash_(pr.getProperty('VISTA_' + r + '_SALT'), String(p.actual || '')) !== pr.getProperty('VISTA_' + r + '_HASH')) throw usuario_('La clave actual no es correcta');
  var err = vistaClaveError_(p.nueva); if (err) throw usuario_(err);
  vistaGuardarClave_(r, String(p.nueva));
  log_(VISTA_INFO[r].corto, 'Cambió su clave de consulta', '');
  return { ok: true, token: vistaSesion_(r).data.token };
}
