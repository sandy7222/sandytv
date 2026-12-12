import test from 'node:test';
import assert from 'node:assert/strict';
import { limpiarTitulo, limpiarDescripcion, generosDe, peliDesdeApi, peliDesdePagina, armarCatalogo, elegirDestacadas } from '../lib/pelis.mjs';

test('limpiarTitulo: saca "película completa", géneros en mayúscula, emojis y hashtags; separa el año', () => {
  assert.deepEqual(limpiarTitulo('Luna de Meteoritos | CIENCIA FICCIÓN | Película Completa en Español'), { titulo: 'Luna de Meteoritos', anio: null });
  assert.deepEqual(limpiarTitulo('🎬 El Último Viaje (2019) - Pelicula completa en español latino HD #cine'), { titulo: 'El Último Viaje', anio: 2019 });
  assert.deepEqual(limpiarTitulo('PELÍCULA COMPLETA: Noche Oscura | Terror 2021'), { titulo: 'Noche Oscura', anio: 2021 });
  assert.deepEqual(limpiarTitulo('Punto de control'), { titulo: 'Punto de control', anio: null });
  // si de tanto limpiar no queda nada, se deja el título original
  assert.equal(limpiarTitulo('Película completa en español').titulo, 'Película completa en español');
});

test('limpiarDescripcion: se queda con el resumen, sin enlaces, redes, hashtags ni derechos', () => {
  const d = 'Un meteorito desvía la Luna de su órbita y la acerca peligrosamente a la Tierra. Un grupo de científicos lucha contra el tiempo.\n\n' +
    '🔥 Más películas completas aquí ➤ https://www.youtube.com/playlist?list=X\n✔️ Síganos en Facebook ➤ https://facebook.com/1\n\n' +
    'Genre : Accion, Suspenso\nGénero  : Película Completa en Espanol\n\n© Todos los derechos reservados.\n#PeliculaCompleta';
  assert.equal(limpiarDescripcion(d), 'Un meteorito desvía la Luna de su órbita y la acerca peligrosamente a la Tierra. Un grupo de científicos lucha contra el tiempo.');
  assert.equal(limpiarDescripcion('Suscribite al canal! https://x.y\n#cine'), '');
  assert.equal(limpiarDescripcion(''), '');
  const larga = 'Primera oración bastante larga. '.repeat(20);
  const r = limpiarDescripcion(larga);
  assert.ok(r.length <= 320, 'se corta a un largo que entra en la ficha');
  assert.ok(r.endsWith('.'), 'se corta en un punto, no en la mitad de una palabra');
});

test('generosDe: de la línea "Género/Genre", del título o de la descripción; si no, Otras', () => {
  assert.deepEqual(generosDe('Luna | CIENCIA FICCIÓN | Película', 'Genre : Accion, Suspenso, Terror, Ciencia Ficcion'), ['ciencia-ficcion', 'accion', 'suspenso'], 'como mucho 3');
  assert.deepEqual(generosDe('Risas en familia - Comedia', ''), ['comedia']);
  assert.deepEqual(generosDe('Sin pistas', 'Una historia cualquiera.'), ['otras']);
  assert.deepEqual(generosDe('La gran pelea | Película de acción', ''), ['accion']);
  assert.deepEqual(generosDe('Drama de época', 'Género: Drama, Romance'), ['drama', 'romance']);
  // el texto suelto de la descripción no cuenta (los canales nombran todos los géneros en su propaganda)
  assert.deepEqual(generosDe('Charlie | Película Completa Doblada | Aventura', 'Películas de acción, terror y comedia en nuestro canal.'), ['aventura']);
});

test('limpiarTitulo: un agregado en mayúsculas con un género después del nombre se saca', () => {
  assert.equal(limpiarTitulo('En Nochebuena - COMEDIA NAVIDEÑA', 'Boxoffice').titulo, 'En Nochebuena');
  assert.equal(limpiarTitulo('ALIEN: EL REGRESO', 'Boxoffice').titulo, 'ALIEN - EL REGRESO', 'si todo está en mayúsculas no se toca el nombre');
});

