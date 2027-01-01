import assert from 'node:assert/strict';
import { copyFileSync, mkdirSync, mkdtempSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

import { migrate, openDb } from './db.js';

const SRC = new URL('./migrations/', import.meta.url).pathname;
function dossierJusqua(max: number): string {
  const dir = join(mkdtempSync(join(tmpdir(), 'mig-')), 'm') + '/';
  mkdirSync(dir);
  for (const f of readdirSync(SRC)) if (/^\d{4}-.+\.sql$/.test(f) && Number(f.slice(0, 4)) <= max) copyFileSync(SRC + f, dir + f);
  return dir;
}
type Db = ReturnType<typeof openDb>;
const MAINT = '2026-12-01T00:00:00.000Z';

function univers(db: Db, nom: string): number {
  return Number(db.prepare('INSERT INTO univers (nom, cle, cree_le) VALUES (?, ?, ?)').run(nom, 'u' + nom.toLowerCase().replace(/[^a-z0-9]/g, ''), MAINT).lastInsertRowid);
}
function son(db: Db, cle: string, nom: string, extra: { description?: string; auteur?: string; ref?: string | null } = {}): number {
  const o = Number(db.prepare('INSERT INTO sons_octets (empreinte, disque, taille, format) VALUES (?, ?, 1, ?)').run(cle, cle, 'mp3').lastInsertRowid);
  return Number(db.prepare(
    `INSERT INTO sons (cle, nom, type, description, auteur, reference_origine, octets_id, depose_le, modifie_le)
     VALUES (?, ?, 'bruitage', ?, ?, ?, ?, ?, ?)`,
  ).run(cle, nom, extra.description ?? '', extra.auteur ?? '', extra.ref ?? null, o, MAINT, MAINT).lastInsertRowid);
}
function biblio(db: Db, sonId: number, universId: number, notes = '', notesPublic = ''): void {
  db.prepare("INSERT INTO sons_bibliotheques (son_id, univers_id, visibilite, notes, notes_public, ajoute_le) VALUES (?, ?, 'joueurs', ?, ?, ?)")
    .run(sonId, universId, notes, notesPublic, MAINT);
}
const nom = (db: Db, q: string) => (db.prepare('SELECT rowid id FROM recherche_sons WHERE recherche_sons MATCH ? ORDER BY rowid').all(q) as { id: number }[]).map((r) => r.id);
const notes = (db: Db, col: 'notes' | 'notes_public', q: string) =>
  (db.prepare(`SELECT son_id, univers_id FROM recherche_sons_notes WHERE ${col} MATCH ? ORDER BY son_id, univers_id`).all(q) as { son_id: number; univers_id: number }[])
    .map((r) => [r.son_id, r.univers_id]);
const nb = (db: Db, t: string) => (db.prepare(`SELECT count(*) n FROM ${t}`).get() as { n: number }).n;

test('0061 : montée depuis 0060 avec un son et sa bibliothèque, retrouvés par nom et par Notes', () => {
  const db = openDb(':memory:');
  migrate(db, dossierJusqua(60));
  const u = univers(db, 'Éneria');
  const s = son(db, 'orage', 'Orage lointain', { description: 'Grondement', auteur: 'Marie', ref: 'ref-42' });
  const sansRef = son(db, 'vent', 'Vent');
  biblio(db, s, u, 'Secret du MJ : dragon', 'Ambiance de la forêt');
  biblio(db, sansRef, u);

  assert.deepEqual(migrate(db), [61, 62, 63, 64, 65, 66, 67, 68, 69, 70, 71, 72, 73, 74]);

  assert.deepEqual(nom(db, 'orage'), [s]);
  assert.deepEqual(nom(db, 'grondement'), [s]);
  assert.deepEqual(nom(db, 'marie'), [s]);
  assert.deepEqual(nom(db, '"ref-42"'), [s]);
  assert.deepEqual(nom(db, 'vent'), [sansRef], 'une référence nulle ne bloque pas l’index');
  assert.deepEqual(nom(db, 'ORAGE'), [s]);
  assert.deepEqual(nom(db, 'gronde*'), [s]);
  assert.deepEqual(notes(db, 'notes', 'dragon'), [[s, u]]);
  assert.deepEqual(notes(db, 'notes_public', 'foret'), [[s, u]], 'diacritiques repliés');
  assert.deepEqual(notes(db, 'notes_public', 'dragon'), [], 'le secret du MJ n’est pas dans les Notes publiques');
  assert.deepEqual(nom(db, 'dragon'), [], 'les Notes ne vivent que dans l’index des Notes');
  assert.equal(nb(db, 'recherche_sons'), 2);
  assert.equal(nb(db, 'sons_tags'), 0);
  assert.equal(nb(db, 'sons_tags_locaux'), 0);
  assert.deepEqual(db.pragma('foreign_key_check'), []);
});

test('0061 : une base sans son monte, les index sont vides', () => {
  const db = openDb(':memory:');
  migrate(db, dossierJusqua(60));
  migrate(db);
  assert.equal(nb(db, 'recherche_sons'), 0);
  assert.equal(nb(db, 'recherche_sons_notes'), 0);
  assert.deepEqual(migrate(db), [], 'rejeu sans effet');
});

test('0061 : modifier description, nom, puis Notes met l’index à jour sans autre écriture', () => {
  const db = openDb(':memory:');
  migrate(db);
  const u = univers(db, 'U');
  const s = son(db, 'a', 'Taverne', { description: 'Chahut' });
  const autre = son(db, 'b', 'Cloche');
  biblio(db, s, u, 'ancien', 'pubancien');
  biblio(db, autre, u, 'ancien', 'pubancien');

  db.prepare('UPDATE sons SET description = ? WHERE id = ?').run('Murmures', s);
  assert.deepEqual(nom(db, 'chahut'), []);
  assert.deepEqual(nom(db, 'murmures'), [s]);
  db.prepare('UPDATE sons SET nom = ?, auteur = ?, reference_origine = ? WHERE id = ?').run('Auberge', 'Paul', 'r-9', s);
  assert.deepEqual(nom(db, 'taverne'), []);
  assert.deepEqual(nom(db, 'auberge'), [s]);
  assert.deepEqual(nom(db, 'paul'), [s]);
  assert.deepEqual(nom(db, '"r-9"'), [s]);
  db.prepare('UPDATE sons SET reference_origine = NULL WHERE id = ?').run(s);
  assert.deepEqual(nom(db, '"r-9"'), []);
  assert.deepEqual(nom(db, 'cloche'), [autre], 'l’autre son est intact');
  assert.equal(nb(db, 'recherche_sons'), 2);

  db.prepare('UPDATE sons_bibliotheques SET notes = ? WHERE son_id = ?').run('nouveau texte', s);
  assert.deepEqual(notes(db, 'notes', 'ancien'), [[autre, u]]);
  assert.deepEqual(notes(db, 'notes', 'nouveau'), [[s, u]]);
  assert.deepEqual(notes(db, 'notes_public', 'pubancien'), [[s, u], [autre, u]].sort(), 'notes_public inchangé');
  db.prepare('UPDATE sons_bibliotheques SET notes_public = ? WHERE son_id = ?').run('visible', s);
  assert.deepEqual(notes(db, 'notes_public', 'pubancien'), [[autre, u]]);
  assert.deepEqual(notes(db, 'notes_public', 'visible'), [[s, u]]);
  assert.deepEqual(notes(db, 'notes', 'nouveau'), [[s, u]]);
  assert.equal(nb(db, 'recherche_sons_notes'), 2, 'une ligne par (son, bibliothèque)');
});

test('0061 : une bibliothèque modifiée ne touche pas la ligne de l’autre bibliothèque du même son', () => {
  const db = openDb(':memory:');
  migrate(db);
  const u1 = univers(db, 'U1');
  const u2 = univers(db, 'U2');
  const s = son(db, 'a', 'Pluie');
  biblio(db, s, u1, 'alpha', 'alpha');
  biblio(db, s, u2, 'beta', 'beta');
  db.prepare('UPDATE sons_bibliotheques SET notes = ? WHERE son_id = ? AND univers_id = ?').run('gamma', s, u1);
  assert.deepEqual(notes(db, 'notes', 'beta'), [[s, u2]]);
  assert.deepEqual(notes(db, 'notes', 'gamma'), [[s, u1]]);
  assert.deepEqual(notes(db, 'notes', 'alpha'), []);
  db.prepare('DELETE FROM sons_bibliotheques WHERE son_id = ? AND univers_id = ?').run(s, u1);
  assert.deepEqual(notes(db, 'notes', 'beta'), [[s, u2]]);
  assert.equal(nb(db, 'recherche_sons_notes'), 1);
  assert.deepEqual(nom(db, 'pluie'), [s], 'le son existe toujours dans la partie commune');
});

test('0061 : retirer le son de sa bibliothèque emporte ses étiquettes propres et ses Notes indexées, pas celles des autres', () => {
  const db = openDb(':memory:');
  migrate(db);
  db.pragma('foreign_keys = ON');
  const u1 = univers(db, 'U1');
  const u2 = univers(db, 'U2');
  const s = son(db, 'a', 'Pluie');
  const t = son(db, 'b', 'Tonnerre');
  biblio(db, s, u1, 'notes un');
  biblio(db, s, u2, 'notes deux');
  biblio(db, t, u1, 'notes trois');
  const loc = db.prepare('INSERT INTO sons_tags_locaux (son_id, univers_id, tag) VALUES (?, ?, ?)');
  loc.run(s, u1, 'taverne'); loc.run(s, u1, 'combat'); loc.run(s, u2, 'taverne'); loc.run(t, u1, 'taverne');

  db.prepare('DELETE FROM sons_bibliotheques WHERE son_id = ? AND univers_id = ?').run(s, u1);

  assert.deepEqual(db.prepare('SELECT son_id, univers_id, tag FROM sons_tags_locaux ORDER BY son_id, univers_id').all(),
    [{ son_id: s, univers_id: u2, tag: 'taverne' }, { son_id: t, univers_id: u1, tag: 'taverne' }]);
  assert.deepEqual(notes(db, 'notes', 'notes'), [[s, u2], [t, u1]]);
  assert.deepEqual(notes(db, 'notes', 'un'), []);
  assert.deepEqual(db.pragma('foreign_key_check'), []);
});

test('0061 : retirer l’univers ou supprimer le son vide tags, étiquettes propres, index', () => {
  const db = openDb(':memory:');
  migrate(db);
  db.pragma('foreign_keys = ON');
  const u = univers(db, 'U');
  const s = son(db, 'a', 'Pluie');
  biblio(db, s, u, 'abc', 'abc');
  db.prepare('INSERT INTO sons_tags_locaux (son_id, univers_id, tag) VALUES (?, ?, ?)').run(s, u, 'x');
  const cat = db.prepare('SELECT id FROM sons_categories LIMIT 1').get() as { id: number };
  const v = Number(db.prepare('INSERT INTO sons_valeurs (categorie_id, nom, position) VALUES (?, ?, 1)').run(cat.id, 'Sombre').lastInsertRowid);
  db.prepare('INSERT INTO sons_tags (son_id, valeur_id) VALUES (?, ?)').run(s, v);
  assert.throws(() => db.prepare('INSERT INTO sons_tags (son_id, valeur_id) VALUES (?, ?)').run(s, v), 'doublon d’étiquette générique');

  db.prepare('DELETE FROM sons WHERE id = ?').run(s);
  for (const t of ['sons_tags', 'sons_tags_locaux', 'sons_bibliotheques', 'recherche_sons', 'recherche_sons_notes']) assert.equal(nb(db, t), 0, t);
  assert.deepEqual(db.pragma('foreign_key_check'), []);
});

test('0061 : supprimer une valeur générique retire ses étiquettes', () => {
  const db = openDb(':memory:');
  migrate(db);
  db.pragma('foreign_keys = ON');
  const s = son(db, 'a', 'Pluie');
  const cat = db.prepare('SELECT id FROM sons_categories LIMIT 1').get() as { id: number };
  const v = Number(db.prepare('INSERT INTO sons_valeurs (categorie_id, nom, position) VALUES (?, ?, 1)').run(cat.id, 'Sombre').lastInsertRowid);
  db.prepare('INSERT INTO sons_tags (son_id, valeur_id) VALUES (?, ?)').run(s, v);
  db.prepare('DELETE FROM sons_valeurs WHERE id = ?').run(v);
  assert.equal(nb(db, 'sons_tags'), 0);
});

test('0061 : la base refuse une étiquette propre de 41 caractères, vide, en double, ou sans bibliothèque', () => {
  const db = openDb(':memory:');
  migrate(db);
  db.pragma('foreign_keys = ON');
  const u = univers(db, 'U');
  const u2 = univers(db, 'U2');
  const s = son(db, 'a', 'Pluie');
  biblio(db, s, u);
  const ins = (id: number, univ: number, tag: string) =>
    db.prepare('INSERT INTO sons_tags_locaux (son_id, univers_id, tag) VALUES (?, ?, ?)').run(id, univ, tag);
  ins(s, u, 'x'.repeat(40));
  assert.throws(() => ins(s, u, 'y'.repeat(41)), /CHECK/);
  assert.throws(() => ins(s, u, ''), /CHECK/);
  assert.throws(() => ins(s, u, 'x'.repeat(40)), /UNIQUE|PRIMARY/);
  assert.throws(() => ins(s, u2, 'ok'), /FOREIGN/, 'le son n’est pas dans cette bibliothèque');
  assert.doesNotThrow(() => ins(s, u, 'é'.repeat(40)), 'la longueur est comptée en caractères');
  assert.equal(nb(db, 'sons_tags_locaux'), 2);
});
