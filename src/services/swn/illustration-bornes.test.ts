import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readdirSync, readFileSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

// S-1 (kanevas-carte-normes-securite): bounded wait queue and bounded cache. Header of the sibling test: illustrationAstre under the guard of lireInterieur,
// the cache, the two-at-a-time queue, the ETag, no `*.tmp` left, the aspect in the hash.
process.env.NODE_ENV = 'test';
delete process.env.KANEVAS_STUB;
const { migrate, openDb } = await import('../../db/db.js');
const { semerBouchon } = await import('../../bouchon/depart.js');
const { viderCacheBlocs } = await import('./cache-blocs.js');
const { lireInterieur } = await import('./interieur.js');
const { illustrationAstre, RENDUS_SIMULTANES } = await import('./illustration.js');
const { viderTemporaires } = await import('../stockage.js');
const { plagesDe } = await import('../../outils/swn/regles/forme.js');


const lire = (n: string) => JSON.parse(readFileSync(fileURLToPath(new URL(`../../../rust/modules/coeur/tests/fixtures/${n}`, import.meta.url)), 'utf8'));
const FS = lire('generation-systemes.json');
const FG = lire('generation-galaxie.json');
const cible = FS.systemes[0].entree as { q: number; r: number };

function monde() {
  const db = openDb(':memory:');
  migrate(db);
  assert.equal(semerBouchon(db), true);
  viderCacheBlocs();
  const q = (sql: string, ...a: unknown[]) => db.prepare(sql).all(...a) as any[];
  const cid = (u: string) => q('SELECT id FROM comptes WHERE username=?', u)[0].id as number;
  const univers = q('SELECT id FROM univers WHERE nom = ?', "Éneria d'essai")[0].id as number;
  const g = q('SELECT id FROM swn_galaxies WHERE univers_id = ?', univers)[0].id as number;
  const a = (u: string, modeJoueur = false) => ({ compteId: cid(u), modeJoueur });
  for (const t of ['swn_routes', 'swn_zones', 'swn_systemes']) db.prepare(`DELETE FROM ${t} WHERE galaxie_id=?`).run(g);
  db.prepare('UPDATE swn_galaxies SET graine=?, densite_defaut=? WHERE id=?').run(FS.graine, FG.densites.defaut, g);
  for (const z of FG.densites.zones) {
    db.prepare("INSERT INTO swn_zones (galaxie_id, univers_id, cle, nom, contour, couleur, densite, secret, plages) VALUES (?,?,?,?, '[]', 'rouge', ?, 0, ?)")
      .run(g, univers, z.nom, z.nom, z.densite, JSON.stringify(plagesDe(z.hexagones)));
  }
  const poser = (q_: number, r: number, secret = false) =>
    db.prepare("INSERT INTO swn_systemes (galaxie_id, univers_id, cle, nom, q, r, taille, couleur, notes, secret, promu) VALUES (?,?,?,?,?,?,0.75,'#8b9bf0','',?,0)")
      .run(g, univers, `s${q_}_${r}`, `S ${q_} ${r}`, q_, r, secret ? 1 : 0).lastInsertRowid as number;
  const astre = (sid: number, cle: string, type: string, aspect = '{}') =>
    db.prepare("INSERT INTO swn_astres (systeme_id, cle, genre, type, orbite, heure, taille, aspect) VALUES (?,?,'planete',?,1,3,0.1,?)").run(sid, cle, type, aspect).lastInsertRowid as number;
  return { db, univers, g, a, poser, astre };
}

const dossier = () => mkdtempSync(join(tmpdir(), 'illustration-s1-'));
const faux = (n = 0) => async (aspect: string, cote: number) => new Uint8Array([82, 73, 70, 70, n, cote & 255, ...Buffer.from(aspect).subarray(0, 8)]);
const attendre = (ms: number) => new Promise((r) => setTimeout(r, ms));
const nomHash = (i: number) => `${i.toString(16).padStart(64, '0')}.webp`;

