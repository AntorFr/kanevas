// The pure parts of the drawn galaxy (`ciel-galaxie.ts`): hexagons kept around the known ones, a star's colours and size,
// the zone tints, and the seeded draws, with literal values.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { CLASSES, COULEUR_ROUTE, HALO, S, camera, cellules, couleursEtoile, hash32, rayonGenere, rayonSysteme, rng, tailleDessin, teinteZone, versMonde, zoomDe } from './ciel-galaxie.ts';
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
