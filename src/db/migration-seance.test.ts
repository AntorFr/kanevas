// Migration 0070 (kanevas-table-seance, AD-51): the nineteen tables of the played session. Base: migrations 0001 to 0069 filled
// with the stub's world; every constraint of the file has its refusal. Expectations are literals.
import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { semerMonde } from '../routes/monde-semis.js';
import { migrate, openDb, type Db } from './db.js';

const COMPLET = fileURLToPath(new URL('./migrations/', import.meta.url));
const T = '2026-12-28T00:00:00.000Z';
const TABLES = ['seance_annulations', 'seance_artefacts', 'seance_baux', 'seance_comptes_rendus', 'seance_durables', 'seance_elements',
  'seance_entrees', 'seance_etats', 'seance_journaux', 'seance_participants', 'seance_remises', 'seance_scenarios', 'seance_scenes',
  'seance_seances', 'swn_catalogue_profils', 'swn_catalogue_vaisseaux_combat', 'swn_pnj_etats', 'swn_seance_retraits', 'swn_vaisseaux_etat'];

type Ligne = Record<string, unknown>;
const un = (db: Db, sql: string, ...p: unknown[]) => db.prepare(sql).get(...p) as Ligne;
const nb = (db: Db, t: string) => un(db, `SELECT COUNT(*) AS n FROM ${t}`).n as number;
/** Name to definition of every object of the base, the FTS shadow tables included. */
const schema = (db: Db) => new Map((db.prepare('SELECT type, name, sql FROM sqlite_master').all() as { type: string; name: string; sql: string | null }[])
  .map((o) => [`${o.type} ${o.name}`, o.sql]));

function inserer(db: Db, table: string, l: Ligne): number {
  const k = Object.keys(l);
  return Number(db.prepare(`INSERT INTO ${table} (${k.join(', ')}) VALUES (${k.map(() => '?').join(', ')})`).run(...Object.values(l)).lastInsertRowid);
}

/** A valid row of each table, in an order the foreign keys accept. Journal 1 is the session's; its entries are `srv.1` and `srv.2`. */
const VALIDES: [string, Ligne][] = [
  ['seance_seances', { id: 1, univers_id: 1, cle: 'le-silo-1', titre: 'Le silo', cree_le: T, modifie_le: T }],
  ['seance_scenarios', { seance_id: 1, position: 0, fiche_id: 1, fiche_cle: 'le-silo' }],
  ['seance_scenes', { seance_id: 1, cle: 'quai', position: 0, titre: 'Le quai', section_id: 1, section_cle: 'le-quai' }],
  ['seance_participants', { seance_id: 1, cle: 'pj.marta-venn', pid: 'k7f2qd', genre: 'swn/pj', nom: 'Marta Venn', compte_id: 2, ajoute_le: T }],
  ['seance_elements', { id: 1, univers_id: 1, fiche_id: 1, section_id: 1, cle: 'grille', genre: 'obstacle', donnees: '{}', modifie_le: T }],
  ['seance_elements', { id: 2, univers_id: 1, seance_id: 1, cle: 'grille', genre: 'obstacle', donnees: '{}', modifie_le: T }],
  ['seance_etats', { seance_id: 1, espace: 'fil', module: 'table/fil', forme: 1, etat: '{}', pli: '{}', depart: '{}', modifie_le: T }],
  ['seance_journaux', { id: 1, univers_id: 1, genre: 'seance', seance_id: 1, cree_le: T }],
  ['seance_journaux', { id: 2, univers_id: 1, genre: 'libre', compte_id: 2, cree_le: T }],
  ['seance_journaux', { id: 3, univers_id: 1, genre: 'branche', seance_id: 1, origine: 'le-silo-1:b3:0', cree_le: T }],
  ['seance_entrees', { journal_id: 1, rang: 1, id: 'srv.1', plume: 'srv', sorte: 'table/fil:noter', compte_id: 2, geste: 'geste-0001', entree: '{"v":1}', public: '{"v":1}', le: T, recu_le: T }],
  ['seance_entrees', { journal_id: 1, rang: 2, id: 'srv.2', plume: 'srv', sorte: 'table/socle:annuler', entree: '{"v":1}', le: T, recu_le: T }],
  ['seance_annulations', { journal_id: 1, cible_id: 'srv.1', par_id: 'srv.2', motif: 'annulee' }],
  ['seance_remises', { journal_id: 1, par_id: 'srv.2', espace: 'fil', du_rang: 1, au_rang: 1 }],
  ['seance_durables', { journal_id: 1, entree_id: 'srv.1', n: 1, participant_cle: 'pj.marta-venn' }],
  ['seance_baux', { id: 1, seance_id: 1, plume: 'b3', compte_id: 1, empreinte_paquet: '0'.repeat(32), modules: '[]', versions: '{}', depuis_rang: 2, pris_le: T }],
  ['seance_artefacts', { id: 1, univers_id: 1, cle: 'scores', fichier_id: 900, manifeste: '{}', contenu: '[]', modifie_le: T }],
  ['seance_comptes_rendus', { seance_id: 1, fiche_id: 2 }],
  ['swn_catalogue_profils', { proprietaire: 'systeme', systeme_id: 1, cle: 'garde', nom: 'Garde', version_catalogue: '1' }],
  ['swn_catalogue_profils', { proprietaire: 'univers', univers_id: 1, cle: 'garde', nom: 'Garde', version_catalogue: '1', masque: 1 }],
  ['swn_catalogue_vaisseaux_combat', { proprietaire: 'systeme', systeme_id: 1, cle: 'heron', nom: 'Le Héron', version_catalogue: '1' }],
  ['swn_catalogue_vaisseaux_combat', { proprietaire: 'univers', univers_id: 1, cle: 'heron', nom: 'Le Héron', version_catalogue: '1', masque: 1 }],
  ['swn_seance_retraits', { univers_id: 1, nature: 'profils', cle: 'garde' }],
  ['swn_pnj_etats', { univers_id: 1, cle: 'garde', etat: '{}', modifie_le: T }],
  ['swn_vaisseaux_etat', { fiche_id: 1, univers_id: 1, etat: '{}', modifie_le: T }],
];

