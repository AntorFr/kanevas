// The pure layout of a system's portrait (AD-apercus-1, amended by carte-allure: the reference map's system scene), on literal
// values. The scene's side is 1; the frame shows the 16:9 band from y = 0.45 × 7/16 = 0.196875.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { cielPortrait, composerPortrait, grainsArc, partDisque, PORTRAIT_HAUT, PORTRAIT_RATIO } from './carte-portrait.ts';
import type { AstreSysteme, FormationSysteme } from './types.ts';

const astre = (cle: string, genre: AstreSysteme['genre'], type: string, orbite: number | null, rang = 0, aspect: Record<string, unknown> = {}, parent: string | null = null): AstreSysteme =>
  ({ cle, genre, parent_cle: parent, etoile_rang: rang, type, nom: cle, orbite, heure: 0, taille: 0.1, aspect });
const jaune = astre('soleil', 'etoile', 'jaune', 0);
const proche = (a: number, b: number) => Math.abs(a - b) < 1e-9;

describe('composerPortrait : la scène de la référence', () => {
  it('le cadre est 16:9, sa bande commence à 0,196875 de la scène', () => {
    assert.equal(PORTRAIT_RATIO, 16 / 9);
    assert.ok(proche(PORTRAIT_HAUT, 0.196875));
  });

  it('une étoile jaune avec des corps : rayon 0,42, centre à 0,17 − 0,42 (seul son bord se voit), sur la ligne 0,45', () => {
    const p = composerPortrait({ astres: [jaune, astre('a', 'planete', 'rocheux', 1)] });
    assert.ok(p.etoile && proche(p.etoile.rayon, 0.42) && proche(p.etoile.x, -0.25) && proche(p.etoile.y, 0.45));
    assert.deepEqual(p.centre, { x: p.etoile.x, y: p.etoile.y });
  });

  it('la taille de l’étoile suit sa classe, bornée : naine rouge 0,231, géante bleue bornée à 0,62 ; sans corps elle est au milieu', () => {
    assert.ok(proche(composerPortrait({ astres: [astre('e', 'etoile', 'naine_rouge', 0), astre('a', 'planete', 'rocheux', 1)] }).etoile!.rayon, 0.231));
    assert.ok(proche(composerPortrait({ astres: [astre('e', 'etoile', 'geante_bleue', 0), astre('a', 'planete', 'rocheux', 1)] }).etoile!.rayon, 0.62));
    const seule = composerPortrait({ astres: [jaune] });
    assert.ok(proche(seule.etoile!.rayon, 0.24) && proche(seule.etoile!.x, 0.5));
  });

  it('les compagnes : la première sous l’étoile, la deuxième au-dessus ; l’étoile principale remonte à 0,3', () => {
    const p = composerPortrait({ astres: [jaune, astre('b', 'etoile', 'naine_rouge', 5, 1), astre('c', 'etoile', 'orange', 6, 2), astre('a', 'planete', 'rocheux', 1)] });
    assert.ok(proche(p.etoile!.y, 0.3));
    assert.deepEqual(p.compagnes.map((c) => c.cle), ['b', 'c']);
    assert.ok(proche(p.compagnes[0]!.rayon, 0.11) && proche(p.compagnes[0]!.x, 0.05) && proche(p.compagnes[0]!.y, 0.78));
    assert.ok(proche(p.compagnes[1]!.x, 0.12) && proche(p.compagnes[1]!.y, 0.1));
  });

  it('ne place que planètes et ceintures, rangées par étoile puis orbite : ni lunes, ni comètes, ni nébuleuses', () => {
    const p = composerPortrait({ astres: [jaune,
      astre('loin', 'planete', 'gazeuse', 3), astre('pres', 'planete', 'tellurique', 1), astre('compagne', 'planete', 'glace', 0.5, 1),
      astre('lune', 'lune', 'rocheux', 1, 0, {}, 'pres'), astre('comete', 'comete', 'comete', 2), astre('neb', 'planete', 'nebuleuse', 2)] });
    assert.deepEqual(p.corps.map((c) => c.cle), ['pres', 'loin', 'compagne']);
  });

  it('les corps vont de 0,27 à 0,82 ; un seul est à 0,56', () => {
    const trois = composerPortrait({ astres: [jaune, astre('a', 'planete', 'rocheux', 1), astre('b', 'planete', 'rocheux', 2), astre('c', 'planete', 'rocheux', 3)] });
    assert.deepEqual(trois.corps.map((c) => Math.round(c.x * 1000)), [270, 545, 820]);
    assert.ok(proche(composerPortrait({ astres: [jaune, astre('a', 'planete', 'rocheux', 1)] }).corps[0]!.x, 0.56));
  });

  it('taille par type : deux corps grossissent de 1,7 (une gazeuse 0,1275 puis l’échelle de la rangée la ramène à 0,5 × 0,45)', () => {
    const p = composerPortrait({ astres: [jaune, astre('r', 'planete', 'rocheux', 1), astre('g', 'planete', 'gazeuse', 2)] });
    // pas = 0,55 ; échelle = min(1, 0,55 × 0,45 / 0,1275) = 1 : les rayons restent 0,032 × 1,7 et 0,075 × 1,7.
    assert.ok(proche(p.corps[0]!.rayon, 0.032 * 1.7) && proche(p.corps[1]!.rayon, 0.075 * 1.7));
  });

  it('serré (6 corps et plus) : ils alternent de part et d’autre de la ligne, à ±0,04 près ; sinon ils restent à ±0,04 de la ligne', () => {
    const six = composerPortrait({ astres: [jaune, ...[1, 2, 3, 4, 5, 6].map((o) => astre(`p${o}`, 'planete', 'rocheux', o))] });
    six.corps.forEach((c, i) => { const attendu = 0.45 + (i % 2 ? 0.1 : -0.1); assert.ok(Math.abs(c.y - attendu) <= 0.04 + 1e-9, `${c.cle} à ${c.y}`); });
    const deux = composerPortrait({ astres: [jaune, astre('a', 'planete', 'rocheux', 1), astre('b', 'planete', 'rocheux', 2)] });
    for (const c of deux.corps) assert.ok(Math.abs(c.y - 0.45) <= 0.04 + 1e-9);
  });

  it('une orbite par corps et par ceinture, centrée sur l’étoile ; une ceinture (formation ou astre) est un arc, pas un corps', () => {
    const anneau: FormationSysteme = { cle: 'ceinture', forme: 'anneau', nom: null, parametres: { de: 2, a: 3 }, etoile_rang: 0 };
    const p = composerPortrait({ astres: [jaune, astre('a', 'planete', 'rocheux', 1), astre('champ', 'planete', 'asteroides', 4)], formations: [anneau] });
    assert.deepEqual(p.corps.map((c) => c.cle), ['a']);
    assert.deepEqual(p.ceintures.map((c) => c.cle), ['ceinture', 'champ']);
    assert.equal(p.orbites.length, 3);
    const a = p.corps[0]!;
    assert.ok(proche(p.orbites[0]!, Math.hypot(a.x - p.centre.x, a.y - p.centre.y)));
  });

  it('une planète à anneaux est plus petite (× 0,75) ; une étoile disparue n’est pas peinte mais garde sa place', () => {
    const p = composerPortrait({ astres: [jaune, astre('a', 'planete', 'gazeuse', 1, 0, { anneau: true }), astre('b', 'planete', 'gazeuse', 2)] });
    assert.equal(p.corps[0]!.anneau, true);
    assert.ok(p.corps[0]!.rayon < p.corps[1]!.rayon);
    const partie = composerPortrait({ astres: [astre('e', 'etoile', 'jaune', 0, 0, { disparue: true }), astre('a', 'planete', 'rocheux', 1)] });
    assert.equal(partie.etoile, null);
    assert.ok(proche(partie.centre.x, -0.25));
  });

  it('même intérieur, même scène ; rien sans lecture', () => {
    const i = { q: 3, r: 10, astres: [jaune, ...[1, 2, 3, 4, 5, 6, 7].map((o) => astre(`p${o}`, 'planete', 'rocheux', o))] };
    assert.deepEqual(composerPortrait(i), composerPortrait(i));
    const vide = composerPortrait(null);
    assert.deepEqual([vide.etoile, vide.corps, vide.ceintures, vide.orbites], [null, [], [], []]);
  });
});

