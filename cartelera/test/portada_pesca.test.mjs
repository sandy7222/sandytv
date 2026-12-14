// Portada del canal de pesca: datos que arma GitHub (estrenos de la semana y videos por influencer) y la página web/p/pesca/.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { armarPortada } from '../lib/programacion.mjs';

const DIA = 86400, AHORA = 1_800_000_000;
const v = (id, creador, diasAtras, dur = 1200, fechaReal = true) => ({ id, creador, publicado: AHORA - diasAtras * DIA, fechaReal, titulo: 'Video ' + id, dur });

test('armarPortada: influencers ordenados por su video más nuevo, y sus videos del más nuevo al más viejo', () => {
  const p = armarPortada([v('a1', 'Ana', 20), v('b1', 'Beto', 2), v('a2', 'Ana', 1), v('c1', 'Caro', 40)], { ahora: AHORA });
  assert.deepEqual(p.creadores.map(c => c.n), ['Ana', 'Beto', 'Caro']);
  assert.deepEqual(p.creadores[0].videos.map(x => x.v), ['a2', 'a1']);
  assert.deepEqual(p.creadores[0].videos[0], { v: 'a2', t: 'Video a2', d: 1200, f: AHORA - DIA });
});

test('armarPortada: sin fecha real no se inventa la fecha', () => {
  const p = armarPortada([v('x1', 'Ana', 3, 900, false)], { ahora: AHORA });
  assert.equal('f' in p.creadores[0].videos[0], false);
});

test('armarPortada: hasta porCreador videos de cada uno', () => {
  const muchos = Array.from({ length: 20 }, (_, i) => v('m' + i, 'Ana', i));
  assert.equal(armarPortada(muchos, { ahora: AHORA, porCreador: 15 }).creadores[0].videos.length, 15);
});

test('armarPortada: estrenos = lo más nuevo de la semana, uno por influencer, hasta 5, con el minuto del adelanto', () => {
  const lista = [v('a1', 'Ana', 1, 1000), v('a2', 'Ana', 2), v('b1', 'Beto', 3), v('c1', 'Caro', 9), v('d1', 'Dani', 0.5),
    v('e1', 'Eli', 4), v('f1', 'Fede', 5), v('g1', 'Gabi', 6), v('h1', 'Hugo', 2, 1200, false)];
  const { estrenos } = armarPortada(lista, { ahora: AHORA });
  assert.deepEqual(estrenos.map(e => e.v), ['d1', 'a1', 'b1', 'e1', 'f1']);
  assert.equal(estrenos[1].i, 300); // 30 % de 1000 s, redondeado a 10
});

test('armarPortada: si en la semana no subió nadie, se usa lo más nuevo de cada uno', () => {
  const { estrenos } = armarPortada([v('a1', 'Ana', 30), v('b1', 'Beto', 20)], { ahora: AHORA });
  assert.deepEqual(estrenos.map(e => e.v), ['b1', 'a1']);
});

const leer = r => readFileSync(new URL('../../' + r, import.meta.url), 'utf8');

test('el armador de la grilla publica la portada', () => {
  assert.match(leer('cartelera/armar_programacion.mjs'), /portada: armarPortada\(/);
});

test('la página de la portada: banner, vivo en chico, influencers, comerciales y vuelta al canal', () => {
  const html = leer('web/p/pesca/index.html');
  for (const id of ['banner', 'vivo', 'influencers', 'sala']) assert.match(html, new RegExp('id="' + id + '"'), 'falta ' + id);
  assert.match(html, /programacion\.json/);
  assert.match(html, /mute=1/); // el vivo chico va sin sonido
  assert.match(html, /'\.\.\/' \+ c\.archivo/); // comerciales propios antes de cada video
  assert.match(html, /setOption', \['captions'/); // sin subtítulos, como en el resto
});

test('"Ver en vivo" pone el canal ahí mismo, con sonido, siguiendo la grilla (sin cambiar de página)', () => {
  const html = leer('web/p/pesca/index.html');
  // En el Philips, al cambiar de página el video no arranca con sonido sin un toque: el vivo se ve dentro de la portada
  assert.doesNotMatch(html, /location\.href = CANAL/);
  assert.match(html, /\$\('vVer'\)\.onclick = verVivo/);
  assert.match(html, /\$\('vPantalla'\)\.onclick = verVivo/);
  assert.match(html, /capa: 'vivo'/);
  assert.match(html, /function pasarVivo\(/);
  assert.match(html, /loadVideoById', \[\{ videoId: p\.v, startSeconds: desde \}\]/); // un solo reproductor que cambia de programa
  assert.match(html, /currentTime = desde/); // los espacios auspiciados también entran en el segundo justo
});

test('desde el canal de pesca hay un botón a la portada y la portada puede abrir el canal', () => {
  const html = leer('web/p/index.html');
  assert.match(html, /id="bPortada"/);
  assert.match(html, /location\.href = 'pesca\/'/);
  assert.match(html, /#ver=/);
});

test('el logo de la esquina usa la copia guardada, y "Todos los canales" de la portada muestra los de los influencers', () => {
  // la copia guardada está en la carpeta de la cartelera (BASE_LOGOS), no al lado de la página; si falla, la original
  assert.match(leer('web/p/index.html'), /if \(ch\.logoLocal\) colaEsquina\.push\(BASE_LOGOS \+ ch\.logoLocal\)/);
  const html = leer('web/p/pesca/index.html');
  assert.match(html, /\.creador:not\(\.abierto\) \.todos/);
  assert.match(html, /id="bSalir"/);
});
