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
