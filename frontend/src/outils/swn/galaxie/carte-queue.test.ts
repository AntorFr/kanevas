// Comet tails as label obstacles (B-89): the placement never sits on a tail; `traceComete` is the reference map's traced comet
// (carte-allure, systeme.html `comete`) and `obstaclesDeTrace` what its tails cover.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { placerEtiquettes, type CorpsEtiquette, type Mesureur, type Obstacle } from './etiquettes.ts';
import { PORTEE_COURONNE } from './carte-geometrie.ts';
import { U_REF, echelleComete, obstaclesDeTrace, traceComete } from './ciel-systeme.ts';
import { U } from './carte-geometrie.ts';

const mesurer: Mesureur = (t) => ({ largeur: [...t].length * 6, hauteur: 12 });
const vue = { largeur: 400, hauteur: 300 };
type Queue = Extract<Obstacle, { type: 'queue' }>;

// Independent check: the tail's real extent, walked every half pixel (distance from the rectangle to the axis point vs the half-width there).
function toucheLaQueue(e: { x: number; y: number; largeur: number; hauteur: number }, q: Queue): boolean {
  for (let s = 0; s <= q.longueur; s += 0.5) {
    const t = s / q.longueur, px = q.x + q.dx * s, py = q.y + q.dy * s;
    const cx = Math.max(e.x, Math.min(px, e.x + e.largeur)), cy = Math.max(e.y, Math.min(py, e.y + e.hauteur));
    if (Math.hypot(cx - px, cy - py) < q.r0 + (q.r1 - q.r0) * t) return true;
  }
  return false;
}

describe('obstacle queue de comète', () => {
  const comete: CorpsEtiquette = { cle: 'c', genre: 'comete', nom: 'Comète de Halley', x: 200, y: 150, rayon: 7 };
  // A tail going straight down from the comet: exactly where the preferred side (below) would put the label.
  const bas: Queue = { type: 'queue', x: 200, y: 150, dx: 0, dy: 1, longueur: 80, r0: 4, r1: 20 };

  it('la place préférée sous le corps, prise par la queue, est quittée', () => {
    const e = placerEtiquettes([comete], vue, mesurer, [bas])[0]!;
    assert.ok(e.visible);
    assert.equal(toucheLaQueue(e, bas), false);
  });
  it('sans la queue, la même étiquette est sous le corps (le test ci-dessus déplace bien quelque chose)', () => {
    const e = placerEtiquettes([comete], vue, mesurer)[0]!;
    assert.ok(e.visible && e.y >= 157 && toucheLaQueue(e, bas));
  });
  it('un rectangle posé au bout de la queue (large, loin de l’axe) la touche : écarté', () => {
    // 15 px along the axis, the half-width is ~7: a label 5 px beside the axis is on the tail.
    const q: Queue = { type: 'queue', x: 100, y: 100, dx: 1, dy: 0, longueur: 60, r0: 3, r1: 30 };
    const corps: CorpsEtiquette = { cle: 'x', genre: 'planete', nom: 'Astre', x: 60, y: 100, rayon: 4 };
    for (const e of placerEtiquettes([corps], vue, mesurer, [q]).filter((r) => r.visible)) assert.equal(toucheLaQueue(e, q), false);
  });
  it('la queue est une ligne de disques : la partie étroite près de la tête compte autant que la large', () => {
    const q: Queue = { type: 'queue', x: 200, y: 150, dx: 0, dy: -1, longueur: 100, r0: 2, r1: 40 };
    const c: CorpsEtiquette = { cle: 'p', genre: 'planete', nom: 'Planète', x: 200, y: 150, rayon: 9 };
    const e = placerEtiquettes([c], vue, mesurer, [q])[0]!;
    assert.ok(e.visible);
    assert.equal(toucheLaQueue(e, q), false);
  });
  it('queue de longueur nulle ou rayons nuls : ne plante pas et ne bloque rien', () => {
    const q: Queue = { type: 'queue', x: 0, y: 0, dx: 1, dy: 0, longueur: 0, r0: 0, r1: 0 };
    const c: CorpsEtiquette = { cle: 'p', genre: 'planete', nom: 'Planète', x: 200, y: 150, rayon: 9 };
    assert.deepEqual(placerEtiquettes([c], vue, mesurer, [q]), placerEtiquettes([c], vue, mesurer));
  });
  it('une queue qui couvre toute la vue replie l’étiquette, et deux appels donnent le même résultat', () => {
    const q: Queue = { type: 'queue', x: 0, y: 150, dx: 1, dy: 0, longueur: 400, r0: 400, r1: 400 };
    const a = placerEtiquettes([comete], vue, mesurer, [q]);
    assert.equal(a[0]!.visible, false);
    assert.deepEqual(placerEtiquettes([comete], vue, mesurer, [q]), a);
  });
  it('les queues réelles d’une comète : aucune étiquette de la fixture ne les touche, à 390 et 1280 px', () => {
    for (const [l, h] of [[390, 700], [1280, 720]] as const) {
      const cx = l / 2, cy = h / 2;
      const qs = obstaclesDeTrace(cx, cy, traceComete(cx, cy, 0.6, -0.8, -1, undefined, 1));
      const corps: CorpsEtiquette[] = [{ cle: 'c', genre: 'comete', nom: 'Astre sans nom', x: cx, y: cy, rayon: 7 }];
      for (let i = 0; i < 8; i++) corps.push({ cle: `p${i}`, genre: 'planete', nom: `Astre sans nom ${i}`, x: cx + Math.cos(i) * 90, y: cy + Math.sin(i) * 90, rayon: 6 });
      for (const e of placerEtiquettes(corps, { largeur: l, hauteur: h }, mesurer, qs).filter((r) => r.visible)) {
        for (const q of qs) assert.equal(toucheLaQueue(e, q), false, `${e.cle} sur la queue à ${l}px`);
      }
    }
  });
});

