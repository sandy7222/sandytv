// Arma salida_pelis/pelis.json: el catálogo de películas de la página /p/pelis/, con las películas completas que suben
// los canales de YouTube de pelis.json. Uso: node armar_pelis.mjs [--config pelis.json] [--salida salida_pelis] [--max N]
// Con la clave de la API oficial de YouTube (secreto YOUTUBE_API_KEY) lee todo; sin clave lee las páginas públicas
// (sirve para probar en la PC: YouTube les bloquea las páginas a los servidores de GitHub).
// Protección: si sale vacío o con menos de la mitad de películas que lo publicado, se vuelve a publicar lo anterior.
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parsearSubidas } from './lib/programacion.mjs';
import { peliDesdeApi, peliDesdePagina, armarCatalogo, elegirDestacadas, GENEROS } from './lib/pelis.mjs';
import { conLimite } from './lib/pool.mjs';

const aca = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const opcion = (n, defecto) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : defecto; };
const config = JSON.parse(await readFile(path.resolve(aca, opcion('--config', 'pelis.json')), 'utf8'));
const salida = path.resolve(aca, opcion('--salida', 'salida_pelis'));
const CLAVE = process.env.YOUTUBE_API_KEY || '';
const max = Number(opcion('--max', CLAVE ? config.videosPorCanal ?? 600 : 40));
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Safari/537.36';

async function bajarTexto(url, ms = 25000) {
  const r = await fetch(url, { redirect: 'follow', signal: AbortSignal.timeout(ms), headers: { 'user-agent': UA, 'accept-language': 'es-AR,es;q=0.9', cookie: 'CONSENT=YES+1; SOCS=CAI' } });
  if (!r.ok) throw new Error('respuesta ' + r.status);
  return r.text();
}
async function api(recurso, params) {
  const u = new URL('https://www.googleapis.com/youtube/v3/' + recurso);
  for (const [k, v] of Object.entries({ ...params, key: CLAVE })) u.searchParams.set(k, v);
  const r = await fetch(u, { signal: AbortSignal.timeout(25000) });
  if (!r.ok) throw new Error('API ' + r.status + ' ' + (await r.text()).slice(0, 160).replace(/\s+/g, ' '));
  return r.json();
}

let previo = null;
try { const r = await fetch(config.urlPublicada, { signal: AbortSignal.timeout(30000) }); if (r.ok) previo = await r.json(); } catch { /* primera vez */ }

async function escribir(catalogo) {
  await mkdir(salida, { recursive: true });
  await writeFile(path.join(salida, 'pelis.json'), JSON.stringify(catalogo));
}
async function quedarseConLoAnterior(motivo) {
  console.error(motivo);
  if (previo?.pelis?.length) { await escribir(previo); console.error(`Se vuelve a publicar el catálogo anterior (${previo.pelis.length} películas).`); }
  else process.exitCode = 2;
}

console.log(`${CLAVE ? 'Usando la API oficial de YouTube' : 'Sin clave: leyendo las páginas de YouTube'}; hasta ${max} videos por canal.`);
// De cada canal, los videos de su lista de subidas largas (UULF…: sin shorts ni vivos), del más nuevo al más viejo
const subidas = await conLimite(config.canales, 4, async c => {
  const lista = `UULF${c.canal.slice(2)}`;
  try {
    if (CLAVE) {
      const ids = []; let pagina = '';
      do {
        const j = await api('playlistItems', { part: 'contentDetails', playlistId: lista, maxResults: String(Math.min(50, max - ids.length)), ...(pagina ? { pageToken: pagina } : {}) });
        ids.push(...(j.items || []).map(x => x.contentDetails.videoId)); pagina = j.nextPageToken || '';
      } while (pagina && ids.length < max);
      return { c, ids };
    }
    return { c, ids: parsearSubidas(await bajarTexto(`https://www.youtube.com/playlist?list=${lista}`), max) };
  } catch (e) { console.error(`  ✗ ${c.nombre}: ${e.message}`); return { c, ids: [] }; }
});
const vistos = [];
for (const { c, ids } of subidas) {
  console.log(`  ${c.nombre}: ${ids.length} videos`);
  for (const id of ids) if (!vistos.some(v => v.id === id)) vistos.push({ id, canal: c.nombre });
}

const datos = {};
if (CLAVE) {
  const lotes = []; for (let i = 0; i < vistos.length; i += 50) lotes.push(vistos.slice(i, i + 50).map(v => v.id));
  await conLimite(lotes, 3, async lote => {
    try {
      const j = await api('videos', { part: 'snippet,contentDetails,status', id: lote.join(','), maxResults: '50' });
      const hallados = new Map((j.items || []).map(it => [it.id, it]));
      for (const id of lote) datos[id] = peliDesdeApi(hallados.get(id));
    } catch (e) { console.error('  ✗ videos (API): ' + e.message); }
  });
} else {
  await conLimite(vistos, 6, async v => {
    try { datos[v.id] = peliDesdePagina(await bajarTexto(`https://www.youtube.com/watch?v=${v.id}`)); } catch (e) { console.error(`  ✗ ${v.id}: ${e.message}`); }
  });
}

const pelis = armarCatalogo({ vistos, datos, minSeg: (config.minMinutos ?? 60) * 60, maxSeg: (config.maxMinutos ?? 240) * 60 });
console.log(`Películas: ${pelis.length} (de ${vistos.length} videos revisados)`);
if (!pelis.length) { await quedarseConLoAnterior('No quedó ninguna película.'); process.exit(); }
if (CLAVE && previo?.pelis?.length && pelis.length < previo.pelis.length / 2) {
  await quedarseConLoAnterior(`Salieron ${pelis.length} películas y antes había ${previo.pelis.length}: parece un error de YouTube.`); process.exit();
}

const cuenta = (lista, clave) => lista.reduce((m, x) => { for (const k of [].concat(clave(x))) m[k] = (m[k] || 0) + 1; return m; }, {});
const porGenero = cuenta(pelis, p => p.g), porCanal = cuenta(pelis, p => p.c);
await escribir({
  formato: 'sandytv-pelis-1',
  generado: new Date().toISOString(),
  comerciales: config.comerciales || [],
  generos: GENEROS.filter(([id]) => porGenero[id]).map(([id, nombre]) => ({ id, nombre, n: porGenero[id] })),
  canales: config.canales.filter(c => porCanal[c.nombre]).map(c => ({ nombre: c.nombre, n: porCanal[c.nombre] })),
  destacadas: elegirDestacadas(pelis),
  pelis
});
console.log('Por canal: ' + Object.entries(porCanal).map(([k, n]) => `${k} ${n}`).join(', '));
