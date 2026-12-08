/* Accesos de consulta (Coordinadora L y Gerencia G): la lista de lecturas del servidor y la de la pantalla deben coincidir y no puede haber escrituras. */
const test = require('node:test'), assert = require('node:assert');
const fs = require('fs'), path = require('path');
const gs = fs.readFileSync(path.join(__dirname, '../apps-script/AccesosVista.gs'), 'utf8');
const html = fs.readFileSync(path.join(__dirname, '../web/index.html'), 'utf8');

function servidor() {
  const src = gs.slice(gs.indexOf('var VISTA_LECT'), gs.indexOf('function vistaRol_'));
  return new Function(src + '; return VISTA_LECT;')();
}
function pantalla() {
  const b = html.match(/const VISTA_OK=\{L:'([^']+)'\.split\(','\)\};\s*VISTA_OK\.G=VISTA_OK\.L\.concat\('([^']+)'/);
  const d = html.match(/VISTA_OK\.D=VISTA_OK\.G\.concat\('([^']+)'/);
  const L = b[1].split(','), G = L.concat(b[2].split(',')), D = G.concat(d[1].split(','));
  return { L, G, D };
}

test('la pantalla y el servidor permiten exactamente las mismas lecturas', () => {
  const s = servidor(), p = pantalla();
  assert.deepStrictEqual(Object.keys(s.L).sort(), p.L.slice().sort());
  assert.deepStrictEqual(Object.keys(s.G).sort(), p.G.slice().sort());
  assert.deepStrictEqual(Object.keys(s.D).sort(), p.D.slice().sort());
});

test('ningún acceso de consulta puede escribir', () => {
  const s = servidor();
  const ESCRIBE = /^(guardar|eliminar|anular|decidir|aprobar|cerrar|reabrir|marcar|corregir|completar|crear|responder|reiniciar|liberar|pedir|poner|cargar|importar|registrar|subir|confirmar|programar|cancelar|libro(Sincronizar|Resolver|Probar)|iniciar|ajuste|ligar|sos|solicitar|reportarMotivo)/;
  for (const r of ['L', 'G', 'D']) for (const a of Object.keys(s[r])) {
    if (a === 'cambiarClaveVista') continue;   // solo cambia la clave propia
    assert.ok(!ESCRIBE.test(a), r + ' no debe poder ' + a);
  }
});

test('Coordinadora ve menos que Gerencia y ninguna ve documentos, comparendos ni ajustes', () => {
  const s = servidor();
  for (const a of Object.keys(s.L)) assert.ok(s.G[a], a + ' debería estar también en Gerencia');
  assert.ok(Object.keys(s.G).length > Object.keys(s.L).length);
  for (const a of ['listarDocumentos', 'verDocFoto', 'listarComparendos'])
    for (const r of ['L', 'G']) assert.ok(!s[r][a], r + ' no debe tener ' + a);
  for (const a of ['verConfig', 'ntfyInfo', 'saludSistema', 'reiniciarPin', 'ponerPinCentral', 'codigoVista', 'guardarConfig'])
    for (const r of ['L', 'G', 'D']) assert.ok(!s[r][a], r + ' no debe tener ' + a);
  for (const a of Object.keys(s.G)) assert.ok(s.D[a], 'D debe ver todo lo de G: ' + a);
  for (const a of ['listarDocumentos', 'listarComparendos']) assert.ok(s.D[a], 'D ve ' + a);
  // Coordinadora no ve caja, cuadre ni resumen ejecutivo
  for (const a of ['verCaja', 'verCuadre', 'ejecutivo', 'verFondo']) { assert.ok(!s.L[a], 'L no ve ' + a); assert.ok(s.G[a], 'G sí ve ' + a); }
});

test('regla de clave: mínimo 8, con letras y números', () => {
  const f = new Function(gs.slice(gs.indexOf('function vistaClaveError_'), gs.indexOf('function vistaGuardarClave_')) + '; return vistaClaveError_;')();
  assert.ok(f('abc123'));        // corta
  assert.ok(f('abcdefghij'));    // sin números
  assert.ok(f('12345678'));      // sin letras
  assert.strictEqual(f('Luz2026ok'), '');
});
