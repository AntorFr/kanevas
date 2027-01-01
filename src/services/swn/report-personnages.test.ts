// The report of a real session of the game system, from the preparation to the sheet, through the core's own engine: a character
// of the tool Characters and a ship of the lore. The rules are the pure module's (`outils/swn/seance/report.test.ts`); held here
// is that the sheet, its rights and its journal follow, whole or not at all.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

process.env.NODE_ENV = 'test';
delete process.env.KANEVAS_STUB;

const { migrate, openDb } = await import('../../db/db.js');
const { assurerCompte } = await import('../comptes.js');
const { ajouterMembre } = await import('../membres.js');
const { appliquerCatalogue } = await import('../catalogues.js');
const { changerCleFiche } = await import('../cles.js');
const { creerFiche } = await import('../fiches.js');
const { creerEtRattacherSysteme } = await import('../systemes.js');
const { creerUnivers } = await import('../univers.js');
const { poserActivation } = await import('../outils.js');
const { poserModules } = await import('../../outils/registre.js');
const { swn } = await import('../../outils/swn/index.js');
const { table } = await import('../../outils/table/index.js');
const { brancherLectureCombats, swnSeance } = await import('../../outils/swn/seance/index.js');
const { COMBATS_RESOLUS_EXEMPLE, FICHES_COMBAT_EXEMPLE, SEANCE_EXEMPLE } = await import('../../outils/swn/seance/exemples/seance-exemple.js');
const { schemaReportLu } = await import('../../outils/table/seance/report.js');
const { ErreurService } = await import('../erreurs.js');
const { jouer, lireSeance } = await import('../table/jouer.js');
const { lireFraicheur } = await import('../table/baux.js');
const { ligneSeance } = await import('../table/gardes.js');
const { moteurSeance } = await import('../table/moteur.js');
const { ecrireReport, lireReport } = await import('../table/report.js');
const { poserParticipants, poserSeance } = await import('../table/seances.js');
const { lireJournalPersonnage } = await import('./journal-personnages.js');
const P = await import('./personnages.js');
const R = await import('./report-personnages.js');
const V = await import('./table-vaisseaux.js');
import type { ContributionSeance } from '../../outils/declaration.js';
import type { ChoixReport, LigneReport } from '../../outils/table/seance/contrat.js';
import type { EtatPj } from '../../outils/swn/seance/pj.js';

poserModules([swn, table]);
const exemple = (nom: string) => JSON.parse(readFileSync(`src/outils/swn/exemples/${nom}`, 'utf8'));
const MAELLE = exemple('personnages-essai.json').personnages[0];
const CLE = 'la-balise';
/** The contribution of the tool, with the report of a character whether its registry already names it or not. */
const outil: ContributionSeance = {
  ...swnSeance.seance!,
  proposerReport: (db, a, u, p) => (p.genre === 'swn/pj' ? R.proposerReportPersonnage(db, a, u, p) : swnSeance.seance!.proposerReport(db, a, u, p)),
  reporter: (db, a, u, p, choix) => (p.genre === 'swn/pj' ? R.reporterPersonnage(db, a, u, p, choix) : swnSeance.seance!.reporter(db, a, u, p, choix)),
};