/** The folder of migrations up to `fin`, applied to `db`: what a later migration changes is that migration's own test. */
function monter(db: Db, fin: number): number[] {
  const dir = mkdtempSync(join(tmpdir(), 'kanevas-seance-'));
  try {
    cpSync(COMPLET, dir, { recursive: true });
    for (const f of readdirSync(dir)) if (Number(/^(\d+)/.exec(f)?.[1] ?? 0) > fin) rmSync(join(dir, f));
    return migrate(db, `${dir}/`);
  } finally { rmSync(dir, { recursive: true, force: true }); }
}
/** A base at 0069, seeded with the stub's world. */
function avant(): Db {
  const db = openDb(':memory:');
  monter(db, 69);
  semerMonde(db, { essai: false });
  return db;
}

/** A small base of its own: two accounts, a system, two universes, three sheets, a section, a file. */
function vide(): Db {
  const db = openDb(':memory:');
  migrate(db);
  db.exec(`
    INSERT INTO comptes (id, username, cree_le) VALUES (1, 'antor', '${T}'), (2, 'lea', '${T}');
    INSERT INTO systemes_jeu (id, nom, cree_le) VALUES (1, 'Sys', '${T}');
    INSERT INTO univers (id, nom, cree_le, cle) VALUES (1, 'Les marches', '${T}', 'les-marches'), (2, 'Aube', '${T}', 'aube');
    INSERT INTO fiches (id, univers_id, type, titre, charge, cree_le, modifie_le, cle, creee_via) VALUES
      (1, 1, 'aventure', 'Le silo', '{}', '${T}', '${T}', 'le-silo', 'ecran'),
      (2, 1, 'compte_rendu', 'Le silo, premier soir', '{}', '${T}', '${T}', 'le-silo-cr', 'ecran'),
      (3, 1, 'aventure', 'Une escale', '{}', '${T}', '${T}', 'une-escale', 'ecran');
    INSERT INTO sections (id, fiche_id, titre, ordre, cle, modifie_le) VALUES (1, 1, 'Le quai', 0, 'le-quai', '${T}');
  `);
  // the columns of `fichiers` that have no default are read from the table: the media library is not the subject here
  const colonnes = db.pragma('table_info(fichiers)') as { name: string; type: string; notnull: number; dflt_value: unknown; pk: number }[];
  const f: Ligne = { id: 900, univers_id: 1 };
  for (const c of colonnes) if (c.notnull && c.dflt_value === null && !c.pk && !(c.name in f)) f[c.name] = c.type === 'INTEGER' ? 1 : c.name === 'visibilite' ? 'mj' : 'x';
  inserer(db, 'fichiers', f);
  return db;
}
function rempli(): Db {
  const db = vide();
  for (const [t, l] of VALIDES) inserer(db, t, l);
  return db;
}

