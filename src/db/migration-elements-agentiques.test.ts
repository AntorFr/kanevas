// Migration 0065 (kanevas-agentique-ajout-migration, AD-agentique-1, AD-51, B-141, B-148): the two tables of the agentic
// library, their CHECKs, cascades and partial unique indexes. Base: migrations 0001–0064 filled by hand.
import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { migrate, openDb } from './db.js';

const COMPLET = fileURLToPath(new URL('./migrations/', import.meta.url));
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Any = any;
const T = '2026-12-01T00:00:00.000Z';

function baseAvant() {
  const dir = mkdtempSync(join(tmpdir(), 'kanevas-agentique-'));
  const precedent = join(dir, 'precedent');
  cpSync(COMPLET, precedent, { recursive: true });
  for (const f of readdirSync(precedent)) if (Number(/^(\d+)/.exec(f)?.[1] ?? 0) >= 65) rmSync(join(precedent, f));
  const db: Any = openDb(join(dir, 'k.db'));
  migrate(db, precedent + '/');
  db.exec(`
    INSERT INTO comptes (id, username, cree_le) VALUES (1, 'antor', '${T}');
    INSERT INTO systemes_jeu (id, nom, cree_le) VALUES (1, 'Sys', '${T}'), (2, 'Autre', '${T}');
    INSERT INTO univers (id, nom, cree_le, cle, systeme_id) VALUES (1, 'Éneria', '${T}', 'eneria', 1);
    INSERT INTO univers (id, nom, cree_le, cle) VALUES (2, 'Aube', '${T}', 'aube');
    INSERT INTO membres (univers_id, compte_id, role) VALUES (1, 1, 'mj');
    INSERT INTO fiches (id, univers_id, type, titre, charge, cree_le, modifie_le, cle, creee_via)
      VALUES (1, 1, 'objet', 'Épée', '{}', '${T}', '${T}', 'objet:epee', 'ecran');
  `);
  return { db, dir };
}
const tout = (db: Any, sql: string, ...p: unknown[]) => db.prepare(sql).all(...p);
const compte = (db: Any, t: string): number => db.prepare(`SELECT count(*) AS n FROM ${t}`).get().n;
const TABLES_AVANT = (db: Any): Record<string, number> => Object.fromEntries(
  tout(db, "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE 'recherche_%' AND name <> 'migrations'").map((r: Any) => [r.name, compte(db, r.name)]));

const el = (db: Any, o: Record<string, unknown> = {}) => {
  const c: Record<string, unknown> = { sorte: 'skill', nom: 'Ambiance', description: 'd', contenu: 'texte', cree_le: T, modifie_le: T, modifie_par: 1, ...o };
  return db.prepare(`INSERT INTO elements_agentiques (${Object.keys(c).join(', ')}) VALUES (${Object.keys(c).map(() => '?').join(', ')})`).run(...Object.values(c)).lastInsertRowid;
};
const imp = (db: Any, o: Record<string, unknown>) => {
  const c: Record<string, unknown> = { visibilite: 'tous', importe_le: T, importe_par: 1, ...o };
  return db.prepare(`INSERT INTO elements_agentiques_imports (${Object.keys(c).join(', ')}) VALUES (${Object.keys(c).map(() => '?').join(', ')})`).run(...Object.values(c)).lastInsertRowid;
};

