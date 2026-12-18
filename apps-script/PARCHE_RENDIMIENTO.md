# Parche de rendimiento · Código.gs (7 cambios pequeños + 1 archivo nuevo)

## Por qué está lenta (medido en la hoja «Registro», acciones de más de 4 s, 18-nov a 17-dic-2026)

| Acción | Veces lenta | Promedio | Máximo |
|---|---|---|---|
| iniciarTurno | 373 | 17 s | 125 s |
| cerrarTurno | 373 | 14 s | 111 s |
| confirmarProgramacion | 105 | **31 s** | 108 s |
| guardarProgramacion / importarProgramacion | 59 | 26–32 s | 107 s |
| pulso | 1.645 | 8 s | 294 s |
| miEstado | 143 | 8 s | 196 s |

Confirmar una programación es una acción mínima y aun así tarda 31 s: la mayor parte de ese tiempo
el escolta está **esperando turno en el candado** que comparten todas las acciones que escriben.
Y el candado lo retenían, sobre todo:

1. **El libro CONTROL_REPCO se escribía al iniciar y al cerrar cada turno**, con el candado tomado
   (abre otro libro, lee TAT, CARAVANAS y el maestro: de 3 a 10 s). A las 5–7 a. m., cuando inician todos,
   cada uno esperaba a todos los anteriores.
2. **Los avisos al celular (ntfy) y los correos** se enviaban con el candado tomado.
3. **guardarProgramacion volvía a leer toda la hoja Programación por cada línea** (30 líneas = 30 lecturas).
4. **El pulso del administrador o la Central ejecutaba la revisión completa de inicios**
   (con el libro incluido) cuando el disparador de 5 min se atrasaba más de 400 s. Eso pasa con frecuencia.

Supabase no cambió nada de esto porque hoy es solo una copia: todas esas acciones siguen pasando por la hoja.

## Qué cambia (y qué no)

- Los avisos y correos salen igual, pero **después** de soltar el candado y en una sola llamada.
- El libro se escribe **en segundo plano, a más tardar 1 minuto después**, con las mismas reglas de siempre.
  Los botones «Sincronizar» y «Reintentar» del administrador siguen escribiendo al instante.
- La programación se lee una sola vez por guardado.
- No cambia ninguna regla, ningún dato, ningún mensaje ni la pantalla.

## Pasos (en Extensiones ▸ Apps Script)

**0. Archivo nuevo** `Rendimiento.gs`: botón ＋ ▸ Secuencia de comandos, nombre `Rendimiento`.
Pega el contenido de `apps-script/Rendimiento.gs` de este repositorio.

En `Código.gs` (usa Ctrl+H, buscar y reemplazar):

**1.** Busca:
```
  if (esEscritura) lock.waitLock(20000);
```
Reemplaza por:
```
  if (esEscritura) lock.waitLock(20000);
  _AVISOS_Q = [];
```

**2.** Busca:
```
    if (esEscritura) lock.releaseLock();
```
Reemplaza por:
```
    if (esEscritura) lock.releaseLock();
    avisosSoltar_();
```

**3.** Busca:
```
function push_(lista) {
```
Reemplaza por:
```
function push_(lista) {
  if (_AVISOS_Q) { _AVISOS_Q.push({ p: lista }); return; }
```

**4.** Busca:
```
function avisar_(asunto, cuerpo) {
```
Reemplaza por:
```
function avisar_(asunto, cuerpo) {
  if (_AVISOS_Q) { _AVISOS_Q.push({ a: asunto, c: cuerpo }); return; }
```

**5.** Busca:
```
function libroSyncSeguro_() {
```
Reemplaza por:
```
function libroSyncSeguro_() {
  if (_EN_PETICION) { libroMarcarPendiente_(); return; }
```

**6.** Busca (aparece 2 veces, usa «Reemplazar todo»):
```
'rev', '1', 400
```
Reemplaza por:
```
'rev', '1', 900
```

**7.** En `guardarProgramacion_`. Busca:
```
  var escoltas = filas_('Escoltas'), creados = 0, actualizados = 0, avisos = [], cfgP = config_();
```
Reemplaza por:
```
  var escoltas = filas_('Escoltas'), creados = 0, actualizados = 0, avisos = [], cfgP = config_();
  var progMap = {}; filas_('Programacion').forEach(function (x) { progMap[x.ID] = x; });
```
Después busca:
```
    var fPrev = l.ID ? filas_('Programacion').filter(function (x) { return x.ID === l.ID; })[0] : null;
```
Reemplaza por:
```
    var fPrev = l.ID ? (progMap[l.ID] || null) : null;
```
Por último busca:
```
      var f = filas_('Programacion').filter(function (x) { return x.ID === l.ID; })[0];
```
Reemplaza por:
```
      var f = fPrev;
```

**8.** Guarda (Ctrl+S). En la lista de funciones elige **`activarRendimiento`** ▸ Ejecutar (una sola vez).

**9.** Publica: **Implementar ▸ Administrar implementaciones ▸ ✏ Editar ▸ Versión: Nueva versión ▸ Implementar**.
La URL no cambia.

## Comprobar

- Inicia y cierra un turno de prueba: debe responder en pocos segundos. Al minuto debe aparecer en el libro.
- En una semana, ejecuta `informeLentitud` desde el editor y compara con la tabla de arriba.

## Si algo sale mal

Deshacer es borrar las líneas agregadas en los pasos 1–5 y 7 (o volver a la versión anterior en
«Administrar implementaciones»). No hay datos que reparar: el parche no cambia ninguna hoja.

**Cuándo aplicarlo:** fuera de la semana de cierre o prefactura y sin caravanas en ruta. Lo ideal es al final del día.
