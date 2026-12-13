// Vivos de YouTube: qué video transmite ahora cada canal, y cómo lo elige la página.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { vivosDesdeApi, vivosDesdePagina, candidatos } from '../lib/vivos.mjs';

const item = (id, { vivo = 'live', emb = true, vistas = '10' } = {}) => ({
  id, snippet: { liveBroadcastContent: vivo }, status: { embeddable: emb }, liveStreamingDetails: { concurrentViewers: vistas }
});

test('vivosDesdeApi: solo los vivos que se pueden ver fuera de YouTube, el más visto primero', () => {
  const items = [
    item('AAAAAAAAAAA', { vistas: '50' }),
    item('BBBBBBBBBBB', { vivo: 'none' }),
    item('CCCCCCCCCCC', { vivo: 'upcoming' }),
    item('DDDDDDDDDDD', { emb: false, vistas: '900' }),
    item('EEEEEEEEEEE', { vistas: '700' }),
    item('AAAAAAAAAAA', { vistas: '50' })
  ];
  assert.deepEqual(vivosDesdeApi(items), ['EEEEEEEEEEE', 'AAAAAAAAAAA']);
  assert.deepEqual(vivosDesdeApi([]), []);
  assert.deepEqual(vivosDesdeApi(undefined), []);
});

test('vivosDesdePagina: los videos marcados EN VIVO de la pestaña "En directo" del canal', () => {
  const html = '..."videoRenderer":{"videoId":"AAAAAAAAAAA","thumbnailOverlays":[{"style":"LIVE"}]}'
    + '..."videoRenderer":{"videoId":"BBBBBBBBBBB","lengthText":"1:02:03"}'
    + '..."videoRenderer":{"videoId":"CCCCCCCCCCC","badges":"BADGE_STYLE_TYPE_LIVE_NOW"}'
    + '..."lockupViewModel":{"contentId":"DDDDDDDDDDD","badgeStyle":"THUMBNAIL_OVERLAY_BADGE_STYLE_LIVE"}';
  assert.deepEqual(vivosDesdePagina(html), ['AAAAAAAAAAA', 'CCCCCCCCCCC', 'DDDDDDDDDDD']);
  assert.deepEqual(vivosDesdePagina('nada'), []);
});

const html = readFileSync(new URL('../../web/p/index.html', import.meta.url), 'utf8');
const codigoElegir = html.match(/function elegirVivo[\s\S]*?\n  }/)?.[0];

test('la página pide el video del vivo directo y saltea los que fallaron', () => {
  assert.ok(codigoElegir, 'falta elegirVivo en la página');
  const elegir = (vivos, malos) => runInNewContext(codigoElegir + '\nelegirVivo(ch, malos)', { ch: { yt: 'UCx', vivos }, malos });
  assert.equal(elegir(['AAAAAAAAAAA', 'BBBBBBBBBBB'], {}), 'AAAAAAAAAAA');
  assert.equal(elegir(['AAAAAAAAAAA', 'BBBBBBBBBBB'], { AAAAAAAAAAA: true }), 'BBBBBBBBBBB');
  assert.equal(elegir(['AAAAAAAAAAA'], { AAAAAAAAAAA: true }), null); // ninguno: queda la forma de siempre (vivo del canal)
  assert.equal(elegir(undefined, {}), null);
});

test('la página lee vivos.json y conserva el candado del reproductor', () => {
  assert.match(html, /'vivos\.json'/);
  assert.match(html, /ESPERA_ZAPPING = 2000/);
  assert.match(html, /embed\/live_stream\?channel=/); // respaldo si no hay video
  assert.match(html, /ytOrden\('loadVideoById'/);
});

test('el workflow arma vivos.json y lo publica', () => {
  const wf = readFileSync(new URL('../../.github/workflows/cartelera.yml', import.meta.url), 'utf8');
  assert.match(wf, /node armar_vivos\.mjs/);
  assert.match(wf, /pagina\/vivos\.json/);
});

test('LN+ está entre los vivos, con su logo guardado en la página', () => {
  const { canales } = JSON.parse(readFileSync(new URL('../../web/youtube.json', import.meta.url), 'utf8'));
  const ln = canales.find(c => c.id === 'yt.lnmas');
  assert.ok(ln, 'falta LN+');
  assert.equal(ln.canal, 'UCba3hpU7EFBSk817y9qZkiA');
  assert.equal(ln.categoria, 'argentina');
  assert.ok(readFileSync(new URL('../../web/' + ln.logoLocal, import.meta.url)).length);
  assert.equal(canales.at(-1).id, 'yt.lnmas'); // al final, para no correr los números de los demás
});

test('candidatos: primero el video anotado a mano y los de la vez anterior, sin repetir y hasta 50', () => {
  const subidas = Array.from({ length: 60 }, (_, i) => 'sub' + String(i).padStart(8, '0'));
  const r = candidatos({ video: 'FEWZjXJ7M0c' }, ['AAAAAAAAAAA', 'FEWZjXJ7M0c'], subidas);
  assert.deepEqual(r.slice(0, 3), ['FEWZjXJ7M0c', 'AAAAAAAAAAA', 'sub00000000']);
  assert.equal(r.length, 50);
  assert.deepEqual(candidatos({}, undefined, undefined), []);
});

test('LN+ tiene anotado su video, porque es un vivo viejo que no aparece entre lo último subido', () => {
  const { canales } = JSON.parse(readFileSync(new URL('../../web/youtube.json', import.meta.url), 'utf8'));
  assert.equal(canales.find(c => c.id === 'yt.lnmas').video, 'FEWZjXJ7M0c');
});
