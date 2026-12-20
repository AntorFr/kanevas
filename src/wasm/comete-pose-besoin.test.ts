// Verification written from the need of kanevas-comete-pose (Monsieur, 18/12: « comme Éneria, pose tirée au hasard »), without reading the work.
// Door: the core's public entries `dessiner_astre` (the comet's illustration, a square on transparency) and `dessiner_scene` (its photograph),
// the real Wasm core, no stub. Everything is measured on the pixels; every expected value is a literal taken from the need:
// tail on the right two times in three, angle of the tail between -5 and 65 degrees, view from the profile to 0.9 of the head-on,
// no dependence on `sens`, one comet = one pose in its illustration and in its photograph, a fixed `vue` is kept, the top view is unchanged.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { test } from 'node:test';

import { chargerModule } from './charger.js';

interface Coeur {
  version_rendu(): number;
  dessiner_astre(aspect: string, cote: number, version: number, angle?: number, lumiere?: string): Uint8Array;
  dessiner_scene(entree: string, largeur: number, hauteur: number, version: number, angle?: number, lumiere?: string): Uint8Array;
}
const coeur = await chargerModule<Coeur>('coeur');
const V = coeur.version_rendu();

// Comets that differ only by their `perihelie` (it enters the seed, the drawings do not read it): only the seed changes.
const graine = (i: number, base: Record<string, unknown> = {}) => ({ ...base, perihelie: 0.05 + i * 0.0031 });
const illustration = (aspect: object, cote = 192) => coeur.dessiner_astre(JSON.stringify({ type: 'comete', aspect }), cote, V);
const photo = (aspect: object, l = 256, h = 192) => coeur.dessiner_scene(JSON.stringify({ type: 'comete', aspect }), l, h, V);
const sha = (o: Uint8Array) => createHash('sha256').update(o).digest('hex');

// Light of each pixel (alpha-weighted: the illustration is straight RGBA on transparency).
function lum(px: Uint8Array, l: number, h: number): Float64Array {
  const o = new Float64Array(l * h);
  for (let i = 0; i < l * h; i++) o[i] = ((0.3 * px[i * 4] + 0.59 * px[i * 4 + 1] + 0.11 * px[i * 4 + 2]) * px[i * 4 + 3]) / 255;
  return o;
}
/** The head: the brightest 7 x 7 patch, in units of the picture's height. */
function tete(px: Uint8Array, l: number, h: number): { x: number; y: number } {
  const g = lum(px, l, h);
  const r = 3;
  let best = -1, bx = 0, by = 0;
  for (let y = r; y < h - r; y += 2)
    for (let x = r; x < l - r; x += 2) {
      let s = 0;
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) s += g[(y + dy) * l + x + dx];
      if (s > best) { best = s; bx = x; by = y; }
    }
  return { x: bx / h, y: by / h };
}
/** Side of the tails (+1 right: the head is in the left half) and angle of their axis seen from the head (degrees, y down, mirrored to the right). */
function pose(px: Uint8Array, l: number, h: number): { cote: number; angle: number } {
  const g = lum(px, l, h);
  const t = tete(px, l, h);
  const hx = t.x * h, hy = t.y * h;
  const cote = hx < l / 2 ? 1 : -1;
  let sx = 0, sy = 0, sm = 0;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < l; x++) {
      const dx = x - hx, dy = y - hy;
      if (Math.hypot(dx, dy) < 0.12 * h) continue;
      const m = g[y * l + x] ** 2;
      sx += dx * m; sy += dy * m; sm += m;
    }
  return { cote, angle: (Math.atan2(sy / sm, (sx / sm) * cote) * 180) / Math.PI };
}
/** Share of the light farther than 0.3 of the height from the head: a long tail is high, a head-on halo low. */
function loin(px: Uint8Array, l: number, h: number): number {
  const g = lum(px, l, h);
  const t = tete(px, l, h);
  let a = 0, b = 0;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < l; x++) {
      const m = g[y * l + x];
      b += m;
      if (Math.hypot(x - t.x * h, y - t.y * h) / h > 0.3) a += m;
    }
  return a / b;
}

