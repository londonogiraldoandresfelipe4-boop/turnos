import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
// Puente entre los perfiles y el libro. Solo lo llama el Apps Script del libro, con la misma llave con que se lee.
const ok = (o: unknown, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
const dig = (s: unknown) => String(s ?? '').replace(/\D/g, '');
const hash = async (t: string) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)))].map((b) => b.toString(16).padStart(2, '0')).join('');
const T = (n: number) => (v: any) => { const s = String(v ?? '').replace(/[<>]/g, '').replace(/\s+/g, ' ').trim(); return s && s.length <= n ? s : null; };
const L = (...o: string[]) => (v: any) => o.includes(v) ? v : null;
const N = (a: number, b: number) => (v: any) => { const x = Number(v); return Number.isFinite(x) && x >= a && x <= b ? String(Math.round(x)) : null; };
const F = (a: number, b: number) => (v: any) => { const s = String(v || ''), y = +s.slice(0, 4); return /^\d{4}-\d\d-\d\d$/.test(s) && !isNaN(Date.parse(s)) && y >= a && y <= b ? s : null; };
const R: Record<string, (v: any) => any> = {
  sangre: L('O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-'), nacimiento: F(1940, new Date().getFullYear() - 18), estatura: N(140, 215), peso: N(40, 180), tallaCamisa: T(12), tallaPantalon: T(12), tallaBotas: T(12),
  eps: T(40), arl: T(40), emergNombre: T(60), emergTel: (v) => { const s = dig(v); return s.length >= 7 && s.length <= 12 ? s : null; }, licenciaCat: T(20), chalecoTalla: T(12), chalecoNivel: T(20),
  armaPorta: L('Sí', 'No'), armaTipo: L('Pistola', 'Revólver'), armaSerial: T(30), armaMarca: T(30), armaCalibre: T(20), armaCartuchos: N(0, 200), armaSalvo: T(30), armaVence: F(2020, 2050),
  motoPlaca: (v) => { const s = String(v || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); return /^[A-Z]{3}\d{2}[A-Z0-9]?$/.test(s) ? s : null; }, motoTipo: T(30), motoMarca: T(30), motoModelo: T(40), motoAnio: N(1980, new Date().getFullYear() + 1), motoCc: N(40, 2500), motoColor: T(30),
};
const foto = (a: any) => a?.foto || (a?.fotoEsc && a.fotoMal !== a.fotoEscT ? a.fotoEsc : '');
Deno.serve(async (req: Request) => {
  if (req.method !== 'POST') return ok({ ok: false, error: 'METODO' }, 405);
  const txt = await req.text(); if (txt.length > 200_000) return ok({ ok: false, error: 'GRANDE' }, 413);
  let b: any; try { b = JSON.parse(txt); } catch { return ok({ ok: false, error: 'JSON' }, 400); }
  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
  const en = await db.from('perfiles_config').select('v').eq('k', 'enlace').maybeSingle(); if (en.error) return ok({ ok: false, error: 'BASE' }, 500);
  let k = ''; try { k = new URL(en.data?.v?.url).searchParams.get('k') || ''; } catch { /* sin enlace */ }
  if (k.length < 40 || await hash(k) !== await hash(String(b.k || ''))) return ok({ ok: false, error: 'LLAVE' }, 401);
  if (b.a === 'leer') {
    const { data, error } = await db.from('perfiles').select('cedula,datos,apar,actualizado').eq('oculto', false).neq('cedula', '00001'); if (error) return ok({ ok: false, error: 'BASE' }, 500);
    return ok({ ok: true, personas: await Promise.all(data.map(async (p: any) => {
      const d = p.datos || {}, o: any = {}; for (const c in R) if (d[c] !== undefined && d[c] !== '') o[c] = String(d[c]);
      const ts = d.tatuajesTiene === 'Sí' ? (d.tatuajes || []).filter((t: any) => t.z) : [], f = foto(p.apar), fotos: any[] = [];
      if (f) fotos.push({ c: 'rostro', n: 'Foto del rostro', h: (await hash(f)).slice(0, 16) });
      for (const [i, t] of ts.entries()) if (t.f) fotos.push({ c: 'tat' + i, n: 'Foto de tatuaje · ' + t.z, h: (await hash(t.f)).slice(0, 16) });
      return { cedula: p.cedula, datos: o, tatuajes: d.tatuajesTiene === 'No' ? 'No tiene' : ts.map((t: any) => t.z + (t.t ? ': ' + t.t : '')).join('; ') || (d.tatuajesTiene === 'Sí' ? 'Sí tiene' : ''), fotos, act: d._esc && d._esc > p.actualizado ? d._esc : p.actualizado };
    })) });
  }
  const ced = dig(b.cedula); if (ced.length < 6) return ok({ ok: false, error: 'CEDULA' }, 400);
  const pe = await db.from('perfiles').select('datos,apar').eq('cedula', ced).maybeSingle(); if (pe.error) return ok({ ok: false, error: 'BASE' }, 500);
  if (b.a === 'foto') {
    const ts = (pe.data?.datos?.tatuajes || []).filter((t: any) => t.z), f = b.c === 'rostro' ? foto(pe.data?.apar) : ts[+String(b.c).slice(3)]?.f;
    return f ? ok({ ok: true, h: (await hash(f)).slice(0, 16), f: String(f).split(',')[1] }) : ok({ ok: false, error: 'SIN FOTO' }, 404);
  }
  if (b.a === 'guardar') {
    const nd: any = {}, mal: string[] = []; for (const [c, v] of Object.entries(b.datos || {})) { if (!(c in R)) continue; const x = R[c](v); if (x === null) mal.push(c); else nd[c] = x; }
    if (nd.motoPlaca) nd.motoTiene = 'Sí';
    if (Object.keys(nd).length) { const { error } = await db.rpc('perfil_mezcla', { ced, d: nd, a: {} }); if (error) return ok({ ok: false, error: 'BASE' }, 500); }
    return ok({ ok: true, mal });
  }
  return ok({ ok: false, error: 'ACCION' }, 400);
});