/** A valid row of `table` (the `n`-th), changed; every key that would clash with the row already there is given in `plus`. */
const variante = (table: string, plus: Ligne, n = 0): Ligne => {
  const l: Ligne = { ...VALIDES.filter(([t]) => t === table)[n]![1], ...plus };
  return Object.fromEntries(Object.entries(l).filter(([, v]) => v !== undefined));
};
/** The write is refused by a constraint whose message names `motif`: a refusal for another reason is a failure. */
function refus(db: Db, table: string, plus: Ligne, motif: RegExp, n = 0): void {
  const l = variante(table, plus, n);
  assert.throws(() => inserer(db, table, l), motif, `${table} ${JSON.stringify(plus)}`);
}
function passe(db: Db, table: string, plus: Ligne, n = 0): void {
  assert.doesNotThrow(() => inserer(db, table, variante(table, plus, n)), `${table} ${JSON.stringify(plus)}`);
}
const CHECK = /CHECK constraint failed/;
const UNIQUE = /UNIQUE constraint failed/;
const CLE = /FOREIGN KEY constraint failed/;

describe('migration 0070 : montée', () => {
  test('sur une base à 0069 peuplée par le bouchon : dix-neuf tables vides de plus, rien d’autre ne change, rejeu vide', () => {
    const db = avant();
    const objets = schema(db);
    const tables = [...objets.keys()].filter((k) => k.startsWith('table ') && !/^table (sqlite_|recherche_|migrations$)/.test(k)).map((k) => k.slice(6));
    const lignes = new Map(tables.map((t) => [t, JSON.stringify(db.prepare(`SELECT * FROM "${t}"`).all())]));
    assert.ok(nb(db, 'fiches') > 0 && nb(db, 'univers') > 0, 'la base est peuplée');

    assert.deepEqual(monter(db, 70), [70]);

    const apres = schema(db);
    for (const [o, sql] of objets) assert.equal(apres.get(o), sql, `${o} inchangé`);
    const neufs = [...apres.keys()].filter((o) => !objets.has(o));
    assert.deepEqual(neufs.filter((o) => o.startsWith('table ')).map((o) => o.slice(6)).sort(), TABLES);
    assert.deepEqual(neufs.filter((o) => o.startsWith('trigger ')).sort(), ['trigger seance_entrees_immuables', 'trigger seance_entrees_ineffacables']);
    for (const t of TABLES) assert.equal(nb(db, t), 0, t);
    for (const [t, l] of lignes) assert.equal(JSON.stringify(db.prepare(`SELECT * FROM "${t}"`).all()), l, `${t} garde ses lignes`);
    assert.deepEqual(db.pragma('foreign_key_check'), []);
    assert.deepEqual(monter(db, 70), []);
  });

  test('chaque clé étrangère vise une colonne qui existe, et une ligne valide entre dans chaque table', () => {
    const db = rempli();
    for (const t of TABLES) {
      assert.ok(nb(db, t) > 0, `${t} a sa ligne valide`);
      for (const k of db.pragma(`foreign_key_list(${t})`) as { table: string; to: string }[]) {
        assert.ok((db.pragma(`table_info(${k.table})`) as { name: string }[]).some((c) => c.name === k.to), `${t} -> ${k.table}.${k.to}`);
      }
    }
    assert.deepEqual(db.pragma('foreign_key_check'), []);
  });
});

