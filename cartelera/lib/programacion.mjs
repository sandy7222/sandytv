// Grilla de un canal propio hecho con videos de YouTube de los creadores que sigue el dueño.
// Todo en segundos (hora UNIX). Un programa: { v: idDelVideo, t: título, c: creador, i: inicio, d: duración, f: fecha de publicación (si se sabe) }.

/** Ids de los videos de la lista "subidas" de un canal (YouTube.com/playlist?list=UULF…), del más nuevo al más viejo. */
export function parsearSubidas(html, max = 15) {
  const ids = [];
  for (const m of String(html).matchAll(/"contentId":"([\w-]{11})"/g)) {
    if (!ids.includes(m[1])) ids.push(m[1]);
    if (ids.length >= max) break;
  }
  return ids;
}

function decodificar(s) { try { return JSON.parse('"' + s + '"'); } catch { return s; } }

/** De la página de un video de YouTube: cuánto dura, su título y si se puede reproducir incrustado (no vivos, no próximos). */
export function leerDatosVideo(html) {
  const h = String(html);
  const seg = (h.match(/"lengthSeconds":"(\d+)"/) || [])[1];
  const estado = (h.match(/"playabilityStatus":\{"status":"([A-Z_]+)"/) || [])[1];
  const emb = (h.match(/"playableInEmbed":(true|false)/) || [])[1];
  const vivo = /"isLive":true/.test(h) || /"isUpcoming":true/.test(h);
  const dur = seg ? Number(seg) : 0;
  const ok = estado === 'OK' && emb === 'true' && !vivo && dur > 0;
  if (!ok) return { ok: false };
  const t = (h.match(/"videoDetails":\{[^}]*?"title":"((?:[^"\\]|\\.)*)"/) || [])[1];
  return t ? { ok: true, dur, titulo: decodificar(t) } : { ok: true, dur };
}

// Elige el próximo video: primero los que nunca salieron (el más nuevo antes) y después los que hace más que no salen;
// si se puede, de un creador distinto al del programa anterior.
function elegir(candidatos, historial, creadorAnterior) {
  const orden = [...candidatos].sort((a, b) => {
    const ha = historial[a.id] ?? -Infinity, hb = historial[b.id] ?? -Infinity;
    if (ha !== hb) return ha - hb;
    return (b.publicado || 0) - (a.publicado || 0);
  });
  return orden.find(c => c.creador !== creadorAnterior) || orden[0];
}

/**
 * Renueva la grilla: lo que ya está en marcha o por venir queda igual; se sacan los programas terminados
 * y se agregan programas al final hasta cubrir `horas` desde `ahora`.
 */
export function construirGrilla({ anterior = [], candidatos = [], ahora, horas = 48, historial = {}, auspicios = [] }) {
  const hist = { ...historial };
  const programas = anterior.filter(p => p.i + p.d > ahora).map(p => ({ ...p }));
  for (const p of programas) hist[p.v] = Math.max(hist[p.v] ?? -Infinity, p.i);
  const fin = ahora + horas * 3600;
  let t = programas.length ? programas[programas.length - 1].i + programas[programas.length - 1].d : ahora;
  let creadorAnterior = programas.length ? programas.filter(p => !p.a).slice(-1)[0]?.c ?? null : null;
  // Videos seguidos desde el último espacio auspiciado (para seguir la cuenta cuando se renueva la grilla)
  let desdeSpot = 0, nSpot = 0;
  for (let k = programas.length - 1; k >= 0 && !programas[k].a; k--) desdeSpot++;
  nSpot = programas.filter(p => p.a).length;
  while (t < fin && candidatos.length) {
    const sp = auspicios.length && programas.length && !programas[programas.length - 1].a ? auspicios[nSpot % auspicios.length] : null;
    if (sp && desdeSpot >= (sp.cada || 3)) {
      programas.push({ v: 'spot:' + sp.id, t: 'Espacio auspiciado: ' + sp.nombre, c: 'Publicidad', i: t, d: sp.dur, a: sp.archivo });
      t += sp.dur; desdeSpot = 0; nSpot++; continue;
    }
    desdeSpot++;
    const c = elegir(candidatos, hist, creadorAnterior);
    programas.push({ v: c.id, t: c.titulo, c: c.creador, i: t, d: c.dur, ...(c.fechaReal && c.publicado ? { f: c.publicado } : {}) }); // f: fecha de publicación, solo si YouTube la informó
    hist[c.id] = t; t += c.dur; creadorAnterior = c.creador;
  }
  return { programas, historial: hist };
}

/** Qué programa corresponde a un instante: { programa, desde } (desde = segundos que ya van del video) o null. */
export function programaEn(programas, instante) {
  for (const p of programas) if (instante >= p.i && instante < p.i + p.d) return { programa: p, desde: Math.floor(instante - p.i) };
  return null;
}

