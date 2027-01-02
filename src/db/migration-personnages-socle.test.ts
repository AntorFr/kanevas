// Upgrade through migration 0069 (kanevas-personnages-socle-migration; AD-personnages-4, 14, AD-personnages-socle-6, AD-147,
// docs/donnees.md « The journal »). Written from the exit criterion: a database at the previous schema (0001 to 0066) holding
// journal lines is upgraded by `migrate` with the full folder. Expectations are literals.
import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

import { migrate, openDb } from './db.js';

const COMPLET = fileURLToPath(new URL('./migrations/', import.meta.url));
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Any = any;

const COLONNES_ANCIENNES = ['id', 'univers_id', 'fiche_id', 'fiche_cle', 'fiche_titre', 'objet', 'objet_cle', 'action', 'empreinte_apres',
  'compte_id', 'jeton_id', 'origine', 'lot_id', 'cree_le', 'valeur_avant'];

function baseAvant(): { db: Any; dir: string } {
  const dir = mkdtempSync(join(tmpdir(), 'kanevas-montee-personnages-'));
  const precedent = join(dir, 'precedent');
  cpSync(COMPLET, precedent, { recursive: true });
  for (const f of readdirSync(precedent)) if (Number(/^(\d+)/.exec(f)?.[1] ?? 0) >= 69) rmSync(join(precedent, f));
  const db = openDb(join(dir, 'k.db'));
  migrate(db, precedent + '/');
  db.exec(`
    INSERT INTO comptes (id, username, cree_le) VALUES (1, 'antor', '2026-01-01T00:00:00Z'), (2, 'lea', '2026-01-01T00:00:00Z');
    INSERT INTO univers (id, nom, cree_le, cle) VALUES (1, 'Éneria', '2026-01-01T00:00:00Z', 'eneria');
    INSERT INTO fiches (id, univers_id, type, titre, charge, cree_le, modifie_le, cle, creee_via)
      VALUES (1, 1, 'lieu', 'Port-Sel', '{"v":1}', '2026-01-01T00:00:00Z', '2026-01-02T00:00:00.000Z', 'lieu:port-sel', 'ecran');
    INSERT INTO sections (id, fiche_id, titre, ordre, contenu, version, modifie_le, cle)
      VALUES (1, 1, 'Aperçu', 0, 'Un petit port.', 1, '2026-01-02T00:00:00.000Z', 'apercu');
    INSERT INTO contexte_ecriture (id, compte_id, origine) VALUES (1, 1, 'ecran');
    UPDATE sections SET contenu = 'Un grand port.', version = 2 WHERE id = 1;
    DELETE FROM contexte_ecriture;
    UPDATE sections SET contenu = 'Un port immense.', version = 3 WHERE id = 1;
  `);
  return { db, dir };
}
const un = (db: Any, sql: string, ...p: unknown[]) => db.prepare(sql).get(...p);
const tout = (db: Any, sql: string, ...p: unknown[]) => db.prepare(sql).all(...p);
const nettoyer = (db: Any, dir: string) => { db.close(); rmSync(dir, { recursive: true, force: true }); };
const contexte = (db: Any, origine: string, geste: string | null, compte = 2) => {
  db.prepare('DELETE FROM contexte_ecriture').run();
  db.prepare('INSERT INTO contexte_ecriture (id, compte_id, origine, geste) VALUES (1, ?, ?, ?)').run(compte, origine, geste);
};
const HISTOIRE = JSON.stringify({ identite: { nom: 'Mara Voss' }, creation: { methode: 'des' } });

function ajouterPersonnage(db: Any): number {
  return Number(db.prepare(`INSERT INTO swn_personnages (univers_id, cle, compte_id, histoire, etat_jeu, xp, credits) VALUES (1, 'mara', 2, ?, '{"pv":10}', 5, 100)`).run(HISTOIRE).lastInsertRowid);
}

