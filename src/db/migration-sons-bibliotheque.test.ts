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
const cle = (db: ReturnType<typeof openDb>, c: string) =>
  db.prepare('SELECT valeur FROM reglages_instance WHERE cle = ?').get(c) as { valeur: string } | undefined;
const nb = (db: ReturnType<typeof openDb>, t: string) => (db.prepare(`SELECT count(*) n FROM ${t}`).get() as { n: number }).n;

test('0060 : montée depuis 0059, la limite de fond de carte garde sa valeur sous fichiers_max_mo', () => {
  const db = openDb(':memory:');
  migrate(db, dossierJusqua(59));
  db.prepare("INSERT INTO reglages_instance (cle, valeur, modifie_le, modifie_par) VALUES ('fond_carte_max_mo', '120', '2026-10-01T00:00:00.000Z', NULL)").run();
  assert.equal(cle(db, 'fichiers_max_mo'), undefined);

  assert.deepEqual(migrate(db), [60, 61, 62, 63, 64, 65, 66, 67, 68, 69, 70, 71, 72, 73, 74]);

  assert.equal(cle(db, 'fichiers_max_mo')?.valeur, '120');
  assert.equal(cle(db, 'fond_carte_max_mo'), undefined);
  assert.deepEqual(db.pragma('foreign_key_check'), []);
});

test('0060 : sans limite posée, aucune clé n’est inventée ; les tables des sons sont vides ; Genre et Émotion existent', () => {
  const db = openDb(':memory:');
  migrate(db, dossierJusqua(59));
  migrate(db);
  assert.equal(cle(db, 'fichiers_max_mo'), undefined);
  for (const t of ['sons', 'sons_octets', 'sons_bibliotheques', 'sons_cles_anciennes', 'sections_sons', 'sons_valeurs']) {
    assert.equal(nb(db, t), 0, t);
  }
  assert.deepEqual(
    db.prepare('SELECT nom FROM sons_categories ORDER BY position').all(),
    [{ nom: 'Genre' }, { nom: 'Émotion' }],
  );
});

test('0060 : la base refuse un format hors liste, une clé de son en double et un octet vide', () => {
  const db = openDb(':memory:');
  migrate(db);
  const octets = (e: string, f: string, t: number) =>
    db.prepare('INSERT INTO sons_octets (empreinte, disque, taille, format) VALUES (?, ?, ?, ?)').run(e, e, t, f);
  octets('a', 'mp3', 1);
  assert.throws(() => octets('b', 'aac', 1));
  assert.throws(() => octets('c', 'mp3', 0));
  assert.throws(() => octets('a', 'ogg', 1), 'une empreinte, une ligne');
});
