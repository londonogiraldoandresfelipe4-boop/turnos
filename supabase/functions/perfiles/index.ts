import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
// Perfiles de escoltas REPCO. Valida la MISMA sesión de la app de turnos: administrador (A) edita, jefe de operaciones (D) consulta.
const API = 'https://script.google.com/macros/s/AKfycbxmlPXgjAPgXW67BgJ6Fz9Y0nlDVhthJEM99HTWGMRTrZx8jAW9IuN2XNGxDN86czE8/exec';
const H = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Content-Type': 'application/json', 'Cache-Control': 'no-store' };
const ok = (o: unknown, s = 200) => new Response(JSON.stringify(o), { status: s, headers: H });
const dig = (s: unknown) => String(s ?? '').replace(/\D/g, '');
const ENLACE = /^https:\/\/script\.google\.com\/macros\/s\/[\w-]{20,}\/exec\?k=[\w-]{20,}$/;
const vistas = new Map<string, number>();
let ultimo = 0;
const hash = async (t: string) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)))].map((b) => b.toString(16).padStart(2, '0')).join('');

async function rolDe(db: any, token: string): Promise<string> {
  if (!token || token.length > 4000) return '';
  const h = await hash(token);
  const { data } = await db.from('sesiones').select('rol,vence').eq('token_hash', h).maybeSingle();
  if (data && data.rol === 'A' && Date.parse(data.vence) > Date.now()) return 'A';
  if ((vistas.get(h) || 0) > Date.now()) return 'D';
  // La app de turnos solo deja leer documentos al administrador y al jefe de operaciones: ella decide si la sesión vale.
  try {
    const r = await fetch(API, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action: 'listarDocumentos', token, payload: { cl: Date.now(), app: 'web' } }), signal: AbortSignal.timeout(20000) }).then((x) => x.json());
    if (r && r.ok === true) { if (vistas.size > 200) vistas.clear(); vistas.set(h, Date.now() + 300000); return 'D'; }
  } catch { /* sin respuesta: no autoriza */ }
  return '';
}
async function traer(url: string) {
  const j = await fetch(url, { redirect: 'follow', signal: AbortSignal.timeout(25000) }).then((r) => r.json());
  if (!j || j.error || !Array.isArray(j.personas) || !j.personas.length) throw new Error(String(j?.error || 'El libro no entregó personas'));
  return { personas: j.personas, generado: j.generado || new Date().toISOString() };
}
async function leerLibro(db: any): Promise<any> {
  const { data } = await db.from('perfiles_config').select('k,v,actualizado');
  const c: any = {}; for (const x of data || []) c[x.k] = x;
  const url = c.enlace?.v?.url, copia = c.copia?.v || { personas: [] };
  if (url) {
    // Responde al instante con la última copia buena y refresca el libro por detrás.
    const edad = Date.now() - Date.parse(c.copia?.actualizado || 0), falla = c.falla && Date.parse(c.falla.actualizado) > Date.parse(c.copia?.actualizado || 0) ? String(c.falla.v?.m || '') : '';
    if (edad > 40000 && Date.now() - ultimo > 15000) {
      ultimo = Date.now();
      const tarea = traer(url).then((d) => db.from('perfiles_config').upsert({ k: 'copia', v: d, actualizado: new Date().toISOString() })).catch((e) => db.from('perfiles_config').upsert({ k: 'falla', v: { m: String((e as Error).message || e).slice(0, 160) }, actualizado: new Date().toISOString() }));
      const er = (globalThis as any).EdgeRuntime; if (er?.waitUntil) er.waitUntil(tarea); else await tarea;
    }
    return { ...copia, vivo: !falla, conectado: true, falla, refresca: edad > 40000 && !falla };
  }
  return { ...(c.copia?.v || { personas: [] }), vivo: false, conectado: false };
}
Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: H });
  if (req.method !== 'POST') return ok({ ok: false, error: 'METODO' }, 405);
  const txt = await req.text(); if (txt.length > 1_800_000) return ok({ ok: false, error: 'La foto es demasiado grande' }, 413);
  let b: any; try { b = JSON.parse(txt); } catch { return ok({ ok: false, error: 'JSON' }, 400); }
  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
  const rol = await rolDe(db, String(b.token || ''));
  if (!rol) return ok({ ok: false, error: 'SESION' }, 401);
  if (b.a === 'leer') {
    const ahora = new Date().toISOString();
    const [li, pe, es, doc] = await Promise.all([leerLibro(db), db.from('perfiles').select('cedula,oculto,actualizado'), db.from('escoltas').select('id,cedula'), db.from('documentos').select('escoltaid,tipo,vence,estado')]);
    // Las fotos pesan: solo viajan los perfiles que cambiaron desde la última lectura.
    const desde = /^\d{4}-\d\d-\d\dT/.test(String(b.desde || '')) ? Date.parse(b.desde) : 0;
    const nuevos = (pe.data || []).filter((p: any) => Date.parse(p.actualizado) > desde - 5000).map((p: any) => p.cedula);
    const lleno = nuevos.length ? await db.from('perfiles').select('cedula,datos,apar').in('cedula', nuevos) : { data: [], error: null };
    if (lleno.error) return ok({ ok: false, error: lleno.error.message }, 500);
    const mapa: any = {}; for (const p of lleno.data || []) mapa[p.cedula] = p;
    const perfiles = (pe.data || []).map((p: any) => ({ ...p, ...(mapa[p.cedula] || {}) }));
    if (pe.error) return ok({ ok: false, error: pe.error.message }, 500);
    const ced: Record<string, string> = {}; for (const e of es.data || []) ced[e.id] = dig(e.cedula);
    const docs: any = {}; for (const d of doc.data || []) { const c = ced[d.escoltaid]; if (c && d.vence) (docs[c] ||= {})[d.tipo] = d.vence; }
    return ok({ ok: true, rol, ahora, libro: li, perfiles, docs });
  }
  if (rol !== 'A') return ok({ ok: false, error: 'Tu acceso es solo de consulta' }, 403);
  if (b.a === 'guardar') {
    const ce = dig(b.cedula); if (ce.length < 5 || ce.length > 12) return ok({ ok: false, error: 'Escribe la cédula antes de guardar' }, 400);
    // Se combina campo por campo (null borra): así no se pisa lo que el escolta llena desde la app de turnos.
    for (const k of ['datos', 'apar']) if (b[k] !== undefined && (!b[k] || typeof b[k] !== 'object' || Array.isArray(b[k]))) return ok({ ok: false, error: k }, 400);
    const { data, error } = await db.rpc('perfil_mezcla', { ced: ce, d: b.datos || {}, a: b.apar || {}, oc: typeof b.oculto === 'boolean' ? b.oculto : null });
    return error ? ok({ ok: false, error: error.message }, 500) : ok({ ok: true, actualizado: data });
  }
  if (b.a === 'semilla') {
    const { data } = await db.from('perfiles_config').select('k').eq('k', 'copia'); if (data?.length) return ok({ ok: true, ya: true });
    if (!Array.isArray(b.personas) || b.personas.length > 200) return ok({ ok: false, error: 'personas' }, 400);
    const { error } = await db.from('perfiles_config').insert({ k: 'copia', v: { personas: b.personas, generado: String(b.generado || '') } }); return error ? ok({ ok: false, error: error.message }, 500) : ok({ ok: true });
  }
  if (b.a === 'conectar') {
    const url = String(b.url || '').trim(); if (!ENLACE.test(url)) return ok({ ok: false, error: 'Ese enlace no es el que muestra la función verEnlace' }, 400);
    let d; try { d = await traer(url); } catch (e) { return ok({ ok: false, error: 'El libro no respondió: ' + String((e as Error).message || e).slice(0, 140) }, 502); }
    const t = new Date().toISOString(); const { error } = await db.from('perfiles_config').upsert([{ k: 'enlace', v: { url }, actualizado: t }, { k: 'copia', v: d, actualizado: t }]);
    return error ? ok({ ok: false, error: error.message }, 500) : ok({ ok: true, personas: d.personas.length });
  }
  return ok({ ok: false, error: 'ACCION' }, 400);
});