test('0065 : montée — les deux tables apparaissent vides, toutes les autres gardent leurs lignes, foreign_key_check propre, rejeu vide', () => {
  const { db, dir } = baseAvant();
  try {
    const avant = TABLES_AVANT(db);
    assert.ok(!('elements_agentiques' in avant) && !('elements_agentiques_imports' in avant));
    const fiches = tout(db, 'SELECT * FROM fiches');
    assert.deepEqual(migrate(db), [65, 66, 67, 68, 69, 70, 71, 72, 73, 74]);
    const apres = TABLES_AVANT(db);
    // 0069 (personnages), 0070 (session) and 0074 (sign-in keys) add their own tables in the same climb: only the two of 0065 are asked about here.
    assert.deepEqual(Object.keys(apres).filter((k) => !(k in avant) && !/^(cles_connexion$|seance_|swn_(catalogue_|personnages|seance_|pnj_etats|vaisseaux_etat))/.test(k)).sort(), ['elements_agentiques', 'elements_agentiques_imports']);
    for (const [t, n] of Object.entries(avant)) assert.equal(apres[t], n, `${t} garde ses lignes`);
    assert.equal(apres.elements_agentiques, 0);
    assert.equal(apres.elements_agentiques_imports, 0);
    // 0068 adds the two `illustration_*` columns (NULL after the climb): not a datum to find again
    const sansVivante = (l: Record<string, unknown>[]) => l.map(({ illustration_outil, illustration_ref, ...r }) => r);
    assert.deepEqual(sansVivante(tout(db, 'SELECT * FROM fiches')), sansVivante(fiches));
    assert.deepEqual(db.pragma('foreign_key_check'), []);
    assert.deepEqual(migrate(db), []);
  } finally { db.close(); rmSync(dir, { recursive: true, force: true }); }
});

test('0065 : la base refuse sorte inconnue, outils hors agent, visibilité hors tous/mj, import sans cible ou à deux cibles, doublons', () => {
  const { db, dir } = baseAvant();
  try {
    migrate(db);
    // valid ones pass
    el(db, { sorte: 'instruction', nom: 'Ton', description: '' });
    el(db, { sorte: 'agent', nom: 'Scribe', outils: '["chercher","lire_fiche"]' });
    el(db, { sorte: 'agent', nom: 'Sans outils' });
    const e = el(db);
    const defauts = db.prepare('SELECT global, version FROM elements_agentiques WHERE id = ?').get(e);
    assert.deepEqual({ ...defauts }, { global: 0, version: 1 });

    assert.throws(() => el(db, { sorte: 'tableau', nom: 'X' }), /CHECK/);
    assert.throws(() => el(db, { sorte: 'instruction', nom: 'I2', description: '', outils: '[]' }), /CHECK/);
    assert.throws(() => el(db, { sorte: 'skill', nom: 'S2', outils: '[]' }), /CHECK/);
    assert.throws(() => el(db, { sorte: 'agent', nom: 'A2', outils: 'pas du json' }), /CHECK/);
    assert.throws(() => el(db, { sorte: 'agent', nom: 'A3', outils: '{"a":1}' }), /CHECK/);
    assert.throws(() => el(db, { sorte: 'agent', nom: 'A4', outils: JSON.stringify(Array.from({ length: 61 }, (_, i) => `o${i}`)) }), /CHECK/);
    el(db, { sorte: 'agent', nom: 'A5', outils: JSON.stringify(Array.from({ length: 60 }, (_, i) => `o${i}`)) });
    assert.throws(() => el(db, { nom: '' }), /CHECK/);
    assert.throws(() => el(db, { nom: 'x'.repeat(81) }), /CHECK/);
    el(db, { nom: 'y'.repeat(80) });
    assert.throws(() => el(db, { nom: 'D1', description: 'x'.repeat(501) }), /CHECK/);
    assert.throws(() => el(db, { nom: 'D2', description: '' }), /CHECK/); // skill: description mandatory
    assert.throws(() => el(db, { sorte: 'agent', nom: 'D3', description: '' }), /CHECK/);
    assert.throws(() => el(db, { nom: 'C0', contenu: '' }), /CHECK/);
    assert.throws(() => el(db, { sorte: 'instruction', nom: 'C1', description: '', contenu: 'x'.repeat(10001) }), /CHECK/);
    el(db, { sorte: 'instruction', nom: 'C2', description: '', contenu: 'x'.repeat(10000) });
    assert.throws(() => el(db, { nom: 'C3', contenu: 'x'.repeat(100001) }), /CHECK/);
    el(db, { nom: 'C4', contenu: 'x'.repeat(100000) });
    assert.throws(() => el(db, { nom: 'G', global: 2 }), /CHECK/);
    assert.throws(() => el(db, { nom: 'V', version: 0 }), /CHECK/);
    assert.throws(() => el(db, { nom: 'P', modifie_par: 99 }), /FOREIGN KEY/);
    // unique per (sorte, nom), case-insensitive; the same name in another sorte is fine
    assert.throws(() => el(db, { nom: 'AMBIANCE' }), /UNIQUE/);
    el(db, { sorte: 'agent', nom: 'Ambiance' });

    // imports
    assert.throws(() => imp(db, { element_id: e, visibilite: 'joueurs', univers_id: 1 }), /CHECK/);
    assert.throws(() => imp(db, { element_id: e, visibilite: null, univers_id: 1 }), /NOT NULL/);
    assert.throws(() => imp(db, { element_id: e }), /CHECK/); // no target
    assert.throws(() => imp(db, { element_id: e, univers_id: 1, systeme_id: 1 }), /CHECK/); // two targets
    assert.throws(() => imp(db, { element_id: 9999, univers_id: 1 }), /FOREIGN KEY/);
    assert.throws(() => imp(db, { element_id: e, univers_id: 9999 }), /FOREIGN KEY/);
    assert.throws(() => imp(db, { element_id: e, systeme_id: 9999 }), /FOREIGN KEY/);
    assert.throws(() => imp(db, { element_id: e, univers_id: 1, importe_par: 99 }), /FOREIGN KEY/);
    assert.equal(compte(db, 'elements_agentiques_imports'), 0, 'aucun refus n’a laissé de ligne');
    imp(db, { element_id: e, univers_id: 1 });
    imp(db, { element_id: e, univers_id: 2, visibilite: 'mj' });
    imp(db, { element_id: e, systeme_id: 1 });
    imp(db, { element_id: e, systeme_id: 2 });
    assert.throws(() => imp(db, { element_id: e, univers_id: 1, visibilite: 'mj' }), /UNIQUE/);
    assert.throws(() => imp(db, { element_id: e, systeme_id: 1 }), /UNIQUE/);
    assert.equal(compte(db, 'elements_agentiques_imports'), 4);
    assert.deepEqual(db.pragma('foreign_key_check'), []);
  } finally { db.close(); rmSync(dir, { recursive: true, force: true }); }
});

