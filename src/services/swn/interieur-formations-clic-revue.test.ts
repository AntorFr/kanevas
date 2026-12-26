import assert from 'node:assert/strict';
import { test } from 'node:test';

// kanevas-carte-rendu-zones-illustrations-clic (B-119, B-97): by the door, a readable system gives the `parametres` of its formations,
// `voile` and `lentille` included; a system hidden from a player gives nothing, byte for byte as an unknown hexagon.
process.env.NODE_ENV = 'test';
delete process.env.KANEVAS_STUB;
const { migrate, openDb } = await import('../../db/db.js');
const { semerMondeOutilsSwn } = await import('../../outils/swn/monde-carte-spatiale.js');
const { lireInterieur } = await import('./interieur.js');

const VOILE = { couleur: '#5a6cff', force: 0.4 };
const LENTILLE = { force: 0.7, couleur: '#ffd27a' };

function monde(secret: 0 | 1) {
  const db = openDb(':memory:');
  migrate(db);
  assert.equal(semerMondeOutilsSwn(db), true);
  const q = (sql: string, ...a: unknown[]) => db.prepare(sql).all(...a) as any[];
  const cid = (u: string) => q('SELECT id FROM comptes WHERE username=?', u)[0].id as number;
  const univers = q('SELECT id FROM univers WHERE nom = ?', "Éneria d'essai")[0].id as number;
  const g = q('SELECT id FROM swn_galaxies WHERE univers_id = ?', univers)[0].id as number;
  const id = db.prepare("INSERT INTO swn_systemes (galaxie_id, univers_id, cle, nom, q, r, taille, couleur, notes, secret, promu, voile) VALUES (?,?,?,?,?,?,0.75,'#8b9bf0','',?,1,NULL)")
    .run(g, univers, 'clic-sys', 'Système-clic', 91, 91, secret).lastInsertRowid as number;
  db.prepare('INSERT INTO swn_astres (systeme_id, cle, genre, parent_id, etoile_rang, type, nom, orbite, heure, taille) VALUES (?,?,?,?,?,?,?,?,?,?)')
    .run(id, 'etoile', 'etoile', null, 0, 'jaune', 'Soleil-clic', 0, 0, 1);
  const f = db.prepare('INSERT INTO swn_formations (systeme_id, cle, forme, etoile_rang, nom, parametres) VALUES (?,?,?,?,?,?)');
  f.run(id, 'ceinture', 'anneau', 0, 'Ceinture-clic', JSON.stringify({ de: 2.6, a: 3.4, voile: VOILE }));
  f.run(id, 'nebuleuse', 'nuage', 0, 'Nuage-clic', JSON.stringify({ orbite: 5, heure: 4, voile: VOILE }));
  f.run(id, 'anomalie', 'nuage', 0, 'Anomalie-clic', JSON.stringify({ orbite: 6, heure: 8, lentille: LENTILLE }));
  return { db, univers, g, mj: { compteId: cid('antor') }, lea: { compteId: cid('lea') } };
}

test('un système lisible rend les parametres de ses formations, voile et lentille compris', () => {
  const w = monde(0);
  for (const who of [w.mj, w.lea]) {
    const v = lireInterieur(w.db, who, w.univers, w.g, 91, 91) as any;
    const par = Object.fromEntries(v.formations.map((f: any) => [f.cle, f.parametres]));
    assert.deepEqual(par.ceinture, { de: 2.6, a: 3.4, voile: VOILE });
    assert.deepEqual(par.nebuleuse.voile, VOILE);
    assert.deepEqual(par.anomalie.lentille, LENTILLE);
    assert.equal(v.formations.length, 3);
  }
});

test('un système caché à une joueuse ne rend rien, octet pour octet comme un hexagone inconnu ; le MJ le lit', () => {
  const w = monde(1);
  const essai = (q: number, r: number) => { try { return JSON.stringify(lireInterieur(w.db, w.lea, w.univers, w.g, q, r)); } catch (e: any) { return `${e.code}|${e.message}|${e.detail ?? ''}`; } };
  const cache = essai(91, 91);
  const inconnu = essai(-90, -90);
  assert.match(cache, /^introuvable/);
  assert.equal(cache, inconnu);
  assert.ok(!cache.includes('Ceinture-clic') && !cache.includes('lentille'));
  const mj = lireInterieur(w.db, w.mj, w.univers, w.g, 91, 91) as any;
  assert.equal(mj.formations.length, 3);
});
