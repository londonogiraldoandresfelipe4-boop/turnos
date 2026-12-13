# Plan: Supabase como base real (Sheets solo reporte)

Estado (8/12/2026): Supabase "turnos-repco" es un espejo de solo lectura y está al día
(programacion 569 filas, turnos 542, escoltas 35; últimas fechas coinciden con la hoja).

Etapas, cada una reversible:
1. Congelar el esquema: exportar cabeceras de HOJAS a SQL (tipos, llaves, índices por Fecha y EscoltaID).
2. Lecturas desde Supabase (listar/tablero/miEstado) con respaldo a Sheets si falla; comparar resultados 1 semana.
3. Escrituras dobles (Sheets + Supabase) con la misma clave de idempotencia (rid) que ya existe.
4. Supabase pasa a ser la fuente; Sheets se alimenta desde ahí (libro de prefacturas y reportes).
5. Retirar el candado de 20 s y el espejo actual.

Antes de la etapa 2: sacar el Código.gs del editor al repositorio (clasp) y cambiar el hash del PIN.
No hacer en semana de cierre/prefactura ni con caravanas en ruta.

## Etapa 1 · verificación (8/12/2026, 21:20)
Solo lectura; no se cambió la app, el servidor ni la base.

- Tablas e índices (fecha, escoltaid, turnoid) ya creados en las 12 tablas del espejo.
- Programación del 9/12: 18 de 18 filas iguales (id, escolta, hora, tipo, estado).
- Turnos del 3/11 al 8/12: mismos conteos día por día. 5 abiertos, sin id repetidos.
- El espejo conserva el histórico que la hoja ya archivó (542 turnos frente a 419 en la hoja):
  las lecturas desde Supabase deben filtrar por fecha como lo hace la hoja.
- No están en el espejo: viáticos, caja, documentos, comparendos y autorizaciones (no se necesitan en la etapa 2).
- Tiempos de referencia hoy: pulso 3,4 s · resumen de horas 3,2 s · tablero 10,5 s · lista de escoltas 8 a 11,5 s.

Hecho el 8/12 a las 21:20:
- Servidor en versión 91 (lecturas repetidas una sola vez por petición). Una medición después: lista de escoltas 5,2 s · tablero 7,9 s
  (los tiempos de Apps Script varían bastante entre llamadas).
- Copia del código del servidor en Drive: proyecto «RESPALDO turnos 08-12-2026 (no usar)», sin implementaciones.

Siguiente (etapa 2): después del 11/12, sin caravanas en ruta.


## Etapa 2 · construida sin conectar (8/12/2026, 21:45)
La app en uso, su servidor y el espejo no cambiaron.

- Consultas de resumen de horas y tablero: verificadas contra la app.
- Consulta de la pantalla del escolta (turno, semana, programación, historial): probada con un escolta.
  Faltan: caravanas, ruta, avisos, ajustes de la pantalla, cambios y compensatorios.
- Función de solo lectura con control de acceso por sesión y por rol. Sin sesiones registradas no entrega datos.
  Prueba de extremo a extremo del tablero: 0,6 a 0,8 s (en la app, 7 a 10 s). La sesión de prueba se borró.

Para conectar (sábado 12, sin caravanas en ruta): que el servidor registre las sesiones, que la web consulte
la función con respaldo a la hoja, y empezar solo por la pantalla de administrador.

## Etapa 3 · conectada con respaldo (13/12/2026)
- Web (`web/index.html`, versión 2026.12.13-supabase3): el **tablero del administrador** se pide primero a la función `lectura`
  de Supabase; si falla, no hay sesión registrada o tarda más de 8 s, usa la hoja como siempre. Si falla, se apaga 10 min (2 min si fue
  por tiempo). Apagar en un equipo: `localStorage.rt_nosb='1'`.
- NO se conectó `miEstado` (pantalla del escolta): faltan caravanas, ruta, avisos, ajustes, cambios y compensatorios (ver Etapa 2).
- Supabase: nueva función `sesion` (registra/revoca el hash de la sesión; misma clave compartida del espejo).
- Servidor: `apps-script/SupabaseSesion.gs` (pegar en el editor + una línea en el inicio de sesión). Mientras no se pegue,
  Supabase no tiene sesiones y la app sigue leyendo de la hoja: no cambia nada para nadie.
- Pendiente: escrituras dobles (etapa 3 del plan original), `miEstado` completo, y que la hoja pase a alimentarse desde Supabase.

## Etapa 4 · viáticos, caja y documentos copiados a Supabase (13/12/2026, 11:06)
Solo COPIA: la hoja sigue siendo la fuente. Las fotos siguen en Drive (Supabase guarda solo su id). No se copian PinHash, Salt ni AutorizacionDatos (firmas).
- Tablas nuevas: adelantos, comisiones, recibos, caja, partidas, documentos, contactos, comparendos, comparendosplacas (RLS activo, sin políticas: solo la función `espejo` con llave de servicio).
- Función `espejo` v3 acepta esas tablas. Apps Script v93: `EP_CLAVES` ampliado; funciones `copiarViaticosASupabase()` y `verificarViaticosLibro()`.
- Verificación libro vs Supabase (filas y sumas), idénticas:
  Adelantos 1 · $2.000.000 | Comisiones 31 · anticipo $30.450.000, devuelto $1.036.688, reembolsado $0 |
  Recibos 382 · valor $21.202.012, aprobado $19.513.312 | Caja 39 · $34.681.588 | Partidas 39 · $36.097.864 |
  Documentos 88 | Contactos 17 | Comparendos 23 · $1.680.000 | ComparendosPlacas 16 · $6.880.411.
- Cada noche (3 a. m.) `espejoNocturno` repite la copia completa y cada hora `espejoSiSucio` corrige fallos.

## Programación (13/12/2026, v2026.12.13-prog3)
- «Aplicar a los marcados» (programación rápida) ya no pisa a los escoltas que ya tienen programación: solo toca a los marcados sin programar.
  Casilla «También cambiar a los que ya tienen programación» para el caso contrario. Botón «Solo los sin programar».
- «Guardar programación» ya no borra lo que no esté marcado. Para quitar a alguien: botón «✕ Quitar» en su fila (pide confirmación).
- Probado con la función real sobre un DOM simulado (jsdom): nuevos reciben caravana y N.°, los ya programados quedan intactos.

## Tablero instantáneo (13/12/2026, v2026.12.13-tablero-cache)
Causa del error de las 11:30: el tablero «resumido» de Supabase no tenía la forma que usa la pantalla (nombres, solicitudes, actividad, tel, tope…). Se retiró.
Nuevo diseño, sin reimplementar nada: el servidor guarda en Supabase (`cache_api`, clave `tablero_A`) el tablero REAL que calcula `tablero_()`, cada vez que
el administrador lo pide (Apps Script: `sbTableroConCache_`). La web lo pinta al instante (con aviso «hace N min · actualizando…») y lo reemplaza al llegar el real.
- Solo administrador (sesión registrada en `sesiones`, rol A). Se ignora si es de otro día o tiene >4 h, o si le falta algún campo.
- Probado en jsdom con el tablero real: caché → real, y real que llega antes que el caché (nunca se pinta el caché).
- Si Supabase falla: no pasa nada, solo se espera al dato real (como antes).
