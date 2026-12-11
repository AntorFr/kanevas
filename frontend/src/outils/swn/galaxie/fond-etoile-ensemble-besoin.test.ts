// Feature kanevas-carte-rendu-galaxie-fond, written from the exit criterion (amended 2026-11-23) and the « Livre » alone,
// with literal expectations: counts and fades at k = 1 / 0,25 / 0,1, two readers, tint by readable zones only.
import assert from 'node:assert/strict';
import { before, describe, it } from 'node:test';
import { chargerModule } from '../../../../../src/wasm/charger.js';
import { fondDeLaGalaxie, type NoyauFond, type ZoneLue } from './fond-etoile.ts';

let noyau: NoyauFond;
before(async () => { noyau = await chargerModule<NoyauFond>('coeur'); });

const HUIT = ['#6366f1', '#22d3ee', '#34d399', '#fbbf24', '#ef4444', '#a855f7', '#fb923c', '#f472b6'];
const UNE_TUILE = { x0: 10, y0: 10, x1: 690, y1: 690 };
const fond = (k: number, cle = 'alpha', zonesLues: ZoneLue[] = []) => fondDeLaGalaxie({ cle, vue: UNE_TUILE, k, zonesLues, noyau });
const TOUT: [number, number][] = [[-300, -300], [300, -300], [300, 300], [-300, 300]];
const LOIN: [number, number][] = [[1000, 1000], [1010, 1000], [1010, 1010], [1000, 1010]];
const teintes = (vs: { couleur: string }[]) => [...new Set(vs.map((v) => v.couleur))];
const proche = (a: number, b: number) => Math.abs(a - b) < 1e-9;

describe('B-117 fond de la galaxie : comptes et atténuations aux trois niveaux', () => {
  it('k = 1 : 3 voiles de détail, 80 grains, aucune grande région', () => {
    const f = fond(1);
    assert.equal(f.voiles.length, 3);
    assert.equal(f.grains.length, 80);
    assert.equal(f.voilesRegion.length, 0);
  });
  it('k = 0,25 : 2 voiles de détail, 3 voiles de région au fondu 0,6', () => {
    const f = fond(0.25);
    assert.equal(f.voiles.length, 2);
    assert.equal(f.voilesRegion.length, 3);
    for (const v of f.voilesRegion) assert.ok(v.opacite >= 0.06 - 1e-9 && v.opacite <= 0.108 + 1e-9, String(v.opacite));
  });
  it('k = 0,1 : 1 voile de détail, grandes régions pleines (0,10 à 0,18)', () => {
    const f = fond(0.1);
    assert.equal(f.voiles.length, 1);
    assert.equal(f.voilesRegion.length, 3);
    for (const v of f.voilesRegion) {
      assert.ok(v.opacite >= 0.1 - 1e-9 && v.opacite <= 0.18 + 1e-9);
      assert.ok(v.rayon >= 900 && v.rayon <= 2000);
    }
  });
  it('bords : 0,4 sans région, 0,3 garde 3 voiles, 0,299 en garde 2, 0,149 en garde 1', () => {
    assert.equal(fond(0.4).voilesRegion.length, 0);
    assert.equal(fond(0.39).voilesRegion.length, 3);
    assert.equal(fond(0.3).voiles.length, 3);
    assert.equal(fond(0.299).voiles.length, 2);
    assert.equal(fond(0.149).voiles.length, 1);
  });
  it('opacité d’un voile de détail : facteur 1 à 0,5, 0,59375 à 0,25, 0,35 à 0,1 (même voile)', () => {
    const a = fond(0.5).voiles[0]!;
    const b = fond(0.25).voiles[0]!;
    const c = fond(0.1).voiles[0]!;
    assert.ok(a.opacite >= 0.08 && a.opacite <= 0.16);
    assert.ok(proche(b.opacite, a.opacite * 0.59375));
    assert.ok(proche(c.opacite, a.opacite * 0.35));
  });
  it('rayons des voiles de détail entre 160 et 490', () => {
    for (const v of fond(1).voiles) assert.ok(v.rayon >= 160 && v.rayon <= 490);
  });
});

describe('deux lecteurs au même zoom voient les mêmes tuiles', () => {
  it('mêmes clé, zoom et zones lues : mêmes grains et voiles aux trois niveaux', () => {
    for (const k of [1, 0.25, 0.1]) assert.deepEqual(fond(k, 'sol', [{ contour: TOUT, couleur: 'table' }]), fond(k, 'sol', [{ contour: TOUT, couleur: 'table' }]));
  });
  it('une autre galaxie (clé) donne un autre ciel', () => {
    assert.notDeepEqual(fond(1, 'sol').grains, fond(1, 'vega').grains);
  });
});

describe('un voile n’est teinté que par une zone que le lecteur lit', () => {
  it('zone lue qui contient la tuile : teinte de sa couleur (danger = #ef4444, table = #34d399)', () => {
    assert.deepEqual(teintes(fond(1, 'sol', [{ contour: TOUT, couleur: 'danger' }]).voiles), ['#ef4444']);
    assert.deepEqual(teintes(fond(1, 'sol', [{ contour: TOUT, couleur: 'table' }]).voiles), ['#34d399']);
    assert.deepEqual(teintes(fond(0.25, 'sol', [{ contour: TOUT, couleur: 'danger' }]).voilesRegion), ['#ef4444']);
  });
  it('une zone lue qui ne contient pas la tuile ne teint rien : même ciel qu’une liste vide', () => {
    for (const k of [1, 0.25, 0.1]) assert.deepEqual(fond(k, 'sol', [{ contour: LOIN, couleur: 'danger' }]), fond(k, 'sol', []));
  });
  it('hors de toute zone lue : tuile dessinée, teinte parmi les huit de TEINTES_REGION, détail et région', () => {
    for (const cle of ['sol', 'vega', 'altair', 'rigel', 'deneb']) {
      const f = fond(0.25, cle, []);
      assert.equal(f.voiles.length, 2, cle);
      assert.equal(f.voilesRegion.length, 3, cle);
      for (const v of [...f.voiles, ...f.voilesRegion]) assert.ok(HUIT.includes(v.couleur), `${cle} ${v.couleur}`);
    }
  });
  it('hors zone : les teintes varient d’une galaxie à l’autre (hash, pas une teinte fixe)', () => {
    const vues = new Set(['sol', 'vega', 'altair', 'rigel', 'deneb', 'mira', 'cetus', 'lyra'].map((c) => fond(1, c, []).voiles[0]!.couleur));
    assert.ok(vues.size >= 2);
  });
  it('la teinte ne touche ni positions, ni rayons, ni opacités, ni grains', () => {
    const a = fond(1, 'sol', [{ contour: TOUT, couleur: 'danger' }]);
    const b = fond(1, 'sol', []);
    assert.deepEqual(a.grains, b.grains);
    assert.deepEqual(a.voiles.map(({ couleur: _c, ...r }) => r), b.voiles.map(({ couleur: _c, ...r }) => r));
  });
});
