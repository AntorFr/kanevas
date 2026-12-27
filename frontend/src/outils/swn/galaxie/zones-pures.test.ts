// Pure functions of the zones and routes of the galaxy (B-118, AD-zonesroutes-2, -3, -4, CG-8 to CG-12).
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { COULEURS } from './ecriture.ts';
import { typeDeRoute } from './type-route.ts';
import { placerEtiquettes, type CorpsEtiquette, type Mesureur } from './etiquettes.ts';
import { MARQUE_NON_PUBLIQUE, STYLE_ROUTE, STYLE_ZONE, styleDeZone, traitDeRoute } from './zones-style.ts';
import { ancreDeZone, rectDansZone, zonesAffichees, type FormeZone, type Point, type Rect } from './zones-affichage.ts';

const zones = [
  { id: 1, cle: 'a', affichage_defaut: true },
  { id: 2, cle: 'b', affichage_defaut: false },
  { id: 3, cle: 'c', affichage_defaut: true },
];

describe('zonesAffichees', () => {
  it('rend les trois jeux des trois choix', () => {
    assert.deepEqual(zonesAffichees(zones, 'toutes'), ['a', 'b', 'c']);
    assert.deepEqual(zonesAffichees(zones, 'aucune'), []);
    assert.deepEqual(zonesAffichees(zones, 'defaut'), ['a', 'c']);
  });
  it('garde la zone choisie ou en cours de dessin dans tous les cas', () => {
    assert.deepEqual(zonesAffichees(zones, 'aucune', 'b'), ['b']);
    assert.deepEqual(zonesAffichees(zones, 'defaut', 'b'), ['a', 'b', 'c']);
    assert.deepEqual(zonesAffichees(zones, 'aucune', ['b', 'c', null]), ['b', 'c']);
    assert.deepEqual(zonesAffichees(zones, 'aucune', 'inconnue'), []);
  });
  it('une zone sans cle est nommee par son id, un defaut absent compte comme affiche', () => {
    assert.deepEqual(zonesAffichees([{ id: 7 }, { id: 8, affichage_defaut: false }], 'defaut'), ['7']);
    assert.deepEqual(zonesAffichees([{ id: 7 }, { id: 8, affichage_defaut: false }], 'aucune', '8'), ['8']);
    assert.deepEqual(zonesAffichees([], 'toutes'), []);
  });
});

describe('STYLE_ZONE et STYLE_ROUTE', () => {
  it('six noms, six fonds et six contours distincts', () => {
    const noms = COULEURS.map((c) => c.nom);
    assert.equal(noms.length, 6);
    for (const n of noms) assert.ok(STYLE_ZONE[n], n);
    assert.equal(new Set(noms.map((n) => STYLE_ZONE[n].fond)).size, 6);
    assert.equal(new Set(noms.map((n) => STYLE_ZONE[n].contour)).size, 6);
    for (const n of noms) assert.match(STYLE_ZONE[n].fond + STYLE_ZONE[n].contour, /^var\(--[a-z0-9-]+\)var\(--[a-z0-9-]+\)$/);
  });
  it('un nom inconnu, vide, absent ou herite de Object donne neutre', () => {
    for (const c of ['violet', '', null, undefined, 'toString', '__proto__', 'constructor', 'Accent']) assert.deepEqual(styleDeZone(c), STYLE_ZONE.neutre, String(c));
    assert.deepEqual(styleDeZone('danger'), STYLE_ZONE.danger);
  });
  it('quatre traits deux a deux distincts, la marque non publique distincte des quatre', () => {
    const t = (['public', 'private', 'pirate', 'autre'] as const).map((f) => STYLE_ROUTE[f]);
    const cles = t.map((s) => `${s.couleur}|${s.trait}|${s.epaisseur}`);
    assert.equal(new Set(cles).size, 4);
    assert.equal(new Set(t.map((s) => s.couleur)).size, 4);
    assert.deepEqual(t.map((s) => s.trait), ['', '2 5', '10 6', '']);
    assert.equal(STYLE_ROUTE.autre.epaisseur, 'fine');
    assert.equal(STYLE_ROUTE.public.couleur, 'var(--route-public)');
    assert.equal(MARQUE_NON_PUBLIQUE.trait, '10 4 2 4');
    assert.equal(MARQUE_NON_PUBLIQUE.mot, 'MJ seul');
    for (const s of t) assert.notEqual(s.trait === MARQUE_NON_PUBLIQUE.trait, true);
  });
  it('traitDeRoute : la marque ne remplace que le trait, et seulement pour publique === false', () => {
    assert.deepEqual(traitDeRoute('pirate', true), STYLE_ROUTE.pirate);
    assert.deepEqual(traitDeRoute('pirate', undefined), STYLE_ROUTE.pirate);
    const m = traitDeRoute('pirate', false);
    assert.equal(m.trait, '10 4 2 4');
    assert.equal(m.mot, 'MJ seul');
    assert.equal(m.couleur, STYLE_ROUTE.pirate.couleur);
    assert.equal(traitDeRoute('public', true).mot, undefined);
  });
  it('la famille vient de typeDeRoute', () => {
    assert.equal(traitDeRoute(typeDeRoute('Privée'), true).trait, '2 5');
    assert.equal(traitDeRoute(typeDeRoute('xyz'), true).epaisseur, 'fine');
  });
});

