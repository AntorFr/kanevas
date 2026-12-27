// The pure parts of the drawn galaxy (`ciel-galaxie.ts`): hexagons kept around the known ones, a star's colours and size,
// the zone tints, and the seeded draws, with literal values.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { CLASSES, COULEUR_ROUTE, Ciel, HALO, S, camera, cellules, couleursEtoile, hash32, rayonGenere, rayonSysteme, rng, tailleDessin, teinteZone, versMonde, zoomDe } from './ciel-galaxie.ts';
import { typeDeRoute } from './type-route.ts';

describe('cellules', () => {
  it('un hexagone connu et trois anneaux : 1 + 6 + 12 + 18 hexagones, chacun à son anneau', () => {
    const c = cellules(['0,0'], 3);
    assert.equal(c.length, 37);
    assert.equal(c.filter((x) => x.d === 0).length, 1);
    assert.equal(c.filter((x) => x.d === 1).length, 6);
    assert.equal(c.filter((x) => x.d === 3).length, 18);
    assert.deepEqual(c.find((x) => x.k === '3,0'), { q: 3, r: 0, d: 3, k: '3,0' });
  });
  it('sans halo, les seuls connus, sans doublon', () => {
    assert.deepEqual(cellules(['1,2', '1,2', '0,0'], 0).map((x) => x.k), ['1,2', '0,0']);
  });
  it('le halo est fixé à deux anneaux (AD-halo-fixe-1)', () => assert.equal(HALO, 2));
  it('un seul hexagone connu avec HALO : 19 cases, de d 0 à 2, jamais 3', () => {
    const c = cellules(['0,0'], HALO);
    assert.equal(c.length, 19);
    assert.deepEqual([...new Set(c.map((x) => x.d))].sort(), [0, 1, 2]);
    assert.equal(c.filter((x) => x.d === 2).length, 12);
    assert.ok(!c.some((x) => x.k === '3,0'));
    assert.deepEqual(c.find((x) => x.k === '2,0'), { q: 2, r: 0, d: 2, k: '2,0' });
  });
});

describe('couleursEtoile', () => {
  it('une classe donne son cœur et sa lueur', () => {
    assert.deepEqual(couleursEtoile('M'), ['255,205,160', '255,110,60']);
    assert.deepEqual(couleursEtoile('G'), CLASSES.G);
  });
  it('une couleur libre gagne : la lueur est elle, le cœur pâlit vers le blanc', () => {
    assert.deepEqual(couleursEtoile('M', '#ff0000'), ['255,153,153', '255,0,0']);
  });
  it('sans classe ni couleur valable, une teinte neutre', () => {
    assert.deepEqual(couleursEtoile(undefined, 'rouge'), couleursEtoile(null));
    assert.equal(couleursEtoile('Z').length, 2);
  });
});

describe('tailles et rayons', () => {
  it('la taille stockée [0, 1] va de 0,65 à 2,1', () => {
    assert.equal(tailleDessin(0), 0.65);
    assert.equal(tailleDessin(1), 2.1);
    assert.equal(tailleDessin(7), 2.1);
  });
  it('au zoom 1, un système de taille 1 luit sur 7 px de cœur, une étoile tirée sur 3,6 px', () => {
    assert.equal(rayonSysteme(1, 1), 7);
    assert.equal(rayonGenere(1, 1), 3.6);
  });
  it('au dézoom, le cœur grandit en monde pour rester lisible à l’écran, adouci', () => {
    assert.ok(Math.abs(rayonSysteme(1, 0.2) - (2.4 / 0.2) * 0.92) < 1e-9);
  });
});

describe('repères du monde', () => {
  it('un hexagone fait 64 px de large au zoom 1', () => {
    const [x] = versMonde(1, 0);
    assert.ok(Math.abs(x - 64) < 1e-9);
    assert.ok(Math.abs(S * Math.sqrt(3) - 64) < 1e-9);
  });
  it('la caméra lit le centre et l’échelle de la carte (rayon d’hexagone en px)', () => {
    const c = camera(1, 0, S, 800, 600);
    assert.equal(zoomDe(S), 1);
    assert.ok(Math.abs(c.x - S) < 1e-9);
    assert.ok(Math.abs(c.x1 - c.x0 - 800) < 1e-9);
  });
});

describe('teintes', () => {
  it('chaque nom de palette a sa couleur et ses voiles ; un nom inconnu prend le neutre', () => {
    assert.equal(teinteZone('accent').col, '#4f6bff');
    assert.equal(teinteZone('danger').col, '#ff5a4f');
    assert.deepEqual(teinteZone('inconnu'), teinteZone('neutre'));
  });
  it('une route répertoriée est publique, donc dorée', () => {
    assert.equal(typeDeRoute('Répertoriée'), 'public');
    assert.equal(COULEUR_ROUTE[typeDeRoute('Répertoriée')], '#d9b04a');
    assert.equal(COULEUR_ROUTE[typeDeRoute('Pirate')], '#ff5a4f');
  });
});

