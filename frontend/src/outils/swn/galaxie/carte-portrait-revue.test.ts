// The pure layout of a system's portrait (AD-apercus-1 (1)), written from the exit criterion with literal values.
// Frame 600 × 400: star centre (-160, 200), radius 320, so its edge reaches x = 160; first slot starts at 160 + 24 = 184,
// eight slots of (576 - 184) / 8 = 49 px.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  composerPortrait, PORTRAIT_RATIO, PORTRAIT_ETOILE_RAYON, PORTRAIT_ETOILE_CX, PORTRAIT_MAX, PORTRAIT_COTE_MIN, PORTRAIT_COTE_MAX, PORTRAIT_LUNE_PART,
} from './carte-portrait.ts';
import type { AstreSysteme } from './types.ts';

const cadre = { largeur: 600, hauteur: 400 };
const astre = (cle: string, genre: AstreSysteme['genre'], orbite: number | null, heure = 0, taille = 0.5, parent: string | null = null): AstreSysteme =>
  ({ cle, genre, parent_cle: parent, etoile_rang: 0, type: 'x', nom: cle, orbite, heure, taille });
const etoile = astre('soleil', 'etoile', 0);
const cles = (p: ReturnType<typeof composerPortrait>) => p.corps.map((c) => c.cle);

describe('composerPortrait', () => {
  it('constantes aux valeurs de ARCHITECTURE.md', () => {
    assert.equal(PORTRAIT_RATIO, 1.5);
    assert.equal(PORTRAIT_ETOILE_RAYON, 0.8);
    assert.equal(PORTRAIT_ETOILE_CX, -0.4);
    assert.equal(PORTRAIT_MAX, 8);
    assert.equal(PORTRAIT_LUNE_PART, 1 / 3);
    assert.ok(PORTRAIT_COTE_MIN > 0 && PORTRAIT_COTE_MIN < PORTRAIT_COTE_MAX && PORTRAIT_COTE_MAX <= 1);
  });

  it('le bord de l’étoile est à gauche : disque de 0,8 hauteur centré à −0,4 hauteur, bord visible à x = 160', () => {
    const p = composerPortrait({ astres: [etoile] }, cadre);
    assert.deepEqual(p.etoile, { cx: -160, cy: 200, rayon: 320 });
    assert.equal(p.etoile.cx + p.etoile.rayon, 160);
    assert.deepEqual(p.corps, []);
    assert.equal(p.omis, 0);
  });

  it('un système sans corps ne dessine que le bord de l’étoile ; un intérieur absent aussi', () => {
    assert.deepEqual(composerPortrait({ astres: [] }, cadre).corps, []);
    assert.deepEqual(composerPortrait(null, cadre).corps, []);
    assert.equal(composerPortrait(undefined, cadre).etoile.rayon, 320);
  });

  it('range planètes et comètes par orbite puis heure, de gauche à droite, sur le centre vertical', () => {
    const p = composerPortrait({ astres: [
      astre('c', 'planete', 3, 2), astre('a', 'planete', 1, 9), astre('d', 'comete', 3, 5), astre('b', 'planete', 1, 10), etoile,
    ] }, cadre);
    assert.deepEqual(cles(p), ['a', 'b', 'c', 'd']);
    assert.deepEqual(p.corps.map((c) => c.y), [200, 200, 200, 200]);
    assert.deepEqual(p.corps.map((c) => c.x), [208.5, 257.5, 306.5, 355.5]);
  });

  it('la mise en page ne dépend pas de la taille du système : la première planète est au même endroit avec 1 ou 8 corps', () => {
    const un = composerPortrait({ astres: [astre('a', 'planete', 1)] }, cadre);
    const huit = composerPortrait({ astres: Array.from({ length: 8 }, (_, i) => astre(i === 0 ? 'a' : `p${i}`, 'planete', i + 1)) }, cadre);
    assert.deepEqual(un.corps[0], huit.corps[0]);
    assert.equal(huit.corps[7].x, 184 + 49 * 7.5);
    assert.ok(huit.corps[7].x + huit.corps[7].cote / 2 <= 600);
  });

  it('la même entrée donne la même sortie', () => {
    const i = { astres: [astre('a', 'planete', 1, 3), astre('b', 'comete', 2, 1)] };
    assert.deepEqual(composerPortrait(i, cadre), composerPortrait(i, cadre));
  });

  it('une lune est au tiers de sa planète, en bas à droite ; ni formation, ni étoile compagne ne sont dans le rang', () => {
    const p = composerPortrait({ astres: [astre('P', 'planete', 1, 0, 1), astre('l', 'lune', null, 0, 0.2, 'P'), { ...astre('comp', 'etoile', 6), etoile_rang: 1 }] }, cadre);
    assert.deepEqual(cles(p), ['P', 'l']);
    const [pl, lune] = p.corps;
    assert.ok(Math.abs(lune.cote - pl.cote / 3) < 1e-9);
    assert.ok(lune.x > pl.x && lune.y > pl.y);
    assert.equal(lune.x - pl.x, lune.y - pl.y);
  });

  it('une lune ne compte pas dans les 8 ; la lune d’une planète omise est omise avec elle', () => {
    const astres = [...Array.from({ length: 9 }, (_, i) => astre(`p${i}`, 'planete', i + 1)), astre('l0', 'lune', null, 0, 0.1, 'p0'), astre('l8', 'lune', null, 0, 0.1, 'p8')];
    const p = composerPortrait({ astres }, cadre);
    assert.equal(p.corps.length, 9); // 8 planets + the moon of the first
    assert.equal(cles(p)[1], 'l0');
    assert.ok(!cles(p).includes('l8'));
    assert.equal(p.omis, 1);
  });

  it('sur 11 corps, en dessine 8 et rend omis: 3 ; les 8 premiers par orbite', () => {
    const astres = Array.from({ length: 11 }, (_, i) => astre(`p${String(10 - i).padStart(2, '0')}`, i % 2 ? 'comete' : 'planete', 10 - i));
    const p = composerPortrait({ astres }, cadre);
    assert.equal(p.corps.length, 8);
    assert.equal(p.omis, 3);
    assert.deepEqual(cles(p), ['p00', 'p01', 'p02', 'p03', 'p04', 'p05', 'p06', 'p07']);
  });

  it('un corps plus gros est plus gros, sans dépasser sa fente de 49 px ; taille illisible sans plantage', () => {
    const p = composerPortrait({ astres: [astre('petit', 'planete', 1, 0, 0), astre('gros', 'planete', 2, 0, 1), astre('enorme', 'planete', 3, 0, 9), astre('nan', 'planete', 4, 0, NaN)] }, cadre);
    const c = Object.fromEntries(p.corps.map((x) => [x.cle, x.cote]));
    assert.ok(Math.abs(c.petit - 49 * 0.4) < 1e-9);
    assert.ok(Math.abs(c.gros - 49 * 0.75) < 1e-9);
    assert.equal(c.enorme, c.gros);
    assert.ok(Number.isFinite(c.nan) && c.nan <= 49);
  });

  it('un corps sans orbite passe après les autres', () => {
    const p = composerPortrait({ astres: [astre('sans', 'planete', null), astre('a', 'planete', 9)] }, cadre);
    assert.deepEqual(cles(p), ['a', 'sans']);
  });

  it('ne place que les corps de l’intérieur reçu : sans l’astre secret, il n’y figure pas', () => {
    const complet = { astres: [etoile, astre('visible', 'planete', 1), astre('secret', 'planete', 2)] };
    const garde = { astres: complet.astres.filter((a) => a.cle !== 'secret') };
    assert.deepEqual(cles(composerPortrait(garde, cadre)), ['visible']);
    assert.equal(composerPortrait(garde, cadre).omis, 0);
    assert.deepEqual(cles(composerPortrait(complet, cadre)), ['visible', 'secret']);
  });

  it('ne modifie pas l’entrée', () => {
    const astres = [astre('b', 'planete', 2), astre('a', 'planete', 1)];
    composerPortrait({ astres }, cadre);
    assert.deepEqual(astres.map((a) => a.cle), ['b', 'a']);
  });
});
