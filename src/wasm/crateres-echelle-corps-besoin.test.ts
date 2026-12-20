// Verification written from the need of kanevas-moteur-crateres (Monsieur's « Livre » of 2026-12-17, `docs/donnees.md` rows `cratere` /
// `crateres_nombre` / `cratere_glace`, AD-crateres-1 to -4 for the law's numbers), not from the code: on a body with craters, craters at the
// scale of the body (about 7 % of the diameter on a body like the Moon, large only on a small moon), many small ones making the texture,
// relief by the light's shading and no dark floor in full light, everywhere the core paints a body (photograph, thumbnail, 3D maps).
// The door is the Wasm core as the server loads it (`dessiner_astre`, `dessiner_scene`, `dessiner_cartes`, `rayon_max_crateres`).
// Expected values are literals from the need and the law's table, not read back from a render. Needs `npm run build:wasm` (rust/pkg).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chargerModule } from './charger.js';
import { rayonMaxCrateres, versionRendu } from './coeur.js';

interface Coeur {
  dessiner_astre(e: string, c: number, v: number, a?: number, l?: string): Uint8Array;
  dessiner_scene(e: string, w: number, h: number, v: number, a?: number, l?: string): Uint8Array;
  dessiner_cartes(e: string, c: number, v: number, a?: number, l?: string): Uint8Array;
}
const noyau = await chargerModule<Coeur>('coeur');
const V = await versionRendu();
type Aspect = Record<string, unknown>;
/** A neutral body on a uniform grey ground: no cap, no halo, no sea, no cloud, no rim light. */
const gris = (extra: Aspect = {}): Aspect => ({ graine: 7, palette: Array(7).fill('#808080'), calottes: 0, halo: 0, bord: 0, mer: 0, nuages: 0, ...extra });
const astre = (type: string, taille: number | undefined, aspect: Aspect, cote = 128, angle?: number) =>
  noyau.dessiner_astre(JSON.stringify({ type, ...(taille === undefined ? {} : { taille }), aspect }), cote, V, angle);
const lum = (o: Uint8Array, i: number) => 0.2126 * o[i * 4]! + 0.7152 * o[i * 4 + 1]! + 0.0722 * o[i * 4 + 2]!;
const egal = (a: Uint8Array, b: Uint8Array) => Buffer.compare(Buffer.from(a), Buffer.from(b)) === 0;

// ---- the law of size ----------------------------------------------------------------------------------------------

// Panne : la loi de taille disparaît (le plus grand cratère redevient 22 % quelle que soit la taille) ou s'écarte de la table.
test('loi de taille : 7 % du diamètre pour un corps comme la Lune, plus grand sur une petite lune, borné à 30 %', async () => {
  for (const t of [undefined, 0.04, 0.05, 0.105, 0.14, 1, 0, -1, Number.NaN]) assert.ok(Math.abs((await rayonMaxCrateres(t)) - 0.07) < 1e-6, `taille ${t}`);
  assert.ok(Math.abs((await rayonMaxCrateres(0.02)) - 0.131) < 0.001);
  assert.ok(Math.abs((await rayonMaxCrateres(0.01)) - 0.244) < 0.001);
  assert.ok(Math.abs((await rayonMaxCrateres(0.005)) - 0.3) < 0.001);
  assert.ok(Math.abs((await rayonMaxCrateres(0.0001)) - 0.3) < 0.001, 'bornée à 0,30');
  let avant = 0.07;
  for (const t of [0.039, 0.03, 0.02, 0.015, 0.01, 0.008, 0.006, 0.003]) {
    const r = await rayonMaxCrateres(t);
    assert.ok(r >= avant && r <= 0.3 + 1e-6, `taille ${t} : ${r}`);
    avant = r;
  }
});

// Panne : le moteur change d'images sans changer de version, les caches gardent les anciennes.
// Title kept for the tool (the test is named by its first words); the value is 6 since the pose of the comets.
test('la version du rendu est 5 : les images des corps à cratères changent, les caches avec elle', () => {
  assert.equal(V, 6);
});

