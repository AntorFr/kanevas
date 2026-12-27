// carte-allure (2026-12-17): the core's stone sheets on the system map, as the reference draws its stones (systeme.html `rocher`):
// one sheet per material, asked once; a stone is its cell, turned so its lit side (the left) faces the star, the stand-in until then.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { PlanchesRochers } from './carte-rochers.ts';
import { CASE_ROCHER, MARGE_ROCHER, dessinerRocs, tailleRoc, type Roc } from './ciel-systeme.ts';
import { U } from './carte-geometrie.ts';

const attendre = () => new Promise((r) => setTimeout(r, 0));

describe('PlanchesRochers : une planche par matière, demandée une fois', () => {
  it('rien tant que la planche n’est pas là ; une seule demande ; prévenu une fois quand elle arrive', async () => {
    const demandes: string[] = [];
    let rappels = 0;
    const p = new PlanchesRochers(async (m) => { demandes.push(m); return new Uint8Array(4 * 4 * 4); }, () => ({ marque: 'image' }) as never);
    assert.equal(p.planche('roche', () => rappels++), undefined);
    assert.equal(p.planche('roche', () => rappels++), undefined);
    await attendre();
    assert.deepEqual(demandes, ['roche']);
    assert.equal(rappels, 1);
    assert.deepEqual(p.planche('roche', () => rappels++), { marque: 'image' });
  });
  it('une matière que le cœur refuse n’a jamais de planche et n’est pas redemandée', async () => {
    let n = 0;
    const p = new PlanchesRochers(async () => { n++; throw new Error('unknown material'); });
    p.planche('bois', () => {});
    await attendre();
    assert.equal(p.planche('bois', () => {}), undefined);
    await attendre();
    assert.equal(n, 1);
  });
});

/** A canvas context that records what is drawn. */
function contexte() {
  const appels: { f: string; a: unknown[] }[] = [];
  const g = new Proxy({}, {
    get: (_, f: string) => (f === 'createLinearGradient' ? () => ({ addColorStop() {} }) : (...a: unknown[]) => { appels.push({ f, a }); }),
    set: () => true,
  }) as unknown as CanvasRenderingContext2D;
  return { g, appels };
}

describe('dessinerRocs : la pierre du cœur, comme la référence', () => {
  const echelle = 4 * (2 * 130) / U; // a zoom where a stone of size 6 is well past a grain
  const roc: Roc = { x: 100, y: 50, s: 6, mat: 'fer', i: 6, flip: true };
  const ecran = (x: number, y: number): [number, number] => [x, y];

  it('sa case de la planche (i = 6 : colonne 2, rangée 1), à la taille de la référence, tournée vers l’étoile et retournée', () => {
    const { g, appels } = contexte();
    const image = { planche: 'fer' } as unknown as CanvasImageSource;
    dessinerRocs(g, [roc], ecran, echelle, [100, 150], 400, 300, (m) => (m === 'fer' ? image : undefined));
    const e = tailleRoc(6, echelle), c = e * MARGE_ROCHER;
    const dessin = appels.find((a) => a.f === 'drawImage');
    assert.ok(dessin, 'la pierre est une image');
    assert.deepEqual(dessin.a, [image, 2 * CASE_ROCHER, CASE_ROCHER, CASE_ROCHER, CASE_ROCHER, -c, -c, 2 * c, 2 * c]);
    // the star is straight below (+y): the lit left side turns toward it, a turn of atan2(1, 0) + π
    const tour = appels.find((a) => a.f === 'rotate');
    assert.ok(tour && Math.abs((tour.a[0] as number) - (Math.PI / 2 + Math.PI)) < 1e-9, `rotation ${tour?.a[0]}`);
    assert.deepEqual(appels.find((a) => a.f === 'scale')?.a, [1, -1]);
    assert.ok(!appels.some((a) => a.f === 'fill'), 'pas de pierre de remplacement');
  });
  it('sans planche, la pierre de remplacement (un polygone ombré) ; trop petite, un grain', () => {
    const { g, appels } = contexte();
    dessinerRocs(g, [roc], ecran, echelle, [100, 150], 400, 300, () => undefined);
    assert.ok(appels.some((a) => a.f === 'fill') && !appels.some((a) => a.f === 'drawImage'));
    const petit = contexte();
    dessinerRocs(petit.g, [{ ...roc, s: 0.1 }], ecran, echelle, [100, 150], 400, 300, () => ({}) as CanvasImageSource);
    assert.ok(petit.appels.some((a) => a.f === 'fillRect') && !petit.appels.some((a) => a.f === 'drawImage'));
  });
});
