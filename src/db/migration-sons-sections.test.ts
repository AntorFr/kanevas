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
const T = '2026-12-01T00:00:00.000Z';

function base(db: Db): { sec: number; son: number } {
  db.prepare('INSERT INTO univers (nom, cle, cree_le) VALUES (?, ?, ?)').run('Éneria', 'eneria', T);
  db.prepare("INSERT INTO fiches (univers_id, type, titre, charge, cle, creee_via, cree_le, modifie_le) VALUES (1, 'lieu', 'Forêt', '{}', 'foret', 'ecran', ?, ?)").run(T, T);
  const sec = Number(db.prepare("INSERT INTO sections (fiche_id, titre, ordre, cle, modifie_le) VALUES (1, 'Ambiance', 1, 'ambiance', ?)").run(T).lastInsertRowid);
  const o = Number(db.prepare("INSERT INTO sons_octets (empreinte, disque, taille, format) VALUES ('a', 'a', 1, 'mp3')").run().lastInsertRowid);
  const son = Number(db.prepare(
    `INSERT INTO sons (cle, nom, type, description, auteur, octets_id, depose_le, modifie_le) VALUES ('orage', 'Orage', 'bruitage', '', '', ?, ?, ?)`,
  ).run(o, T, T).lastInsertRowid);
  return { sec, son };
}
const nb = (db: Db, t: string) => (db.prepare(`SELECT count(*) n FROM ${t}`).get() as { n: number }).n;

function entree(db: Db, sec: number, pos: number, o: Record<string, unknown>): void {
  const cols = { section_id: sec, position: pos, ...o };
  const k = Object.keys(cols);
  db.prepare(`INSERT INTO sections_sons (${k.join(', ')}) VALUES (${k.map(() => '?').join(', ')})`).run(...Object.values(cols) as never[]);
}

function monte(): { db: Db; sec: number; son: number } {
  const db = openDb(':memory:');
  migrate(db, dossierJusqua(61));
  const { sec, son } = base(db);
  assert.equal(nb(db, 'sections_sons'), 0);
  assert.deepEqual(migrate(db), [62, 63, 64, 65, 66, 67, 68, 69, 70, 71, 72, 73, 74]);
  return { db, sec, son };
}

test('0062 : montée depuis 0061, sections, sons et fiches intacts, colonnes et index posés, clés étrangères saines', () => {
  const { db } = monte();
  assert.equal(nb(db, 'fiches'), 1);
  assert.equal(nb(db, 'sections'), 1);
  assert.equal(nb(db, 'sons'), 1);
  assert.equal(nb(db, 'sections_sons'), 0);
  assert.deepEqual(
    (db.pragma('table_info(sections_sons)') as { name: string }[]).map((c) => c.name),
    ['section_id', 'position', 'son_id', 'manquant_nom', 'manquant_description', 'manquant_ou', 'libelle', 'lecture', 'gain_db', 'boucle', 'consigne'],
  );
  const idx = (db.pragma('index_list(sections_sons)') as { name: string }[]).map((i) => i.name);
  assert.ok(idx.includes('sections_sons_son'));
  assert.deepEqual((db.pragma('index_info(sections_sons_son)') as { name: string }[]).map((c) => c.name), ['son_id']);
  assert.deepEqual(db.pragma('foreign_key_list(sections_sons)').map((f) => (f as { table: string }).table), ['sections'], 'aucune clé étrangère vers sons');
  assert.deepEqual(db.pragma('foreign_key_check'), []);
  assert.deepEqual(migrate(db), [], 'rejeu sans effet');
});

test('0062 : une entrée valide passe, avec ses défauts et ses bornes exactes', () => {
  const { db, sec, son } = monte();
  entree(db, sec, 1, { son_id: son });
  assert.deepEqual(
    db.prepare('SELECT libelle, lecture, gain_db, boucle, consigne FROM sections_sons').get(),
    { libelle: '', lecture: null, gain_db: 0, boucle: 0, consigne: '' },
  );
  entree(db, sec, 2, { son_id: son, gain_db: 12, lecture: 'fond', boucle: 1, consigne: 'x'.repeat(500), libelle: 'y'.repeat(120) });
  entree(db, sec, 3, { son_id: son, gain_db: -24, lecture: 'musique' });
  entree(db, sec, 4, { son_id: null, manquant_nom: 'n'.repeat(120), manquant_description: 'd'.repeat(1000), manquant_ou: 'o'.repeat(500), lecture: 'bruitage' });
  assert.equal(nb(db, 'sections_sons'), 4);
});

test('0062 : la base refuse gain hors bornes ou non entier, textes trop longs, lecture inconnue, boucle hors 0/1', () => {
  const { db, sec, son } = monte();
  let p = 10;
  const refuse = (o: Record<string, unknown>, msg: string) => assert.throws(() => entree(db, sec, p++, { son_id: son, ...o }), /constraint/i, msg);
  refuse({ gain_db: 13 }, 'gain 13');
  refuse({ gain_db: -25 }, 'gain -25');
  refuse({ gain_db: 1.5 }, 'gain non entier');
  refuse({ gain_db: 'abc' }, 'gain texte');
  refuse({ gain_db: null }, 'gain nul');
  refuse({ consigne: 'x'.repeat(501) }, 'consigne 501');
  refuse({ libelle: 'y'.repeat(121) }, 'libellé 121');
  refuse({ manquant_nom: 'n'.repeat(121) }, 'manquant_nom 121');
  refuse({ manquant_description: 'd'.repeat(1001) }, 'manquant_description 1001');
  refuse({ manquant_ou: 'o'.repeat(501) }, 'manquant_ou 501');
  refuse({ lecture: 'jingle' }, 'lecture inconnue');
  refuse({ boucle: 2 }, 'boucle 2');
  assert.equal(nb(db, 'sections_sons'), 0);
});

test('0062 : la base refuse une entrée sans son_id ni manquant_nom, et un doublon (section, position)', () => {
  const { db, sec, son } = monte();
  assert.throws(() => entree(db, sec, 1, {}), /constraint/i, 'ni l’un ni l’autre');
  assert.throws(() => entree(db, sec, 1, { manquant_nom: '' }), /constraint/i, 'nom vide');
  assert.throws(() => entree(db, sec, 1, { manquant_description: 'seule' }), /constraint/i);
  entree(db, sec, 1, { son_id: son });
  assert.throws(() => entree(db, sec, 1, { son_id: son }), /constraint/i, 'doublon');
  entree(db, sec, 2, { son_id: son });
  assert.equal(nb(db, 'sections_sons'), 2);
});

test('0062 : supprimer un son laisse les entrées qui le citent ; supprimer la section les emporte', () => {
  const { db, sec, son } = monte();
  entree(db, sec, 1, { son_id: son });
  db.prepare('DELETE FROM sons WHERE id = ?').run(son);
  assert.deepEqual(db.prepare('SELECT section_id, position, son_id FROM sections_sons').all(), [{ section_id: sec, position: 1, son_id: son }]);
  assert.deepEqual(db.pragma('foreign_key_check'), [], 'une entrée au son disparu n’est pas une clé étrangère cassée');
  db.prepare('DELETE FROM sections WHERE id = ?').run(sec);
  assert.equal(nb(db, 'sections_sons'), 0);
});