/** Duración ISO 8601 de la API de YouTube (PT1H2M3S) a segundos; 0 si no se entiende. */
export function duracionISO(s) {
  const m = String(s || '').match(/^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/);
  return m ? (Number(m[1] || 0) * 3600 + Number(m[2] || 0) * 60 + Number(m[3] || 0)) : 0;
}

/** Un item de videos.list (part=snippet,contentDetails,status) al mismo formato que leerDatosVideo. */
export function datosDesdeApi(it) {
  if (!it) return { ok: false };
  const dur = duracionISO(it.contentDetails?.duration);
  const vivo = (it.snippet?.liveBroadcastContent || 'none') !== 'none';
  const ok = it.status?.embeddable === true && it.status?.privacyStatus === 'public' && !vivo && dur > 0;
  return ok ? { ok: true, dur, titulo: it.snippet?.title || undefined } : { ok: false };
}

/**
 * Portada del canal (web/p/pesca/): los videos de cada influencer y los estrenos de la semana para el banner.
 * candidatos: [{ id, creador, publicado, fechaReal, titulo, dur }]. La fecha solo se publica si es la real.
 * Estrenos: lo más nuevo de cada influencer subido en los últimos `diasEstreno` días (si nadie subió nada, lo más nuevo
 * de cada uno), hasta `maxEstrenos`; `i` = segundo donde empieza el adelanto mudo (30 % del video).
 */
export function armarPortada(candidatos, { ahora, porCreador = 15, maxEstrenos = 5, diasEstreno = 7 } = {}) {
  const porCreador_ = new Map();
  for (const x of [...candidatos].sort((a, b) => b.publicado - a.publicado)) {
    if (!porCreador_.has(x.creador)) porCreador_.set(x.creador, []);
    const l = porCreador_.get(x.creador);
    if (l.length < porCreador && !l.some(y => y.id === x.id)) l.push(x);
  }
  const creadores = [...porCreador_.entries()].map(([n, l]) => ({
    n, videos: l.map(x => ({ v: x.id, t: x.titulo, d: x.dur, ...(x.fechaReal ? { f: x.publicado } : {}), ...(x.r ? { r: x.r, img: x.img } : {}) }))
  }));
  const primeros = [...porCreador_.values()].map(l => l[0]);
  const semana = primeros.filter(x => x.fechaReal && ahora - x.publicado <= diasEstreno * 86400);
  const estrenos = (semana.length ? semana : primeros).slice(0, maxEstrenos)
    .map(x => ({ v: x.id, i: Math.floor(x.dur * 0.3 / 10) * 10 }));
  return { creadores, estrenos };
}

/**
 * Programa fijo de todos los días (los de Rumble, que se anotan a mano): entra en el corte entre programas más cercano
 * a `hora` (de Argentina) y corre lo que sigue. No toca lo que está pasando; si ya está cerca de esa hora no se repite,
 * y las ediciones anteriores que todavía no empezaron se sacan.
 * fijo: { id, r, img, creador, titulo, dur, publicado }
 */
export function ponerFijo({ programas, fijo, ahora, hora = 21 }) {
  if (!fijo || !programas.length) return programas;
  const lista = [];
  for (const p of programas) {
    if (p.r && p.v !== fijo.id && p.i > ahora) continue;
    const antes = lista[lista.length - 1];
    lista.push(antes ? { ...p, i: antes.i + antes.d } : { ...p });
  }
  if (!lista.length) return lista;
  const enUtc = ((hora + 3) % 24) * 3600; // Argentina: UTC-3
  const DIA = 86400, TOLERANCIA = 6 * 3600;
  for (let s = Math.ceil((ahora - enUtc) / DIA) * DIA + enUtc; ; s += DIA) {
    const ultimo = lista[lista.length - 1], fin = ultimo.i + ultimo.d;
    if (s > fin) return lista;
    if (lista.some(p => p.v === fijo.id && Math.abs(p.i - s) < TOLERANCIA)) continue;
    let k = lista.length, corte = fin;
    lista.forEach((p, n) => { if (p.i > ahora && Math.abs(p.i - s) < Math.abs(corte - s)) { k = n; corte = p.i; } });
    lista.splice(k, 0, { v: fijo.id, t: fijo.titulo, c: fijo.creador, i: corte, d: fijo.dur, ...(fijo.publicado ? { f: fijo.publicado } : {}), r: fijo.r, img: fijo.img });
    for (let n = k + 1; n < lista.length; n++) lista[n] = { ...lista[n], i: lista[n].i + fijo.dur };
  }
}
