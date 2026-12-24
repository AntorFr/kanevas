// Verification written from the need of kanevas-moteur-crateres (« partout où le moteur peint le corps : photos, vignettes, cartes »):
// the photograph the illustration route serves (the real worker, the real core) carries the body's size and its mother's size into the
// craters. Expected: a body (and a mother) of another `taille` is another picture. Nothing is stubbed but the media store path.
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

process.env.NODE_ENV = 'test';
delete process.env.KANEVAS_STUB;
const { migrate, openDb } = await import('../../db/db.js');
const { semerMondeOutilsSwn } = await import('../../outils/swn/monde-carte-spatiale.js');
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
  assert.equal(semerMondeOutilsSwn(db), true);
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

const dossier = () => mkdtempSync(join(tmpdir(), 'illustration-crateres-'));

// Panne : la route d'illustration n'envoie pas la taille du corps (ou celle de sa mère) au moteur : tous les corps gardent la même échelle de cratères.
test('route d\'illustration : la photo d\'une lune dépend de la taille de la lune et de celle de sa planète-mère', async () => {
  const w = monde();
  const racine = dossier();
  const { q, r } = cible;
  const sid = w.poser(q, r);
  const pid = w.astre(sid, 'p1', 'rocheux', '{"graine":3,"cratere":1}');
  w.db.prepare("INSERT INTO swn_astres (systeme_id, cle, genre, type, orbite, heure, taille, aspect, parent_id) VALUES (?,?,'lune','rocheux',1,3,0.05,'{\"graine\":7,\"cratere\":1}',?)").run(sid, 'l1', pid);
  const photo = async (cle: string) => (await illustrationAstre(w.db, w.a('lea'), w.univers, w.g, q, r, cle, 192, {}, { racine })).octets!;
  const taille = (cle: string, t: number) => w.db.prepare('UPDATE swn_astres SET taille = ? WHERE systeme_id = ? AND cle = ?').run(t, sid, cle);
  taille('p1', 0.14);
  const base = await photo('l1');
  const mereMinuscule = (taille('p1', 0.006), await photo('l1'));
  assert.ok(!base.equals(mereMinuscule), 'la mère à 0.006 change la photo de la lune');
  taille('p1', 0.14);
  const luneMinuscule = (taille('l1', 0.006), await photo('l1'));
  assert.ok(!base.equals(luneMinuscule), 'la lune à 0.006 change sa photo');
  taille('l1', 0.05);
  const planete = await photo('p1');
  const planeteMinuscule = (taille('p1', 0.006), await photo('p1'));
  assert.ok(!planete.equals(planeteMinuscule), 'la planète à 0.006 change sa photo');
}, { timeout: 120_000 });