describe('partDisque : la part du demi-côté que prend le disque, comme le moteur la lit', () => {
  it('étoile 0,4 par défaut, bornée 0,15–0,7 ; planète son échelle (0,78 par défaut, bornée 0,2–0,95) ; à anneaux 0,46 au plus', () => {
    assert.equal(partDisque({ genre: 'etoile', aspect: {} }), 0.4);
    assert.equal(partDisque({ genre: 'etoile', aspect: { echelle: 0.9 } }), 0.7);
    assert.equal(partDisque({ genre: 'planete', aspect: { echelle: 0.66 } }), 0.66);
    assert.equal(partDisque({ genre: 'planete', aspect: {} }), 0.78);
    assert.equal(partDisque({ genre: 'planete', aspect: { echelle: 0.62, anneau: true } }), 0.46);
  });
});

describe('grains et ciel', () => {
  it('un arc de ceinture : 1400 grains pour 1024 px, à ±0,75 rad à droite de l’étoile, toujours les mêmes', () => {
    const g = grainsArc('c', 0.5, { x: 0, y: 0.45 }, 1024);
    assert.equal(g.length, 1400);
    for (const p of g) assert.ok(p.x > 0 && Math.abs(Math.atan2(p.y - 0.45, p.x)) <= 0.75 + 1e-9);
    assert.deepEqual(grainsArc('c', 0.5, { x: 0, y: 0.45 }, 1024), g);
  });
  it('un système lu sans étoile garde son étoile (clé vide, peinte à sa couleur) ; sans lecture, rien', () => {
    const vide = composerPortrait({ astres: [] });
    assert.equal(vide.etoile?.cle, '');
    assert.ok(proche(vide.etoile!.x, 0.5) && vide.etoile!.rayon > 0);
    const rang = composerPortrait({ astres: [astre('a', 'planete', 'rocheux', 1)] });
    assert.equal(rang.etoile?.cle, '');
    assert.ok(rang.etoile!.x < 0.17 && proche(rang.centre.x, rang.etoile!.x));
    assert.equal(composerPortrait(null).etoile, null);
  });
  it('le ciel est le même pour la même graine, et dans la scène', () => {
    const c = cielPortrait('3,10', 600);
    assert.ok(c.length > 100);
    assert.deepEqual(cielPortrait('3,10', 600), c);
    for (const e of c) assert.ok(e.x >= 0 && e.x < 1 && e.y >= 0 && e.y < 1);
  });
});

