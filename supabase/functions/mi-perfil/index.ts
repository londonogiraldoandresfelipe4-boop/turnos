import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
// Perfil del escolta: cada uno ve qué le falta y llena SOLO lo suyo desde la app de turnos.
// La sesión la valida la propia app de turnos (Apps Script comprueba la firma); de ahí sale quién es. Nunca se acepta el id que diga el celular.
const API = 'https://script.google.com/macros/s/AKfycbxmlPXgjAPgXW67BgJ6Fz9Y0nlDVhthJEM99HTWGMRTrZx8jAW9IuN2XNGxDN86czE8/exec';
const H = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Content-Type': 'application/json', 'Cache-Control': 'no-store' };
const ok = (o: unknown, s = 200) => new Response(JSON.stringify(o), { status: s, headers: H });
const dig = (s: unknown) => String(s ?? '').replace(/\D/g, '');
const vistas = new Map<string, { id: string; t: number }>();
const hash = async (t: string) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)))].map((b) => b.toString(16).padStart(2, '0')).join('');

// Forma exacta «cuerpo.firma»: con más partes, lo firmado y lo leído podrían no ser lo mismo.
function cuerpo(token: string): any {
  try {
    const z = token.split('.')[0].replace(/-/g, '+').replace(/_/g, '/').replace(/=+$/, ''), bin = atob(z + '='.repeat((4 - z.length % 4) % 4));
    const o = JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, (k) => k.charCodeAt(0)))); return o && typeof o === 'object' ? o : null;
  } catch { return null; }
}
async function quien(token: string): Promise<string> {
  if (!token || token.length > 4000 || token.split('.').length !== 2) return '';
  const h = await hash(token), v = vistas.get(h); if (v && v.t > Date.now()) return v.id;
  const o = cuerpo(token); if (!o) { console.log('mi-perfil: formato de sesión no reconocido'); return ''; }
  if (o.r !== 'E' || !o.i) return '';
  try {
    const r = await fetch(API, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action: 'verMiAutorizacion', token, payload: { cl: Date.now(), app: 'web' } }), signal: AbortSignal.timeout(20000) }).then((x) => x.json());
    if (!r || r.ok !== true) return '';
  } catch { return ''; }
  if (vistas.size > 300) vistas.clear(); vistas.set(h, { id: String(o.i), t: Date.now() + 600000 }); return String(o.i);
}
const T = (n: number) => (v: any) => { const s = String(v ?? '').replace(/[<>]/g, '').replace(/\s+/g, ' ').trim(); return s && s.length <= n ? s : null; };
const L = (...o: string[]) => (v: any) => o.includes(v) ? v : null;
const N = (a: number, b: number) => (v: any) => { const x = Number(v); return Number.isFinite(x) && x >= a && x <= b ? String(Math.round(x)) : null; };
const F = (a: number, b: number) => (v: any) => { const s = String(v || ''); const y = +s.slice(0, 4); return /^\d{4}-\d\d-\d\d$/.test(s) && !isNaN(Date.parse(s)) && y >= a && y <= b ? s : null; };
const ZONAS = ['Brazo completo derecho', 'Brazo completo izquierdo', 'Antebrazo derecho', 'Antebrazo izquierdo', 'Brazo derecho', 'Brazo izquierdo', 'Mano derecha', 'Mano izquierda', 'Cuello', 'Rostro o cabeza', 'Pecho', 'Abdomen', 'Espalda', 'Pierna derecha', 'Pierna izquierda'];
const PELOS = ['calvo', 'rapado', 'militar', 'corto', 'bajo', 'degradado', 'cesar', 'puntas', 'lado', 'copete', 'atras', 'rizado', 'rizos', 'afro', 'mohicano', 'trenzas', 'medio', 'largo', 'mono', 'cola'];
const R: Record<string, (v: any) => any> = {
  sangre: L('O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-'), nacimiento: F(1940, new Date().getFullYear() - 18), estatura: (v) => N(140, 215)(Number(v) > 1 && Number(v) < 2.5 ? Number(v) * 100 : v), peso: N(40, 180), tallaCamisa: T(12), tallaPantalon: T(12), tallaBotas: T(12),
  tatuajesTiene: L('Sí', 'No'), tatuajes: (v) => Array.isArray(v) ? v.slice(0, 8).map((x: any) => ({ z: ZONAS.includes(x?.z) ? x.z : '', t: T(120)(x?.t) || '', ...(typeof x?.f === 'string' && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]{1000,260000}$/.test(x.f) ? { f: x.f } : {}) })).filter((x: any) => x.z) : null,
  motoTiene: L('Sí', 'No'), motoPlaca: (v) => { const s = String(v || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); return /^[A-Z]{3}\d{2}[A-Z0-9]?$/.test(s) ? s : null; }, motoTipo: L('Urbana', 'Deportiva', 'Doble propósito', 'Todo terreno', 'Scooter', 'Semiautomática', 'Crucero', 'Eléctrica', 'Otra'), motoMarca: T(30), motoModelo: T(40), motoAnio: N(1980, new Date().getFullYear() + 1), motoCc: N(40, 2500), motoColor: T(30), licenciaCat: T(12),
  chalecoTalla: T(12), chalecoNivel: T(20), armaPorta: L('Sí', 'No'), armaTipo: L('Pistola', 'Revólver'), armaMarca: T(30), armaCalibre: T(20), armaSerial: T(30), armaCartuchos: N(0, 200), armaSalvo: T(30), armaVence: F(2020, 2050),
  emergNombre: T(60), emergTel: (v) => { const s = dig(v); return s.length >= 7 && s.length <= 12 ? s : null; }, eps: T(40), arl: T(40),
};
Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: H });
  if (req.method !== 'POST') return ok({ ok: false, error: 'METODO' }, 405);
  const txt = await req.text(); if (txt.length > 1_600_000) return ok({ ok: false, error: 'La foto es demasiado grande' }, 413);
  let b: any; try { b = JSON.parse(txt); } catch { return ok({ ok: false, error: 'JSON' }, 400); }
  const id = await quien(String(b.token || '')); if (!id) return ok({ ok: false, error: 'SESION' }, 401);
  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
  const [es, li] = await Promise.all([db.from('escoltas').select('id,cedula').eq('id', id).maybeSingle(), db.from('perfiles_config').select('v').eq('k', 'copia').maybeSingle()]);
  if (es.error || li.error) return ok({ ok: false, error: 'La base no respondió' }, 500);
  const ced = dig(es.data?.cedula);
  // Solo la plantilla fija que está en el libro; a los refuerzos no se les pide nada.
  if (ced.length < 5 || !(li.data?.v?.personas || []).some((p: any) => dig(p.cedula) === ced)) return ok({ ok: true, aplica: false });
  const pe = await db.from('perfiles').select('datos,apar').eq('cedula', ced).maybeSingle(); if (pe.error) return ok({ ok: false, error: 'La base no respondió' }, 500);
  const d = pe.data?.datos || {}, a = pe.data?.apar || {};
  if (b.a === 'leer') {
    const tiene: any = {}; for (const k in R) if (d[k] !== undefined && d[k] !== '') tiene[k] = k === 'tatuajes' ? (d[k] || []).map((x: any) => ({ z: x.z, t: x.t, cf: !!x.f })) : d[k];
    return ok({ ok: true, aplica: true, tiene, foto: !!(a.foto || (a.fotoEsc && a.fotoMal !== a.fotoEscT)), fotoMal: !a.foto && !!a.fotoMal && a.fotoMal === a.fotoEscT, peinado: a.peinado || '', autorizo: d._aut?.v || '' });
  }
  if (b.a === 'guardar') {
    if (!d._aut && !(b.aut && typeof b.aut.texto === 'string' && b.aut.texto.length > 200 && b.aut.texto.length < 5000 && T(20)(b.aut.v))) return ok({ ok: false, error: 'Falta tu autorización de datos' }, 400);
    const ahora = new Date().toISOString(), nd: any = {}, na: any = {}, mal: string[] = [];
    if (b.aut?.texto) nd._aut = { v: T(20)(b.aut.v), h: await hash(b.aut.texto), t: ahora };
    for (const [k, v] of Object.entries(b.datos || {})) {
      if (!(k in R) || v === '' || v === null) continue; const x = R[k](v); if (x === null) { mal.push(k); continue; }
      if (/^arma[A-Z]/.test(k) && k !== 'armaPorta' && d[k]) continue;   // lo del arma que ya registró el coordinador no se cambia desde el celular
      if (k === 'tatuajes' && Array.isArray(d.tatuajes)) { nd[k] = x.map((y: any) => { const v = d.tatuajes.find((q: any) => q.z === y.z) || {}; return y.f ? y : { ...v, ...y }; }); continue; }   // sin foto nueva se conserva la que había, con su ajuste
      nd[k] = x;
    }
    if (mal.length) return ok({ ok: false, error: 'REVISA', campos: mal }, 400);
    if (b.peinado && PELOS.includes(b.peinado)) na.peinado = b.peinado;
    if (b.foto) { if (!/^data:image\/jpeg;base64,[A-Za-z0-9+/=]{2000,600000}$/.test(b.foto)) return ok({ ok: false, error: 'La foto no se pudo leer' }, 400); na.fotoEsc = b.foto; na.fotoEscT = ahora; }
    nd._esc = ahora;
    const { error } = await db.rpc('perfil_mezcla', { ced, d: nd, a: na }); return error ? ok({ ok: false, error: 'No se pudo guardar' }, 500) : ok({ ok: true });
  }
  return ok({ ok: false, error: 'ACCION' }, 400);
});
