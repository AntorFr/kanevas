// `scripts/planche-carte.mjs comparer` (AD-normes-1), played on synthetic PNG: the maps are compared pixel for pixel, the 3D views
// alone within 100 px by 40 levels, the night face excluded; the exit code and the page say which view fails and by how much.
// No product, no server: `comparer` only decodes the two series and draws JPEG with the system's Chromium.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { after, describe, test } from 'node:test';
import { deflateSync } from 'node:zlib';
import { existeTmp, lireTmp } from '../routes/fichiers-temporaires.js'; // what `comparer` wrote is temporary (AD-sous-systeme-5)

const RACINE = resolve('.');
const L = 20;
const H = 20;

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
/** A PNG L×H whose pixel i is `grise(i)` on its three channels. */
function png(grise: (i: number) => number): Buffer {
  const brut = Buffer.alloc(H * (L * 4 + 1));
  for (let y = 0; y < H; y++) for (let x = 0; x < L; x++) {
    const o = y * (L * 4 + 1) + 1 + x * 4, v = grise(y * L + x);
    brut[o] = brut[o + 1] = brut[o + 2] = v; brut[o + 3] = 255;
  }
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(L, 0); ihdr.writeUInt32BE(H, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), bloc('IHDR', ihdr), bloc('IDAT', deflateSync(brut)), bloc('IEND', Buffer.alloc(0))]);
}

const dossiers: string[] = [];
after(() => { for (const d of dossiers) rmSync(d, { recursive: true, force: true }); });

/** Plays `comparer` on the views `{ id: [avant, apres] }` (a missing picture = null). */
function comparer(vues: Record<string, [Buffer | null, Buffer | null]>) {
  const dir = mkdtempSync(join(tmpdir(), 'planche-carte-test-'));
  dossiers.push(dir);
  for (const s of ['avant', 'apres']) mkdirSync(join(dir, s));
  for (const [id, [a, b]] of Object.entries(vues)) {
    if (a) writeFileSync(join(dir, 'avant', `${id}.png`), a);
    if (b) writeFileSync(join(dir, 'apres', `${id}.png`), b);
  }
  const page = join(dir, 'pages', 'p.md');
  const r = spawnSync('node', ['scripts/planche-carte.mjs', 'comparer', '--sortie', dir, '--page', page], { cwd: RACINE, encoding: 'utf8', timeout: 120000 });
  return { code: r.status, sortie: r.stdout + r.stderr, page: existeTmp(page) ? lireTmp(page) : '', dossier: join(dir, 'pages', 'p') };
}

const clair = png(() => 200);
/** `n` pixels of 200 moved by `d` levels. */
const decales = (n: number, d: number, base = 200) => png((i) => (i < n ? base + d : base));

describe('planche-carte comparer · les vues de carte au pixel près', () => {
  test('nominal : deux images égales, code 0 et page « identical »', () => {
    const r = comparer({ 'sombre-galaxie-entiere-1280x800': [clair, clair] });
    assert.equal(r.code, 0, r.sortie);
    assert.match(r.page, /\| sombre-galaxie-entiere-1280x800 \|.*0 \(identical\)/);
    assert.ok(existeTmp(join(r.dossier, 'sombre-galaxie-entiere-1280x800-apres.jpg')));
  });

  test('bord : un seul pixel d’un seul niveau fait sortir en code 1, vue nommée, une image « avant » et une différence', () => {
    const r = comparer({ 'clair-systeme-double-zoom-1280x800': [clair, decales(1, 1)] });
    assert.equal(r.code, 1);
    assert.match(r.sortie, /clair-systeme-double-zoom-1280x800: 1 px/);
    assert.match(r.page, /\*\*1\*\*/);
    assert.ok(existeTmp(join(r.dossier, 'clair-systeme-double-zoom-1280x800-avant.jpg')));
    assert.ok(existeTmp(join(r.dossier, 'clair-systeme-double-zoom-1280x800-diff.jpg')));
  });

  test('exclusion : sur une carte la face sombre n’est jamais exclue', () => {
    const r = comparer({ 'sombre-galaxie-zone-1280x800': [png(() => 5), decales(30, 3, 5)] });
    assert.equal(r.code, 1);
    assert.match(r.sortie, /sombre-galaxie-zone-1280x800: 30 px/);
  });

  test('échec : une vue absente d’une série fait sortir en code 1', () => {
    const r = comparer({ 'sombre-galaxie-entiere-390x844': [clair, null] });
    assert.equal(r.code, 1);
    assert.match(r.sortie, /sombre-galaxie-entiere-390x844 \(missing in a series\)/);
  });

  test('échec : aucune image, code 1', () => {
    const r = comparer({});
    assert.equal(r.code, 1);
    assert.match(r.sortie, /no picture/);
  });
});

describe('planche-carte comparer · la vue 3D dans sa tolérance', () => {
  test('bord : 100 pixels de 40 niveaux passent, et la page écrit la tolérance, les exclus et les différents', () => {
    const r = comparer({ 'sombre-3d-glace-une-lune-1280x800': [clair, decales(100, 40)] });
    assert.equal(r.code, 0, r.sortie);
    assert.match(r.page, /at most 100 differing pixels, each by at most 40 levels/);
    assert.match(r.page, /\| sombre-3d-glace-une-lune-1280x800 \|.*100 \(≤ 40 levels\) · 0 night px excluded/);
  });

  test('bord : 101 pixels différents sortent en code 1, vue et compte nommés', () => {
    const r = comparer({ 'sombre-3d-glace-une-lune-1280x800': [clair, decales(101, 40)] });
    assert.equal(r.code, 1);
    assert.match(r.sortie, /sombre-3d-glace-une-lune-1280x800: 101 px \(up to 40 levels\)/);
    assert.match(r.page, /\*\*101\*\*/);
  });

  test('bord : un pixel à 41 niveaux sort en code 1', () => {
    const r = comparer({ 'clair-3d-gazeuse-sans-anneau-1280x800': [clair, decales(1, 41)] });
    assert.equal(r.code, 1);
    assert.match(r.sortie, /clair-3d-gazeuse-sans-anneau-1280x800: 1 px \(up to 41 levels\)/);
  });

  test('exclusion : la face nocturne (canal le plus clair ≤ 40 dans les deux) n’est pas comptée, et est dite', () => {
    const r = comparer({ 'sombre-3d-rocheux-quatre-lunes-1280x800': [png(() => 40), png((i) => (i < 150 ? 0 : 40))] });
    assert.equal(r.code, 0, r.sortie);
    assert.match(r.page, /· 400 night px excluded/);
  });

  test('exclusion : un pixel qui passe au-dessus de 40 dans l’une des deux images est compté', () => {
    const r = comparer({ 'sombre-3d-rocheux-quatre-lunes-1280x800': [png(() => 40), decales(101, 1, 40)] });
    assert.equal(r.code, 1);
    assert.match(r.sortie, /: 101 px \(up to 1 levels\)/);
  });

  test('un défaut de carte et une vue 3D bruitée dans le même passage : seule la carte est nommée', () => {
    const r = comparer({
      'sombre-3d-glace-une-lune-1280x800': [clair, decales(50, 15)],
      'sombre-galaxie-entiere-1280x800': [clair, decales(2, 1)],
    });
    assert.equal(r.code, 1);
    assert.match(r.sortie, /1 view\(s\) differ/);
    assert.match(r.sortie, /sombre-galaxie-entiere-1280x800: 2 px/);
    assert.doesNotMatch(r.sortie, /3d/);
  });
});
