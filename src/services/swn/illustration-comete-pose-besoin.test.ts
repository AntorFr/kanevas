// Verification written from the need of kanevas-comete-pose (« une même comète garde toujours la même pose », photo comprise): the photograph
// of a comet that the illustration route serves (the real worker, the real core, the real guards) is the same bytes twice, from a cold cache
// as from a warm one, and a comet of another seed is another picture. The pose itself is measured on the pixels in
// `src/wasm/comete-pose-besoin.test.ts`. Nothing is stubbed but the media store path.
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
const { illustrationAstre } = await import('./illustration.js');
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

const dossier = () => mkdtempSync(join(tmpdir(), 'illustration-comete-pose-'));

// Panne : la pose ou la graine dépend de l'appel (horloge, compteur, cache) : deux photos de la même comète diffèrent ; ou la pose est ignorée
// par la route (toutes les comètes de la même photo).
test('route d\'illustration : la photo d\'une comète est la même à chaque appel, à froid comme au cache, et change avec sa graine', async () => {
  const w = monde();
  const { q, r } = cible;
  const sid = w.poser(q, r);
  w.db.prepare("INSERT INTO swn_astres (systeme_id, cle, genre, type, orbite, heure, taille, aspect) VALUES (?,?,'comete','comete',1,3,0.05,?)")
    .run(sid, 'c1', '{"sens":1,"perihelie":0.2}');
  w.db.prepare("INSERT INTO swn_astres (systeme_id, cle, genre, type, orbite, heure, taille, aspect) VALUES (?,?,'comete','comete',1,5,0.05,?)")
    .run(sid, 'c2', '{"sens":1,"perihelie":0.9}');
  const photo = async (cle: string, racine: string) => (await illustrationAstre(w.db, w.a('lea'), w.univers, w.g, q, r, cle, 192, {}, { racine })).octets!;
  const froid1 = dossier();
  const premiere = await photo('c1', froid1);
  const auCache = await photo('c1', froid1);
  const autreFroid = await photo('c1', dossier());
  assert.ok(premiere.length > 1000, 'une vraie image');
  assert.ok(premiere.equals(auCache), 'même octets au deuxième appel (cache)');
  assert.ok(premiere.equals(autreFroid), 'même octets à froid, cache neuf');
  const autre = await photo('c2', dossier());
  assert.ok(!premiere.equals(autre), 'une comète d\'une autre graine est une autre photo');
}, { timeout: 120_000 });