test('0065 : supprimer un univers ou un système retire ses imports, supprimer un élément retire les siens, rien d’autre ne part', () => {
  const { db, dir } = baseAvant();
  try {
    migrate(db);
    const a = el(db, { nom: 'A' });
    const b = el(db, { nom: 'B', sorte: 'instruction', description: '' });
    imp(db, { element_id: a, univers_id: 1 });
    imp(db, { element_id: a, univers_id: 2 });
    imp(db, { element_id: b, univers_id: 2 });
    imp(db, { element_id: a, systeme_id: 1 });
    imp(db, { element_id: b, systeme_id: 2 });
    const cibles = () => tout(db, 'SELECT element_id e, univers_id u, systeme_id s FROM elements_agentiques_imports ORDER BY id').map((r: Any) => `${r.e === a ? 'a' : 'b'}:${r.u ?? '-'}:${r.s ?? '-'}`);
    assert.deepEqual(cibles(), ['a:1:-', 'a:2:-', 'b:2:-', 'a:-:1', 'b:-:2']);

    db.prepare('DELETE FROM univers WHERE id = 2').run();
    assert.deepEqual(cibles(), ['a:1:-', 'a:-:1', 'b:-:2']);
    assert.equal(compte(db, 'elements_agentiques'), 2, 'les éléments restent');

    db.prepare('UPDATE univers SET systeme_id = NULL WHERE id = 1').run();
    db.prepare('DELETE FROM systemes_jeu WHERE id = 2').run();
    assert.deepEqual(cibles(), ['a:1:-', 'a:-:1']);
    assert.equal(compte(db, 'elements_agentiques'), 2);

    db.prepare('DELETE FROM elements_agentiques WHERE id = ?').run(a);
    assert.deepEqual(cibles(), []);
    assert.deepEqual(tout(db, 'SELECT id FROM elements_agentiques').map((r: Any) => r.id), [Number(b)]);
    assert.equal(compte(db, 'univers'), 1);
    assert.equal(compte(db, 'systemes_jeu'), 1);
    assert.deepEqual(db.pragma('foreign_key_check'), []);
  } finally { db.close(); rmSync(dir, { recursive: true, force: true }); }
});
