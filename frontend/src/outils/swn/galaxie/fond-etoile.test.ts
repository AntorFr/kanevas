// The pure background of the galaxy, written from the exit criterion of the task with literal values
// (docs/donnees.md › « Background of the galaxy »). The core is the server's, loaded from the one .wasm.
import assert from 'node:assert/strict';
import { before, describe, it } from 'node:test';
import { chargerModule } from '../../../../../src/wasm/charger.js';
import {
  fondDeLaGalaxie, tuilesVisibles, FONDU_REGION, OPACITE_VOILE_DETAIL, TEINTES_REGION, TEINTE_DE_ZONE,
  TUILE_POUSSIERE_PX, TUILE_REGION_PX, GRAINS_PAR_TUILE, type NoyauFond, type ZoneLue,
} from './fond-etoile.ts';

let noyau: NoyauFond;
before(async () => { noyau = await chargerModule<NoyauFond>('coeur'); });

// One dust tile (0,0) = [0,700[², its centre (350,350) is the hexagon (3,8); region tile (0,0) centre → hexagon (14,38).
const UNE_TUILE = { x0: 10, y0: 10, x1: 690, y1: 690 };
const fond = (k: number, cle = 'alpha', zonesLues: ZoneLue[] = [], vue = UNE_TUILE) => fondDeLaGalaxie({ cle, vue, k, zonesLues, noyau });
const CONTOUR_3_8: [number, number][] = [[0, 4], [8, 4], [8, 12], [0, 12]];
const CONTOUR_LOIN: [number, number][] = [[100, 100], [110, 100], [110, 110], [100, 110]];

