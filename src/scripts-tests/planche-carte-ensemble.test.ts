// The proof that the render does not move (kanevas-carte-normes, exit criterion as amended on 2026-12-24, AD-normes-1), seen from
// outside the board's `comparer` command: maps identical on the decoded RGBA, 3D views within 100 px of 40 levels on any channel,
// the night face excluded. Synthetic PNG; no product, no server.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { after, describe, test } from 'node:test';
import { deflateSync } from 'node:zlib';
import { lireTmp } from '../routes/fichiers-temporaires.js'; // what `comparer` wrote is temporary (AD-sous-systeme-5)

type Pixel = [number, number, number, number];
const L = 40;
const H = 30;
const GRIS: Pixel = [120, 120, 120, 255];
const NOIR: Pixel = [0, 0, 0, 255];

function crc(b: Buffer): number {
  let c = ~0;
  for (const x of b) { c ^= x; for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1)); }
  return ~c >>> 0;
}
function bloc(nom: string, d: Buffer): Buffer {
  const l = Buffer.alloc(4); l.writeUInt32BE(d.length);
  const t = Buffer.concat([Buffer.from(nom, 'latin1'), d]);
  const c = Buffer.alloc(4); c.writeUInt32BE(crc(t));
  return Buffer.concat([l, t, c]);
}
/** A PNG `l`×`h` whose pixel i is `pixel(i)`. */
function png(pixel: (i: number) => Pixel, { l = L, h = H, niveau = 6 } = {}): Buffer {
  const brut = Buffer.alloc(h * (l * 4 + 1));
  for (let y = 0; y < h; y++) for (let x = 0; x < l; x++) brut.set(pixel(y * l + x), y * (l * 4 + 1) + 1 + x * 4);
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(l, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), bloc('IHDR', ihdr),
    bloc('IDAT', deflateSync(brut, { level: niveau })), bloc('IEND', Buffer.alloc(0))]);
}
/** `base` everywhere, the `n` first pixels replaced by `autre`. */
const retouche = (base: Pixel, n: number, autre: Pixel) => png((i) => (i < n ? autre : base));
const uni = (p: Pixel) => png(() => p);

const dossiers: string[] = [];
after(() => { for (const d of dossiers) rmSync(d, { recursive: true, force: true }); });

function comparer(vues: Record<string, [Buffer, Buffer]>) {
  const dir = mkdtempSync(join(tmpdir(), 'planche-carte-ensemble-'));
  dossiers.push(dir);
  for (const s of ['avant', 'apres']) mkdirSync(join(dir, s));
  for (const [id, [a, b]] of Object.entries(vues)) {
    writeFileSync(join(dir, 'avant', `${id}.png`), a);
    writeFileSync(join(dir, 'apres', `${id}.png`), b);
  }
  const page = join(dir, 'page.md');
  const r = spawnSync(process.execPath, [resolve('scripts/planche-carte.mjs'), 'comparer', '--sortie', dir, '--page', page], { encoding: 'utf8', timeout: 120000 });
  return { code: r.status, sortie: r.stdout + r.stderr, page: () => lireTmp(page) };
}

const CARTE = 'sombre-systeme-double-ouvert-390x844';
const VUE_3D = 'sombre-3d-tellurique-seule-1280x800';

describe('planche-carte comparer · le critère amendé (100 px, 40 niveaux)', () => {
  test('nominal : cartes identiques et vue 3D à la borne exacte, code 0 et page qui nomme la borne', () => {
    const r = comparer({
      [CARTE]: [uni(GRIS), uni(GRIS)],
      [VUE_3D]: [uni(GRIS), retouche(GRIS, 100, [160, 80, 160, 255])],
    });
    assert.equal(r.code, 0, r.sortie);
    assert.match(r.page(), /at most 100 differing pixels, each by at most 40 levels/);
    assert.match(r.page(), /All 2 views pass/);
  });

  test('bord : un seul canal à 41 niveaux suffit à sortir la vue 3D de sa borne', () => {
    for (const autre of [[161, 120, 120, 255], [120, 79, 120, 255], [120, 120, 161, 255], [120, 120, 120, 214]] as Pixel[]) {
      const r = comparer({ [VUE_3D]: [uni(GRIS), retouche(GRIS, 1, autre)] });
      assert.equal(r.code, 1, `${autre}: ${r.sortie}`);
      assert.match(r.sortie, /sombre-3d-tellurique-seule-1280x800: 1 px \(up to 41 levels\)/);
    }
  });

  test('exclusion : sur une carte à 390 px, un niveau sur le seul canal alpha est un écart', () => {
    const r = comparer({ [CARTE]: [uni(GRIS), retouche(GRIS, 1, [120, 120, 120, 254])] });
    assert.equal(r.code, 1, r.sortie);
    assert.match(r.sortie, /sombre-systeme-double-ouvert-390x844: 1 px/);
  });

  test('exclusion : une lueur d’un seul canal apparue sur la face nocturne est comptée, pas exclue', () => {
    const r = comparer({ [VUE_3D]: [uni(NOIR), retouche(NOIR, 1, [0, 0, 41, 255])] });
    assert.equal(r.code, 1, r.sortie);
    assert.match(r.sortie, /: 1 px \(up to 41 levels\)/);
  });

  test('bord : deux PNG d’octets différents et de mêmes pixels sont identiques', () => {
    const a = png(() => GRIS, { niveau: 0 });
    const b = png(() => GRIS, { niveau: 9 });
    assert.notDeepEqual(a, b);
    const r = comparer({ [CARTE]: [a, b] });
    assert.equal(r.code, 0, r.sortie);
  });

  test('échec : une vue 3D qui change de taille ne passe pas', () => {
    const r = comparer({ [VUE_3D]: [uni(GRIS), png(() => GRIS, { l: L + 1 })] });
    assert.equal(r.code, 1, r.sortie);
    assert.match(r.sortie, /sombre-3d-tellurique-seule-1280x800/);
  });
});