describe('migration 0070 : le journal ne se réécrit pas', () => {
  test('aucune colonne d’une entrée ne se modifie, sauf compte_id, pliee et refus', () => {
    const db = rempli();
    const colonnes = (db.pragma('table_info(seance_entrees)') as { name: string }[]).map((c) => c.name);
    const libres = ['compte_id', 'pliee', 'refus'];
    assert.equal(colonnes.length, 13);
    for (const c of colonnes.filter((x) => !libres.includes(x))) {
      assert.throws(() => db.prepare(`UPDATE seance_entrees SET ${c} = ${c} WHERE id = 'srv.1'`).run(), /never rewritten/, c);
    }
    db.prepare("UPDATE seance_entrees SET pliee = 0, refus = 'espace inconnu', compte_id = 1 WHERE id = 'srv.1'").run();
    assert.deepEqual(un(db, "SELECT pliee, refus, compte_id, entree FROM seance_entrees WHERE id = 'srv.1'"), { pliee: 0, refus: 'espace inconnu', compte_id: 1, entree: '{"v":1}' });
  });

  test('une entrée ne se supprime pas seule ; elle part avec son journal, et ses projections avec elle', () => {
    const db = rempli();
    assert.throws(() => db.prepare("DELETE FROM seance_entrees WHERE id = 'srv.2'").run(), /never deleted alone/);
    assert.throws(() => db.prepare('DELETE FROM seance_entrees').run(), /never deleted alone/);
    assert.equal(nb(db, 'seance_entrees'), 2);
    db.prepare('DELETE FROM seance_journaux WHERE id = 1').run();
    for (const t of ['seance_entrees', 'seance_annulations', 'seance_remises', 'seance_durables']) assert.equal(nb(db, t), 0, t);
  });

  test('supprimer le compte qui a joué garde l’entrée, le participant et le journal libre, sans compte', () => {
    const db = rempli();
    db.prepare('DELETE FROM comptes WHERE id = 2').run();
    assert.equal(un(db, "SELECT compte_id FROM seance_entrees WHERE id = 'srv.1'").compte_id, null);
    assert.equal(un(db, 'SELECT compte_id FROM seance_participants').compte_id, null);
    assert.equal(un(db, 'SELECT compte_id FROM seance_journaux WHERE id = 2').compte_id, null);
  });
});