// Panne : la pose suit encore `sens` (ou une constante) au lieu de la graine : toutes les comètes à `sens` 1 auraient la même tête, du même côté.
test('comètes de graines différentes : les queues vont à droite environ deux fois sur trois, jamais toutes du même côté', () => {
  let droite = 0;
  const N = 300;
  for (let i = 0; i < N; i++) if (pose(illustration(graine(i, { sens: 1 })), 192, 192).cote === 1) droite++;
  const part = droite / N;
  assert.ok(part >= 0.58 && part <= 0.75, `part des queues à droite ${part} hors de [0.58, 0.75]`);
  assert.ok(droite < N, 'au moins une comète a ses queues à gauche');
});

// Panne : la pose lit `sens` : tourner `sens` change le côté, ou le fixe.
test('le sens de parcours ne fixe pas le côté : à sens 1 comme à sens -1, les deux côtés apparaissent dans les mêmes proportions', () => {
  for (const sens of [1, -1]) {
    let droite = 0;
    const N = 150;
    for (let i = 0; i < N; i++) if (pose(illustration(graine(i, { sens })), 192, 192).cote === 1) droite++;
    const part = droite / N;
    assert.ok(part >= 0.5 && part <= 0.8, `sens ${sens} : part des queues à droite ${part} hors de [0.5, 0.8]`);
  }
});

// Panne : l'angle est constant (37 degrés fixes) ou sort de la plage de la référence.
test('l\'angle des queues est tiré entre -5 et 65 degrés : toute la plage est parcourue, rien au-delà', () => {
  const angles: number[] = [];
  for (let i = 0; i < 200; i++) angles.push(pose(illustration(graine(i)), 192, 192).angle);
  angles.sort((a, b) => a - b);
  assert.ok(angles[0] >= -12, `angle minimal ${angles[0]}`);
  assert.ok(angles[angles.length - 1] <= 72, `angle maximal ${angles[angles.length - 1]}`);
  assert.ok(angles[0] < 10, `aucun angle sous 10 degrés (minimal ${angles[0]})`);
  assert.ok(angles[angles.length - 1] > 50, `aucun angle au-dessus de 50 degrés (maximal ${angles[angles.length - 1]})`);
});

// Panne : la vue est la même pour toutes les comètes (ou n'est pas tirée) : la part de lumière loin de la tête ne varie pas.
test('une comète sans vue fixée a une vue tirée entre le profil et presque de face : comprise entre ses deux vues fixées, variable d\'une graine à l\'autre', () => {
  const sans: number[] = [];
  for (let i = 0; i < 30; i++) {
    const b = graine(i * 7);
    const p = loin(illustration({ ...b, vue: 'profil' }), 192, 192);
    const f = loin(illustration({ ...b, vue: 'face' }), 192, 192);
    const s = loin(illustration(b), 192, 192);
    assert.ok(p > f + 0.1, `graine ${i}: le profil (${p}) est plus étiré que de face (${f})`);
    assert.ok(s <= p + 0.03 && s >= f - 0.03, `graine ${i}: sans vue (${s}) hors de [${f}, ${p}]`);
    sans.push(s);
  }
  assert.ok(Math.max(...sans) - Math.min(...sans) > 0.1, 'la vue ne varie pas d\'une graine à l\'autre');
});

// Panne : la photo et l'illustration d'une même comète ne lisent pas la même pose (graine différente, ou pose lue deux fois).
test('une même comète a la même pose dans son illustration et dans sa photo : même côté, même tête, même angle', () => {
  for (let i = 0; i < 25; i++) {
    const a = graine(i * 11, { sens: 1 });
    const ti = tete(illustration(a, 256), 256, 256);
    const tp = tete(photo(a, 1024, 768), 1024, 768);
    // the photograph is 4 wide for 3 high; its square is centred: its middle sits at (4/3)/2 of the height
    const xp = tp.x - (4 / 3 - 1) / 2;
    assert.ok(Math.abs(ti.x - xp) < 0.05 && Math.abs(ti.y - tp.y) < 0.05, `comète ${i}: tête ${ti.x},${ti.y} (illustration) contre ${xp},${tp.y} (photo)`);
    const pi = pose(illustration(a, 256), 256, 256), pp = pose(photo(a, 1024, 768), 1024, 768);
    assert.equal(pi.cote, pp.cote, `comète ${i}: côté`);
    assert.ok(Math.abs(pi.angle - pp.angle) < 8, `comète ${i}: angle ${pi.angle} contre ${pp.angle}`);
  }
});

