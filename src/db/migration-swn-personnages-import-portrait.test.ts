// Upgrade through migration 0073 (AD-import-portrait-1): a base at the schema of 0072 holding a character with a portrait and a
// linked sheet keeps both, the two traces are empty, and an import that names others keeps them with a warning.
import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { migrate, openDb } from './db.js';
import { poserLiensImport } from '../services/swn/personnages.js';

const COMPLET = fileURLToPath(new URL('./migrations/', import.meta.url));
/* eslint-disable @typescript-eslint/no-explicit-any */

test('montée 0073 : portrait et fiche liée restent, les deux colonnes sont vides, un import qui en nomme d’autres les garde en avertissant', () => {
  const dir = mkdtempSync(join(tmpdir(), 'kanevas-montee-portrait-'));
  const precedent = join(dir, 'precedent');
  cpSync(COMPLET, precedent, { recursive: true });
  for (const f of readdirSync(precedent)) if (Number(/^(\d+)/.exec(f)?.[1] ?? 0) >= 73) rmSync(join(precedent, f));
  const db = openDb(join(dir, 'k.db'));
  try {
    migrate(db, precedent + '/');
    db.exec(`
      INSERT INTO comptes (id, username, cree_le) VALUES (1, 'antor', '2026-01-01T00:00:00Z');
      INSERT INTO systemes_jeu (id, nom, cree_le) VALUES (1, 'Règles d’essai', '2026-01-01T00:00:00Z');
      INSERT INTO univers (id, nom, cree_le, cle, systeme_id) VALUES (1, 'Essai', '2026-01-01T00:00:00Z', 'essai', 1);
      INSERT INTO membres (univers_id, compte_id, role) VALUES (1, 1, 'mj');
      `);
    // Every mandatory column of the two tables gets a value, whatever the schema of 0072 asks.
    const poser = (table: string, donne: Record<string, unknown>) => {
      const obliges = (db.prepare(`SELECT name FROM pragma_table_info('${table}') WHERE "notnull" = 1 AND dflt_value IS NULL AND pk = 0`)
        .all() as any[]).map((c) => c.name as string);
      const ligne: Record<string, unknown> = { ...Object.fromEntries(obliges.map((c) => [c, '2026-01-01T00:00:00Z'])), ...donne };
      const noms = Object.keys(ligne).filter((c) => obliges.includes(c) || c === 'id' || c === 'cle');
      db.prepare(`INSERT INTO ${table} (${noms.join(', ')}) VALUES (${noms.map(() => '?').join(', ')})`).run(...noms.map((c) => ligne[c]));
    };
    for (const [id, cle] of [[1, 'a'], [2, 'b']] as const) {
      poser('fiches', { id, cle, univers_id: 1, type: 'personnage', titre: cle, charge: '{}', creee_via: 'ecran' });
      poser('fichiers', { id, univers_id: 1, nom: cle, type: 'image/png', taille: 1, disque: cle, ajoute_par: 1 });
    }
    db.prepare(`INSERT INTO swn_personnages (id, univers_id, cle, fiche_id, histoire, etat_jeu, xp, credits, version)
      VALUES (1, 1, 'p', 1, ?, '{}', 0, 0, 3)`).run(JSON.stringify({ identite: { nom: 'P', portrait: 1 } }));
    const avant = db.prepare('SELECT * FROM swn_personnages').get() as any;

    migrate(db);
    const apres = db.prepare('SELECT * FROM swn_personnages').get() as any;
    assert.deepEqual(apres, { ...avant, portrait_import: null, fiche_import: null });
    assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(), []);

    const r = poserLiensImport(db, { compteId: 1 }, 1, { portrait: 2, fiche: 2 });
    assert.equal(r.pose, false);
    assert.deepEqual(r.avertissements, [
      { champ: 'portrait', raison: "Portrait gardé : il a été choisi à l'écran." },
      { champ: 'fiche', raison: "Fiche de la base gardée : elle a été reliée à l'écran." },
    ]);
    const l = db.prepare('SELECT * FROM swn_personnages').get() as any;
    assert.equal(l.fiche_id, 1);
    assert.equal(JSON.parse(l.histoire).identite.portrait, 1);
    assert.equal(l.version, 3);
  } finally {
    db.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
