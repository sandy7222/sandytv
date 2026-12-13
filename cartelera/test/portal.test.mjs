// Controla la página de canales (web/p/index.html): qué botones tiene y que no quede nada apuntando a lo que se sacó.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../../web/p/index.html', import.meta.url), 'utf8');

test('el portal ya no muestra "Detective", "Campo" ni "Aprender el control"', () => {
  for (const id of ['bDet', 'bDet2', 'bCampo', 'bCampo2', 'bControl', 'detective']) {
    assert.ok(!html.includes(`id="${id}"`), `sigue estando ${id}`);
  }
});

test('el programa no busca ningún elemento que no exista', () => {
  const ids = new Set([...html.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]));
  for (const m of html.matchAll(/\$\('([A-Za-z0-9_-]+)'\)/g)) assert.ok(ids.has(m[1]), `falta ${m[1]}`);
  for (const lista of html.matchAll(/\[((?:'b[A-Za-z0-9]+'(?:, )?)+)\]\.forEach/g)) {
    for (const m of lista[1].matchAll(/'([^']+)'/g)) assert.ok(ids.has(m[1]), `falta ${m[1]}`);
  }
});

test('los botones ya enseñados al control siguen andando', () => {
  assert.match(html, /leer\('sandytv_control'\)/);
});

test('la portada permite ver el foco y desactivar el movimiento sin ocultar los canales', () => {
  const css = html.split('</style>')[0];
  assert.ok(css.includes('#inicio button:focus'));
  assert.ok(css.includes('prefers-reduced-motion: reduce'));
  assert.ok(css.includes('#menuCab.ver') && css.includes('grid-template-columns'));
  assert.ok(html.includes('id="lista"') && html.includes('id="bPelis"'));
});

test('los vivos oficiales tienen identidad única, categoría y logo local disponible', () => {
  const { canales } = JSON.parse(readFileSync(new URL('../../web/youtube.json', import.meta.url)));
  for (const campo of ['id', 'canal']) assert.equal(new Set(canales.map(c => c[campo])).size, canales.length);
  for (const [canal, categoria] of Object.entries({
    "UCcP6Vtkc2DtQ0IV9r_x6pCQ": "documentales",
    "UClTDogLGNB4vl9b9mGe0XRA": "documentales",
    "UCuTSm59-_kap6J7Se-orUVA": "documentales",
    "UC9PIfDp0yx6QRTMVMltMZyA": "infantiles"
})) {
    const vivo = canales.find(c => c.canal === canal);
    assert.equal(vivo?.categoria, categoria, canal);
    assert.ok(readFileSync(new URL('../../web/' + vivo.logoLocal, import.meta.url)).length);
  }
});
