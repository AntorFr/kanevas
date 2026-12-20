import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import {
  LUEUR_ANNEAU, LUNE_CROISSANCE, LUNE_ECART, LUNE_PREMIERE, OMBRE_ANNEAU, PENOMBRE_ANNEAU, RAYON_LUNE_MAX, RAYON_LUNE_MIN,
} from '../../frontend/src/outils/swn/galaxie/vue-3d.ts';

// The before / after board (AD-vue3d-4): a source test, the page must not cite a missing image, count ten planets each with
// a before and an after, and name each constant's current value.
const PAGE = 'docs/maquettes/e23-vue3d-planche.html';
const html = readFileSync(PAGE, 'utf8');
const figures = html.split('<figure').slice(1).map((f) => f.split('</figure>')[0]!);

test('chaque image citée par la planche existe dans son dossier', () => {
  const images = [...html.matchAll(/src="([^"]+)"/g)].map((m) => m[1]!);
  assert.ok(images.length >= 20);
  for (const i of images) {
    assert.ok(i.startsWith('e23-vue3d-planche/'), i);
    assert.ok(existsSync(`docs/maquettes/${i}`), `image manquante : ${i}`);
  }
});

test('au moins dix planètes, chacune avec un « avant » et un « après » distincts', () => {
  assert.ok(figures.length >= 10, `${figures.length} planètes`);
  for (const f of figures) {
    const src = [...f.matchAll(/src="([^"]+)"/g)].map((m) => m[1]!);
    assert.equal(src.length, 2, f.slice(0, 80));
    assert.ok(src.some((s) => /-avant\./.test(s)) && src.some((s) => /-apres\./.test(s)), f.slice(0, 80));
    assert.match(f, /<figcaption>\s*<strong>[^<]+<\/strong>\s*—\s*\S/, 'l’aspect de la planète est nommé');
  }
});

test('la planche nomme la valeur courante de chaque constante', () => {
  const valeurs: Record<string, number> = {
    RAYON_LUNE_MIN, RAYON_LUNE_MAX, LUNE_PREMIERE, LUNE_ECART, LUNE_CROISSANCE, OMBRE_ANNEAU, PENOMBRE_ANNEAU, LUEUR_ANNEAU,
  };
  for (const [nom, v] of Object.entries(valeurs)) {
    const m = new RegExp(`<code>${nom}</code></th><td>[^<]*</td><td><code>([^<]+)</code>`).exec(html);
    assert.ok(m, `${nom} absente de la planche`);
    assert.equal(Number(m![1]), v, `${nom} : la planche dit ${m![1]}, le code ${v}`);
  }
});
