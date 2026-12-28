import assert from 'node:assert/strict';
import { test } from 'node:test';

import { placerNoms, type NomAPlacer } from './noms-places';

const T = { w: 960, h: 540 };
const n = (cle: string, x: number, y: number): NomAPlacer => ({ cle, nom: `Étoile ${cle}`, x, y, r: 6 });

test('les noms de l’écran des joueurs : aucun ne se recouvre ni ne sort, et le lieu ouvert est servi d’abord', () => {
  const noms = Array.from({ length: 40 }, (_, i) => n(String(i), 80 + (i % 8) * 70, 60 + Math.floor(i / 8) * 46));
  const places = placerNoms(noms, '27', 24, T);
  assert.ok(places.has('27') && places.size > 5 && places.size < noms.length);
  const boites = [...places].map(([cle, p]) => ({ x0: p.x, y0: p.y - 24 * 0.8, x1: p.x + `Étoile ${cle}`.length * 24 * 0.56, y1: p.y + 24 * 0.2 }));
  for (const [i, a] of boites.entries()) {
    assert.ok(a.x0 >= 2 && a.y0 >= 2 && a.x1 <= T.w - 2 && a.y1 <= T.h - 2);
    for (const b of boites.slice(i + 1)) assert.ok(a.x0 >= b.x1 || a.x1 <= b.x0 || a.y0 >= b.y1 || a.y1 <= b.y0);
  }
});

test('à droite d’abord, de l’autre côté près du bord ; une étoile hors de l’écran n’a pas de nom', () => {
  const p = placerNoms([n('a', 400, 200), n('b', 940, 400), n('c', -5, 100)], null, 24, T);
  assert.ok(p.get('a')!.x > 400 && p.get('b')!.x < 940);
  assert.equal(p.has('c'), false);
});
