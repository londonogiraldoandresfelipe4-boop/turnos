/**
 * RENDIMIENTO · archivo nuevo (pegar como «Rendimiento.gs» en el mismo proyecto de Apps Script).
 *
 * Por qué la app se pone lenta: cada acción que escribe (iniciar/cerrar turno, confirmar, GPS de caravana…)
 * espera un candado único. Mientras alguien tiene el candado, todos los demás esperan. Lo que más lo retenía:
 *   1) escribir en el libro CONTROL_REPCO justo al iniciar o cerrar cada turno (abre otro libro, 3 a 10 s);
 *   2) enviar los avisos al celular (ntfy) y los correos con el candado todavía tomado.
 * Con este archivo:
 *   - los avisos y correos se envían DESPUÉS de soltar el candado, todos juntos en una sola llamada;
 *   - el libro se actualiza en segundo plano (disparador de cada minuto), no mientras el escolta espera.
 * No cambia ninguna regla, ningún dato ni ningún mensaje: solo el momento en que se hacen esas dos cosas.
 */

var _AVISOS_Q = null;   // mientras hay una petición en curso, push_ y avisar_ guardan aquí en vez de enviar

/** Envía lo que quedó en cola durante la petición. Se llama después de soltar el candado. Nunca lanza error. */
function avisosSoltar_() {
  var q = _AVISOS_Q; _AVISOS_Q = null;
  if (!q || !q.length) return;
  var pushes = [];
  q.forEach(function (x) { if (x.p) pushes = pushes.concat(x.p); });
  try { if (pushes.length) push_(pushes); } catch (e) {}
  q.forEach(function (x) { if (x.a !== undefined) { try { avisar_(x.a, x.c); } catch (e) {} } });
}

/** Deja anotado que el libro tiene algo por escribir (lo escribe el disparador libroDiferido). */
function libroMarcarPendiente_() {
  try { if (libroActivo_(config_())) props_().setProperty('LIBRO_PEND', '1'); } catch (e) {}
}

/** Disparador de cada minuto: escribe en el libro lo que dejaron pendiente los turnos. Si no hay nada, sale al instante. */
function libroDiferido() {
  var pr = props_();
  if (pr.getProperty('LIBRO_PEND') !== '1') return;
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(3000)) return;          // hay alguien trabajando: se intenta el próximo minuto
  try {
    pr.deleteProperty('LIBRO_PEND');
    asegurarHojas_();
    libroSyncSeguro_();                      // fuera de una petición: sincroniza de verdad
    volcarLog_();
    espejoGuardarCola_();
  } finally { lock.releaseLock(); }
}

/** EJECUTAR UNA VEZ desde el editor: crea el disparador de cada minuto que escribe en el libro. */
function activarRendimiento() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'libroDiferido') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('libroDiferido').timeBased().everyMinutes(1).create();
  return 'Listo: el libro se actualiza cada minuto en segundo plano.';
}

/** Para medir el antes y el después: cuántas acciones lentas (> 4 s) hubo y cuánto tardaron, desde una fecha. */
function informeLentitud(desde) {
  desde = desde || sumarDias_(hoy_(), -7);
  var m = {};
  ultimasFilas_('Registro', 20000).forEach(function (x) {
    if (x.Accion !== 'Lento' || String(x.Momento).slice(0, 10) < desde) return;
    var p = String(x.Detalle).split(' · '), a = p[0], s = parseInt(String(p[1]).replace(/\D/g, ''), 10) || 0;
    var o = m[a] || (m[a] = { n: 0, s: 0, max: 0 }); o.n++; o.s += s; if (s > o.max) o.max = s;
  });
  var t = Object.keys(m).sort(function (a, b) { return m[b].n - m[a].n; }).map(function (a) { return a + ': ' + m[a].n + ' veces · promedio ' + Math.round(m[a].s / m[a].n) + ' s · máximo ' + m[a].max + ' s'; }).join('\n');
  Logger.log(t || 'Sin acciones lentas desde ' + desde); return t;
}