// An L: a 10x10 square without its top-right 6x6 quarter.
const L: Point[] = [[0, 0], [10, 0], [10, 4], [4, 4], [4, 10], [0, 10]];
const moyenne = (p: readonly Point[]) => ({ x: p.reduce((s, q) => s + q[0], 0) / p.length, y: p.reduce((s, q) => s + q[1], 0) / p.length });

describe('ancreDeZone', () => {
  it('un polygone en L : l\'ancre est dedans, pas la moyenne des sommets, et deterministe', () => {
    const a = ancreDeZone({ contour: L })!;
    assert.deepEqual(ancreDeZone({ contour: L }), a);
    const m = moyenne(L);
    assert.ok(Math.abs(a.x - m.x) > 0.5 || Math.abs(a.y - m.y) > 0.5);
    // inside the L and far from its edge (the widest point has a clearance of about 2)
    assert.ok(a.x > 0 && a.y > 0 && (a.x < 4 || a.y < 4), `${a.x},${a.y}`);
    assert.equal(rectDansZone({ x: a.x - 1.5, y: a.y - 1.5, largeur: 3, hauteur: 3 }, { contour: L }), true);
  });
  it('un carre : le centre ; un triangle : au centre du cercle inscrit', () => {
    const c = ancreDeZone({ contour: [[0, 0], [8, 0], [8, 8], [0, 8]] })!;
    assert.ok(Math.abs(c.x - 4) < 0.05 && Math.abs(c.y - 4) < 0.05, `${c.x},${c.y}`);
    const t = ancreDeZone({ contour: [[0, 0], [6, 0], [0, 6]] })!;
    assert.ok(t.x > 1 && t.y > 1 && t.x + t.y < 6);
  });
  it('un contour concave dont la moyenne est dehors (un U)', () => {
    const U: Point[] = [[0, 0], [9, 0], [9, 9], [6, 9], [6, 3], [3, 3], [3, 9], [0, 9]];
    const a = ancreDeZone({ contour: U })!;
    assert.equal(rectDansZone({ x: a.x - 0.5, y: a.y - 0.5, largeur: 1, hauteur: 1 }, { contour: U }), true);
  });
  it('un contour ouvert en sens inverse donne le meme point', () => {
    assert.deepEqual(ancreDeZone({ contour: [...L].reverse() }), ancreDeZone({ contour: L }));
  });
  it('une zone vide : null, sans exception', () => {
    assert.equal(ancreDeZone({ contour: [] }), null);
    assert.equal(ancreDeZone({ plages: [] }), null);
  });
  it('un ensemble d\'hexagones : un centre d\'hexagone, le plus profond, depart (q, r)', () => {
    // a disc of radius 2 around (0,0): the centre is the only deepest hexagon
    const plages = [[-2, 0, 2], [-1, -1, 2], [0, -2, 2], [1, -2, 1], [2, -2, 0]] as const;
    const a = ancreDeZone({ plages })!;
    assert.deepEqual(a, { x: 0, y: 0 });
    // a single row: ties between hexagons, the smallest (q, r) wins; deterministic
    const ligne = ancreDeZone({ plages: [[0, 0, 3]] })!;
    assert.deepEqual(ligne, { x: 0, y: 0 });
    assert.deepEqual(ancreDeZone({ plages: [[0, 0, 3]] }), ligne);
    // the plan maps the unit plane to the rectangles' plane
    assert.deepEqual(ancreDeZone({ plages, plan: { x0: 100, y0: 50, rayon: 10 } }), { x: 100, y: 50 });
  });
  it('un hexagone seul et une plage inversee ne plantent pas', () => {
    assert.deepEqual(ancreDeZone({ plages: [[1, 2, 2]] }), { x: (2 * 2 + 1) * (Math.sqrt(3) / 2), y: 1.5 });
    assert.equal(ancreDeZone({ plages: [[0, 3, 1]] }), null);
  });
});