test('generosDe: como mucho 3 (algunos canales ponen todos)', () => {
  assert.deepEqual(generosDe('X', 'Genre : Comedia, Romance, Drama, Accion, Suspenso, Terror'), ['comedia', 'romance', 'drama']);
});

test('limpiarTitulo: saca el nombre del canal y el "doblada"', () => {
  assert.equal(limpiarTitulo('Closer to God // 🎬⭐️Cinemateca Películas', 'Cinemateca Películas').titulo, 'Closer to God');
  assert.equal(limpiarTitulo('El Deseo de Charlie | Película Completa Doblada | Aventura | NetMovies - Películas En Español', 'NetMovies').titulo, 'El Deseo de Charlie');
  assert.equal(limpiarTitulo('El exorcismo - Película completa en español - Película de Terror| Adrenalina Pura TV', 'Adrenalina Pura TV').titulo, 'El exorcismo');
});

test('limpiarDescripcion: casos reales de cada canal', () => {
  const netmovies = '📮 ➭ SUSCRÍBETE: https://www.youtube.com/channel/X\n\n💜 ¡DESCARGA LA APLICACIÓN DE NETMOVIES!\n\nDisfruta de películas y series en tu celular, tablet o Smart TV. La aplicación está disponible.\n\n🍿 Accede a una plataforma con más de 3.000 películas dobladas, ¡es gratis!\n\n🎥 SINOPSIS: Al volver a casa, el militar John Frost está feliz de estar en casa para Navidad.\n\nOtra cosa.';
  assert.equal(limpiarDescripcion(netmovies), 'Al volver a casa, el militar John Frost está feliz de estar en casa para Navidad.');
  const cinemateca = '🎬 Closer to God (Closer to God)\n\n🎬 Un científico se convierte en el primero en clonar con éxito a una persona.\n\n⭐️🎬⭐️🎬\nBienvenido a CINEMATECA, ¡tu destino para ver películas completas gratis cada semana!';
  assert.equal(limpiarDescripcion(cinemateca), 'Un científico se convierte en el primero en clonar con éxito a una persona.');
  const adrenalina = 'Mira la película completa gratis doblada "El exorcismo".\n\nSinopsis: Un joven reverendo se muda a una mansión.\n\n\nDirector: Christopher Smith\nGénero: Terror';
  assert.equal(limpiarDescripcion(adrenalina), 'Un joven reverendo se muda a una mansión.');
});

const itApi = (o = {}) => ({
  id: 'AAAAAAAAAAA',
  snippet: { title: 'Noche Oscura | TERROR | Película Completa', description: 'Una casa embrujada.\n#cine', publishedAt: '2026-11-02T10:00:00Z', liveBroadcastContent: 'none', ...o.snippet },
  contentDetails: { duration: 'PT1H30M5S', ...o.contentDetails },
  status: { embeddable: true, privacyStatus: 'public', ...o.status }
});

test('peliDesdeApi: datos de la película o ok:false si no se puede ver incrustada', () => {
  assert.deepEqual(peliDesdeApi(itApi()), { ok: true, dur: 5405, titulo: 'Noche Oscura', anio: null, sinopsis: 'Una casa embrujada.', generos: ['terror'], fecha: 1793613600 });
  assert.equal(peliDesdeApi(itApi({ status: { embeddable: false } })).ok, false);
  assert.equal(peliDesdeApi(itApi({ status: { privacyStatus: 'unlisted' } })).ok, false);
  assert.equal(peliDesdeApi(itApi({ snippet: { liveBroadcastContent: 'live' } })).ok, false);
  assert.equal(peliDesdeApi(undefined).ok, false);
});

