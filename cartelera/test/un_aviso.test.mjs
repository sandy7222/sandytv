// Antes de cada película o video elegido pasa un solo espacio auspiciado (30 segundos), sorteado entre los que haya.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

for (const ruta of ['web/p/pelis/index.html', 'web/p/pesca/index.html']) {
  test(ruta + ': un solo aviso, al azar', () => {
    const html = readFileSync(new URL('../../' + ruta, import.meta.url), 'utf8');
    const funcion = html.match(/function unoAlAzar\(lista\)[^\n]+/);
    assert.ok(funcion, 'falta unoAlAzar');
    const elegir = (azar, lista) => Array.from(runInNewContext(funcion[0] + '\nunoAlAzar(lista)', { lista, Math: { floor: Math.floor, random: () => azar } }));
    assert.deepEqual(elegir(0, ['a', 'b']), ['a']);
    assert.deepEqual(elegir(0.99, ['a', 'b']), ['b']);
    assert.deepEqual(elegir(0.5, []), []);
    assert.match(html, /var coms = unoAlAzar\(/);
  });
}
