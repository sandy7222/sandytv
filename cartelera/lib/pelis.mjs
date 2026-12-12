// Catálogo de películas de SandyTV: películas completas que canales de YouTube elegidos por el dueño suben a su canal.
// Acá solo hay funciones puras (sin internet); el que baja los datos es armar_pelis.mjs.
import { leerDatosVideo, duracionISO } from './programacion.mjs';

/** Géneros que se reconocen, con las palabras que los delatan (sin tildes y en minúscula). */
export const GENEROS = [
  ['accion', 'Acción', /\baccion\b|\baction\b/],
  ['suspenso', 'Suspenso y misterio', /\bsuspenso\b|\bsuspense\b|\bthriller\b|\bmisterio\b/],
  ['terror', 'Terror', /\bterror\b|\bhorror\b/],
  ['ciencia-ficcion', 'Ciencia ficción', /\bciencia ficcion\b|\bsci-?fi\b/],
  ['comedia', 'Comedia', /\bcomedia\b|\bcomedy\b/],
  ['drama', 'Drama', /\bdrama\b/],
  ['romance', 'Romance', /\bromance\b|\bromantic[ao]s?\b|\bromantic\b/],
  ['aventura', 'Aventura', /\baventuras?\b|\badventure\b/],
  ['crimen', 'Crimen y policial', /\bcrimen\b|\bpolicial\b|\bmafia\b|\bgangsters?\b/],
  ['familiar', 'Familiar y animación', /\bfamiliar\b|\binfantil\b|\banimacion\b|\banimada\b/],
  ['belica', 'Bélica', /\bbelica\b|\bguerra\b/],
  ['western', 'Western', /\bwestern\b|\bvaqueros\b/],
  ['fantasia', 'Fantasía', /\bfantasia\b|\bfantasy\b/],
  ['documental', 'Documental', /\bdocumental\b/],
  ['otras', 'Otras', null]
];

const sinTildes = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const EMOJI = /[\p{Extended_Pictographic}\u{FE0F}\u{200D}\u{20E3}]/gu;

/**
 * Géneros que aparecen en el título y en las líneas "Género:" / "Genre:" de la descripción, en el orden en que aparecen;
 * ['otras'] si ninguno. El resto de la descripción no cuenta: los canales nombran todos los géneros en su propaganda.
 */
export function generosDe(titulo, descripcion) {
  const lineasGenero = String(descripcion || '').split(/\r?\n/).filter(l => /^\W*(genre|g[eé]neros?)\s*:/i.test(l)).join(' ');
  const res = [];
  for (const texto of [titulo, lineasGenero]) {
    const t = sinTildes(texto);
    const hallados = [];
    for (const [id, , re] of GENEROS) {
      if (!re) continue;
      const m = new RegExp(re.source, 'g').exec(t);
      if (m) hallados.push([m.index, id]);
    }
    hallados.sort((a, b) => a[0] - b[0]);
    for (const [, id] of hallados) if (!res.includes(id)) res.push(id);
  }
  return res.length ? res.slice(0, 3) : ['otras'];
}

// Palabras de relleno que los canales ponen en el título y que no son el nombre de la película
const RELLENO = /\b(peliculas?|completas?|en|espanol|latino|castellano|hd|4k|full|movie|estreno|exclusiva|de|y|la|el|online|gratis|nueva|mejor(es)?|dobladas?|doblaje|subtitulada|tv|basada|hechos|reales)\b/g;
const normalizarParte = p => {
  let n = sinTildes(p);
  for (const [, , re] of GENEROS) if (re) n = n.replace(new RegExp(re.source, 'g'), ' ');
  return n.replace(RELLENO, ' ').replace(/[^a-z0-9ñ]+/g, ' ').trim();
};