describe('rectDansZone', () => {
  const r = (x: number, y: number, largeur: number, hauteur: number): Rect => ({ x, y, largeur, hauteur });
  it('polygone en L : dedans vrai, a cheval faux, dehors faux', () => {
    const z: FormeZone = { contour: L };
    assert.equal(rectDansZone(r(0.5, 0.5, 2, 8), z), true);
    assert.equal(rectDansZone(r(1, 1, 8, 2), z), true);
    assert.equal(rectDansZone(r(1, 1, 8, 8), z), false); // covers the notch: all four corners... the (9,9) corner is out
    assert.equal(rectDansZone(r(3, 3, 3, 3), z), false); // straddles the inner corner
    assert.equal(rectDansZone(r(5, 5, 2, 2), z), false); // in the notch
    assert.equal(rectDansZone(r(20, 20, 2, 2), z), false);
    assert.equal(rectDansZone(r(-1, 1, 3, 2), z), false);
  });
  it('un rectangle dont les quatre coins sont dedans mais que l\'encoche traverse est faux', () => {
    const U: Point[] = [[0, 0], [9, 0], [9, 9], [6, 9], [6, 3], [3, 3], [3, 9], [0, 9]];
    assert.equal(rectDansZone(r(1, 7, 7, 1), { contour: U }), false); // both ends inside, the middle in the notch
    assert.equal(rectDansZone(r(1, 1, 7, 1), { contour: U }), true);
  });
  it('le bord compte comme dedans ; un polygone degenere est faux', () => {
    assert.equal(rectDansZone(r(0, 0, 10, 4), { contour: L }), true);
    assert.equal(rectDansZone(r(0, 0, 1, 1), { contour: [[0, 0], [5, 5]] }), false);
    assert.equal(rectDansZone(r(0, 0, 1, 1), { contour: [] }), false);
  });
  it('ensemble d\'hexagones : dedans, a cheval, dehors, trou, plan', () => {
    const plages = [[-2, 0, 2], [-1, -1, 2], [0, -2, 2], [1, -2, 1], [2, -2, 0]] as const;
    const z: FormeZone = { plages };
    assert.equal(rectDansZone(r(-0.5, -0.4, 1, 0.8), z), true);
    assert.equal(rectDansZone(r(-0.5, -0.4, 8, 0.8), z), false);
    assert.equal(rectDansZone(r(30, 30, 1, 1), z), false);
    assert.equal(rectDansZone(r(-0.5, -0.4, 1, 0.8), { plages: [] }), false);
    // a hole in the middle: the rectangle over the hole is out
    const trou: FormeZone = { plages: [[-1, 0, 1], [0, -1, -1], [0, 1, 1], [1, -1, 0]] };
    assert.equal(rectDansZone(r(-0.4, -0.4, 0.8, 0.8), trou), false);
    // the same rectangle scaled by the plan
    assert.equal(rectDansZone(r(100 - 5, 50 - 4, 10, 8), { plages, plan: { x0: 100, y0: 50, rayon: 10 } }), true);
    assert.equal(rectDansZone(r(100 - 5, 50 - 4, 10, 8), { plages, plan: { x0: 0, y0: 0, rayon: 10 } }), false);
    assert.equal(rectDansZone(r(0, 0, 1, 1), { plages, plan: { x0: 0, y0: 0, rayon: 0 } }), false);
  });
});

