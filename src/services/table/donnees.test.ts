import assert from 'node:assert/strict';
import { test } from 'node:test';

process.env.NODE_ENV = 'test';
const { supprimerUnivers, creerUnivers } = await import('../univers.js');
const { creerFiche } = await import('../fiches.js');
const { donneesSeance, retirerDelegations, retirerJournal } = await import('./donnees.js');
const { ouvrirAnnexe, rangerAnnexe } = await import('./journal.js');
const { MondeJournal, refusDe, tablesSeance } = await import('./monde-journal.js');
type Monde = InstanceType<typeof MondeJournal>;

const LE = '2030-01-10T09:00:00.000Z';
const nombre = (m: Monde, t: string): number => (m.db.prepare(`SELECT COUNT(*) AS n FROM ${t}`).get() as { n: number }).n;
const pleines = (m: Monde): string[] => tablesSeance(m.db).filter((t) => nombre(m, t) > 0);

/** A session with at least one row in EVERY table `seance_*`: what is asked below is that none is forgotten. */
function plein(): { m: Monde; branche: number } {
  const m = new MondeJournal().enDuel();
  m.socle('annuler', { cible: m.coup('j.lise').reglement });
  m.jouer({ sorte: 'essai/heros:boire', pour: 'j.antor', donnees: { objet: 'gourde' } });
  m.socle('remettre', { espaces: ['episode:quai'], repere: 'debut' });
  const s = m.seance.id;
  const fiche = creerFiche(m.db, m.antor, m.u, { type: 'aventure', titre: 'La balise muette' }).id;
  const fichier = m.db.prepare(`INSERT INTO fichiers (${colonnes(m).noms}) VALUES (${colonnes(m).valeurs})`).run().lastInsertRowid;
  const run = (sql: string, ...v: unknown[]) => m.db.prepare(sql).run(...v);
  run("INSERT INTO seance_scenarios (seance_id, fiche_id, position, prefixe) VALUES (?, ?, 0, '')", s, fiche);
  run("INSERT INTO seance_scenes (seance_id, cle, position, titre) VALUES (?, 'quai', 0, 'Le quai')", s);
  run("INSERT INTO seance_elements (univers_id, fiche_id, cle, genre, donnees, modifie_le) VALUES (?, ?, 'a', 'compteur', '{}', ?)", m.u, fiche, LE);
  run("INSERT INTO seance_elements (univers_id, seance_id, cle, genre, donnees, modifie_le) VALUES (?, ?, 'b', 'compteur', '{}', ?)", m.u, s, LE);
  run("INSERT INTO seance_artefacts (univers_id, cle, fichier_id, manifeste, contenu, modifie_le) VALUES (?, 'portique', ?, '{}', '[]', ?)", m.u, fichier, LE);
  run('INSERT INTO seance_comptes_rendus (seance_id, fiche_id) VALUES (?, ?)', s, fiche);
  run("INSERT INTO seance_baux (seance_id, plume, empreinte_paquet, modules, versions, depuis_rang, statut, pris_le) VALUES (?, 'b1', ?, '[]', '{}', 0, 'rendu', ?)", s, '0'.repeat(32), LE);
  run("INSERT INTO seance_journaux (univers_id, genre, compte_id, cree_le) VALUES (?, 'libre', ?, ?)", m.u, m.lea, LE);
  const branche = ouvrirAnnexe(m.db, { universId: m.u, genre: 'branche', seanceId: s, compteId: m.antor, origine: 'la-balise:b1:x', le: LE }).id;
  rangerAnnexe(m.db, branche, [{ bail: 'b1', n: 1, texte: 'illisible', public: null, recuLe: LE }], { compteId: null });
  assert.deepEqual(pleines(m), tablesSeance(m.db), 'chaque table a une ligne');
  return { m, branche };
}
/** The columns a file needs, read from the base: this test is not about the media library. */
function colonnes(m: Monde): { noms: string; valeurs: string } {
  const c = (m.db.prepare("SELECT name, type FROM pragma_table_info('fichiers') WHERE \"notnull\" = 1 AND dflt_value IS NULL AND pk = 0").all() as { name: string; type: string }[]);
  return { noms: c.map((x) => x.name).join(', '), valeurs: c.map((x) => (x.name === 'univers_id' ? m.u : x.name === 'visibilite' ? "'mj'" : x.type === 'INTEGER' ? 1 : "'x'")).join(', ') };
}