describe('constantes et courbes', () => {
  it('fondu des régions : 0 à k=1, 0,6 à 0,25, 1 à 0,1', () => {
    assert.equal(FONDU_REGION(1), 0);
    assert.equal(FONDU_REGION(0.4), 0);
    assert.ok(Math.abs(FONDU_REGION(0.25) - 0.6) < 1e-9);
    assert.equal(FONDU_REGION(0.1), 1);
    assert.equal(FONDU_REGION(0.15), 1);
  });
  it('facteur d’opacité du voile de détail : 1 à k ≥ 0,5, 0,35 à k ≤ 0,1', () => {
    assert.equal(OPACITE_VOILE_DETAIL(1), 1);
    assert.equal(OPACITE_VOILE_DETAIL(0.5), 1);
    assert.ok(Math.abs(OPACITE_VOILE_DETAIL(0.1) - 0.35) < 1e-9);
    assert.ok(Math.abs(OPACITE_VOILE_DETAIL(0.01) - 0.35) < 1e-9);
    assert.ok(Math.abs(OPACITE_VOILE_DETAIL(0.3) - 0.675) < 1e-9);
  });
  it('tuiles et huit teintes nommées', () => {
    assert.equal(TUILE_POUSSIERE_PX, 700);
    assert.equal(TUILE_REGION_PX, 3200);
    assert.deepEqual(TEINTES_REGION.map((t) => t.nom), ['indigo', 'cyan', 'vert', 'or', 'rouge', 'violet', 'orange', 'rose']);
    for (const t of TEINTES_REGION) assert.match(t.couleur, /^#[0-9a-f]{6}$/);
    assert.deepEqual(TEINTE_DE_ZONE, { accent: 'indigo', table: 'vert', ambre: 'or', danger: 'rouge', neutre: 'violet', clair: 'cyan' });
  });
});

describe('tuilesVisibles', () => {
  it('une vue dans une tuile : 1 tuile de poussière ; bornes inclusives et négatifs', () => {
    assert.deepEqual(tuilesVisibles(UNE_TUILE, 1).poussiere, [{ tx: 0, ty: 0 }]);
    assert.equal(tuilesVisibles({ x0: 0, y0: 0, x1: 700, y1: 699 }, 1).poussiere.length, 2);
    assert.deepEqual(tuilesVisibles({ x0: -10, y0: -10, x1: 10, y1: 10 }, 1).poussiere.length, 4);
    assert.deepEqual(tuilesVisibles({ x0: -10, y0: 0, x1: -1, y1: 1 }, 1).poussiere, [{ tx: -1, ty: 0 }]);
  });
  it('les tuiles de région n’existent que tant que le fondu est > 0', () => {
    assert.deepEqual(tuilesVisibles(UNE_TUILE, 1).region, []);
    assert.deepEqual(tuilesVisibles(UNE_TUILE, 0.4).region, []);
    assert.deepEqual(tuilesVisibles(UNE_TUILE, 0.39).region, [{ tx: 0, ty: 0 }]);
  });
});

describe('fondDeLaGalaxie : nombres par tuile', () => {
  it('k=1 : 80 grains et 3 voiles de détail', () => {
    const f = fond(1);
    assert.equal(GRAINS_PAR_TUILE, 80);
    assert.equal(f.grains.length, 80);
    assert.equal(f.voiles.length, 3);
    assert.equal(f.voilesRegion.length, 0);
  });
  it('k=0,25 : 2 voiles ; k=0,1 : 1 voile et aucun grain', () => {
    assert.equal(fond(0.25).voiles.length, 2);
    assert.equal(fond(0.25).grains.length, 80);
    const f = fond(0.1);
    assert.equal(f.voiles.length, 1);
    assert.equal(f.grains.length, 0);
  });
  it('bords des seuils : k=0,3 garde 3 voiles, juste dessous 2 ; k=0,15 garde grains et 2 voiles, juste dessous 1 voile et 0 grain', () => {
    assert.equal(fond(0.3).voiles.length, 3);
    assert.equal(fond(0.299).voiles.length, 2);
    assert.equal(fond(0.15).grains.length, 80);
    assert.equal(fond(0.15).voiles.length, 2);
    assert.equal(fond(0.149).grains.length, 0);
    assert.equal(fond(0.149).voiles.length, 1);
  });
  it('trois voiles de région par tuile de région, opacité = fondu × [0,10 ; 0,18]', () => {
    const f = fond(0.25);
    assert.equal(f.voilesRegion.length, 3);
    for (const v of f.voilesRegion) {
      assert.ok(v.opacite >= 0.6 * 0.10 - 1e-9 && v.opacite <= 0.6 * 0.18 + 1e-9, String(v.opacite));
      assert.ok(v.rayon >= 900 && v.rayon <= 2000);
    }
    for (const v of fond(0.1).voilesRegion) assert.ok(v.opacite >= 0.10 - 1e-9 && v.opacite <= 0.18 + 1e-9);
  });
  it('les voiles de détail restent dans leurs plages de rayon, centres dans la tuile ; grains dans la tuile', () => {
    const f = fond(1);
    for (const v of f.voiles) {
      assert.ok(v.rayon >= 160 && v.rayon <= 490);
      assert.ok(v.x >= 0 && v.x < 700 && v.y >= 0 && v.y < 700);
      assert.ok(v.opacite > 0 && v.opacite <= 1);
    }
    for (const g of f.grains) assert.ok(g.x >= 0 && g.x < 700 && g.y >= 0 && g.y < 700 && g.rayon > 0 && g.opacite > 0 && g.opacite <= 1);
  });
  it('l’opacité d’un voile de détail est multipliée par le facteur du zoom (même voile à 1 et à 0,1)', () => {
    const plein = fond(0.5).voiles[0]!;
    const bas = fond(0.1).voiles[0]!;
    assert.equal(bas.x, plein.x);
    assert.ok(Math.abs(bas.opacite - plein.opacite * 0.35) < 1e-12);
  });
  it('deux tuiles de poussière : 160 grains', () => {
    assert.equal(fond(1, 'alpha', [], { x0: 0, y0: 0, x1: 1000, y1: 10 }).grains.length, 160);
  });
});

describe('déterminisme', () => {
  it('mêmes clé, tuile et zoom : même résultat ; une autre clé : un autre', () => {
    assert.deepEqual(fond(1), fond(1));
    assert.deepEqual(fond(0.25, 'beta'), fond(0.25, 'beta'));
    assert.notDeepEqual(fond(1, 'alpha').grains, fond(1, 'beta').grains);
    assert.notDeepEqual(fond(1, 'alpha').voiles.map((v) => v.x), fond(1, 'beta').voiles.map((v) => v.x));
  });
  it('une tuile garde ses grains quelle que soit la vue qui la contient', () => {
    const seule = fond(1).grains;
    const large = fond(1, 'alpha', [], { x0: -800, y0: -800, x1: 800, y1: 800 }).grains;
    for (const g of seule) assert.ok(large.some((h) => h.x === g.x && h.y === g.y && h.rayon === g.rayon && h.opacite === g.opacite));
  });
  it('pas de Math.random : le résultat ne bouge pas quand il est remplacé', () => {
    const avant = fond(1);
    const r = Math.random;
    Math.random = () => { throw new Error('Math.random'); };
    try { assert.deepEqual(fond(1), avant); } finally { Math.random = r; }
  });
});

describe('teinte des voiles selon les zones lues', () => {
  const couleurs = (vs: { couleur: string }[]) => [...new Set(vs.map((v) => v.couleur))];
  const zone = (couleur: string, extra: Partial<ZoneLue> = {}): ZoneLue => ({ contour: CONTOUR_3_8, couleur, ...extra });
  const ROUGE = '#ef4444';

  it('zone lue de couleur danger contenant le centre : teinte rouge (détail et région)', () => {
    assert.deepEqual(couleurs(fond(0.25, 'alpha', [zone('danger')]).voiles), [ROUGE]);
    // region centre = hexagon (14,38)
    const f = fond(0.25, 'alpha', [{ contour: [[10, 34], [20, 34], [20, 42], [10, 42]], couleur: 'danger' }]);
    assert.deepEqual(couleurs(f.voilesRegion), [ROUGE]);
  });
  it('chaque nom de palette donne sa teinte', () => {
    const attendu: Record<string, string> = { accent: '#6366f1', table: '#34d399', ambre: '#fbbf24', danger: ROUGE, neutre: '#a855f7', clair: '#22d3ee' };
    for (const [nom, hex] of Object.entries(attendu)) assert.deepEqual(couleurs(fond(1, 'beta', [zone(nom)]).voiles), [hex], nom);
  });
  it('zone à plages : teinte rouge si une plage tient l’hexagone (3,8), pas sinon', () => {
    const dedans = fond(1, 'beta', [{ contour: [], plages: [[8, 0, 5]], couleur: 'danger' }]);
    assert.deepEqual(couleurs(dedans.voiles), [ROUGE]);
    const horsQ = fond(1, 'beta', [{ contour: [], plages: [[8, 4, 9]], couleur: 'danger' }]);
    const horsR = fond(1, 'beta', [{ contour: [], plages: [[9, 0, 5]], couleur: 'danger' }]);
    const aucune = fond(1, 'beta');
    assert.deepEqual(horsQ.voiles, aucune.voiles);
    assert.deepEqual(horsR.voiles, aucune.voiles);
    assert.notEqual(couleurs(aucune.voiles)[0], ROUGE);
    assert.deepEqual(couleurs(fond(1, 'beta', [{ contour: [], plages: [[8, 3, 3]], couleur: 'danger' }]).voiles), [ROUGE]);
  });
  it('zone dont le centre n’est pas dedans, ou liste vide : teinte du hash, voile toujours dessiné, rien de la zone', () => {
    const vide = fond(1, 'beta');
    const loin = fond(1, 'beta', [zone('danger', { contour: CONTOUR_LOIN })]);
    assert.equal(vide.voiles.length, 3);
    assert.deepEqual(loin, vide);
    assert.ok(TEINTES_REGION.some((t) => t.couleur === couleurs(vide.voiles)[0]));
    // 'beta' / 'alpha' / 'gamma' draw different hash hues somewhere in the three keys
    const hues = new Set(['alpha', 'beta', 'gamma', 'delta', 'epsilon', 'zeta'].map((c) => couleurs(fond(1, c).voiles)[0]));
    assert.ok(hues.size > 1);
  });
  it('une zone non lue ne teint rien : le ciel est celui d’une liste sans elle, identique pour deux lecteurs', () => {
    const lecteurA = [zone('accent', { contour: CONTOUR_LOIN })];
    const lecteurB: ZoneLue[] = [];
    for (const k of [1, 0.25, 0.1]) assert.deepEqual(fond(k, 'gamma', lecteurA), fond(k, 'gamma', lecteurB));
  });
  it('même liste de zones lues : même ciel (deux lecteurs)', () => {
    assert.deepEqual(fond(0.25, 'alpha', [zone('danger')]), fond(0.25, 'alpha', [zone('danger')]));
  });
  it('plusieurs zones : la première de la liste qui tient le centre l’emporte', () => {
    assert.deepEqual(couleurs(fond(1, 'beta', [zone('danger'), zone('table')]).voiles), [ROUGE]);
    assert.deepEqual(couleurs(fond(1, 'beta', [zone('table'), zone('danger')]).voiles), ['#34d399']);
    assert.deepEqual(couleurs(fond(1, 'beta', [zone('danger', { contour: CONTOUR_LOIN }), zone('table')]).voiles), ['#34d399']);
  });
  it('la teinte ne change ni positions ni rayons ni opacités', () => {
    const a = fond(1, 'beta', [zone('danger')]);
    const b = fond(1, 'beta');
    assert.deepEqual(a.voiles.map(({ couleur: _c, ...r }) => r), b.voiles.map(({ couleur: _c, ...r }) => r));
    assert.deepEqual(a.grains, b.grains);
  });
});

describe('sans noyau', () => {
  it('lève une erreur claire plutôt que de rendre un ciel vide', () => {
    assert.throws(() => fondDeLaGalaxie({ cle: 'a', vue: UNE_TUILE, k: 1, zonesLues: [] }), /preparerFond/);
  });
});