// Restored from carte-portrait-revue.test.ts (v0.64.0): the layout places only what it is handed (a hidden body never reaches it
// from the server, AD-carte-3), never changes its input, and survives an unreadable size.
describe('composerPortrait : l’intérieur reçu, rien d’autre', () => {
  it('ne place que les corps de l’intérieur reçu : sans l’astre secret, il n’y figure pas', () => {
    const complet = { astres: [jaune, astre('visible', 'planete', 'rocheux', 1), astre('secret', 'planete', 'rocheux', 2)] };
    const garde = { astres: complet.astres.filter((a) => a.cle !== 'secret') };
    assert.deepEqual(composerPortrait(garde).corps.map((c) => c.cle), ['visible']);
    assert.deepEqual(composerPortrait(complet).corps.map((c) => c.cle), ['visible', 'secret']);
  });
  it('ne modifie pas l’entrée', () => {
    const astres = [astre('b', 'planete', 'rocheux', 2), astre('a', 'planete', 'rocheux', 1), jaune];
    const copie = JSON.parse(JSON.stringify(astres));
    composerPortrait({ astres });
    assert.deepEqual(astres, copie);
  });
  it('une taille illisible ne plante pas et ne rend aucun nombre faux', () => {
    const p = composerPortrait({ astres: [jaune, { ...astre('nan', 'planete', 'rocheux', 1), taille: Number.NaN }, { ...astre('inf', 'planete', 'gazeuse', 2), taille: Infinity }] });
    assert.equal(p.corps.length, 2);
    for (const c of p.corps) assert.ok(Number.isFinite(c.x) && Number.isFinite(c.y) && Number.isFinite(c.rayon) && c.rayon > 0, c.cle);
  });
});