test('peliDesdePagina: lo mismo leyendo la página del video (sin clave de la API)', () => {
  const html = '..."playabilityStatus":{"status":"OK"},"playableInEmbed":true,"videoDetails":{"videoId":"AAAAAAAAAAA","title":"Duelo | ACCIÓN | Película Completa","lengthSeconds":"6000","shortDescription":"Dos rivales se enfrentan.\\nhttps://x.y"}..."uploadDate":"2026-11-01T00:00:00-07:00"...';
  const p = peliDesdePagina(html);
  assert.equal(p.ok, true); assert.equal(p.dur, 6000); assert.equal(p.titulo, 'Duelo');
  assert.equal(p.sinopsis, 'Dos rivales se enfrentan.'); assert.deepEqual(p.generos, ['accion']);
  assert.equal(peliDesdePagina(html.replace('"playableInEmbed":true', '"playableInEmbed":false')).ok, false);
});

test('armarCatalogo: solo películas largas que se pueden ver, sin repetidas, las más nuevas primero', () => {
  const datos = {
    a: { ok: true, dur: 5400, titulo: 'Uno', anio: null, sinopsis: 's', generos: ['drama'], fecha: 300 },
    b: { ok: true, dur: 600, titulo: 'Corto', generos: ['otras'], fecha: 400 },
    c: { ok: false },
    d: { ok: true, dur: 6000, titulo: 'Dos', anio: 2001, sinopsis: '', generos: ['accion', 'terror'], fecha: 500 },
    e: { ok: true, dur: 6000, titulo: 'UNO', generos: ['drama'], fecha: 100 }
  };
  const vistos = [{ id: 'a', canal: 'Canal A' }, { id: 'b', canal: 'Canal A' }, { id: 'c', canal: 'Canal B' }, { id: 'd', canal: 'Canal B' }, { id: 'e', canal: 'Canal B' }];
  const pelis = armarCatalogo({ vistos, datos, minSeg: 3600, maxSeg: 4 * 3600 });
  assert.deepEqual(pelis.map(p => p.v), ['d', 'a'], '"UNO" es la misma que "Uno" y queda la más nueva; el corto y el que no anda no entran');
  assert.deepEqual(pelis[0], { v: 'd', t: 'Dos', c: 'Canal B', d: 6000, g: ['accion', 'terror'], s: '', a: 2001, f: 500 });
});

test('elegirDestacadas: las más nuevas de cada canal, alternando canales, hasta 5, con el minuto del adelanto', () => {
  const p = (v, c, f, s = 'Resumen.', d = 6000) => ({ v, t: v, c, d, g: ['otras'], s, f });
  const pelis = [ // ya vienen de la más nueva a la más vieja
    p('a1', 'A', 100), p('b1', 'B', 90), p('a2', 'A', 80), p('a3', 'A', 70),
    p('c1', 'C', 60, ''), p('c2', 'C', 50), p('b2', 'B', 40), p('d1', 'D', 30), p('d2', 'D', 20), p('b3', 'B', 10)
  ];
  const r = elegirDestacadas(pelis);
  // primera vuelta: una de cada canal (la sin resumen c1 se salta); segunda vuelta hasta completar 5
  assert.deepEqual(r.map(x => x.v), ['a1', 'b1', 'c2', 'd1', 'a2']);
  // el adelanto arranca cerca del 30 % de la película, redondeado a 10 segundos (6000 s → 1800 s)
  assert.equal(r[0].i, 1800);
  assert.deepEqual(elegirDestacadas(pelis, { max: 8, porCanal: 2 }).map(x => x.v), ['a1', 'b1', 'c2', 'd1', 'a2', 'b2', 'd2']);
  // si un canal no tiene ninguna con resumen, igual entra su más nueva
  assert.deepEqual(elegirDestacadas([p('x1', 'X', 5, ''), p('x2', 'X', 4, '')], { porCanal: 1 }).map(x => x.v), ['x1']);
  assert.deepEqual(elegirDestacadas([]), []);
});
