// Página de prueba de Rumble (web/p/rumble/): para ver en el Philips si un programa de Rumble arranca solo y con publicidad.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const leer = ruta => readFileSync(new URL('../../web/p/' + ruta, import.meta.url), 'utf8');

test('la página de prueba usa el reproductor oficial de Rumble y puede arrancar por la mitad', () => {
  const html = leer('rumble/index.html');
  assert.match(html, /https:\/\/rumble\.com\/embed\/v7hjhok\//);
  assert.match(html, /autoplay=2/);
  assert.match(html, /start=900/);
  assert.match(html, /href="\.\.\/"/); // se puede volver a SandyTV
});

test('el menú de SandyTV tiene cómo abrir la prueba sin escribir la dirección', () => {
  assert.match(leer('index.html'), /location\.href='rumble\/'/);
});
