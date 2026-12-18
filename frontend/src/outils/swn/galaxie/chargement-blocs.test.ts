import assert from 'node:assert/strict';
import { test } from 'node:test';

import { MARGE_BLOCS_MAX, rectDeTuile, tuileDe, tuilesAManquer, zoneVoulue } from './chargement-blocs';

test('the wanted zone is the view widened by half of it on each side', () => {
  assert.deepEqual(zoneVoulue({ bx0: 0, bx1: 7, by0: 0, by1: 5 }), { bx0: -4, bx1: 11, by0: -3, by1: 8 });
});

test('the margin is at least one block and at most MARGE_BLOCS_MAX', () => {
  assert.deepEqual(zoneVoulue({ bx0: 3, bx1: 3, by0: 3, by1: 3 }), { bx0: 2, bx1: 4, by0: 2, by1: 4 });
  const large = zoneVoulue({ bx0: 0, bx1: 99, by0: 0, by1: 59 });
  assert.equal(large.bx0, -MARGE_BLOCS_MAX);
  assert.equal(large.by1, 59 + MARGE_BLOCS_MAX);
});

test('tiles are aligned on 12 blocks, negative blocks included', () => {
  assert.equal(tuileDe(0), 0);
  assert.equal(tuileDe(11), 0);
  assert.equal(tuileDe(12), 1);
  assert.equal(tuileDe(-1), -1);
  assert.deepEqual(rectDeTuile({ tx: -1, ty: 2 }), { bx0: -12, bx1: -1, by0: 24, by1: 35 });
});

test('nothing is asked when every wanted block is held or in flight', () => {
  assert.deepEqual(tuilesAManquer({ bx0: 0, bx1: 3, by0: 0, by1: 3 }, { bx0: -2, bx1: 5, by0: -2, by1: 5 }, () => false), []);
});

test('the tiles touching the view come first, then the margin from the centre outwards', () => {
  const vue = { bx0: 0, bx1: 5, by0: 0, by1: 5 };
  const voulue = { bx0: -20, bx1: 25, by0: 0, by1: 5 };
  const t = tuilesAManquer(vue, voulue, () => true);
  assert.deepEqual(t[0], { tx: 0, ty: 0 });
  assert.deepEqual(t.slice(1).map((x) => x.tx).sort((a, b) => a - b), [-2, -1, 1, 2]);
  const d = t.slice(1).map((x) => Math.abs(x.tx + 0.5 - 0.25));
  assert.ok(d[0]! <= d[d.length - 1]!, 'the nearer margin tiles before the far ones');
});

test('a tile is asked only for a missing block inside the wanted zone, not for one outside it', () => {
  const vue = { bx0: 0, bx1: 1, by0: 0, by1: 1 };
  const voulue = { bx0: -1, bx1: 2, by0: -1, by1: 2 };
  // Only block (30, 30) is missing: far outside the wanted zone.
  assert.deepEqual(tuilesAManquer(vue, voulue, (bx, by) => bx === 30 && by === 30), []);
  // Block (-1, 0) is missing: its tile (-1, 0) is asked, even though it does not touch the view.
  assert.deepEqual(tuilesAManquer(vue, voulue, (bx, by) => bx === -1 && by === 0), [{ tx: -1, ty: 0 }]);
});
