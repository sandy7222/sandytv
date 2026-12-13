// Programas de Rumble en la grilla de pesca (El Escape del Caburé): se anotan a mano y van todos los días a las 21.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ponerFijo, armarPortada } from '../lib/programacion.mjs';

const AHORA = Date.UTC(2026, 11, 13, 20, 0, 0) / 1000; // 17:00 en Argentina
const LAS21 = Date.UTC(2026, 11, 14, 0, 0, 0) / 1000;
const grilla = (horas = 48) => Array.from({ length: horas }, (_, k) => ({ v: 'y' + k, t: 'Y' + k, c: 'Canal', i: AHORA - 600 + k * 3600, d: 3600 }));
const fijo = { id: 'rumble:v7', r: 'v7', img: 'foto.jpg', creador: 'El Escape del Caburé', titulo: 'Programa', dur: 3429, publicado: AHORA - 259200, fechaReal: true };
const seguidos = l => l.every((p, k) => !k || p.i === l[k - 1].i + l[k - 1].d);

test('ponerFijo: entra en el corte más cercano a las 21 de cada día y corre lo que sigue, sin huecos', () => {
  const l = ponerFijo({ programas: grilla(), fijo, ahora: AHORA, hora: 21 });
  const nuestros = l.filter(p => p.r);
  assert.equal(nuestros.length, 2);
  assert.deepEqual(nuestros[0], { v: 'rumble:v7', t: 'Programa', c: 'El Escape del Caburé', i: LAS21 - 600, d: 3429, f: fijo.publicado, r: 'v7', img: 'foto.jpg' });
  assert.ok(Math.abs(nuestros[1].i - (LAS21 + 86400)) <= 1800);
  assert.ok(seguidos(l));
  assert.equal(l.length, 50); // no se pierde ningún programa
});

test('ponerFijo: al renovar la grilla no se repite', () => {
  const una = ponerFijo({ programas: grilla(), fijo, ahora: AHORA, hora: 21 });
  assert.deepEqual(ponerFijo({ programas: una, fijo, ahora: AHORA + 3600, hora: 21 }), una);
});

test('ponerFijo: con la edición nueva, la vieja que no empezó sale de la grilla', () => {
  const vieja = ponerFijo({ programas: grilla(), fijo, ahora: AHORA, hora: 21 });
  const l = ponerFijo({ programas: vieja, fijo: { ...fijo, id: 'rumble:v8', r: 'v8' }, ahora: AHORA, hora: 21 });
  assert.deepEqual([...new Set(l.filter(p => p.r).map(p => p.r))], ['v8']);
  assert.ok(seguidos(l));
});

test('ponerFijo: no toca el programa que está pasando; sin programa anotado, no cambia nada', () => {
  const g = grilla();
  const l = ponerFijo({ programas: g, fijo, ahora: LAS21 - 700, hora: 21 });
  const actual = g.find(p => LAS21 - 700 >= p.i && LAS21 - 700 < p.i + p.d);
  assert.deepEqual(l.find(p => p.v === actual.v), actual);
  assert.deepEqual(ponerFijo({ programas: g, fijo: undefined, ahora: AHORA }), g);
});

test('armarPortada: los de Rumble llevan su código y su foto', () => {
  const p = armarPortada([fijo], { ahora: AHORA });
  assert.deepEqual(p.creadores[0].videos[0], { v: 'rumble:v7', t: 'Programa', d: 3429, f: fijo.publicado, r: 'v7', img: 'foto.jpg' });
});

const leer = r => readFileSync(new URL('../../' + r, import.meta.url), 'utf8');

test('El Escape del Caburé está anotado y el armador lo pone a las 21', () => {
  const c = JSON.parse(leer('cartelera/canal_pesca.json'));
  assert.equal(c.rumble[0].id, 'v7hjhok');
  assert.equal(c.rumble[0].dur, 3429);
  assert.match(c.rumble[0].fecha, /^2026-12-10T/);
  assert.equal(c.horaRumble, 21);
  assert.match(leer('cartelera/armar_programacion.mjs'), /ponerFijo\(/);
});

test('el canal y la portada saben reproducir Rumble desde el segundo que toca', () => {
  for (const r of ['web/p/index.html', 'web/p/pesca/index.html']) {
    const html = leer(r);
    assert.match(html, /rumble\.com\/embed\/' \+ encodeURIComponent\(/, r);
    assert.match(html, /autoplay=2&rel=0&start=/, r);
  }
  assert.match(leer('web/p/index.html'), /function limpiar\(\) \{ quitarRumble\(\);/);
});
