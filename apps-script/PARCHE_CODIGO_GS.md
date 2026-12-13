# Parche de Código.gs · etapa 3 (2 cambios de 1 línea + 1 archivo nuevo)

1. Archivo nuevo `SupabaseSesion.gs` (este repositorio, carpeta apps-script).
2. En `firmar_`, cambiar la última línea:
```
  return cuerpo + '.' + firma;
```
por:
```
  var tok = cuerpo + '.' + firma;
  if (obj.r === 'A') sbRegistrarSesion_(tok, obj.e);   // Supabase: solo tablero del administrador
  return tok;
```
3. En `cambiarClaveAdmin_`, justo antes de la línea `return { ok: true, token: firmar_(`:
```
  sbRevocarTodasA_();
```
4. Ejecutar `sbProbarSesion_()` una vez (debe registrar true y true).
5. No hace falta nueva implementación si usas «Administrar implementaciones ▸ Editar ▸ Nueva versión» sobre la misma URL.
