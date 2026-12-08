/* Pruebas de las reglas críticas. Ejecutar:  node --test tests/
 * Las funciones del servidor son una COPIA de referencia del Código.gs en vivo (Apps Script):
 * si cambias una regla allá, actualiza aquí y corre las pruebas. */
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');

/* ---------- servidor (copia de referencia) ---------- */
const pad2_ = n => (n < 10 ? '0' : '') + n;
const sumarDias_ = (f, n) => new Date(Date.UTC(+f.slice(0,4), +f.slice(5,7)-1, +f.slice(8,10)+n)).toISOString().slice(0,10);
let PROG = [];                       // simula filas_('Programacion')
const filas_ = () => PROG;
function ms_(str){var m=/^(\d{4})-(\d{2})-(\d{2})(?: (\d{2}):(\d{2})(?::(\d{2}))?)?$/.exec(String(str||''));if(!m)return NaN;return Date.UTC(+m[1],+m[2]-1,+m[3],+(m[4]||0),+(m[5]||0),+(m[6]||0))}
function horaNorm_(h){var m=/^(\d{1,2}):(\d{2})/.exec(String(h||'').trim());if(!m||+m[1]>23||+m[2]>59)return '';return pad2_(+m[1])+':'+m[2]}
function horasEntre_(ini,fin){var h=(ms_(fin)-ms_(ini))/3600000;return isFinite(h)&&h>0?h:0}
function horasCar_(cfg){var v=parseFloat(cfg&&cfg.horas_caravana);return v>0?v:36}
var CAR_DIAS=3;
function inicioContable_(t){
  if(!t||!t.Inicio||t.Tipo==='CARAVANA')return t?t.Inicio:'';
  try{var f=String(t.Inicio).slice(0,10),ini=ms_(t.Inicio),mejor='',dif=1e15;
    filas_('Programacion').forEach(function(x){
      if(String(x.Fecha).slice(0,10)!==f||String(x.EscoltaID)!==String(t.EscoltaID))return;
      if(String(x.Tipo||'')!==String(t.Tipo||''))return;
      var hh=horaNorm_(x.Hora);if(!hh)return;var pm=ms_(f+' '+hh+':00');if(!isFinite(pm))return;
      var d=Math.abs(pm-ini);if(d<dif){dif=d;mejor=f+' '+hh+':00'}});
    if(mejor&&ms_(mejor)>ini)return mejor}catch(e){}
  return t.Inicio}
function horasTurno_(t,ahoraTxt,hc){var fin=t.Fin||(t.Estado==='ABIERTO'?ahoraTxt:'');if(!fin)return 0;return t.Tipo==='CARAVANA'?hc:horasEntre_(inicioContable_(t),fin)}
function horasPorDia_(t,ahoraTxt,hdc){var out={};var fin=t.Fin||(t.Estado==='ABIERTO'?ahoraTxt:'');if(!fin)return out;
  if(t.Tipo==='CARAVANA'){var dd=CAR_DIAS,i;for(i=0;i<dd;i++)out[sumarDias_(t.Inicio.slice(0,10),i)]=hdc/dd}
  else out[t.Fecha]=horasEntre_(inicioContable_(t),fin);return out}
const numCaravana_=nota=>{const m=String(nota||'').match(/caravana\s*(?:n[°ºo.]*\s*)?(\d+)/i);return m?m[1]:''};

/* ---------- pantalla: se extraen del index.html REAL, no copias ---------- */
const html = fs.readFileSync(path.join(__dirname, '..', 'web', 'index.html'), 'utf8');
const extrae = n => { const m = html.match(new RegExp('function ' + n + '\\([^)]*\\)\\{[^\\n]*\\}')); assert.ok(m, 'no encontré ' + n); return m[0] };
const tipoPorPunto = new Function(extrae('tipoPorPunto') + ';return tipoPorPunto')();
const carNum = new Function('return ' + html.match(/const carNum=(x=>\{[^\n]*\});/)[1])();