describe('placerEtiquettes avec ancres et rectDansZone (deux zones voisines)', () => {
  const mesurer: Mesureur = (t) => ({ largeur: [...t].length * 6, hauteur: 12 });
  // two neighbouring rectangles-ish zones in screen pixels, the second an L
  const A: Point[] = [[20, 20], [200, 20], [200, 120], [20, 120]];
  const B: Point[] = [[200, 20], [380, 20], [380, 60], [260, 60], [260, 160], [200, 160]];
  const vue = { largeur: 400, hauteur: 200 };
  const systeme = { x: 110, y: 70, rayon: 6 };
  const placer = (nomA: string, nomB: string) => {
    const aa = ancreDeZone({ contour: A })!, ab = ancreDeZone({ contour: B })!;
    const corps: CorpsEtiquette[] = [
      { cle: 'sys', genre: 'planete', nom: 'S', ...systeme },
      { cle: 'A', genre: 'zone', nom: nomA, x: aa.x, y: aa.y, rayon: 0 },
      { cle: 'B', genre: 'zone', nom: nomB, x: ab.x, y: ab.y, rayon: 0 },
    ];
    const p = placerEtiquettes(corps, vue, mesurer);
    return { p, A: p.find((e) => e.cle === 'A')!, B: p.find((e) => e.cle === 'B')!, sys: p.find((e) => e.cle === 'sys')! };
  };
  const rect = (e: { x: number; y: number; largeur: number; hauteur: number }): Rect => ({ x: e.x, y: e.y, largeur: e.largeur, hauteur: e.hauteur });
  const rencontre = (a: Rect, b: Rect) => a.x < b.x + b.largeur && b.x < a.x + a.largeur && a.y < b.y + b.hauteur && b.y < a.y + a.hauteur;

  it('chaque nom gardé tient dans son polygone, sans toucher l\'autre ni le disque du système', () => {
    const { A: ea, B: eb, sys } = placer('Marches', 'Confins');
    assert.ok(ea.visible && eb.visible && sys.visible);
    for (const [e, z] of [[ea, A], [eb, B]] as const) assert.equal(rectDansZone(rect(e), { contour: z }), true, e.cle);
    assert.equal(rencontre(rect(ea), rect(eb)), false);
    for (const e of [ea, eb]) {
      const d = Math.hypot(Math.max(e.x, Math.min(systeme.x, e.x + e.largeur)) - systeme.x, Math.max(e.y, Math.min(systeme.y, e.y + e.hauteur)) - systeme.y);
      assert.ok(d >= systeme.rayon, `${e.cle} touche le système`);
    }
  });
  it('un nom qui ne tient pas est cache, jamais deplace hors du polygone', () => {
    const long = 'Un nom de zone beaucoup trop long pour la bande etroite de cette zone en L';
    const { B: eb } = placer('Marches', long);
    // either hidden, or placed by the pass and then kept only if it fits: the screen's rule
    const garde = eb.visible && rectDansZone(rect(eb), { contour: B });
    assert.equal(garde, false);
    if (eb.visible) assert.equal(rectDansZone(rect(eb), { contour: B }), false);
    else assert.equal(eb.largeur, 0);
  });
  it('un nom raccourci par « … » est teste tel que place', () => {
    const { B: eb } = placer('Marches', 'Confins des vents du septentrion');
    if (eb.visible) {
      assert.ok(eb.texte.length <= 'Confins des vents du septentrion'.length);
      assert.equal(eb.largeur, [...eb.texte].length * 6);
      if (eb.texte.endsWith('…')) assert.ok(eb.texte.length < 'Confins des vents du septentrion'.length);
    }
  });
  it('deterministe : memes arguments, meme placement', () => {
    assert.deepEqual(placer('Marches', 'Confins').p, placer('Marches', 'Confins').p);
  });
});

describe('ancreDeZone : plateau d\'egale distance (B-118)', () => {
  it('un rectangle large a son ancre au milieu de la bande, pas au bord de la voisine', () => {
    const a = ancreDeZone({ contour: [[200, 0], [400, 0], [400, 100], [200, 100]] })!;
    assert.ok(Math.abs(a.x - 300) < 1, `x = ${a.x}`);
    assert.ok(Math.abs(a.y - 50) < 1, `y = ${a.y}`);
    const g = ancreDeZone({ contour: [[0, 0], [200, 0], [200, 100], [0, 100]] })!;
    assert.ok(Math.abs(g.x - 100) < 1, `x = ${g.x}`);
  });
  it('un rectangle haut a son ancre au milieu verticalement', () => {
    const a = ancreDeZone({ contour: [[0, 0], [100, 0], [100, 400], [0, 400]] })!;
    assert.ok(Math.abs(a.x - 50) < 1 && Math.abs(a.y - 200) < 1, `${a.x},${a.y}`);
  });
});
