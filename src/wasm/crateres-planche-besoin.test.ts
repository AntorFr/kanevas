// Verification written from the need of kanevas-moteur-crateres (Monsieur's « Livre » of 2026-12-17), second set: what the picture shows and the
// before / after sheet. Expected values are literals from the need: « le plus grand cratère d'un corps comme la Lune fait au plus ~7 % de son
// diamètre » (a small moon keeps large ones), and « une planche avant / après d'une dizaine de corps, versée comme maquette de référence ».
// The door is the Wasm core as the server loads it (`dessiner_astre`); the sheet is read in `docs/maquettes/`. Needs `npm run build:wasm`.
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { chargerModule } from './charger.js';
import { versionRendu } from './coeur.js';

interface Coeur { dessiner_astre(e: string, c: number, v: number, a?: number, l?: string): Uint8Array }
const noyau = await chargerModule<Coeur>('coeur');
const V = await versionRendu();
const gris = (extra: Record<string, unknown>) => ({ palette: Array(7).fill('#808080'), calottes: 0, halo: 0, bord: 0, mer: 0, nuages: 0, ...extra });
const astre = (taille: number, aspect: Record<string, unknown>, C: number) => noyau.dessiner_astre(JSON.stringify({ type: 'rocheux', taille, aspect }), C, V);
const lum = (o: Uint8Array, i: number) => 0.2126 * o[i * 4]! + 0.7152 * o[i * 4 + 1]! + 0.0722 * o[i * 4 + 2]!;

/** Largest extent (share of the disc's diameter) of one connected patch of the lit disc whose luminance differs by more than 15 % from the smooth ground's. */
function plusGrandRelief(taille: number, graine: number, C: number) {
  const ref = astre(taille, gris({ graine, cratere: 0 }), C);
  const o = astre(taille, gris({ graine, cratere: 1, crateres_nombre: 200 }), C);
  let gauche = C, droite = 0;
  const m = new Uint8Array(C * C);
  for (let i = 0; i < C * C; i++) {
    if (ref[i * 4 + 3] !== 255) continue;
    gauche = Math.min(gauche, i % C); droite = Math.max(droite, i % C);
    if (lum(ref, i) > 100 && Math.abs(lum(o, i) / lum(ref, i) - 1) > 0.15) m[i] = 1;
  }
  const diametre = droite - gauche + 1;
  let meilleur = 0;
  const pile: number[] = [];
  for (let i = 0; i < C * C; i++) {
    if (m[i] !== 1) continue;
    m[i] = 2; pile.push(i);
    let x0 = C, x1 = 0, y0 = C, y1 = 0;
    while (pile.length) {
      const j = pile.pop()!;
      const x = j % C, y = Math.floor(j / C);
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
      for (const k of [j - 1, j + 1, j - C, j + C]) if (k >= 0 && k < C * C && m[k] === 1) { m[k] = 2; pile.push(k); }
    }
    meilleur = Math.max(meilleur, Math.max(x1 - x0, y1 - y0) + 1);
  }
  return meilleur / diametre;
}

// Panne : le plus grand cratère redevient 22 % du diamètre sur un corps comme la Lune (la référence d'avant), ou la loi n'atteint pas l'image.
test('image : sur un corps comme la Lune (taille 0.05) aucune plage de relief ne dépasse 7,5 % du diamètre', () => {
  for (const g of [1, 2, 3]) {
    const part = plusGrandRelief(0.05, g, 1024);
    assert.ok(part <= 0.075, `graine ${g} : ${part}`);
    assert.ok(part > 0.01, `graine ${g} : des cratères sont bien dessinés (${part})`);
  }
});

// Panne : la taille ne joue plus : la petite lune perd ses grands cratères (ils n'existent que sur les petites lunes : Mimas, Phobos).
test('image : sur une petite lune (taille 0.006) un grand cratère dépasse 15 % du diamètre', () => {
  for (const g of [1, 2, 3]) {
    const part = plusGrandRelief(0.006, g, 1024);
    assert.ok(part >= 0.15, `graine ${g} : ${part}`);
  }
});

// ---- the before / after sheet ---------------------------------------------------------------------------------------------

const planche = (n: string) => fileURLToPath(new URL(`../../docs/maquettes/${n}`, import.meta.url));

// Panne : la planche n'est pas versée, ou incomplète (moins d'une dizaine de corps, une image manquante).
test('planche : dix corps, chacun en photo et en vignette, avant et après, versés dans docs/maquettes/crateres', () => {
  assert.ok(existsSync(planche('crateres.md')), 'la page de la planche');
  for (const n of ['01', '02', '03', '04', '05', '06', '07', '08', '09', '10']) {
    for (const quand of ['avant', 'apres']) for (const forme of ['photo', 'vignette']) {
      assert.ok(existsSync(planche(`crateres/${quand}-${n}-${forme}.webp`)), `${quand}-${n}-${forme}.webp`);
    }
  }
  for (const quand of ['avant', 'apres']) {
    const mesure = JSON.parse(readFileSync(planche(`crateres/mesures-${quand}.json`), 'utf8'));
    assert.equal(mesure.corps.length, 10, `mesures-${quand}.json`);
    assert.ok(mesure.corps.every((c: { ms: number }) => c.ms > 0), 'chaque corps est chronométré');
  }
});

// Panne : la planche montre, pour un corps comme la Lune, un plus grand cratère au-delà de ~7 %.
test('planche : « après », les corps de taille 0.05 et plus ont leur plus grand cratère à 7 % du diamètre au plus, la plus petite lune plus', () => {
  const apres = JSON.parse(readFileSync(planche('crateres/mesures-apres.json'), 'utf8')).corps as { nom: string; part: number }[];
  const avant = JSON.parse(readFileSync(planche('crateres/mesures-avant.json'), 'utf8')).corps as { nom: string; part: number }[];
  for (const c of apres) if (/taille 0\.(05|105|14)$/.test(c.nom) || /^(Moon-like moon, (cratere|crateres_nombre)|Icy)/.test(c.nom)) assert.ok(c.part <= 0.0701, `${c.nom} : ${c.part}`);
  assert.ok(apres.find((c) => c.nom.endsWith('taille 0.006'))!.part >= 0.2, 'la plus petite lune garde de grands cratères');
  assert.ok(avant.every((c) => c.part === 0.22), 'avant : la référence, 22 % partout');
});