test('compter dit ce qu’un univers perdrait, et rien d’un autre univers ni d’un système', () => {
  const { m } = plein();
  const compte = Object.fromEntries(donneesSeance.compter(m.db, { niveau: 'univers', universId: m.u }).map((l) => [l.cle, l.nombre]));
  assert.deepEqual(compte, { seances: 1, elements: 2, entrees: nombre(m, 'seance_entrees'), annexes: 1, artefacts: 1 });
  const autre = creerUnivers(m.db, m.antor, { nom: 'Ailleurs' }).id;
  assert.ok(donneesSeance.compter(m.db, { niveau: 'univers', universId: autre }).every((l) => l.nombre === 0));
  assert.deepEqual(donneesSeance.compter(m.db, { niveau: 'systeme', systemeId: 1 }), []);
});

test('effacer les données d’un univers n’oublie aucune table, et ne touche pas le voisin', () => {
  const { m } = plein();
  const autre = creerUnivers(m.db, m.antor, { nom: 'Ailleurs' }).id;
  m.creerSeance('voisine', autre);
  donneesSeance.effacer(m.db, { niveau: 'systeme', systemeId: 1 });
  assert.deepEqual(pleines(m), tablesSeance(m.db), 'le niveau du système ne tient rien');
  m.db.transaction(() => donneesSeance.effacer(m.db, { niveau: 'univers', universId: m.u }))();
  assert.deepEqual(pleines(m), ['seance_seances']);
  assert.equal(nombre(m, 'seance_seances'), 1);
  assert.equal(nombre(m, 'fichiers'), 1, 'le fichier d’un affichage reste à la médiathèque');
  assert.deepEqual(m.db.pragma('foreign_key_check'), []);
});

test('supprimer un univers emporte tout, par les cascades', () => {
  const { m } = plein();
  supprimerUnivers(m.db, { compteId: m.antor }, m.u, 'Le Relais');
  assert.deepEqual(pleines(m), []);
});

test('retirer le journal puis la séance emporte tout ce qui est à elle, et laisse ce qui ne l’est pas', () => {
  const { m, branche } = plein();
  const supprimer = m.db.transaction(() => {
    retirerJournal(m.db, m.seance.id);
    m.db.prepare('DELETE FROM seance_seances WHERE id = ?').run(m.seance.id);
  });
  const avant = m.photo();
  assert.equal(refusDe(() => supprimer()).detail, 'branche_non_reglee');
  assert.deepEqual(m.photo(), avant);
  m.db.prepare('UPDATE seance_journaux SET regle_le = ? WHERE id = ?').run(LE, branche);
  supprimer();
  assert.deepEqual(pleines(m), ['seance_artefacts', 'seance_elements', 'seance_entrees', 'seance_journaux']);
  assert.deepEqual(m.lignes('SELECT genre, seance_id FROM seance_journaux ORDER BY genre'), [{ genre: 'branche', seance_id: null }, { genre: 'libre', seance_id: null }]);
  assert.deepEqual(m.lignes('SELECT journal_id FROM seance_entrees'), [{ journal_id: branche }], 'la branche survit, lisible');
  assert.deepEqual(m.lignes('SELECT cle FROM seance_elements'), [{ cle: 'a' }], 'l’élément du scénario reste au scénario');
});

test('un membre qui part rend ce qu’on lui avait confié, dans cet univers seulement', () => {
  const m = new MondeJournal().ouvrir();
  const autre = creerUnivers(m.db, m.antor, { nom: 'Ailleurs' }).id;
  const voisine = m.creerSeance('voisine', autre).id;
  m.db.prepare("INSERT INTO seance_participants (seance_id, cle, pid, genre, nom, ajoute_le) VALUES (?, 'j.antor', 'voisin001', 'essai/heros', 'Antor', ?)").run(voisine, LE);
  m.db.prepare("UPDATE seance_participants SET compte_id = ? WHERE cle = 'j.antor'").run(m.tom);
  m.db.prepare("UPDATE seance_participants SET compte_id = ? WHERE cle = 'j.lise'").run(m.lea);
  retirerDelegations(m.db, m.u, m.tom);
  assert.deepEqual(m.lignes('SELECT seance_id, cle, compte_id FROM seance_participants ORDER BY seance_id, cle'), [
    { seance_id: m.seance.id, cle: 'j.antor', compte_id: null }, { seance_id: m.seance.id, cle: 'j.lise', compte_id: m.lea }, { seance_id: voisine, cle: 'j.antor', compte_id: m.tom },
  ]);
});