test('horas: se cuentan desde la hora programada aunque inicien antes', () => {
  PROG = [{ Fecha: '2026-12-07', EscoltaID: 'E1', Tipo: 'TAT', Hora: '07:30' }];
  const t = { Fecha: '2026-12-07', EscoltaID: 'E1', Tipo: 'TAT', Inicio: '2026-12-07 07:10:00', Fin: '2026-12-07 17:30:00', Estado: 'CERRADO' };
  assert.strictEqual(horasTurno_(t, '', 36), 10);
});
test('horas: si inician tarde cuentan desde el inicio real', () => {
  PROG = [{ Fecha: '2026-12-07', EscoltaID: 'E1', Tipo: 'TAT', Hora: '07:30' }];
  const t = { Fecha: '2026-12-07', EscoltaID: 'E1', Tipo: 'TAT', Inicio: '2026-12-07 08:00:00', Fin: '2026-12-07 17:30:00', Estado: 'CERRADO' };
  assert.strictEqual(horasTurno_(t, '', 36), 9.5);
});
test('horas: sin programación cuenta desde el inicio real', () => {
  PROG = [];
  const t = { Fecha: '2026-12-07', EscoltaID: 'E1', Tipo: 'TAT', Inicio: '2026-12-07 07:00:00', Fin: '2026-12-07 12:00:00', Estado: 'CERRADO' };
  assert.strictEqual(horasTurno_(t, '', 36), 5);
});
test('horas: la programación de otro tipo o de otro escolta no afecta', () => {
  PROG = [{ Fecha: '2026-12-07', EscoltaID: 'E2', Tipo: 'TAT', Hora: '09:00' }, { Fecha: '2026-12-07', EscoltaID: 'E1', Tipo: 'MOVIMIENTO', Hora: '09:00' }];
  const t = { Fecha: '2026-12-07', EscoltaID: 'E1', Tipo: 'TAT', Inicio: '2026-12-07 07:00:00', Fin: '2026-12-07 12:00:00', Estado: 'CERRADO' };
  assert.strictEqual(horasTurno_(t, '', 36), 5);
});
test('horas: la caravana cuenta exactamente 36 h, repartidas 12 por día en 3 días', () => {
  const t = { Fecha: '2026-12-09', EscoltaID: 'E1', Tipo: 'CARAVANA', Inicio: '2026-12-09 10:00:00', Fin: '2026-12-11 22:00:00', Estado: 'CERRADO' };
  assert.strictEqual(horasTurno_(t, '', 36), 36);
  assert.deepStrictEqual(horasPorDia_(t, '', 36), { '2026-12-09': 12, '2026-12-10': 12, '2026-12-11': 12 });
});
test('horas: la caravana abierta también cuenta 36 h (no corre de corrido)', () => {
  const t = { Fecha: '2026-12-09', EscoltaID: 'E1', Tipo: 'CARAVANA', Inicio: '2026-12-09 10:00:00', Fin: '', Estado: 'ABIERTO' };
  assert.strictEqual(horasTurno_(t, '2026-12-14 08:00:00', 36), 36);
});
test('horas: turno abierto cuenta hasta ahora; sin fin ni abierto = 0', () => {
  PROG = [];
  assert.strictEqual(horasTurno_({ Tipo: 'TAT', Inicio: '2026-12-08 07:00:00', Estado: 'ABIERTO', EscoltaID: 'E1' }, '2026-12-08 09:30:00', 36), 2.5);
  assert.strictEqual(horasTurno_({ Tipo: 'TAT', Inicio: '2026-12-08 07:00:00', Estado: 'CERRADO', EscoltaID: 'E1' }, '', 36), 0);
});
test('horas por día: horas negativas se vuelven 0', () => {
  assert.strictEqual(horasEntre_('2026-12-08 10:00:00', '2026-12-08 09:00:00'), 0);
});
test('config: horas_caravana por defecto 36 y configurable', () => {
  assert.strictEqual(horasCar_({}), 36); assert.strictEqual(horasCar_({ horas_caravana: '30' }), 30);
});

test('Zona Franca y San Diego => Movimiento de bodega (menos caravanas)', () => {
  assert.strictEqual(tipoPorPunto('SAN DIEGO', 'TAT'), 'MOVIMIENTO');
  assert.strictEqual(tipoPorPunto('zona franca', 'DISPONIBLE'), 'MOVIMIENTO');
  assert.strictEqual(tipoPorPunto('ZONAFRANCA BOGOTA', 'TAT'), 'MOVIMIENTO');
  assert.strictEqual(tipoPorPunto('SAN DIEGO', 'CARAVANA'), 'CARAVANA');
  assert.strictEqual(tipoPorPunto('MANIZALES', 'TAT'), 'TAT');
});
test('número de caravana: se lee de la nota', () => {
  assert.strictEqual(carNum({ Nota: 'Caravana 65' }), '65');
  assert.strictEqual(carNum({ Nota: 'Caravana 67 · Caravana de 3 día(s) hasta 2026-12-11' }), '67');
  assert.strictEqual(carNum({ Nota: 'Caravana de 3 día(s)' }), '');
  assert.strictEqual(carNum({ Nota: '' }), '');
  assert.strictEqual(numCaravana_('caravana n° 12'), '12');
});

/* ---------- PIN: la mejora de hash no cambia el PIN ni invalida sesiones ---------- */
const crypto = require('crypto');
const PIM = 'pimienta-de-prueba';
const hashV1 = (salt, pin) => crypto.createHash('sha256').update(salt + ':' + pin).digest('hex');
const hashV2 = (salt, pin) => crypto.createHmac('sha256', PIM).update(salt + ':' + pin).digest('hex');
function pinOk(f, pin) {
  const ph = String(f.PinHash), k = ph.indexOf('$');
  if (k > 0) return ph.slice(k + 1) === hashV2(f.Salt, pin);
  if (hashV1(f.Salt, pin) !== ph) return false;
  f.PinHash = ph.slice(0, 8) + '$' + hashV2(f.Salt, pin); return true;
}
test('PIN: un PIN antiguo entra y se actualiza conservando los 8 primeros caracteres (la sesión no cambia)', () => {
  const f = { Salt: 'abc', PinHash: hashV1('abc', '123456') }, ph8 = f.PinHash.slice(0, 8);
  assert.ok(pinOk(f, '123456'));
  assert.strictEqual(f.PinHash.slice(0, 8), ph8);
  assert.ok(f.PinHash.includes('$'));
  assert.ok(pinOk(f, '123456'));          // ya en hash nuevo sigue entrando
  assert.ok(!pinOk(f, '654321'));
});
test('PIN: un PIN incorrecto no cambia nada', () => {
  const f = { Salt: 'abc', PinHash: hashV1('abc', '123456') }, antes = f.PinHash;
  assert.ok(!pinOk(f, '000000')); assert.strictEqual(f.PinHash, antes);
});