// ---- the size reaches every drawing ---------------------------------------------------------------------------------

// Panne : un appelant (vignette, photo, mère de la photo, cartes 3D) ne lit pas la taille : un petit corps garde l'échelle de la Lune.
test('vignette : une petite lune (taille 0.006) et un corps comme la Lune (0.05) n\'ont pas les mêmes cratères, rocheux comme glace', () => {
  assert.ok(!egal(astre('rocheux', 0.006, gris({ cratere: 1 })), astre('rocheux', 0.05, gris({ cratere: 1 }))));
  assert.ok(!egal(astre('glace', 0.006, gris({ cratere_glace: 1 })), astre('glace', 0.05, gris({ cratere_glace: 1 }))));
});

test('photo : la lune à 0.006 et la même lune à 0.05 diffèrent ; la planète-mère aussi quand sa taille change', () => {
  const sc = (taille: number, mere: number | undefined) => noyau.dessiner_scene(JSON.stringify({
    type: 'rocheux', taille, aspect: gris({ graine: 11, cratere: 1 }),
    ...(mere === undefined ? {} : { mere: { type: 'rocheux', taille: mere, aspect: gris({ graine: 12, cratere: 1 }) } }),
  }), 256, 192, V);
  assert.ok(!egal(sc(0.006, undefined), sc(0.05, undefined)), 'le corps de la photo');
  assert.ok(!egal(sc(0.05, 0.006), sc(0.05, 0.14)), 'la mère de la photo');
});

test('cartes de la vue 3D : la taille du corps change les cartes de sa surface', () => {
  const ca = (taille: number) => noyau.dessiner_cartes(JSON.stringify({ type: 'rocheux', taille, aspect: gris({ cratere: 1 }) }), 64, V);
  assert.ok(!egal(ca(0.006), ca(0.05)));
});

// ---- the size stays out of everything else -------------------------------------------------------------------------

// Panne : la taille entre dans la graine (redimensionner un corps déplacerait ses cratères) ou à partir de 0,04 l'échelle bouge encore.
test('exclusion : à partir de 0.04, ou sans taille, un même corps est dessiné à l\'octet près (une seule échelle : 7 %)', () => {
  const ref = astre('rocheux', 0.05, gris({ cratere: 1 }), 128);
  for (const t of [undefined, 0.04, 0.105, 0.14, 1]) assert.ok(egal(astre('rocheux', t, gris({ cratere: 1 }), 128), ref), `taille ${t}`);
});

// Panne : la taille agit ailleurs que sur les cratères (couleur, graine, autres types).
test('exclusion : sans cratère, ou sur un corps qui n\'en a pas, la taille ne change aucun octet', () => {
  const sans = { cratere: 0, crateres_nombre: 0 };
  assert.ok(egal(astre('rocheux', 0.006, gris(sans)), astre('rocheux', 0.14, gris(sans))), 'rocheux sans cratère');
  assert.ok(egal(astre('glace', 0.006, gris({ cratere_glace: 0 })), astre('glace', 0.14, gris({ cratere_glace: 0 }))), 'glace sans cratère');
  for (const type of ['gazeuse', 'tellurique', 'lave']) assert.ok(egal(astre(type, 0.006, { graine: 5 }), astre(type, 0.14, { graine: 5 })), type);
});

// ---- no dark floor in full light --------------------------------------------------------------------------------------

/** Mean ratio, over the pixels lit in the body without craters (luminance above 100), of the cratered body's luminance to that of the smooth one. */
function rapportEclaire(type: string, graine: number, avec: Aspect, sans: Aspect) {
  const C = 512;
  const ref = astre(type, 0.05, gris({ graine, ...sans }), C);
  const o = astre(type, 0.05, gris({ graine, ...avec }), C);
  let n = 0, somme = 0;
  for (let i = 0; i < C * C; i++) if (ref[i * 4 + 3] === 255 && lum(ref, i) > 100) { n++; somme += lum(o, i) / lum(ref, i); }
  assert.ok(n > 30_000, `${n} pixels éclairés`);
  return somme / n;
}