describe('migration 0069 : montée d’une base au schéma précédent, historique étendu', () => {
  it('chaque ancienne ligne d’historique est intacte (mêmes ids, mêmes colonnes) ; personnage_id et geste nuls ; index recréés', () => {
    const { db, dir } = baseAvant();
    try {
      const avant = tout(db, 'SELECT * FROM historique ORDER BY id');
      assert.ok(avant.length >= 2, 'la base d’exemple a des lignes (avec et sans contexte)');
      assert.ok(avant.some((l: Any) => l.origine === 'ecran') && avant.some((l: Any) => l.origine === 'inconnu'), 'avec et sans contexte');
      assert.deepEqual(migrate(db), [69, 70, 71, 72, 73, 74]);
      const apres = tout(db, 'SELECT * FROM historique ORDER BY id');
      assert.equal(apres.length, avant.length);
      apres.forEach((l: Any, i: number) => {
        for (const c of COLONNES_ANCIENNES) assert.deepEqual(l[c], avant[i][c], `ligne ${avant[i].id}, colonne ${c}`);
        assert.equal(l.personnage_id, null);
        assert.equal(l.geste, null);
      });
      assert.deepEqual(tout(db, 'PRAGMA table_info(historique)').map((c: Any) => c.name), [...COLONNES_ANCIENNES, 'personnage_id', 'geste']);
      assert.deepEqual(tout(db, 'PRAGMA table_info(contexte_ecriture)').map((c: Any) => c.name).sort(), ['compte_id', 'geste', 'id', 'jeton_id', 'lot_id', 'origine']);
      const index = tout(db, "SELECT name FROM sqlite_master WHERE type = 'index' AND tbl_name = 'historique'").map((r: Any) => r.name);
      for (const i of ['historique_univers', 'historique_fiche', 'historique_cree_le', 'historique_personnage']) assert.ok(index.includes(i), i);
      // the next id carries on after the old ones (AUTOINCREMENT kept)
      db.prepare("UPDATE sections SET contenu = 'Encore.', version = 4 WHERE id = 1").run();
      assert.equal(un(db, 'SELECT MAX(id) m FROM historique').m, avant[avant.length - 1].id + 1);
      assert.deepEqual(db.pragma('foreign_key_check'), []);
      assert.deepEqual(migrate(db), [], 'la montée ne se rejoue pas');
    } finally { nettoyer(db, dir); }
  });

  it('les anciens déclencheurs de fiche, section et relation écrivent encore dans la table recréée', () => {
    const { db, dir } = baseAvant();
    try {
      migrate(db);
      db.prepare('DELETE FROM historique').run();
      contexte(db, 'mcp', null, 1);
      db.prepare("UPDATE sections SET contenu = 'Après.', version = 9 WHERE id = 1").run();
      const l = tout(db, 'SELECT objet, action, origine, compte_id, fiche_id, geste FROM historique');
      assert.deepEqual(l, [{ objet: 'section', action: 'modifiee', origine: 'mcp', compte_id: 1, fiche_id: 1, geste: null }]);
    } finally { nettoyer(db, dir); }
  });

  it('les tables neuves existent, vides, avec leurs contraintes', () => {
    const { db, dir } = baseAvant();
    try {
      migrate(db);
      const natures = ['competences', 'origines', 'classes', 'talents', 'disciplines', 'techniques', 'equipement', 'especes'];
      for (const t of ['swn_personnages', 'swn_personnages_brouillons', 'swn_personnages_retraits', ...natures.map((n) => `swn_catalogue_${n}`)]) {
        assert.equal(un(db, `SELECT COUNT(*) n FROM ${t}`).n, 0, t);
      }
      // histoire is mandatory JSON, xp a non-negative integer, one key per universe
      assert.throws(() => db.prepare("INSERT INTO swn_personnages (univers_id, cle, histoire) VALUES (1, 'x', 'pas du json')").run());
      assert.throws(() => db.prepare("INSERT INTO swn_personnages (univers_id, cle, histoire, xp) VALUES (1, 'x', '{}', -1)").run());
      db.prepare("INSERT INTO swn_personnages (univers_id, cle, histoire) VALUES (1, 'x', '{}')").run();
      assert.throws(() => db.prepare("INSERT INTO swn_personnages (univers_id, cle, histoire) VALUES (1, 'x', '{}')").run(), 'clé unique par univers');
      // one draft per account and universe
      db.prepare("INSERT INTO swn_personnages_brouillons (compte_id, univers_id, choix, etape, modifie_le) VALUES (1, 1, '{}', 'espece', 'a')").run();
      assert.throws(() => db.prepare("INSERT INTO swn_personnages_brouillons (compte_id, univers_id, choix, etape, modifie_le) VALUES (1, 1, '{}', 'espece', 'b')").run());
      // each catalogue: system or universe owner, never both; a system element is never hidden
      for (const n of natures) {
        const t = `swn_catalogue_${n}`;
        assert.throws(() => db.prepare(`INSERT INTO ${t} (proprietaire, univers_id, cle, nom, version_catalogue) VALUES ('systeme', 1, 'a', 'A', '1')`).run(), `${t} : propriétaire système sans systeme_id`);
        assert.throws(() => db.prepare(`INSERT INTO ${t} (proprietaire, systeme_id, cle, nom, version_catalogue) VALUES ('univers', 1, 'a', 'A', '1')`).run(), `${t} : propriétaire univers sans univers_id`);
        db.prepare(`INSERT INTO ${t} (proprietaire, univers_id, cle, nom, version_catalogue, masque) VALUES ('univers', 1, 'a', 'A', '1', 1)`).run();
        assert.throws(() => db.prepare(`INSERT INTO ${t} (proprietaire, univers_id, cle, nom, version_catalogue) VALUES ('univers', 1, 'a', 'B', '1')`).run(), `${t} : clé unique`);
      }
      assert.throws(() => db.prepare("INSERT INTO swn_personnages_retraits (univers_id, nature, cle) VALUES (1, 'vaisseaux', 'a')").run(), 'nature inconnue');
    } finally { nettoyer(db, dir); }
  });

  it('l’écriture d’un personnage : ligne creee avec le geste, puis valeur_avant des seules colonnes changées', () => {
    const { db, dir } = baseAvant();
    try {
      migrate(db);
      db.prepare('DELETE FROM historique').run();
      contexte(db, 'assistant', 'creer');
      const id = ajouterPersonnage(db);
      contexte(db, 'ecran', 'xp');
      db.prepare('UPDATE swn_personnages SET xp = 12 WHERE id = ?').run(id);
      contexte(db, 'mcp', 'jeu');
      db.prepare(`UPDATE swn_personnages SET etat_jeu = '{"pv":7}', version_jeu = 2 WHERE id = ?`).run(id);
      contexte(db, 'ecran', 'joueur');
      db.prepare('UPDATE swn_personnages SET compte_id = NULL, libre = 1 WHERE id = ?').run(id);
      const l = tout(db, 'SELECT * FROM historique ORDER BY id');
      assert.deepEqual(l.map((x: Any) => [x.objet, x.action, x.geste, x.origine, x.compte_id, x.personnage_id, x.fiche_id, x.fiche_cle, x.fiche_titre, x.objet_cle]), [
        ['personnage', 'creee', 'creer', 'assistant', 2, id, null, 'mara', 'Mara Voss', 'mara'],
        ['personnage', 'modifiee', 'xp', 'ecran', 2, id, null, 'mara', 'Mara Voss', 'mara'],
        ['personnage', 'modifiee', 'jeu', 'mcp', 2, id, null, 'mara', 'Mara Voss', 'mara'],
        ['personnage', 'modifiee', 'joueur', 'ecran', 2, id, null, 'mara', 'Mara Voss', 'mara']]);
      assert.equal(l[0].valeur_avant, null);
      assert.deepEqual(JSON.parse(l[1].valeur_avant), { xp: 5 });
      assert.deepEqual(JSON.parse(l[2].valeur_avant), { etat_jeu: { pv: 10 } }, 'un tic de jeu : etat_jeu seul, pas l’histoire');
      assert.deepEqual(JSON.parse(l[3].valeur_avant), { compte_id: 2, libre: 0 });
    } finally { nettoyer(db, dir); }
  });

  it('un changement de l’histoire garde l’ancienne histoire et pas le reste ; une colonne sans effet ne laisse aucune ligne', () => {
    const { db, dir } = baseAvant();
    try {
      migrate(db);
      const id = ajouterPersonnage(db);
      db.prepare('DELETE FROM historique').run();
      contexte(db, 'ecran', 'acheter');
      db.prepare('UPDATE swn_personnages SET histoire = ?, resultat = ?, version = 2 WHERE id = ?').run(JSON.stringify({ identite: { nom: 'Mara V.' } }), '{"x":1}', id);
      const l = tout(db, 'SELECT * FROM historique');
      assert.equal(l.length, 1);
      assert.deepEqual(JSON.parse(l[0].valeur_avant), { histoire: JSON.parse(HISTOIRE) });
      assert.equal(l[0].fiche_titre, 'Mara V.', 'le nom au moment de la ligne');
      // the cache and the versions alone are not a write of the character
      db.prepare('DELETE FROM historique').run();
      db.prepare("UPDATE swn_personnages SET resultat = '{\"x\":2}', version = 3, version_catalogue = 'v2', version_reglages = 'r' WHERE id = ?").run(id);
      // a write that sets the same value is not one either
      db.prepare('UPDATE swn_personnages SET xp = xp, libre = libre WHERE id = ?').run(id);
      assert.equal(un(db, 'SELECT COUNT(*) n FROM historique').n, 0);
    } finally { nettoyer(db, dir); }
  });

  it('une écriture sans contexte (ou sans geste) est notée avec geste nul', () => {
    const { db, dir } = baseAvant();
    try {
      migrate(db);
      db.prepare('DELETE FROM historique').run();
      const id = ajouterPersonnage(db);
      db.prepare('UPDATE swn_personnages SET xp = 9 WHERE id = ?').run(id);
      contexte(db, 'ecran', null);
      db.prepare('UPDATE swn_personnages SET xp = 10 WHERE id = ?').run(id);
      const l = tout(db, 'SELECT origine, geste, compte_id, action FROM historique ORDER BY id');
      assert.deepEqual(l, [
        { origine: 'inconnu', geste: null, compte_id: null, action: 'creee' },
        { origine: 'inconnu', geste: null, compte_id: null, action: 'modifiee' },
        { origine: 'ecran', geste: null, compte_id: 2, action: 'modifiee' }]);
    } finally { nettoyer(db, dir); }
  });

  it('l’origine systeme n’écrit aucune ligne, ni pour un personnage ni pour un brouillon', () => {
    const { db, dir } = baseAvant();
    try {
      migrate(db);
      db.prepare('DELETE FROM historique').run();
      contexte(db, 'systeme', 'xp');
      const id = ajouterPersonnage(db);
      db.prepare('UPDATE swn_personnages SET xp = 1 WHERE id = ?').run(id);
      db.prepare("INSERT INTO swn_personnages_brouillons (compte_id, univers_id, choix, etape, modifie_le) VALUES (1, 1, '{}', 'espece', 'a')").run();
      db.prepare("DELETE FROM swn_personnages_brouillons").run();
      db.prepare('DELETE FROM swn_personnages WHERE id = ?').run(id);
      assert.equal(un(db, 'SELECT COUNT(*) n FROM historique').n, 0);
    } finally { nettoyer(db, dir); }
  });

  it('l’écriture d’un brouillon est une ligne « brouillon » : nom saisi ou « Nouveau personnage », ancien choix et étape gardés', () => {
    const { db, dir } = baseAvant();
    try {
      migrate(db);
      db.prepare('DELETE FROM historique').run();
      contexte(db, 'ecran', 'brouillon');
      db.prepare("INSERT INTO swn_personnages_brouillons (compte_id, univers_id, choix, etape, modifie_le) VALUES (2, 1, '{}', 'espece', 'a')").run();
      db.prepare(`UPDATE swn_personnages_brouillons SET choix = '{"identite":{"nom":"Kel"}}', etape = 'classe' WHERE compte_id = 2`).run();
      db.prepare(`UPDATE swn_personnages_brouillons SET choix = '{"identite":{"nom":"Kel"},"des":[3]}' WHERE compte_id = 2`).run();
      db.prepare("UPDATE swn_personnages_brouillons SET modifie_le = 'b' WHERE compte_id = 2").run();
      db.prepare('DELETE FROM swn_personnages_brouillons WHERE compte_id = 2').run();
      const l = tout(db, 'SELECT * FROM historique ORDER BY id');
      assert.deepEqual(l.map((x: Any) => [x.objet, x.action, x.geste, x.origine, x.compte_id, x.personnage_id, x.fiche_id, x.fiche_cle, x.fiche_titre]), [
        ['brouillon', 'creee', 'brouillon', 'ecran', 2, null, null, 'brouillon', 'Nouveau personnage'],
        ['brouillon', 'modifiee', 'brouillon', 'ecran', 2, null, null, 'brouillon', 'Kel'],
        ['brouillon', 'modifiee', 'brouillon', 'ecran', 2, null, null, 'brouillon', 'Kel'],
        ['brouillon', 'supprimee', 'brouillon', 'ecran', 2, null, null, 'brouillon', 'Kel']], 'modifie_le seul n’est pas une ligne');
      assert.deepEqual(JSON.parse(l[1].valeur_avant), { choix: {}, etape: 'espece' });
      assert.deepEqual(JSON.parse(l[2].valeur_avant), { choix: { identite: { nom: 'Kel' } } }, 'seul le choix a changé');
      assert.deepEqual(JSON.parse(l[3].valeur_avant), { compte_id: 2, choix: { identite: { nom: 'Kel' }, des: [3] }, etape: 'classe', modifie_le: 'b' });
    } finally { nettoyer(db, dir); }
  });

  it('une suppression garde la ligne entière ; la ligne reste après la suppression, sans personnage_id', () => {
    const { db, dir } = baseAvant();
    try {
      migrate(db);
      const id = ajouterPersonnage(db);
      db.prepare("UPDATE swn_personnages SET resultat = '{\"r\":1}', version = 4, version_jeu = 3, version_catalogue = 'c1', version_reglages = 'r1' WHERE id = ?").run(id);
      db.prepare('DELETE FROM historique').run();
      contexte(db, 'ecran', 'supprimer');
      db.prepare('DELETE FROM swn_personnages WHERE id = ?').run(id);
      const l = tout(db, 'SELECT * FROM historique');
      assert.equal(l.length, 1);
      assert.deepEqual([l[0].objet, l[0].action, l[0].geste, l[0].fiche_cle, l[0].fiche_titre, l[0].fiche_id], ['personnage', 'supprimee', 'supprimer', 'mara', 'Mara Voss', null]);
      assert.equal(l[0].personnage_id, null, 'le personnage n’existe plus');
      assert.deepEqual(JSON.parse(l[0].valeur_avant), {
        cle: 'mara', fiche_id: null, compte_id: 2, libre: 0, histoire: JSON.parse(HISTOIRE), etat_jeu: { pv: 10 }, xp: 5, credits: 100,
        version_reglages: 'r1', version_catalogue: 'c1', resultat: { r: 1 }, version: 4, version_jeu: 3 });
    } finally { nettoyer(db, dir); }
  });

  it('les lignes d’un personnage supprimé perdent leur personnage_id, celles des autres le gardent', () => {
    const { db, dir } = baseAvant();
    try {
      migrate(db);
      contexte(db, 'ecran', 'creer');
      const a = ajouterPersonnage(db);
      const b = Number(db.prepare("INSERT INTO swn_personnages (univers_id, cle, histoire) VALUES (1, 'autre', '{}')").run().lastInsertRowid);
      assert.deepEqual(tout(db, 'SELECT personnage_id p FROM historique WHERE objet = ? ORDER BY id', 'personnage').map((r: Any) => r.p), [a, b]);
      db.prepare('DELETE FROM swn_personnages WHERE id = ?').run(a);
      assert.deepEqual(tout(db, 'SELECT personnage_id p, fiche_cle c, action FROM historique WHERE objet = ? ORDER BY id', 'personnage'), [
        { p: null, c: 'mara', action: 'creee' }, { p: b, c: 'autre', action: 'creee' }, { p: null, c: 'mara', action: 'supprimee' }]);
    } finally { nettoyer(db, dir); }
  });

  it('un personnage dont le compte ou la fiche liée disparaît : lien à nul, ligne de journal écrite, personnage gardé', () => {
    const { db, dir } = baseAvant();
    try {
      migrate(db);
      db.prepare("INSERT INTO swn_personnages (univers_id, cle, compte_id, fiche_id, histoire) VALUES (1, 'lie', 2, 1, '{}')").run();
      db.prepare('DELETE FROM historique').run();
      db.pragma('foreign_keys = ON');
      db.prepare('DELETE FROM sections WHERE fiche_id = 1').run();
      db.prepare('DELETE FROM fiches WHERE id = 1').run();
      assert.equal(un(db, "SELECT fiche_id f FROM swn_personnages WHERE cle = 'lie'").f, null);
      db.prepare('DELETE FROM historique').run();
      db.prepare('DELETE FROM comptes WHERE id = 2').run();
      assert.equal(un(db, "SELECT compte_id c FROM swn_personnages WHERE cle = 'lie'").c, null);
      db.prepare('DELETE FROM historique').run();
      db.prepare('DELETE FROM univers WHERE id = 1').run();
      assert.equal(un(db, 'SELECT COUNT(*) n FROM swn_personnages').n, 0, 'supprimer l’univers emporte ses personnages');
      assert.deepEqual(db.pragma('foreign_key_check'), []);
    } finally { nettoyer(db, dir); }
  });
});
