// Manejo con las flechas y el botón Atrás del control (web/p/flechas.js), como lo pide Titan OS para una app.
// En el navegador del Philips las flechas mueven el puntero y no llegan como teclas: ahí nada de esto se activa.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const ruta = new URL('../../web/p/flechas.js', import.meta.url);
const pagina = (p) => readFileSync(new URL('../../web/p/' + p, import.meta.url), 'utf8');

function cargar(extra = {}) {
  assert.ok(existsSync(ruta), 'falta web/p/flechas.js');
  const window = { ...extra };
  runInNewContext(readFileSync(ruta, 'utf8'), { window });
  return window.SandyFlechas;
}
const caja = (left, top, width, height) => ({ left, top, width, height });

// Dos filas y dos columnas de canales; al lado de cada canal, la estrella arriba y el tachito abajo.
const grilla = [
  caja(0, 0, 400, 120), caja(400, 0, 70, 60), caja(400, 60, 70, 60),
  caja(490, 0, 400, 120), caja(890, 0, 70, 60),
  caja(0, 140, 400, 120), caja(400, 140, 70, 60), caja(490, 140, 400, 120),
];

test('las flechas van al botón vecino de la grilla', () => {
  const { vecino } = cargar();
  assert.equal(vecino(grilla, 0, 'derecha'), 1, 'del canal a su estrella');
  assert.equal(vecino(grilla, 0, 'abajo'), 5, 'del canal al canal de abajo');
  assert.equal(vecino(grilla, 3, 'izquierda'), 1, 'del segundo canal a la estrella del primero');
  assert.equal(vecino(grilla, 7, 'arriba'), 3);
  assert.equal(vecino(grilla, 1, 'abajo'), 2, 'de la estrella al tachito');
  assert.equal(vecino(grilla, 0, 'arriba'), -1, 'arriba del primero no hay nada');
  assert.equal(vecino(grilla, 0, 'izquierda'), -1);
});

test('reconoce las flechas y el botón Atrás de Philips, JVC y la PC', () => {
  const { direccion, esAtras } = cargar();
  assert.equal(direccion({ key: 'ArrowLeft' }), 'izquierda');
  assert.equal(direccion({ keyCode: 38 }), 'arriba');
  assert.equal(direccion({ key: 'ArrowRight' }), 'derecha');
  assert.equal(direccion({ keyCode: 40 }), 'abajo');
  assert.equal(direccion({ key: 'Enter', keyCode: 13 }), '');
  for (const e of [{ keyCode: 8 }, { keyCode: 461 }, { keyCode: 10009 }, { keyCode: 166 }, { key: 'GoBack' }, { key: 'Escape' }]) assert.ok(esAtras(e), JSON.stringify(e));
  assert.ok(!esAtras({ key: 'Enter', keyCode: 13 }));
});

test('Atrás solo se maneja como app, y de a un paso hasta preguntar si querés salir', () => {
  const { queHacerAtras } = cargar();
  const app = { app: true };
  assert.equal(queHacerAtras({ app: false }), 'nada', 'en el navegador lo maneja el navegador');
  assert.equal(queHacerAtras({ ...app, salirAbierto: true, subpagina: true }), 'cerrarSalir');
  assert.equal(queHacerAtras({ ...app, capaHistorial: true, subpagina: true }), 'historial');
  assert.equal(queHacerAtras({ ...app, panel: true }), 'panel');
  assert.equal(queHacerAtras({ ...app, busqueda: true }), 'busqueda');
  assert.equal(queHacerAtras({ ...app, subpagina: true }), 'inicio');
  assert.equal(queHacerAtras(app), 'preguntar');
});

test('"Sí, salir" usa la salida de Titan OS y, si no está, cierra la ventana', () => {
  let salidas = [];
  cargar({ SmartTvA_API: { exit: () => salidas.push('titan') }, close: () => salidas.push('ventana') }).salir();
  cargar({ close: () => salidas.push('ventana') }).salir();
  assert.deepEqual(salidas, ['titan', 'ventana']);
});

test('las tres pantallas usan las flechas y la portada de canales muestra los botones del reproductor', () => {
  assert.ok(pagina('index.html').includes('<script src="flechas.js"></script>'));
  assert.ok(pagina('pelis/index.html').includes('<script src="../flechas.js"></script>'));
  assert.ok(pagina('pesca/index.html').includes('<script src="../flechas.js"></script>'));
  assert.match(pagina('index.html'), /k === 'ArrowLeft' \|\| c === 37 \|\| k === 'ArrowRight' \|\| c === 39\) \{ mostrarBarra\(actual, ''\); parar = false; \}/);
});

test('el banner no se queda con ← → cuando ya estás parado en un botón', () => {
  for (const p of ['pelis/index.html', 'pesca/index.html']) {
    for (const flecha of ['ArrowLeft', 'ArrowRight']) {
      assert.ok(pagina(p).includes(`e.key === '${flecha}' && document.activeElement === document.body`), `${p} ${flecha}`);
    }
  }
});
