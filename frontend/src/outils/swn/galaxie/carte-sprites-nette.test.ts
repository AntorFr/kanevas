// E-23 (rouge-kanevas-navigation-univers-11-comete-nette): `Sprites.nette` says when the sharp top view is drawn alone at full
// opacity — false with nothing, with the blurred version only, or during the fade; true once the fade is over (or at once under
// reduced motion). It must agree with `couches`, which it reads from.
import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { Sprites, COTE_FLOU, FONDU_MS } from './carte-sprites.ts';

const g = globalThis as unknown as Record<string, unknown>;
const sauve = { document: g.document, ImageData: g.ImageData };

beforeEach(() => {
  g.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ({ putImageData() {} }) }) };
  g.ImageData = class { constructor(public data: Uint8ClampedArray, public width: number, public height: number) {} };
});
afterEach(() => { g.document = sauve.document; g.ImageData = sauve.ImageData; });

const octets = (cote: number) => new Uint8Array(cote * cote * 4);
const attendre = async (ok: () => boolean) => { for (let i = 0; i < 200 && !ok(); i++) await new Promise((r) => setTimeout(r, 5)); };

async function pret(reduit: boolean, cote = 64) {
  let dessins = 0;
  const s = new Sprites(async (_a, c) => octets(c), () => { dessins++; }, reduit, () => assert.fail('le cœur ne doit pas échouer'));
  return { s, dessins: () => dessins, demander: async (cle = 'c') => { s.demander(cle, 'a', cote); await attendre(() => dessins >= 2); } };
}

describe('Sprites.nette', () => {
  it('false quand rien n’est dessiné pour ce corps', async () => {
    const { s } = await pret(false);
    assert.equal(s.nette('c', 64, 1e9), false);
  });

  it('false tant que seule la version floue existe, bien que couches rende une couche d’alpha 1', async () => {
    let libere!: () => void;
    const bloque = new Promise<void>((r) => { libere = r; });
    let dessins = 0;
    const s = new Sprites(async (_a, c) => { if (c !== COTE_FLOU) await bloque; return octets(c); }, () => { dessins++; }, false, () => {});
    s.demander('c', 'a', 64);
    await attendre(() => dessins >= 1);
    const maintenant = performance.now() + 10 * FONDU_MS;
    const couches = s.couches('c', 64, maintenant);
    assert.equal(couches.length, 1);
    assert.equal(couches[0].alpha, 1);
    assert.equal(s.nette('c', 64, maintenant), false);
    libere();
    await attendre(() => dessins >= 2);
    s.arreter();
  });

  it('false pendant le fondu, true une fois les 160 ms écoulées, et couches rend alors la seule image nette', async () => {
    const { s, demander } = await pret(false);
    await demander();
    const depuis = performance.now();
    assert.equal(s.nette('c', 64, depuis), false);
    assert.equal(s.nette('c', 64, depuis + FONDU_MS / 2), false);
    assert.equal(s.nette('c', 64, depuis + FONDU_MS + 50), true);
    assert.equal(s.couches('c', 64, depuis + FONDU_MS + 50).length, 1);
    s.arreter();
  });

  it('true tout de suite en mouvement réduit', async () => {
    const { s, demander } = await pret(true);
    await demander();
    assert.equal(s.nette('c', 64, performance.now()), true);
    s.arreter();
  });

  it('false pour un autre corps que celui dessiné', async () => {
    const { s, demander } = await pret(true);
    await demander();
    assert.equal(s.nette('autre', 64, performance.now() + 10 * FONDU_MS), false);
    s.arreter();
  });
});