describe('traceComete : la comète tracée de la carte de référence', () => {
  const proche = (a: number, b: number, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} ≉ ${b}`);
  // Default aspect, head at (10, 20), away from the star along (1, 0), n = (0, 1), reference zoom 1: L = 0,55 × 1,4 × 130 = 100,1.
  const t = traceComete(10, 20, 1, 0, 1, undefined, 1);

  it('longueur 100,1 ; poussière courbée de 0,2 × 0,35 × L = 7,007 du côté n ; gaz droit, 1,25 fois plus long', () => {
    proche(t.longueur, 100.1);
    proche(t.poussiere.bout[0], 110.1); proche(t.poussiere.bout[1], 27.007);
    proche(t.gaz.bout[0], 135.125); proche(t.gaz.bout[1], 20);
  });
  it('largeurs : poussière 1,5 px à la tête et 1,5 + 0,2 × 0,5 × L = 11,51 au bout ; gaz 1 puis 1 + 0,035 × L = 4,5035', () => {
    const demi = (q: typeof t.poussiere, i: number) => Math.hypot(q.contour[i]![0] - q.axe[i]![0], q.contour[i]![1] - q.axe[i]![1]);
    proche(demi(t.poussiere, 0), 1.5); proche(demi(t.poussiere, 16), 11.51);
    proche(demi(t.gaz, 0), 1); proche(demi(t.gaz, 16), 4.5035);
    assert.equal(t.poussiere.contour.length, 34);
  });
  it('couleurs et opacités par défaut ; tête de rayon 3 + 3 × 1 = 6', () => {
    assert.equal(t.poussiere.rgb, '242,227,192'); proche(t.poussiere.alpha, 0.385);
    assert.equal(t.gaz.rgb, '127,184,255'); proche(t.gaz.alpha, 0.35);
    assert.deepEqual(t.tete, { rayon: 6, rgb: '191,232,255' });
  });
  it('traîne −1 : la poussière se courbe de l’autre côté, le gaz ne bouge pas', () => {
    const m = traceComete(10, 20, 1, 0, -1, undefined, 1);
    proche(m.poussiere.bout[1], 12.993);
    assert.deepEqual(m.gaz.bout, t.gaz.bout);
  });
  it('le zoom de référence 2 double tout autour de la tête', () => {
    const d = traceComete(10, 20, 1, 0, 1, undefined, 2);
    proche(d.longueur, 200.2); proche(d.gaz.bout[0], 10 + 2 * 125.125); proche(d.poussiere.bout[1], 20 + 2 * 7.007);
    assert.equal(d.tete.rayon, 12);
  });
  it('les réglages de la comète remplacent les défauts ; une couleur ou un nombre invalide garde le défaut', () => {
    const r = traceComete(0, 0, 0, -1, 1, { longueur: 1, couleur: '#ff0000', gaz: 'bleu', tete: 'x', force_poussiere: 1 }, 1);
    proche(r.longueur, 182); proche(r.gaz.bout[0], 0); proche(r.gaz.bout[1], -227.5);
    assert.deepEqual(r.tete, { rayon: 6, rgb: '255,0,0' });
    assert.equal(r.gaz.rgb, '127,184,255'); proche(r.poussiere.alpha, 0.55);
  });
});

describe('traceComete : un aspect hors bornes ou non numérique', () => {
  const aspects: Record<string, unknown>[] = [
    { longueur: 99, ouverture: -4, tete: 'x', courbure: Number.NaN, sens: 'y' }, { longueur: Number.POSITIVE_INFINITY }, {},
  ];
  for (const aspect of aspects) for (const traine of [1, -1] as const) {
    it(`${JSON.stringify(aspect)}, traîne ${traine} : deux queues finies, devant elles de quoi poser un obstacle, sans NaN`, () => {
      const t = traceComete(5, 5, 0.6, -0.8, traine, aspect, 1);
      for (const q of [t.poussiere, t.gaz]) for (const v of [...q.contour.flat(), ...q.axe.flat(), ...q.bout, q.alpha]) assert.ok(Number.isFinite(v), `${v}`);
      assert.ok(t.longueur > 0 && Number.isFinite(t.longueur));
      assert.ok(t.tete.rayon > 0 && Number.isFinite(t.tete.rayon));
      const o = obstaclesDeTrace(5, 5, t);
      assert.equal(o.length, 2);
      for (const q of o) {
        for (const v of [q.dx, q.dy, q.longueur, q.r0, q.r1]) assert.ok(Number.isFinite(v), `${v}`);
        assert.ok(q.longueur > 0 && q.r0 > 0 && q.r1 >= q.r0);
      }
    });
  }
});

describe('echelleComete : la taille de l’image de la comète de référence', () => {
  const proche = (a: number, b: number, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} ≉ ${b}`);
  const zoom1 = U_REF / U; // the reference's zoom 1
  it('au zoom 1 de la référence : 1,35 au centre, 1 à 0,47 de la transition, 0,55 au-delà de la transition', () => {
    proche(echelleComete(0, 12, zoom1), 1.35);
    proche(echelleComete(5.6, 12, zoom1), 1);
    proche(echelleComete(12, 12, zoom1), 0.6);
    proche(echelleComete(30, 12, zoom1), 0.55);
  });
  it('sans transition, le facteur vaut 1 ; une orbite non numérique aussi', () => {
    proche(echelleComete(8, 0, zoom1), 1);
    proche(echelleComete(Number.NaN, 12, zoom1), 1);
  });
  it('dézoomé, l’image ne descend pas sous 64 px : l’échelle reste à 64 / 130 × le facteur', () => {
    proche(echelleComete(30, 12, zoom1 / 10), (64 / 130) * 0.55);
  });
});

describe('obstaclesDeTrace', () => {
  const proche = (a: number, b: number, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} ≉ ${b}`);
  it('une corde par queue depuis la tête, 2 px à la tête, aussi large que la queue au bout', () => {
    const [poussiere, gaz] = obstaclesDeTrace(10, 20, traceComete(10, 20, 1, 0, 1, undefined, 1));
    assert.equal(gaz!.x, 10); assert.equal(gaz!.y, 20);
    proche(gaz!.dx, 1); proche(gaz!.dy, 0); proche(gaz!.longueur, 125.125); assert.equal(gaz!.r0, 2); proche(gaz!.r1, 4.5035);
    proche(poussiere!.longueur, Math.hypot(100.1, 7.007)); proche(poussiere!.r1, 11.51);
  });
  it('une comète sans longueur ne couvre rien', () => {
    assert.deepEqual(obstaclesDeTrace(0, 0, traceComete(0, 0, 1, 0, 1, { longueur: 0 }, 1)), []);
  });
});

describe('couronne', () => {
  it('la portée de la couronne est 0,9', () => assert.equal(PORTEE_COURONNE, 0.9));
});
