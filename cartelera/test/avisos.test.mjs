// Los avisos propios que se sortean: cada uno tiene que estar en todas las listas y con su video en web/p/spots/.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, statSync } from 'node:fs';

const leer = (f) => JSON.parse(readFileSync(new URL('../' + f, import.meta.url), 'utf8'));
const listas = { 'canal_pesca.json': 'auspicios', 'canal_historia.json': 'auspicios', 'pelis.json': 'comerciales' };

test('el aviso de TecniUrbano entra en el sorteo junto a los de El Guía YA', () => {
  for (const [archivo, campo] of Object.entries(listas)) {
    const ids = leer(archivo)[campo].map((a) => a.id);
    for (const id of ['el-guia', 'el-guia-2', 'tecniurbano']) assert.ok(ids.includes(id), `${archivo}: falta ${id}`);
  }
});

test('cada aviso tiene su video, liviano para el televisor, y en la grilla dura lo que dura', () => {
  for (const [archivo, campo] of Object.entries(listas)) {
    for (const a of leer(archivo)[campo]) {
      const video = new URL('../../web/p/' + a.archivo, import.meta.url);
      assert.ok(existsSync(video), `${archivo}: falta ${a.archivo}`);
      assert.ok(statSync(video).size < 8 * 1024 * 1024, `${a.archivo} pesa demasiado`);
      if (campo === 'auspicios') assert.equal(a.dur, a.id === 'tecniurbano' ? 34 : 30, `${archivo}: ${a.id}`);
    }
  }
});