// Panne : le rendu devient aléatoire (graine tirée de l'horloge, ou d'un compteur).
test('deux rendus d\'une même comète donnent les mêmes octets, illustration et photo', () => {
  for (const i of [0, 3, 17]) {
    const a = graine(i, { sens: -1, courbure: 0.4 });
    assert.equal(sha(illustration(a)), sha(illustration(a)), `illustration ${i}`);
    assert.equal(sha(photo(a)), sha(photo(a)), `photo ${i}`);
  }
});

// Panne : une comète à vue fixée perd son côté et son angle (ou sa vue est retirée au tirage).
test('une comète dont l\'aspect fixe la vue garde sa vue, et garde le côté et l\'angle de la même comète sans vue', () => {
  for (let i = 0; i < 20; i++) {
    const b = graine(i * 13);
    const libre = pose(illustration(b), 192, 192);
    for (const vue of ['profil', 'face']) {
      const fixe = pose(illustration({ ...b, vue }), 192, 192);
      assert.equal(fixe.cote, libre.cote, `graine ${i} vue ${vue}: côté`);
      assert.ok(Math.abs(fixe.angle - libre.angle) < 8, `graine ${i} vue ${vue}: angle ${fixe.angle} contre ${libre.angle}`);
    }
    assert.ok(loin(illustration({ ...b, vue: 'profil' }), 192, 192) > loin(illustration({ ...b, vue: 'face' }), 192, 192) + 0.1, `graine ${i}: profil et face se distinguent`);
  }
});

// Panne : dans la photo, la lueur de l'étoile reste du côté des queues (ou ne suit plus la pose) : le haut du côté de la tête n'est plus le plus clair.
test('dans la photo, le haut du côté de la tête (opposé aux queues) est plus clair que le haut de l\'autre côté, pour une comète de chaque côté', () => {
  const vus = { 1: 0, [-1]: 0 } as Record<number, number>;
  let juste = 0, total = 0;
  for (let i = 0; i < 60 && (vus[1] < 8 || vus[-1] < 8); i++) {
    const a = graine(i * 5);
    const p = photo(a, 512, 384);
    const cote = pose(p, 512, 384).cote;
    if (vus[cote] >= 8) continue;
    vus[cote]++;
    const g = lum(p, 512, 384);
    let gauche = 0, droite = 0;
    for (let y = 0; y < 58; y++) for (let x = 0; x < 256; x++) { gauche += g[y * 512 + x]; droite += g[y * 512 + 256 + x]; }
    total++;
    if (cote === 1 ? gauche > droite : droite > gauche) juste++;
  }
  assert.ok(vus[1] >= 8 && vus[-1] >= 8, `les deux côtés doivent apparaître (${vus[1]} à droite, ${vus[-1]} à gauche)`);
  assert.ok(juste >= total - 1, `le haut côté tête est le plus clair pour ${juste} comètes sur ${total}`);
});

// Panne : la pose retouche la vue de dessus de la carte du système (flux ou lecture partagés).
// Les empreintes sont celles de `main` avant la feature, prises sur ses octets RGBA (192 px).
test('la vue de dessus d\'une comète est inchangée : octets identiques à ceux d\'avant la pose', () => {
  const attendu: [object, string][] = [
    [{ perihelie: 0.3 }, 'cd21cba53c0e96bafa94aa8b146532e28ba6b16bddf4f7f87a8e76c984f2557f'],
    [{ perihelie: 0.7, sens: -1, courbure: -0.6 }, '4feefdd6863495714597260a690ee7a9873e6687d733dd244fb630cfcc9a457d'],
    [{ perihelie: 0.5, sens: 1, courbure: 0.8 }, 'b3cc64a68ab73f08adaeec8197aba7c6b4457222b0f13d8faacb9f309f98bef9'],
  ];
  for (const [a, h] of attendu) assert.equal(sha(illustration({ ...a, vue: 'dessus' })), h, JSON.stringify(a));
});
