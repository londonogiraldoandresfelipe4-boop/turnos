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
