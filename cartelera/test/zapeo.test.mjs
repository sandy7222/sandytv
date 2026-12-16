// ▲ ▼ (y rojo y azul) no entran a los vivos de YouTube: cada carga puede traer publicidad. A esos se entra eligiéndolos.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const html = readFileSync(new URL('../../web/p/index.html', import.meta.url), 'utf8');

function zap(lista, desde, delta, fallados = {}) {
  const es = html.match(/function esVivoYt\(ch\)[^\n]+/);
  const sig = html.match(/function siguienteZap\([\s\S]*?\n  }/);
  assert.ok(es && sig, 'faltan esVivoYt y siguienteZap');
  return runInNewContext(es[0] + '\n' + sig[0] + '\nsiguienteZap(lista, desde, delta, fallados)', { lista, desde, delta, fallados });
}
const tv = (id) => ({ id }), yt = (id) => ({ id, yt: 'UC' + id }), video = (id) => ({ id, ytVideo: id });
const lista = [tv('a'), yt('b'), video('c'), tv('d'), { id: 'pesca', prog: [] }];

test('al zapear se saltean los vivos de YouTube, para arriba y para abajo', () => {
  assert.equal(zap(lista, 0, 1), 3);
  assert.equal(zap(lista, 3, -1), 0);
  assert.equal(zap(lista, 1, 1), 3, 'estando en uno de YouTube se sale al siguiente que no es');
  assert.equal(zap(lista, 3, 1), 4, 'los canales propios con programación no se saltean');
  assert.equal(zap(lista, 4, 1), 0);
});

test('se siguen salteando los que no andan, y una lista solo de YouTube zapea como siempre', () => {
  assert.equal(zap(lista, 0, 1, { d: 1 }), 4);
  const solo = [yt('a'), yt('b'), yt('c')];
  assert.equal(zap(solo, 0, 1), 1);
  assert.equal(zap(solo, 0, -1), 2);
  assert.equal(zap([tv('a'), yt('b'), yt('c')], 0, 1), 1, 'con un solo canal que no es de YouTube no queda clavado en él');
});

test('el cambio de canal usa ese salteo y el número del control sigue entrando a cualquiera', () => {
  assert.match(html, /reproducir\(lista\[siguienteZap\(lista, lista\.indexOf\(actual\), delta, fallos\)\], delta\);/);
  assert.doesNotMatch(html.match(/function irAlNumero\(n\)[\s\S]*?\n  }/)[0], /esVivoYt|siguienteZap/);
});
