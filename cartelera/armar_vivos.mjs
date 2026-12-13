// Arma salida_vivos/vivos.json: para cada canal de web/youtube.json, los videos que está transmitiendo en vivo ahora.
// La página los pide directo; si un canal no tiene ninguno anotado, la página usa "el vivo del canal" como antes.
// Uso: node armar_vivos.mjs [--salida salida_vivos]
// Con la clave YOUTUBE_API_KEY usa la API oficial (gasta poco: 1 unidad por canal, y 100 solo si hay que buscar);
// sin clave lee la pestaña "En directo" de cada canal (anda en la PC; a los servidores de GitHub YouTube suele bloquearlos).
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { vivosDesdeApi, vivosDesdePagina, candidatos } from './lib/vivos.mjs';

const aca = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const i = args.indexOf('--salida');
const salida = path.resolve(aca, i >= 0 ? args[i + 1] : 'salida_vivos');
const { canales = [] } = JSON.parse(await readFile(path.resolve(aca, '../web/youtube.json'), 'utf8'));
const CLAVE = process.env.YOUTUBE_API_KEY || '';
const PUBLICADO = 'https://sandy7222.github.io/sandytv/vivos.json';
const MAX_BUSQUEDAS = 6; // búsquedas caras (100 unidades): solo para los canales que no se resolvieron de la otra forma

async function api(recurso, params) {
  const u = new URL('https://www.googleapis.com/youtube/v3/' + recurso);
  for (const [k, v] of Object.entries({ ...params, key: CLAVE })) u.searchParams.set(k, v);
  const r = await fetch(u, { signal: AbortSignal.timeout(25000) });
  if (!r.ok) throw new Error('API ' + r.status + ' ' + (await r.text()).slice(0, 160).replace(/\s+/g, ' '));
  return r.json();
}
const detalles = async ids => ids.length
  ? vivosDesdeApi((await api('videos', { part: 'snippet,status,liveStreamingDetails', id: ids.join(','), maxResults: 50 })).items)
  : [];

async function conApi() {
  const res = {};
  // Lo publicado la vez anterior: si ese video sigue en vivo, no hace falta buscarlo
  let previo = {};
  try { const r = await fetch(PUBLICADO, { signal: AbortSignal.timeout(20000) }); if (r.ok) previo = (await r.json()).canales || {}; } catch { /* primera vez */ }
  // Los vivos que están en marcha aparecen entre lo último que subió el canal
  const ch = await api('channels', { part: 'contentDetails', id: canales.map(c => c.canal).join(','), maxResults: 50 });
  const subidas = Object.fromEntries((ch.items || []).map(c => [c.id, c.contentDetails?.relatedPlaylists?.uploads]));
  for (const c of canales) {
    try {
      const lista = subidas[c.canal];
      const ultimos = lista ? ((await api('playlistItems', { part: 'contentDetails', playlistId: lista, maxResults: 50 })).items || []).map(x => x.contentDetails.videoId) : [];
      res[c.canal] = await detalles(candidatos(c, previo[c.canal], ultimos));
    } catch (e) { console.log(c.nombre + ': ' + e.message); res[c.canal] = []; }
  }
  // Vivos que arrancaron hace mucho y ya quedaron lejos en la lista: búsqueda (cara), con tope
  let busquedas = 0;
  for (const c of canales) {
    if (res[c.canal].length || busquedas >= MAX_BUSQUEDAS) continue;
    busquedas++;
    try {
      const s = await api('search', { part: 'id', channelId: c.canal, eventType: 'live', type: 'video', maxResults: 5 });
      res[c.canal] = await detalles((s.items || []).map(x => x.id.videoId));
    } catch (e) { console.log(c.nombre + ' (búsqueda): ' + e.message); }
  }
  return res;
}

async function sinApi() {
  const res = {};
  for (const c of canales) {
    try {
      const r = await fetch('https://www.youtube.com/channel/' + c.canal + '/streams', {
        signal: AbortSignal.timeout(25000),
        headers: { 'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130 Safari/537.36', 'accept-language': 'es-AR,es;q=0.9', cookie: 'CONSENT=YES+1; SOCS=CAI' }
      });
      res[c.canal] = r.ok ? vivosDesdePagina(await r.text()) : [];
    } catch (e) { console.log(c.nombre + ': ' + e.message); res[c.canal] = []; }
  }
  return res;
}

const vivos = CLAVE ? await conApi() : await sinApi();
for (const c of canales) console.log((c.nombre + ':').padEnd(22) + (vivos[c.canal].join(' ') || 'sin vivo encontrado (queda la forma de siempre)'));
await mkdir(salida, { recursive: true });
await writeFile(path.join(salida, 'vivos.json'), JSON.stringify({ formato: 'sandytv-vivos-1', generado: new Date().toISOString(), canales: vivos }));
