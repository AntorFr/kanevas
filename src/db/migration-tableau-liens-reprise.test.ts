// Tests of kanevas-tableau-liens-reprise, written from the exit criterion (AD-tableau-liens-2, B-36, AD-100, AD-14).
// A base at schema 0071 holds tables saved while their links were not recognised: the text is stored, the `liens` rows
// are missing. Literal expectations; what a reader sees is read through the services.
import assert from 'node:assert/strict';
import { copyFileSync, mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

import { migrate, openDb } from './db.js';
import { creerFiche, lireFiche, supprimerFiche } from '../services/fiches.js';
import { assurerFiche } from '../services/import-fiches.js';
import { contenuPublic } from '../services/markdown.js';
import { ajouterSection, changerAudience, ecrireContenu } from '../services/sections.js';

const D = '2022-02-02T10:00:00.000Z';
const MJ = { compteId: 1 };
const LEA = { compteId: 2 };

/** A base at the schema before the reprise: universe 1 (a GM, a player) and universe 2 (the same GM). */
function monter() {
  const dir = mkdtempSync(join(tmpdir(), 'migration-tableau-liens-'));
  const source = new URL('./migrations/', import.meta.url);
  for (const f of readdirSync(source)) {
    if (/^\d{4}-.+\.sql$/.test(f) && Number(f.slice(0, 4)) <= 71) copyFileSync(new URL(f, source), join(dir, f));
  }
  const db = openDb(':memory:');
  assert.equal(migrate(db, dir + '/').at(-1), 71);
  rmSync(dir, { recursive: true, force: true });
  const run = (sql: string, ...p: unknown[]) => db.prepare(sql).run(...p);
  run("INSERT INTO comptes (id, username, cree_le) VALUES (1, 'mj', ?)", D);
  run("INSERT INTO comptes (id, username, cree_le) VALUES (2, 'lea', ?)", D);
  for (const [id, cle] of [[1, 'un'], [2, 'deux']] as const) {
    run('INSERT INTO univers (id, nom, description, cree_le, cle) VALUES (?, ?, ?, ?, ?)', id, cle, '', D, cle);
    run("INSERT INTO membres (univers_id, compte_id, role) VALUES (?, 1, 'mj')", id);
  }
  run("INSERT INTO membres (univers_id, compte_id, role) VALUES (1, 2, 'joueur')");

  /** A sheet the players read, with the given key. */
  const fiche = (titre: string, cle?: string, univers = 1) => {
    const f = creerFiche(db, 1, univers, { type: 'lieu', titre });
    const s = ajouterSection(db, 1, univers, f.id, { titre: 'Description' });
    changerAudience(db, 1, univers, f.id, s.id, { joueursLisent: true });
    if (cle !== undefined) run('UPDATE fiches SET cle = ? WHERE id = ?', cle, f.id);
    return f.id;
  };
  /** A source sheet with one section the players read. */
  const source_ = (titre: string) => {
    const f = creerFiche(db, 1, 1, { type: 'lieu', titre });
    const s = ajouterSection(db, 1, 1, f.id, { titre: 'Table' });
    changerAudience(db, 1, 1, f.id, s.id, { joueursLisent: true });
    return { fiche: f.id, section: s.id };
  };
  /** Stores a text as it was saved before: the columns of the section, and no `liens` row. */
  const stocker = (sid: number, contenu: string) => {
    run('UPDATE sections SET contenu = ?, contenu_public = ? WHERE id = ?', contenu, contenuPublic(contenu), sid);
    run('DELETE FROM liens WHERE section_id = ?', sid);
  };
  const liens = (sid: number) =>
    db
      .prepare('SELECT cible_fiche_id AS fiche, cible_cle AS cle, texte, dans_bloc_mj AS mj FROM liens WHERE section_id = ? ORDER BY id')
      .all(sid) as { fiche: number | null; cle: string | null; texte: string; mj: number }[];
  const textes = () =>
    db.prepare('SELECT id, contenu, contenu_public, version, modifie_le FROM sections ORDER BY id').all();
  const historique = () => db.prepare('SELECT * FROM historique ORDER BY id').all();
  const dates = () => db.prepare('SELECT id, modifie_le FROM fiches ORDER BY id').all();
  const mentions = (cible: number, lecteur = MJ) => lireFiche(db, lecteur, 1, cible).mentions.map((m) => m.titre);
  const html = (fid: number, lecteur = MJ) => lireFiche(db, lecteur, 1, fid).sections.find((s) => s.titre === 'Table')!.html;
  return { db, fiche, source: source_, stocker, liens, textes, historique, dates, mentions, html };
}

const table = (premiere: string, entete = 'Nom') => `| ${entete} | Rôle | Lieu |\n|---|---|---|\n| ${premiere} | Pilote | Pont |`;

test('la montée donne à chaque forme de lien d’un tableau sa mention, sans toucher ni texte, ni version, ni date, ni historique', () => {
  const m = monter();
  try {
    const parId = m.fiche('ParId');
    const parCle = m.fiche('ParCle', 'connue');
    const barreId = m.fiche('BarreId');
    const barreCle = m.fiche('BarreCle', 'echappee');
    const entete = m.fiche('Entete');
    const secret = m.fiche('Secret');
    const s = m.source('Equipage');
    const contenu = [
      `| [[${entete}|E]] | Rôle | Lieu |`,
      '|---|---|---|',
      `| [[${parId}|A]] | Pilote | Pont |`,
      '| [[cle:connue|B]] | Pilote | Pont |',
      `| [[${barreId}\\|C]] | Pilote | Pont |`,
      '| [[cle:echappee\\|D]] | Pilote | Pont |',
      '| [[cle:attendue|F]] | Pilote | Pont |',
      '',
      ':::mj',
      table(`[[${secret}|G]]`),
      ':::',
    ].join('\n');
    m.stocker(s.section, contenu);
    assert.deepEqual(m.mentions(parId), []);
    const avant = { textes: m.textes(), historique: m.historique(), dates: m.dates() };

    assert.deepEqual(migrate(m.db), [72, 73, 74]);

    assert.deepEqual(m.textes(), avant.textes);
    assert.deepEqual(m.historique(), avant.historique);
    assert.deepEqual(m.dates(), avant.dates);
    assert.deepEqual(m.liens(s.section), [
      { fiche: entete, cle: null, texte: 'E', mj: 0 },
      { fiche: parId, cle: null, texte: 'A', mj: 0 },
      { fiche: parCle, cle: null, texte: 'B', mj: 0 },
      { fiche: barreId, cle: null, texte: 'C', mj: 0 },
      { fiche: barreCle, cle: null, texte: 'D', mj: 0 },
      { fiche: null, cle: 'attendue', texte: 'F', mj: 0 },
      { fiche: secret, cle: null, texte: 'G', mj: 1 },
    ]);
    for (const cible of [entete, parId, parCle, barreId, barreCle]) {
      assert.deepEqual(m.mentions(cible), ['Equipage']);
      assert.deepEqual(m.mentions(cible, LEA), ['Equipage']);
    }

    // The known key stays in the text and reads as a link to its sheet.
    assert.match(m.html(s.fiche), new RegExp(`<a class="lien-fiche" href="/univers/1/fiche/${parCle}"[^>]*>B</a>`));
    // The link of the GM block: a mention for the GM, nothing for the player.
    assert.deepEqual(m.mentions(secret), ['Equipage']);
    assert.deepEqual(m.mentions(secret, LEA), []);
    const lue = m.html(s.fiche, LEA);
    assert.ok(!lue.includes(`fiche/${secret}"`), lue);
    assert.ok(!/>G</.test(lue), lue);

    // A second start applies nothing and changes nothing.
    const lignes = m.db.prepare('SELECT * FROM liens ORDER BY id').all();
    assert.deepEqual(migrate(m.db), []);
    assert.deepEqual(m.db.prepare('SELECT * FROM liens ORDER BY id').all(), lignes);

    // The sheet created at the awaited key resolves the waiting link.
    const jeton = { universId: 1, compteId: 1 } as Parameters<typeof assurerFiche>[1];
    const attendue = assurerFiche(m.db, jeton, null, 'attendue', {
      type: 'lieu',
      titre: 'Attendue',
      sections: [{ cle: 'description', titre: 'Description', contenu: 'x', joueursLisent: true }],
    }).id;
    assert.deepEqual(m.mentions(attendue), ['Equipage']);
    assert.match(m.html(s.fiche), new RegExp(`<a class="lien-fiche" href="/univers/1/fiche/${attendue}"[^>]*>F</a>`));
    assert.deepEqual(m.liens(s.section).find((l) => l.texte === 'F'), { fiche: attendue, cle: null, texte: 'F', mj: 0 });
  } finally {
    m.db.close();
  }
});

test('les tableaux d’une citation, d’une liste et d’un texte aux fins de ligne Windows sont repris', () => {
  const m = monter();
  try {
    const cible = m.fiche('Cible');
    const sources = ['Citation', 'Liste', 'Windows'].map((t) => m.source(t));
    const t = table(`[[${cible}|A]]`);
    m.stocker(sources[0]!.section, t.replace(/^/gm, '> '));
    m.stocker(sources[1]!.section, `- point\n\n${t.replace(/^/gm, '  ')}`);
    m.stocker(sources[2]!.section, t.replaceAll('\n', '\r\n'));
    migrate(m.db);
    assert.deepEqual(m.mentions(cible), ['Citation', 'Liste', 'Windows']);
  } finally {
    m.db.close();
  }
});

test('un identifiant ou une clé d’un autre univers ne vise aucune fiche de l’autre univers', () => {
  const m = monter();
  try {
    const ailleurs = m.fiche('Ailleurs', 'lointaine', 2);
    const s = m.source('Equipage');
    m.stocker(s.section, table(`[[${ailleurs}|A]] [[cle:lointaine|B]]`));
    migrate(m.db);
    assert.deepEqual(m.liens(s.section), [
      { fiche: null, cle: null, texte: 'A', mj: 0 },
      { fiche: null, cle: 'lointaine', texte: 'B', mj: 0 },
    ]);
  } finally {
    m.db.close();
  }
});

test('une section dont les lignes étaient justes garde les mêmes, identifiants compris ; un lien en code n’en crée aucune', () => {
  const m = monter();
  try {
    const cible = m.fiche('Cible', 'connue');
    const supprimee = m.fiche('Supprimee');
    const s = m.source('Equipage');
    const texte = `Voir [[${cible}|A]], encore [[${cible}|A]], [[cle:absente|B]] et [[${supprimee}|C]].\n\n:::mj\n[[${cible}|D]]\n:::`;
    const { version } = m.db.prepare('SELECT version FROM sections WHERE id = ?').get(s.section) as { version: number };
    ecrireContenu(m.db, 1, 1, s.fiche, s.section, texte, version);
    supprimerFiche(m.db, MJ, 1, supprimee);
    const code = m.source('Code');
    m.stocker(code.section, table(`\`[[${cible}|A]]\``));
    const lire = () => m.db.prepare('SELECT * FROM liens ORDER BY id').all();
    const avant = lire();
    assert.equal(avant.length, 5);

    migrate(m.db);

    assert.deepEqual(lire(), avant);
  } finally {
    m.db.close();
  }
});