describe('tirages', () => {
  it('la même graine rend la même suite', () => {
    const a = rng(hash32('galaxie-1')), b = rng(hash32('galaxie-1'));
    assert.deepEqual([a(), a(), a()], [b(), b(), b()]);
  });
  it('valeurs littérales du hash et du premier tirage', () => {
    assert.equal(hash32(''), hash32(''));
    const r = rng(0)();
    assert.ok(r >= 0 && r < 1);
    assert.notEqual(hash32('a'), hash32('b'));
  });
});

// Restored from fond-etoile.test.ts and fond-etoile-ensemble-besoin.test.ts (v0.64.0), on the sky of carte-allure: « un voile n'est
// teinté que par une zone que le lecteur lit ». The map builds its `Ciel` from the zones the server gave the reader (AD-carte-3), so
// what this class may do is: tint only where the function it is given says a zone lies, and never move a veil because of a tint.
describe('Ciel : la teinte ne vient que des zones données', () => {
  /** Records every gradient of one view: its places and radii (geometry), its colours and its strengths. */
  const peindre = (ciel: Ciel, k: number) => {
    const geometrie: string[] = [], couleurs: string[] = [];
    let courant = '';
    const cx = {
      save() {}, restore() {}, rotate() {}, scale() {}, fillRect() {},
      translate(x: number, y: number) { courant = `${x.toFixed(3)},${y.toFixed(3)}`; },
      createRadialGradient(_a: number, _b: number, _c: number, _d: number, _e: number, r: number) {
        geometrie.push(`${courant} r${r.toFixed(3)}`);
        return { addColorStop(o: number, c: string) { couleurs.push(`${o} ${c}`); } };
      },
      set fillStyle(_v: unknown) {},
    } as unknown as CanvasRenderingContext2D;
    ciel.dessiner(cx, camera(0, 0, S * k, 6000, 6000));
    return { geometrie, couleurs };
  };
  const rgbDe = (c: string) => c.slice(c.indexOf('(') + 1, c.lastIndexOf(',')).split(',').slice(0, 3).join(',');
  const aucune = () => null;
  const tout = (voiles: readonly string[]) => () => voiles;

  it('mêmes graine et zones : le même ciel pour deux lecteurs, à tous les zooms', () => {
    for (const k of [1, 0.25, 0.1]) {
      assert.deepEqual(peindre(new Ciel(hash32('galaxie-3'), tout(['rouge'])), k), peindre(new Ciel(hash32('galaxie-3'), tout(['rouge'])), k));
    }
  });
  it('une autre galaxie (graine) donne un autre ciel', () => {
    assert.notDeepEqual(peindre(new Ciel(hash32('galaxie-3'), aucune), 0.1), peindre(new Ciel(hash32('galaxie-4'), aucune), 0.1));
  });
  it('la teinte d’une zone ne touche ni les places, ni les rayons, ni les forces : seulement les couleurs', () => {
    for (const k of [1, 0.1]) {
      const sans = peindre(new Ciel(hash32('galaxie-3'), aucune), k), avec = peindre(new Ciel(hash32('galaxie-3'), tout(['rouge'])), k);
      assert.deepEqual(avec.geometrie, sans.geometrie);
      assert.equal(avec.couleurs.length, sans.couleurs.length);
      assert.notDeepEqual(avec.couleurs, sans.couleurs);
    }
  });
  it('sur une zone d’ambiance rouge, le ciel tire vers le rouge ; sur une ambiance cyan vers le bleu-vert ; hors zone il est entre les deux', () => {
    // the mean share of each channel over the colours of every gradient stop 0 (regions and veils)
    const teinte = (voilesDe: () => readonly string[] | null) => {
      const t = [0, 0, 0]; let n = 0;
      for (const c of peindre(new Ciel(hash32('galaxie-3'), voilesDe), 0.1).couleurs.filter((x) => x.startsWith('0 '))) {
        const v = rgbDe(c.slice(2)).split(',').map(Number) as [number, number, number], s = v[0] + v[1] + v[2];
        for (let i = 0; i < 3; i++) t[i]! += v[i]! / s; n++;
      }
      return t.map((x) => x / n) as [number, number, number];
    };
    const rouge = teinte(tout(['rouge'])), cyan = teinte(tout(['cyan'])), libre = teinte(aucune);
    assert.ok(rouge[0] > libre[0] + 0.02 && libre[0] > cyan[0] + 0.02, `rouge ${rouge[0]} > libre ${libre[0]} > cyan ${cyan[0]}`);
    assert.ok(cyan[2] > libre[2] && libre[2] > rouge[2], `bleu ${cyan[2]} > ${libre[2]} > ${rouge[2]}`);
  });
});