describe('migration 0070 : chaque contrainte a son refus', () => {
  test('séance, scénarios, scènes, participants', () => {
    const db = rempli();
    const s = { id: 2, cle: 'autre' };
    refus(db, 'seance_seances', { id: 2 }, UNIQUE);
    passe(db, 'seance_seances', { id: 3, univers_id: 2 }); // the key is unique per universe only
    for (const p of [{ cle: '' }, { cle: 'x'.repeat(65) }, { titre: '' }, { titre: 'x'.repeat(201) }, { serie: 'x'.repeat(201) }, { statut: 'finie' },
      { ouverture: '' }, { ouverture: 'x'.repeat(33) }, { version: 0 }]) refus(db, 'seance_seances', { ...s, ...p }, CHECK);
    refus(db, 'seance_seances', { ...s, univers_id: 99 }, CLE);
    refus(db, 'seance_seances', { ...s, mj_id: 99 }, CLE);

    refus(db, 'seance_scenarios', { prefixe: '' }, UNIQUE);
    refus(db, 'seance_scenarios', { position: 1, prefixe: '' }, CHECK); // a second scenario needs a prefix
    refus(db, 'seance_scenarios', { seance_id: 3, prefixe: 'escale' }, CHECK); // the main one has none
    refus(db, 'seance_scenarios', { position: -1, prefixe: 'escale' }, CHECK);
    refus(db, 'seance_scenarios', { position: 1, prefixe: 'x'.repeat(25) }, CHECK);
    refus(db, 'seance_scenarios', { position: 1, prefixe: 'escale', fiche_cle: '' }, CHECK);
    refus(db, 'seance_scenarios', { position: 1, prefixe: 'escale', fiche_id: 99 }, CLE);
    refus(db, 'seance_scenarios', { seance_id: 99 }, CLE);
    passe(db, 'seance_scenarios', { position: 1, prefixe: 'escale', fiche_id: 3, fiche_cle: 'une-escale' });
    refus(db, 'seance_scenarios', { position: 2, prefixe: 'escale' }, UNIQUE);

    refus(db, 'seance_scenes', {}, UNIQUE);
    for (const p of [{ cle: '' }, { position: -1 }, { titre: '' }]) refus(db, 'seance_scenes', { cle: 'silo', ...p }, CHECK);
    refus(db, 'seance_scenes', { cle: 'silo', section_id: 99 }, CLE);
    refus(db, 'seance_scenes', { seance_id: 99 }, CLE);

    const p2 = { cle: 'pnj.halvene', pid: 'a1b2c3' };
    refus(db, 'seance_participants', { pid: 'a1b2c3' }, UNIQUE);
    refus(db, 'seance_participants', { cle: 'pnj.halvene' }, UNIQUE);
    for (const p of [{ cle: '' }, { pid: 'court' }, { pid: 'x'.repeat(17) }, { genre: '' }, { nom: '' }, { portee: '' }, { portee: 'x'.repeat(17) },
      { episode: '' }, { retire: 2 }, { sorti: 'x'.repeat(65) }]) refus(db, 'seance_participants', { ...p2, ...p }, CHECK);
    refus(db, 'seance_participants', { ...p2, compte_id: 99 }, CLE);
    refus(db, 'seance_participants', { ...p2, seance_id: 99 }, CLE);
  });

  test('éléments : un seul porteur, une clé par porteur', () => {
    const db = rempli();
    refus(db, 'seance_elements', { id: 9 }, UNIQUE);
    refus(db, 'seance_elements', { id: 9 }, UNIQUE, 1);
    refus(db, 'seance_elements', { id: 9, seance_id: 1 }, CHECK); // both carriers
    refus(db, 'seance_elements', { id: 9, fiche_id: undefined }, CHECK); // none
    for (const p of [{ cle: '' }, { genre: '' }, { position: -1 }, { forme: 0 }, { donnees: 'pas du json' }, { version: 0 }]) {
      refus(db, 'seance_elements', { id: 9, cle: 'porte', ...p }, CHECK);
    }
    for (const p of [{ univers_id: 99 }, { fiche_id: 99 }, { section_id: 99 }]) refus(db, 'seance_elements', { id: 9, cle: 'porte', ...p }, CLE);
    refus(db, 'seance_elements', { id: 9, cle: 'porte', seance_id: 99 }, CLE, 1);
  });

  test('états', () => {
    const db = rempli();
    refus(db, 'seance_etats', {}, UNIQUE);
    for (const p of [{ espace: '' }, { espace: 'x'.repeat(129) }, { module: '' }, { forme: 0 }, { etat: '{' }, { pli: '{' }, { pli_rang: -1 }, { depart: '{' },
      { alerte: 'x'.repeat(501) }, { version: 0 }]) refus(db, 'seance_etats', { espace: 'episode:c1', ...p }, CHECK);
    refus(db, 'seance_etats', { seance_id: 99 }, CLE);
  });

  test('journaux : un par séance, un libre par compte, une branche et un orphelin par origine', () => {
    const db = rempli();
    refus(db, 'seance_journaux', { id: 9 }, UNIQUE);
    refus(db, 'seance_journaux', { id: 9 }, UNIQUE, 1);
    refus(db, 'seance_journaux', { id: 9 }, UNIQUE, 2);
    passe(db, 'seance_journaux', { id: 4, univers_id: 2 }, 1);
    passe(db, 'seance_journaux', { id: 5, genre: 'orphelin', seance_id: undefined }, 2); // same origin as the branch
    refus(db, 'seance_journaux', { id: 9, genre: 'orphelin', seance_id: undefined }, UNIQUE, 2);
    for (const p of [{ genre: '' }, { genre: 'x'.repeat(17) }, { origine: 'x'.repeat(201) }, { dernier_rang: -1 }, { etats: '{' }]) {
      refus(db, 'seance_journaux', { id: 9, origine: 'autre', ...p }, CHECK, 2);
    }
    for (const p of [{ univers_id: 99 }, { seance_id: 99 }, { compte_id: 99 }]) refus(db, 'seance_journaux', { id: 9, origine: 'autre', ...p }, CLE, 2);
  });

  test('entrées et leurs projections : annulations, remises, actions durables', () => {
    const db = rempli();
    refus(db, 'seance_entrees', { id: 'srv.3' }, UNIQUE); // the rank
    refus(db, 'seance_entrees', { rang: 3 }, UNIQUE); // the id
    for (const p of [{ rang: 0 }, { id: 'ab' }, { id: 'x'.repeat(25) }, { plume: 'b' }, { plume: 'x'.repeat(13) }, { sorte: 'ab' }, { sorte: 'x'.repeat(129) },
      { geste: 'court' }, { geste: 'x'.repeat(41) }, { entree: '{' }, { public: '{' }, { pliee: 2 }, { refus: 'x'.repeat(501) }]) {
      refus(db, 'seance_entrees', { rang: 3, id: 'srv.3', ...p }, CHECK);
    }
    refus(db, 'seance_entrees', { rang: 3, id: 'srv.3', journal_id: 99 }, CLE);
    refus(db, 'seance_entrees', { rang: 3, id: 'srv.3', compte_id: 99 }, CLE);

    refus(db, 'seance_annulations', {}, UNIQUE);
    refus(db, 'seance_annulations', { cible_id: 'srv.2', motif: 'oubliee' }, CHECK);
    refus(db, 'seance_annulations', { cible_id: 'srv.9' }, CLE);
    passe(db, 'seance_annulations', { cible_id: 'srv.2', motif: 'remplacee' });

    refus(db, 'seance_remises', {}, UNIQUE);
    for (const p of [{ espace: '' }, { du_rang: 0 }, { du_rang: 2, au_rang: 1 }]) refus(db, 'seance_remises', { espace: 'episode:c1', ...p }, CHECK);
    refus(db, 'seance_remises', { par_id: 'srv.9' }, CLE);

    refus(db, 'seance_durables', {}, UNIQUE);
    for (const p of [{ n: 0 }, { n: 2, statut: 'annule' }, { n: 2, resultat: '{' }]) refus(db, 'seance_durables', p, CHECK);
    refus(db, 'seance_durables', { entree_id: 'srv.9' }, CLE);
  });

  test('baux : un seul actif, une plume par séance', () => {
    const db = rempli();
    refus(db, 'seance_baux', { id: 2, plume: 'b4' }, UNIQUE); // a second active lease
    refus(db, 'seance_baux', { id: 2, statut: 'rendu' }, UNIQUE); // the same pen
    passe(db, 'seance_baux', { id: 3, plume: 'b2', statut: 'rompu', fin_rang: 1 });
    for (const p of [{ plume: 'b' }, { plume: 'x'.repeat(13) }, { appareil: 'x'.repeat(121) }, { empreinte_paquet: 'x'.repeat(31) }, { modules: '[' }, { versions: '{' },
      { depuis_rang: -1 }, { dernier_n: -1 }, { statut: 'perdu' }]) refus(db, 'seance_baux', { id: 2, plume: 'b4', statut: 'rendu', ...p }, CHECK);
    refus(db, 'seance_baux', { id: 2, seance_id: 99 }, CLE);
    refus(db, 'seance_baux', { id: 2, plume: 'b4', statut: 'rendu', compte_id: 99 }, CLE);
  });

  test('artefacts et comptes rendus', () => {
    const db = rempli();
    refus(db, 'seance_artefacts', { id: 2 }, UNIQUE);
    for (const p of [{ cle: '' }, { forme: 0 }, { manifeste: '{' }, { contenu: '[' }, { version: 0 }]) refus(db, 'seance_artefacts', { id: 2, cle: 'carte', ...p }, CHECK);
    refus(db, 'seance_artefacts', { id: 2, cle: 'carte', univers_id: 99 }, CLE);
    refus(db, 'seance_artefacts', { id: 2, cle: 'carte', fichier_id: 99 }, CLE);
    refus(db, 'seance_comptes_rendus', {}, UNIQUE);
    refus(db, 'seance_comptes_rendus', { fiche_id: 3, soiree: 0 }, CHECK);
    refus(db, 'seance_comptes_rendus', { fiche_id: 99 }, CLE);
    refus(db, 'seance_comptes_rendus', { seance_id: 99 }, CLE);
  });

  test('catalogues de l’outil SWN, retraits, états durables', () => {
    const db = rempli();
    for (const t of ['swn_catalogue_profils', 'swn_catalogue_vaisseaux_combat']) {
      refus(db, t, {}, UNIQUE);
      refus(db, t, {}, UNIQUE, 1);
      for (const p of [{ proprietaire: 'compte' }, { univers_id: 1 }, { systeme_id: undefined }, { masque: 1 }, { cle: '' }, { nom: '' }, { donnees: '{' }, { version: 0 }]) {
        refus(db, t, { cle: 'autre', ...p }, CHECK);
      }
      refus(db, t, { cle: 'autre', systeme_id: 1 }, CHECK, 1);
      refus(db, t, { cle: 'autre', masque: 2 }, CHECK, 1);
      refus(db, t, { cle: 'autre', systeme_id: 99 }, CLE);
      refus(db, t, { cle: 'autre', univers_id: 99 }, CLE, 1);
    }
    refus(db, 'swn_seance_retraits', {}, UNIQUE);
    passe(db, 'swn_seance_retraits', { nature: 'vaisseaux_combat' });
    refus(db, 'swn_seance_retraits', { nature: '' }, CHECK);
    refus(db, 'swn_seance_retraits', { cle: 'autre', version: 0 }, CHECK);
    refus(db, 'swn_seance_retraits', { univers_id: 99 }, CLE);

    refus(db, 'swn_pnj_etats', {}, UNIQUE);
    for (const p of [{ cle: '' }, { forme: 0 }, { etat: '{' }, { version: 0 }]) refus(db, 'swn_pnj_etats', { cle: 'autre', ...p }, CHECK);
    refus(db, 'swn_pnj_etats', { univers_id: 99 }, CLE);

    refus(db, 'swn_vaisseaux_etat', {}, UNIQUE);
    for (const p of [{ forme: 0 }, { etat: '{' }, { version: 0 }]) refus(db, 'swn_vaisseaux_etat', { fiche_id: 3, ...p }, CHECK);
    refus(db, 'swn_vaisseaux_etat', { fiche_id: 99 }, CLE);
    refus(db, 'swn_vaisseaux_etat', { fiche_id: 3, univers_id: 99 }, CLE);
  });
});