// Panne : les cratères assombrissent de nouveau leur fond (le ton du sol baisse là où la lumière est pleine).
test('en pleine lumière, un corps rocheux cratérisé n\'est pas plus sombre que le même sol lisse (le relief est rendu par l\'ombre)', () => {
  for (const g of [1, 2, 3]) {
    const r = rapportEclaire('rocheux', g, { cratere: 1, crateres_nombre: 200 }, { cratere: 0 });
    assert.ok(r >= 0.97, `graine ${g} : rapport moyen ${r}`);
  }
});

test('en pleine lumière, un corps de glace à cratères n\'a pas de fond sombre (cratere_glace 1)', () => {
  for (const g of [1, 2, 3]) {
    const r = rapportEclaire('glace', g, { cratere_glace: 1 }, { cratere_glace: 0 });
    assert.ok(r >= 0.99, `graine ${g} : rapport moyen ${r}`);
  }
});

// ---- many small craters make the texture -------------------------------------------------------------------------------

/** Number of separate patches (4-connected) of the lit disc whose luminance differs by more than 8 % from the smooth ground's. */
function plages(type: string, aspect: Aspect, lisse: Aspect, C: number) {
  const ref = astre(type, 0.05, gris(lisse), C);
  const o = astre(type, 0.05, gris(aspect), C);
  const m = new Uint8Array(C * C);
  for (let i = 0; i < C * C; i++) if (ref[i * 4 + 3] === 255 && lum(ref, i) > 100 && Math.abs(lum(o, i) / lum(ref, i) - 1) > 0.08) m[i] = 1;
  let n = 0;
  const pile: number[] = [];
  for (let i = 0; i < C * C; i++) {
    if (m[i] !== 1) continue;
    n++; m[i] = 2; pile.push(i);
    while (pile.length) {
      const j = pile.pop()!;
      for (const k of [j - 1, j + 1, j - C, j + C]) if (k >= 0 && k < C * C && m[k] === 1) { m[k] = 2; pile.push(k); }
    }
  }
  return n;
}

// Panne : la couche de petits cratères disparaît (il ne reste que la liste de cratères nommés, ~200 pour 400 000 pixels éclairés).
test('texture : une photo de 1024 px d\'un corps comme la Lune porte des milliers de petites plages de relief, bien plus que ses 200 cratères nommés', () => {
  const n = plages('rocheux', { cratere: 1, crateres_nombre: 200 }, { cratere: 0 }, 1024);
  assert.ok(n >= 5000, `${n} plages`);
});

/** Mean absolute luminance step between neighbouring pixels, over the lit part of the disc: the grain of the surface. */
function grain(o: Uint8Array, C: number) {
  let somme = 0, n = 0;
  for (let y = 1; y < C - 1; y++) for (let x = 1; x < C - 1; x++) {
    const i = y * C + x;
    if (o[i * 4 + 3] === 255 && lum(o, i) > 100 && lum(o, i + 1) > 100 && lum(o, i + C) > 100) { n++; somme += Math.abs(lum(o, i + 1) - lum(o, i)) + Math.abs(lum(o, i + C) - lum(o, i)); }
  }
  return somme / n;
}

// Panne : la couche de détail ignore la densité (elle grène un sol à 0 cratère), ou disparaît (le grain de 200 cratères ne dépasse plus le sol).
test('sol sans creux : crateres_nombre 0 a le grain du sol sans cratère (couche de petits cratères comprise), 200 cratères un grain nettement plus fort', () => {
  const C = 256;
  const lisse = grain(astre('rocheux', 0.05, gris({ cratere: 0 }), C), C);
  const zero = grain(astre('rocheux', 0.05, gris({ cratere: 1, crateres_nombre: 0 }), C), C);
  const deux = grain(astre('rocheux', 0.05, gris({ cratere: 1, crateres_nombre: 200 }), C), C);
  assert.ok(Math.abs(zero - lisse) / lisse < 0.1, `0 cratère : ${zero}, sol lisse : ${lisse}`);
  assert.ok(deux >= 1.5 * lisse, `200 cratères : ${deux}, sol lisse : ${lisse}`);
});
