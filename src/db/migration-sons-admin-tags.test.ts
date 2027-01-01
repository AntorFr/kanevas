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
const MAINT = '2026-12-01T00:00:00.000Z';
type Db = ReturnType<typeof openDb>;

function son(db: Db, cle: string): number {
  const o = Number(db.prepare('INSERT INTO sons_octets (empreinte, disque, taille, format) VALUES (?, ?, 1, ?)').run(cle, cle, 'mp3').lastInsertRowid);
  return Number(
    db.prepare("INSERT INTO sons (cle, nom, type, octets_id, depose_le, modifie_le) VALUES (?, ?, 'bruitage', ?, ?, ?)").run(cle, cle, o, MAINT, MAINT)
      .lastInsertRowid,
  );
}

test('0064 : base 0063 semée, catégories, valeurs, ids, positions et rattachements restent', () => {
  const db = openDb(':memory:');
  migrate(db, dossierJusqua(63));
  const cat = db.prepare('SELECT id, nom, position FROM sons_categories ORDER BY id').all();
  const g = db.prepare("SELECT id FROM sons_categories WHERE nom = 'Genre'").pluck().get() as number;
  db.prepare('INSERT INTO sons_valeurs (categorie_id, nom, position) VALUES (?, ?, ?)').run(g, 'Epique', 1);
  db.prepare('INSERT INTO sons_valeurs (categorie_id, nom, position) VALUES (?, ?, ?)').run(g, 'Calme', 2);
  const val = db.prepare('SELECT id, categorie_id, nom, position FROM sons_valeurs ORDER BY id').all();
  const s = son(db, 'orage');
  db.prepare('INSERT INTO sons_tags (son_id, valeur_id) VALUES (?, ?)').run(s, (val[0] as { id: number }).id);

  assert.deepEqual(migrate(db), [64, 65, 66, 67, 68, 69, 70, 71, 72, 73, 74]);

  assert.deepEqual(db.prepare('SELECT id, nom, position FROM sons_categories ORDER BY id').all(), cat);
  assert.deepEqual(db.prepare('SELECT id, categorie_id, nom, position FROM sons_valeurs ORDER BY id').all(), val);
  assert.deepEqual(db.prepare('SELECT son_id, valeur_id FROM sons_tags').all(), [{ son_id: s, valeur_id: (val[0] as { id: number }).id }]);
  assert.deepEqual(db.pragma('foreign_key_check'), []);
  assert.deepEqual(migrate(db), [], 'rejeu sans effet');
});

test('0064 : la base refuse un nom vide, de 41 caractères, ou en double à la casse près', () => {
  const db = openDb(':memory:');
  migrate(db);
  db.pragma('foreign_keys = ON');
  const cat = db.prepare('INSERT INTO sons_categories (nom, position) VALUES (?, 9)');
  assert.throws(() => cat.run(''), /CHECK/);
  assert.throws(() => cat.run('x'.repeat(41)), /CHECK/);
  cat.run('x'.repeat(40));
  assert.throws(() => cat.run('GENRE'), /UNIQUE/);
  const g = db.prepare("SELECT id FROM sons_categories WHERE nom = 'Genre'").pluck().get() as number;
  const e = db.prepare("SELECT id FROM sons_categories WHERE nom = 'Émotion'").pluck().get() as number;
  const val = db.prepare('INSERT INTO sons_valeurs (categorie_id, nom, position) VALUES (?, ?, 1)');
  assert.throws(() => val.run(g, ''), /CHECK/);
  assert.throws(() => val.run(g, 'y'.repeat(41)), /CHECK/);
  val.run(g, 'Epique');
  assert.throws(() => val.run(g, 'EPIQUE'), /UNIQUE/);
  val.run(e, 'EPIQUE');
});

test('0064 : le retrait d’une catégorie emporte toujours ses valeurs et leurs rattachements (cascade tenue)', () => {
  const db = openDb(':memory:');
  migrate(db);
  db.pragma('foreign_keys = ON');
  const g = db.prepare("SELECT id FROM sons_categories WHERE nom = 'Genre'").pluck().get() as number;
  const v = Number(db.prepare('INSERT INTO sons_valeurs (categorie_id, nom, position) VALUES (?, ?, 1)').run(g, 'Epique').lastInsertRowid);
  const s = son(db, 'a');
  db.prepare('INSERT INTO sons_tags (son_id, valeur_id) VALUES (?, ?)').run(s, v);
  db.prepare('DELETE FROM sons_categories WHERE id = ?').run(g);
  assert.equal(db.prepare('SELECT count(*) FROM sons_valeurs').pluck().get(), 0);
  assert.equal(db.prepare('SELECT count(*) FROM sons_tags').pluck().get(), 0);
  assert.equal(db.prepare('SELECT count(*) FROM sons').pluck().get(), 1);
});

test('0064 : noms d’une ancienne base — trop longs coupés à 40, doublons à la casse près départagés, rattachements gardés', () => {
  const db = openDb(':memory:');
  migrate(db, dossierJusqua(63));
  const g = db.prepare("SELECT id FROM sons_categories WHERE nom = 'Genre'").pluck().get() as number;
  const e = db.prepare("SELECT id FROM sons_categories WHERE nom = 'Émotion'").pluck().get() as number;
  const ajout = db.prepare('INSERT INTO sons_valeurs (categorie_id, nom, position) VALUES (?, ?, ?)');
  const a = Number(ajout.run(g, 'Epique', 1).lastInsertRowid);
  const b = Number(ajout.run(g, 'EPIQUE', 2).lastInsertRowid);
  const long = Number(ajout.run(g, 'L'.repeat(60), 3).lastInsertRowid);
  const autreCat = Number(ajout.run(e, 'Epique', 1).lastInsertRowid);
  db.prepare('INSERT INTO sons_categories (nom, position) VALUES (?, 3)').run('genre');
  const s = son(db, 'a');
  for (const v of [a, b, long, autreCat]) db.prepare('INSERT INTO sons_tags (son_id, valeur_id) VALUES (?, ?)').run(s, v);

  migrate(db);

  const noms = db.prepare('SELECT id, nom FROM sons_valeurs ORDER BY id').all() as { id: number; nom: string }[];
  assert.equal(noms.find((n) => n.id === a)!.nom, 'Epique');
  assert.notEqual(noms.find((n) => n.id === b)!.nom.toLowerCase(), 'epique');
  assert.equal(noms.find((n) => n.id === long)!.nom, 'L'.repeat(40));
  assert.equal(noms.find((n) => n.id === autreCat)!.nom, 'Epique', 'même nom dans une autre catégorie : intact');
  assert.equal(db.prepare('SELECT count(*) FROM sons_tags').pluck().get(), 4);
  assert.equal(db.prepare('SELECT count(*) FROM sons_categories').pluck().get(), 3);
  assert.deepEqual(db.pragma('foreign_key_check'), []);
});