/** Antor leads, Léa plays Maëlle; the session is open with her and with the ship « Le Colibri ». */
function monde() {
  const db = openDb(':memory:');
  migrate(db);
  const [antor, lea] = ['antor', 'lea'].map((n) => assurerCompte(db, n).id) as [number, number];
  const mj = { compteId: antor };
  const u = creerUnivers(db, antor, { nom: 'Les confins' }).id;
  ajouterMembre(db, antor, u, 'lea', 'joueur');
  creerEtRattacherSysteme(db, antor, u, { nom: 'Règles d’essai' });
  for (const cle of ['table/seance', 'swn/personnages', 'swn/vaisseaux', 'swn/seance']) poserActivation(db, mj, { niveau: 'univers', id: u }, cle, true);
  appliquerCatalogue(db, mj, { niveau: 'univers', id: u }, 'swn/personnages', exemple('catalogue-essai-personnages.json'));
  const { id } = P.poserPersonnage(db, mj, u, { cle: MAELLE.cle, nom: MAELLE.histoire.identite.nom, histoire: MAELLE.histoire, etat_jeu: MAELLE.etat_jeu, xp: MAELLE.xp, credits: MAELLE.credits, compteId: lea });
  changerCleFiche(db, mj, u, creerFiche(db, antor, u, { type: 'objet', titre: 'Le Colibri' }).id, 'le-colibri');
  const lireLeCombat = (_db: unknown, _a: unknown, _u: unknown, cles?: readonly string[]) => ({
    combats: [{ cle: 'le-colibri', nom: 'Le Colibri', version: 3, combat: COMBATS_RESOLUS_EXEMPLE['le-colibri']!, donnees: FICHES_COMBAT_EXEMPLE['le-colibri']!.donnees }]
      .filter((c) => cles === undefined || cles.includes(c.cle)),
  });
  brancherLectureCombats(lireLeCombat);
  // No figure of the ship moves here: its combat sheet is read, never written (`outils/swn/seance/report-combat.test.ts` writes it).
  V.brancherFichesCombat({ lire: lireLeCombat, ecrire: () => assert.fail('aucune fiche de combat à écrire'), creer: () => assert.fail('aucune fiche de combat à créer') });

  poserSeance(db, mj, u, CLE, { titre: 'La balise muette' });
  poserParticipants(db, mj, u, CLE, { version_lue: 1, participants: [{ genre: 'swn/pj', source: MAELLE.cle }, { genre: 'swn/vaisseau', source: 'le-colibri' }] });
  let n = 0;
  const geste = () => `geste-${String(n += 1).padStart(4, '0')}`;
  const seul = (sorte: string, donnees: object = {}, espace?: string): string => {
    const r = jouer(db, moteurSeance, mj, u, CLE, { geste: geste(), commandes: [{ sorte, forme: 1, donnees, ...(espace === undefined ? {} : { espace }) }] });
    return 'entrees' in r ? r.entrees[0]!.entree.id : assert.fail();
  };
  seul('table/socle:ouvrir');
  const lire = () => schemaReportLu.parse(lireReport(db, mj, u, CLE, [outil]));
  const de = (genre = 'swn/pj') => lire().participants.find((p) => p.genre === genre)!;
  const pj = de().cle;
  const ecrire = (choix: ChoixReport[], genre = 'swn/pj') => {
    const { cle: participant, empreinte } = de(genre);
    return ecrireReport(db, moteurSeance, mj, u, CLE, { geste: geste(), participant, empreinte, choix }, { outils: [outil] });
  };
  return {
    db, mj, lea, u, id, lire, de, ecrire, seul, pj,
    maelle: (nom: string, donnees: object) => seul(`swn/pj:${nom}`, donnees, `entite:${pj}`),
    fiche: () => ({ ...P.personnageParCle(db, u, MAELLE.cle)!, jeu: P.lirePersonnage(db, mj, u, id).etat_jeu, vue: P.lirePersonnage(db, mj, u, id) }),
    etat: () => lireSeance(db, ligneSeance(db, u, CLE)).etats[`entite:${pj}`]!.etat as EtatPj,
    fraicheur: () => Object.fromEntries(lireFraicheur(db, moteurSeance, mj, u, CLE).participants.map((p) => [p.cle, p.fraicheur])),
    photo: () => Object.fromEntries((db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND (name GLOB 'seance_*' OR name GLOB 'swn_*' OR name = 'historique')").pluck().all() as string[]).map((t) => [t, db.prepare(`SELECT * FROM ${t}`).all()])),
  };
}
const detail = (f: () => unknown): string => { try { f(); } catch (e) { if (e instanceof ErreurService) return e.detail ?? e.code; throw e; } return assert.fail('aucun refus'); };
const choisir = (l: LigneReport): ChoixReport => (l.sorte === 'champ' ? { v: 1, sorte: 'champ', chemin: l.chemin, choix: 'seance' }
  : { v: 1, sorte: 'durable', entree: l.entree, n: l.n, statut: l.statut === 'a_defaire' ? 'defait' : 'fait' });
const champ = (chemin: string, choix: 'seance' | 'fiche' | 'difference'): ChoixReport => ({ v: 1, sorte: 'champ', chemin, choix });

test('une soirée entière revient à la fiche : points de vie, charges, inventaire, crédits ; le report d’après ne propose rien', () => {
  const w = monde();
  w.maelle('pv', { delta: -4 });
  w.maelle('charges', { ligne: '1', delta: -2 });
  w.maelle('objet_quantite', { ligne: '5', delta: -3 });
  w.maelle('objet_ajouter', { id: 'besace', qte: 2, lieu: 'bord' });
  w.maelle('credits', { delta: 80 });
  const lignes = w.de().lignes;
  assert.equal(lignes.length, 5);
  w.ecrire(lignes.map(choisir));
  const f = w.fiche();
  assert.deepEqual([f.jeu.pv_actuels, f.jeu.lignes!['1']!.charges_restantes, f.jeu.lignes!['6']!.etat, f.credits], [5, 4, 'bord', 200]);
  assert.deepEqual(f.histoire.equipement!.map((l) => [l.ligne, l.id, l.qte ?? 1]), [
    [1, 'pistolet-d-essai', 1], [2, 'lame-d-essai', 1], [3, 'cuirasse-d-essai', 1], [4, 'targe-d-essai', 1], [6, 'besace', 2],
  ]);
  assert.deepEqual([f.vue.erreurs, f.vue.perime, f.vue.xp, f.vue.nom], [[], false, 7, 'Maëlle d\'essai']);
  assert.deepEqual(w.de().lignes, []);
  assert.deepEqual([w.etat().credits, w.etat().credits_delta, Object.keys(w.etat().stock).filter((k) => k.startsWith('s-'))], [200, 0, []]);
  assert.equal(w.fraicheur()[w.pj], 'meme', 'le report ne fait pas croire que la fiche a changé');
});

for (const choix of ['seance', 'fiche', 'difference'] as const) {
  test(`un personnage et un vaisseau qui ont bougé des deux côtés, choix « ${choix} » : deux reports de suite, le second ne propose rien`, () => {
    const w = monde();
    w.maelle('pv', { delta: -4 });
    P.jouerPersonnage(w.db, { compteId: w.lea }, w.u, w.id, { version_jeu: 1, etat_jeu: { ...w.fiche().jeu, pv_actuels: 10 } });
    w.seul('swn/vaisseau:pv', { delta: -7 }, `entite:${w.de('swn/vaisseau').cle}`);
    const { etat } = V.lireEtatVaisseau(w.db, w.mj, w.u, 'le-colibri');
    V.poserEtatVaisseau(w.db, w.mj, w.u, 'le-colibri', { ...etat, pv: 18 }, null);
    for (const genre of ['swn/pj', 'swn/vaisseau']) assert.deepEqual(w.de(genre).lignes.map((l) => l.sorte === 'champ' && l.proposition), ['conflit'], genre);
    w.ecrire([champ('/jeu/pv_actuels', choix)]);
    w.ecrire([champ('/coque/pv', choix)], 'swn/vaisseau');
    assert.equal(w.fiche().jeu.pv_actuels, { seance: 5, fiche: 10, difference: 6 }[choix]);
    assert.equal(V.lireEtatVaisseau(w.db, w.mj, w.u, 'le-colibri').etat.pv, { seance: 13, fiche: 18, difference: 11 }[choix]);
    assert.deepEqual(w.lire().participants.map((p) => p.lignes), [[], []]);
  });
}

test('annulée après le report, une action se défait sur la fiche', () => {
  const w = monde();
  const tir = w.maelle('objet_quantite', { ligne: '5', delta: -3 });
  w.ecrire(w.de().lignes.map(choisir));
  w.seul('table/socle:annuler', { cible: tir });
  assert.deepEqual(w.de().lignes.map((l) => [l.libelle, l.sorte === 'durable' && l.statut]), [['Annulé dans la séance : « Grenade d\'essai » +3', 'a_defaire']]);
  w.ecrire(w.de().lignes.map(choisir));
  assert.deepEqual(w.fiche().histoire.equipement!.find((l) => l.ligne === 5), { ligne: 5, id: 'grenade-d-essai', qte: 3 });
  assert.equal(w.etat().stock['5']!.hasOwnProperty('delta') && (w.etat().stock['5'] as { delta: number }).delta, 0);
  assert.deepEqual(w.de().lignes, []);
});

test('un échec sur la fiche n’écrit rien, ni sur elle, ni au journal', () => {
  const w = monde();
  w.maelle('pv', { delta: -4 });
  const ajout = w.maelle('objet_ajouter', { id: 'besace', qte: 1, lieu: 'range' });
  const usage = w.maelle('objet_quantite', { ligne: Object.keys(w.etat().stock).find((k) => k.startsWith('s-'))!, delta: -1 });
  const avant = w.photo();
  const fait = (entree: string): ChoixReport => ({ v: 1, sorte: 'durable', entree, n: 1, statut: 'fait' });
  assert.equal(detail(() => w.ecrire([champ('/jeu/pv_actuels', 'seance'), fait(usage)])), 'choix_incomplet');
  assert.deepEqual(w.photo(), avant);
  // The inventory is written first, then the state of play is refused: the inventory goes back with it.
  w.db.exec("CREATE TRIGGER essai_refus BEFORE UPDATE OF etat_jeu ON swn_personnages WHEN NEW.etat_jeu <> OLD.etat_jeu BEGIN SELECT RAISE(ABORT, 'refus d’essai'); END");
  assert.throws(() => w.ecrire([champ('/jeu/pv_actuels', 'seance'), fait(ajout)]), /refus d’essai/);
  assert.deepEqual(w.photo(), avant);
  assert.equal(w.fiche().histoire.equipement!.length, 5);
});

test('le journal du personnage dit chaque écriture, avec qui l’a faite', () => {
  const w = monde();
  w.maelle('pv', { delta: -1 });
  w.maelle('credits', { delta: 5 });
  w.ecrire(w.de().lignes.map(choisir));
  assert.deepEqual(lireJournalPersonnage(w.db, w.mj, w.u, w.id).slice(0, 2).map((l) => [l.geste, l.auteur]), [['jeu', { nom: 'antor' }], ['import', { nom: 'antor' }]]);
});

test('un personnage supprimé ne bloque pas le report des autres', () => {
  const w = monde();
  w.maelle('pv', { delta: -1 });
  w.seul('swn/vaisseau:pv', { delta: -2 }, `entite:${w.de('swn/vaisseau').cle}`);
  P.supprimerPersonnage(w.db, w.mj, w.u, w.id);
  assert.deepEqual(w.lire().participants.map((p) => [p.illisible, p.lignes.length]), [['Sa fiche n’est plus là.', 0], [null, 1]]);
});

test('le report est au MJ : un joueur, même lié au personnage, n’écrit rien par lui', () => {
  const w = monde();
  w.maelle('pv', { delta: -1 });
  const p = { cle: w.pj, genre: 'swn/pj', source: MAELLE.cle as string, espace: `entite:${w.pj}`, etat: w.etat(), durables: [] };
  const avant = w.photo();
  for (const acteur of [{ compteId: w.lea }, { compteId: w.mj.compteId, modeJoueur: true }]) {
    assert.throws(() => R.proposerReportPersonnage(w.db, acteur, w.u, p), ErreurService);
    assert.throws(() => R.reporterPersonnage(w.db, acteur, w.u, p, [champ('/jeu/pv_actuels', 'seance')]), ErreurService);
  }
  assert.deepEqual(w.photo(), avant);
});

test('la course ne reporte rien : dans la séance d’exemple, rien de ce qu’elle joue ne touche une fiche ni ne demande une action', () => {
  const course = SEANCE_EXEMPLE.lignes.map((l) => l.entree).filter((e) => e.sorte.startsWith('swn/course:'));
  assert.ok(course.length > 5);
  assert.deepEqual(course.flatMap((e) => e.durables ?? []), []);
  assert.deepEqual(course.flatMap((e) => e.ecarts).filter((x) => x.espace.startsWith('entite:')), []);
});