/** Título limpio (sin "Película completa en español", géneros, el nombre del canal, emojis ni hashtags) y el año si lo dice. */
export function limpiarTitulo(original, canal = '') {
  const nCanal = canal ? normalizarParte(canal) : '';
  let t = String(original || '').replace(EMOJI, ' ').replace(/#\S+/g, ' ');
  let anio = null;
  const a = t.match(/\(?\b(19[2-9]\d|20[0-4]\d)\b\)?/);
  if (a) { anio = Number(a[1]); t = t.replace(a[0], ' '); }
  const partes = t.split(/\s*[|•–—]\s*|\s*\/\/\s*|\s+-\s+|:\s+|\s*\[\s*|\s*\]\s*/).map(s => s.replace(/\s+/g, ' ').trim()).filter(Boolean);
  const utiles = partes.filter((p, i) => {
    const n = normalizarParte(p);
    // "COMEDIA NAVIDEÑA" después del nombre: un agregado en mayúsculas que nombra un género
    if (i > 0 && p === p.toUpperCase() && partes[0] !== partes[0].toUpperCase() && generosDe(p, '')[0] !== 'otras') return false;
    return n.length > 0 && !(nCanal && (n === nCanal || n.includes(nCanal)));
  });
  const titulo = utiles.join(' - ').replace(/[\s,.;:\-()]+$/, '').replace(/^[\s,.;:\-()]+/, '').trim();
  return { titulo: titulo || String(original || '').trim(), anio };
}

const LINEA_BASURA = /https?:\/\/|www\.|➤|➭|suscrib|s[ií]g(ue|a)nos|siguenos|facebook|instagram|tiktok|twitter|telegram|whatsapp|©|derechos|copyright|^\s*(genre|g[eé]neros?|director|cast|reparto|t[ií]tulo original)\s*:|^\s*#|campanita/i;
// Párrafos que son propaganda del canal y no el resumen de la película
const PROPAGANDA = /bienvenid|disfruta de pel|descarga|aplicaci[oó]n|plataforma|canal gratuito|te gust|mira la pel|nuevas pel[ií]culas|versi[oó]n premium|tambi[eé]n puedes|otras pel[ií]culas/i;

function limpiarLineas(texto) {
  return String(texto || '').split(/\r?\n/)
    .map(l => l.replace(EMOJI, ' ').replace(/#\S+/g, ' ').replace(/\s+/g, ' ').trim())
    .filter(l => l && !LINEA_BASURA.test(l) && /[a-záéíóúñ]{3}/i.test(l))
    .join(' ').replace(/\s+/g, ' ').trim();
}

function cortar(s, max) {
  if (s.length <= max) return s;
  const corte = s.slice(0, max);
  const punto = corte.lastIndexOf('. ');
  if (punto > max * 0.4) return corte.slice(0, punto + 1);
  return corte.slice(0, corte.lastIndexOf(' ')).replace(/[\s,;:]+$/, '') + '…';
}

/**
 * El resumen de la película. Si la descripción dice "Sinopsis:", lo que sigue; si no, el primer párrafo que no sea
 * propaganda, enlaces, redes, hashtags ni el título suelto. Máximo ~300 letras. Si no hay, queda vacío (no se inventa).
 */
export function limpiarDescripcion(desc, max = 300) {
  const parrafos = String(desc || '').split(/\r?\n\s*\r?\n/);
  const conSinopsis = parrafos.findIndex(p => /sinopsis\s*:/i.test(p));
  if (conSinopsis >= 0) {
    const s = limpiarLineas(parrafos[conSinopsis].replace(/^[\s\S]*?sinopsis\s*:/i, ''));
    if (s) return cortar(s, max);
  }
  for (const p of parrafos) {
    const s = limpiarLineas(p);
    if (!s || PROPAGANDA.test(s)) continue;
    if (s.length < 60 && !/[.!?…]$/.test(s)) continue; // el título suelto, no un resumen
    return cortar(s, max);
  }
  return '';
}

function armarPeli({ dur, tituloOriginal, descripcion, fecha }) {
  const { titulo, anio } = limpiarTitulo(tituloOriginal); // el nombre del canal se saca después, en armarCatalogo
  return { ok: true, dur, titulo, anio, sinopsis: limpiarDescripcion(descripcion), generos: generosDe(tituloOriginal, descripcion), fecha };
}

/** Un item de videos.list (part=snippet,contentDetails,status) a los datos de la película; ok:false si no se puede ver incrustada. */
export function peliDesdeApi(it) {
  if (!it) return { ok: false };
  const dur = duracionISO(it.contentDetails?.duration);
  const vivo = (it.snippet?.liveBroadcastContent || 'none') !== 'none';
  if (!(it.status?.embeddable === true && it.status?.privacyStatus === 'public' && !vivo && dur > 0)) return { ok: false };
  return armarPeli({ dur, tituloOriginal: it.snippet?.title || '', descripcion: it.snippet?.description || '', fecha: Math.floor(Date.parse(it.snippet?.publishedAt) / 1000) || 0 });
}

function decodificar(s) { try { return JSON.parse('"' + s + '"'); } catch { return s; } }

/** Lo mismo leyendo la página del video (cuando no hay clave de la API). */
export function peliDesdePagina(html) {
  const base = leerDatosVideo(html);
  if (!base.ok) return { ok: false };
  const h = String(html);
  const desc = (h.match(/"shortDescription":"((?:[^"\\]|\\.)*)"/) || [])[1];
  const fecha = (h.match(/"(?:uploadDate|publishDate)":"([^"]+)"/) || [])[1];
  return armarPeli({ dur: base.dur, tituloOriginal: base.titulo || '', descripcion: desc ? decodificar(desc) : '', fecha: Math.floor(Date.parse(fecha) / 1000) || 0 });
}

/**
 * Lista final del catálogo: solo las que se pueden ver y duran entre minSeg y maxSeg, sin la misma película dos veces
 * (por título), de la más nueva a la más vieja. Cada una: { v: video, t: título, c: canal, d: duración, g: géneros, s: resumen, a: año, f: fecha }.
 */
export function armarCatalogo({ vistos, datos, minSeg = 3600, maxSeg = 4 * 3600 }) {
  const lista = vistos
    .map(x => ({ x, p: datos[x.id] }))
    .filter(({ p }) => p?.ok && p.dur >= minSeg && p.dur <= maxSeg)
    .sort((a, b) => (b.p.fecha || 0) - (a.p.fecha || 0));
  const titulos = new Set();
  const res = [];
  for (const { x, p } of lista) {
    const titulo = limpiarTitulo(p.titulo, x.canal).titulo;
    const clave = sinTildes(titulo).replace(/[^a-z0-9]+/g, ' ').trim();
    if (titulos.has(clave)) continue;
    titulos.add(clave);
    res.push({ v: x.id, t: titulo, c: x.canal, d: p.dur, g: p.generos || ['otras'], s: p.sinopsis || '', ...(p.anio ? { a: p.anio } : {}), ...(p.fecha ? { f: p.fecha } : {}) });
  }
  return res;
}

/**
 * Películas del banner de arriba (como en las plataformas): las más nuevas de cada canal, alternando canales
 * (primero una de cada uno, después la segunda...), hasta `max`. Se prefieren las que tienen resumen.
 * Cada una: { v: video, i: segundo donde arranca el adelanto mudo (cerca del 30 % de la película) }.
 */
export function elegirDestacadas(pelis, { porCanal = 2, max = 5 } = {}) {
  const canales = new Map(); // en orden de aparición: el canal con la película más nueva va primero
  for (const p of pelis) { if (!canales.has(p.c)) canales.set(p.c, []); canales.get(p.c).push(p); }
  const filas = [...canales.values()].map(ps => { const con = ps.filter(p => p.s); return (con.length ? con : ps).slice(0, porCanal); });
  const res = [];
  for (let vuelta = 0; vuelta < porCanal; vuelta++) {
    for (const fila of filas) {
      if (res.length >= max) return res;
      if (fila[vuelta]) res.push({ v: fila[vuelta].v, i: Math.floor(fila[vuelta].d * 0.3 / 10) * 10 });
    }
  }
  return res;
}