test('S-1 : file pleine — au-delà de ATTENTE_MAX en attente, le rendu de plus est indisponible, les autres aboutissent', async () => {
  const { ATTENTE_MAX } = await import('./illustration.js');
  assert.ok(ATTENTE_MAX > 0 && ATTENTE_MAX <= 64);
  const w = monde();
  const racine = dossier();
  const { q, r } = cible;
  w.astre(w.poser(q, r), 'p1', 'rocheux');
  let ouvrir!: () => void;
  const porte = new Promise<void>((res) => { ouvrir = res; });
  let appels = 0;
  const rendre = async (a: string, c: number) => { appels++; await porte; return faux()(a, c); };
  const total = RENDUS_SIMULTANES + ATTENTE_MAX + 1;
  // One distinct picture per angle: the cache and the in-flight dedup cannot merge them.
  const reqs = Array.from({ length: total }, (_, i) =>
    illustrationAstre(w.db, w.a('lea'), w.univers, w.g, q, r, 'p1', 64, { angle: String(i) }, { racine, rendre, versionRendu: 1 })
      .then(() => 'ok', (e: any) => e?.code as string));
  await attendre(400);
  assert.equal(appels, RENDUS_SIMULTANES, 'only the simultaneous renders started');
  ouvrir();
  const res = await Promise.all(reqs);
  assert.equal(res.filter((x) => x === 'indisponible').length, 1);
  assert.equal(res.filter((x) => x === 'ok').length, total - 1);
  assert.equal(appels, total - 1, 'the refused one rendered nothing');
  // The queue is free again: a new picture renders.
  const v = await illustrationAstre(w.db, w.a('lea'), w.univers, w.g, q, r, 'p1', 64, { angle: '200' }, { racine, rendre, versionRendu: 1 });
  assert.ok(v.octets && v.octets.length > 0);
}, { timeout: 30_000 });

test('S-1 : elaguerCache ne garde que les max images les plus récentes et ne touche à rien d\'autre', async () => {
  const { elaguerCache } = await import('./illustration.js');
  const racine = dossier();
  for (let i = 1; i <= 5; i++) {
    writeFileSync(join(racine, nomHash(i)), 'x');
    utimesSync(join(racine, nomHash(i)), 1_000 + i * 100, 1_000 + i * 100);
  }
  writeFileSync(join(racine, 'autre.txt'), 'y');
  await elaguerCache(racine, 5);
  assert.equal(readdirSync(racine).length, 6, 'at the limit: nothing removed');
  await elaguerCache(racine, 3);
  assert.deepEqual(readdirSync(racine).sort(), [nomHash(3), nomHash(4), nomHash(5), 'autre.txt'].sort());
  await elaguerCache(racine, 0);
  assert.deepEqual(readdirSync(racine), ['autre.txt']);
});

test('S-1 : un rendu écrit dans un cache plein retire les plus anciennes, jamais l\'image qui vient d\'être rendue', async () => {
  const { CACHE_MAX } = await import('./illustration.js');
  const w = monde();
  const racine = dossier();
  const { q, r } = cible;
  w.astre(w.poser(q, r), 'p1', 'rocheux');
  for (let i = 1; i <= CACHE_MAX; i++) {
    writeFileSync(join(racine, nomHash(i)), 'x');
    utimesSync(join(racine, nomHash(i)), 1_000, 1_000);
  }
  const v = await illustrationAstre(w.db, w.a('lea'), w.univers, w.g, q, r, 'p1', 64, {}, { racine, rendre: faux(), versionRendu: 1 });
  const noms = readdirSync(racine);
  assert.equal(noms.length, CACHE_MAX);
  assert.ok(noms.includes(`${v.etag.slice(1, -1)}.webp`), 'the new picture stays');
  assert.equal(noms.filter((n) => /^0{60}/.test(n)).length, CACHE_MAX - 1);
}, { timeout: 30_000 });