describe('migration 0070 : ce qui survit à une suppression', () => {
  test('une scène et un élément gardent leur clé quand la section part', () => {
    const db = rempli();
    db.prepare('DELETE FROM sections WHERE id = 1').run();
    assert.deepEqual(un(db, 'SELECT section_id, section_cle, titre FROM seance_scenes'), { section_id: null, section_cle: 'le-quai', titre: 'Le quai' });
    assert.equal(un(db, 'SELECT section_id FROM seance_elements WHERE id = 1').section_id, null);
  });

  test('une fiche supprimée : la séance garde la clé du scénario, les éléments et l’état durable partent', () => {
    const db = rempli();
    db.prepare('DELETE FROM sections WHERE fiche_id = 1').run();
    db.prepare('DELETE FROM fiches WHERE id = 1').run();
    assert.deepEqual(un(db, 'SELECT fiche_id, fiche_cle FROM seance_scenarios'), { fiche_id: null, fiche_cle: 'le-silo' });
    assert.deepEqual(db.prepare('SELECT id FROM seance_elements').all(), [{ id: 2 }]);
    assert.equal(nb(db, 'swn_vaisseaux_etat'), 0);
  });

  test('une séance supprimée avec son journal : la branche reste, sans séance', () => {
    const db = rempli();
    db.transaction(() => {
      db.prepare("DELETE FROM seance_journaux WHERE seance_id = 1 AND genre = 'seance'").run();
      db.prepare('DELETE FROM seance_seances WHERE id = 1').run();
    })();
    assert.deepEqual(db.prepare('SELECT id, genre, seance_id FROM seance_journaux ORDER BY id').all(),
      [{ id: 2, genre: 'libre', seance_id: null }, { id: 3, genre: 'branche', seance_id: null }]);
    for (const t of ['seance_scenarios', 'seance_scenes', 'seance_participants', 'seance_etats', 'seance_baux', 'seance_comptes_rendus', 'seance_entrees']) assert.equal(nb(db, t), 0, t);
  });

  test('un univers supprimé emporte tout, sauf le catalogue du système', () => {
    const db = rempli();
    db.prepare('DELETE FROM fichiers WHERE univers_id = 1').run();
    assert.equal(nb(db, 'seance_artefacts'), 0, 'l’artefact part avec son archive');
    db.prepare('DELETE FROM sections').run();
    db.prepare('DELETE FROM fiches WHERE univers_id = 1').run();
    db.prepare('DELETE FROM univers WHERE id = 1').run();
    for (const t of TABLES) assert.equal(nb(db, t), t.startsWith('swn_catalogue_') ? 1 : 0, t);
    assert.deepEqual(db.pragma('foreign_key_check'), []);
  });
});
