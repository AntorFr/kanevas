// The ships read and written by the session of play (session model § 4.2, § 4.5): starts, durable state, report, withdrawals.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { test } from 'node:test';

import type { ChoixReport, ParticipantAReporter } from '../../outils/table/seance/contrat.js';
import { appliquerEcart, type Ecart } from '../../outils/table/seance/ecarts.js';
import { COMBATS_RESOLUS_EXEMPLE, FICHES_COMBAT_EXEMPLE } from '../../outils/swn/seance/exemples/seance-exemple.js';
import { DURABLE_INTACT, ecartCoque, vaisseau, type DurableVaisseau, type EtatVaisseau } from '../../outils/swn/seance/vaisseau.js';
import type { CombatEcrit, CombatLu, FichesCombat, LireCombats } from './table-vaisseaux.js';

process.env.NODE_ENV = 'test';
delete process.env.KANEVAS_STUB;

const { migrate, openDb } = await import('../../db/db.js');
const { assurerCompte } = await import('../comptes.js');
const { ajouterMembre } = await import('../membres.js');
const { creerUnivers } = await import('../univers.js');
const { creerFiche, supprimerFiche } = await import('../fiches.js');
const { changerCleFiche, cleDeFiche } = await import('../cles.js');
const T = await import('./table-vaisseaux.js');
type Db = ReturnType<typeof openDb>;

const A = (compteId: number, modeJoueur = false) => ({ compteId, modeJoueur });
const code = (f: () => unknown): string => {
  try { f(); } catch (x) { const e = x as { code: string; detail?: string }; return e.detail ? `${e.code}/${e.detail}` : e.code; }
  return assert.fail('aucun refus');
};
const LE = new Date('2030-01-09T20:00:00.000Z');

/** antor GM of u1, lea player of u1, carl GM of u2, dan member of nothing; two ships with a lore sheet, one without. */
function monde() {
  const db = openDb(':memory:');
  migrate(db);
  const [antor, lea, carl, dan] = ['antor', 'lea', 'carl', 'dan'].map((n) => assurerCompte(db, n).id) as [number, number, number, number];
  const u1 = creerUnivers(db, antor, { nom: 'Essai un' }).id;
  ajouterMembre(db, antor, u1, 'lea', 'joueur');
  const u2 = creerUnivers(db, carl, { nom: 'Essai deux' }).id;
  const colibri = creerFiche(db, antor, u1, { type: 'objet', titre: 'Le Colibri' }).id;
  const mante = creerFiche(db, antor, u1, { type: 'objet', titre: 'La Mante' }).id;
  changerCleFiche(db, A(antor), u1, colibri, 'le-colibri');
  changerCleFiche(db, A(antor), u1, mante, 'la-mante');
  const de = (cle: string, nom: string): CombatLu => ({ cle, nom, version: 3, combat: COMBATS_RESOLUS_EXEMPLE[cle]! });
  const fiches: CombatLu[] = [de('le-colibri', 'Le Colibri'), de('la-mante', 'La Mante'), de('le-butor', 'Le Butor'), { cle: 'epave', nom: 'Épave', version: 1, combat: null }];
  // What S7's `lireCombats` answers, without its resolution: this slice resolves nothing.
  const lire: LireCombats = (_db, _acteur, _u, cles) => ({ combats: fiches.filter((f) => cles === undefined || cles.includes(f.cle)) });
  return { db, antor, lea, carl, dan, u1, u2, colibri, mante, lire };
}
type Monde = ReturnType<typeof monde>;

const amorcer = (m: Monde, cle: string) => T.amorcerVaisseau(m.db, A(m.antor), m.u1, cle, m.lire);
const espace = 'entite:vaisseau.essai';
/** A ship in the session, from its start, after some deltas. */
function enSeance(m: Monde, cle: string, ecarts: Ecart[] = []): EtatVaisseau {
  return plier(vaisseau.vide(amorcer(m, cle), undefined), ecarts);
}
const plier = (etat: EtatVaisseau, ecarts: readonly Ecart[]): EtatVaisseau => ecarts.reduce<EtatVaisseau>((e, x) => {
  const r = appliquerEcart(e, x);
  assert.ok('doc' in r, JSON.stringify(r));
  return r.doc as EtatVaisseau;
}, etat);
const aReporter = (etat: EtatVaisseau, durables: ParticipantAReporter['durables'] = []): ParticipantAReporter =>
  ({ cle: 'vaisseau.essai', genre: 'swn/vaisseau', source: etat.source?.cle ?? null, espace, etat, durables });
/** The combat sheets of this world, read only: what a report writes on them is in `src/outils/swn/seance/report-combat.test.ts`. */
const fichesDe = (m: Monde): FichesCombat => ({
  lire: (db, acteur, u, cles) => ({ combats: m.lire(db, acteur, u, cles).combats.map((c): CombatEcrit => ({ ...c, donnees: FICHES_COMBAT_EXEMPLE[c.cle]?.donnees ?? FICHES_COMBAT_EXEMPLE['le-butor']!.donnees })) }),
  ecrire: () => assert.fail('aucune fiche de combat à écrire'), creer: () => assert.fail('aucune fiche de combat à créer'),
});
const proposer = (m: Monde, p: ParticipantAReporter) => T.proposerReportVaisseau(m.db, A(m.antor), m.u1, p, fichesDe(m));
const reporter = (m: Monde, p: ParticipantAReporter, choix: ChoixReport[]) => T.reporterVaisseau(m.db, A(m.antor), m.u1, p, choix, LE, fichesDe(m));
const champ = (chemin: string, choix: 'seance' | 'fiche' | 'difference'): ChoixReport => ({ v: 1, sorte: 'champ', chemin, choix });
const lireEtat = (m: Monde) => T.lireEtatVaisseau(m.db, A(m.antor), m.u1, 'le-colibri');
const poserEtat = (m: Monde, etat: DurableVaisseau, version: number | null) => T.poserEtatVaisseau(m.db, A(m.antor), m.u1, 'le-colibri', etat, version, LE);

test('l\'amorce : la fiche de combat, la fiche du lore par sa clé et son numéro, et l\'état durable s\'il y en a un', () => {
  const m = monde();
  const a = amorcer(m, 'le-colibri');
  assert.deepEqual(a, {
    nom: 'Le Colibri', combat: COMBATS_RESOLUS_EXEMPLE['le-colibri'], etat: DURABLE_INTACT,
    source: { outil: 'swn/seance', cle: 'le-colibri', fiche: 'le-colibri', id: m.colibri, version: 3, version_etat: null },
  });
  poserEtat(m, { ...DURABLE_INTACT, pv: 9, systemes: { 'canon-jumele': 'detruit' } }, null);
  const e = enSeance(m, 'le-colibri');
  assert.deepEqual([e.coque.pv, e.systemes['canon-jumele']!.etat, e.source!.version_etat], [9, 'detruit', 1]);
  assert.deepEqual(e.reperes['/coque/pv'], { seance: 9, fiche: 9 });
  const butor = amorcer(m, 'le-butor');
  assert.deepEqual([butor.source!.fiche, butor.source!.id, butor.etat], [null, null, null], 'sans fiche du lore, rien de durable');
  const rencontre = T.amorcerVaisseau(m.db, A(m.antor), m.u1, 'la-mante', m.lire, { pc: 6 });
  assert.equal(vaisseau.vide(rencontre, undefined).ajustements.pc, 6);
  assert.deepEqual([code(() => amorcer(m, 'inconnu')), code(() => amorcer(m, 'epave'))], ['introuvable', 'invalide/combat_sans_chiffres']);
});

test('la réserve : tous les vaisseaux qui ont des chiffres ; un état illisible n\'empêche pas d\'emporter les autres', () => {
  const m = monde();
  const reserve = () => T.reserveVaisseaux(m.db, A(m.antor), m.u1, m.lire).map((r) => [r.genre, r.source, r.nom]);
  assert.deepEqual(reserve(), [['swn/vaisseau', 'le-colibri', 'Le Colibri'], ['swn/vaisseau', 'la-mante', 'La Mante'], ['swn/vaisseau', 'le-butor', 'Le Butor']]);
  poserEtat(m, { ...DURABLE_INTACT, pv: 9 }, null);
  m.db.prepare('UPDATE swn_vaisseaux_etat SET forme = 2').run();
  assert.deepEqual(reserve().map((r) => r[1]), ['la-mante', 'le-butor']);
  assert.equal(code(() => amorcer(m, 'le-colibri')), 'conflit/etat_illisible');
  assert.equal(code(() => poserEtat(m, DURABLE_INTACT, null)), 'conflit/etat_modifie', 'une forme plus récente n\'est pas écrasée');
});

test('l\'état durable : sans ligne il est intact ; une version périmée est refusée et n\'écrit rien', () => {
  const m = monde();
  assert.deepEqual(lireEtat(m), { etat: DURABLE_INTACT, version: null });
  const blesse = { ...DURABLE_INTACT, pv: 9, moteurs: 0 };
  assert.equal(poserEtat(m, blesse, null).version, 1);
  assert.equal(poserEtat(m, { ...blesse, pv: 7 }, 1).version, 2);
  assert.deepEqual([code(() => poserEtat(m, blesse, 1)), code(() => poserEtat(m, blesse, null))], ['conflit/etat_modifie', 'conflit/etat_modifie']);
  assert.deepEqual(lireEtat(m), { etat: { ...blesse, pv: 7 }, version: 2 });
  assert.throws(() => poserEtat(m, { ...blesse, pv: -1 }, 2));
  assert.deepEqual(m.db.prepare('SELECT forme, univers_id, modifie_le FROM swn_vaisseaux_etat').get(), { forme: 1, univers_id: m.u1, modifie_le: LE.toISOString() });
});

test('le report : la séance écrit la fiche, un second report ne propose plus rien, puis ce qui a bougé depuis', () => {
  const m = monde();
  let e = enSeance(m, 'le-colibri', [ecartCoque(espace, -7)]);
  const lignes = proposer(m, aReporter(e)).filter((l) => l.sorte === 'champ' && l.proposition !== 'rien');
  assert.deepEqual(lignes, [{ sorte: 'champ', chemin: '/coque/pv', libelle: 'Coque', repere: { seance: 20, fiche: 20 }, seance: 13, fiche: 20, proposition: 'ecrire', difference: 13, attend: true }]);
  const r = reporter(m, aReporter(e), [champ('/coque/pv', 'seance')]);
  assert.deepEqual(lireEtat(m), { etat: { ...DURABLE_INTACT, pv: 13 }, version: 1 });
  e = plier(e, r.ecarts);
  assert.ok(!('erreur' in vaisseau.valider(e, undefined)));
  const reste = () => proposer(m, aReporter(e)).flatMap((l) => (l.sorte === 'champ' && l.proposition !== 'rien' ? [[l.chemin, l.proposition, l.difference]] : []));
  assert.deepEqual(reste(), []);
  e = plier(e, [ecartCoque(espace, -3)]);
  poserEtat(m, { ...DURABLE_INTACT, pv: 18 }, 1);
  assert.deepEqual(reste(), [['/coque/pv', 'conflit', 15]]);
  e = plier(e, reporter(m, aReporter(e), [champ('/coque/pv', 'fiche')]).ecarts);
  assert.deepEqual([reste(), lireEtat(m).version], [[], 2], 'garder la fiche ne l\'écrit pas');
});

test('le report : une fiche renommée est encore la sienne, une fiche supprimée ne laisse que les actions durables', () => {
  const m = monde();
  const e = enSeance(m, 'le-colibri', [ecartCoque(espace, -7)]);
  changerCleFiche(m.db, A(m.antor), m.u1, m.colibri, 'colibri-repeint');
  assert.equal(cleDeFiche(m.db, m.colibri), 'colibri-repeint');
  reporter(m, aReporter(e), [champ('/coque/pv', 'seance')]);
  assert.equal(lireEtat(m).etat.pv, 13);
  supprimerFiche(m.db, A(m.antor), m.u1, m.colibri);
  assert.equal(T.compterEtatsVaisseaux(m.db, m.u1), 0, 'l\'état tombe avec la fiche');
  const durables = [{ entree: 'srv.4', n: 1, forme: 1, action: { type: 'change_de_mains', de: 'ennemi', vers: 'joueurs' }, statut: 'a_faire' as const, resultat: null }];
  assert.deepEqual(proposer(m, aReporter(e, durables)).map((l) => l.sorte), ['durable']);
  assert.equal(code(() => reporter(m, aReporter(e), [champ('/coque/pv', 'seance')])), 'invalide/choix_invalide');
});

test('le report : les actions durables se listent, se cochent, et un choix qui ne vaut pas n\'écrit rien', () => {
  const m = monde();
  const durable = (n: number, statut: 'a_faire' | 'fait' | 'a_defaire', action: Record<string, unknown> = { type: 'creer_fiche', nom: 'Le Butor' }) => ({ entree: `srv.${n}`, n: 1, forme: 1, action, statut, resultat: null });
  const p = aReporter(enSeance(m, 'le-butor', [ecartCoque(espace, -2)]), [durable(3, 'a_faire'), durable(4, 'fait'), durable(5, 'a_defaire')]);
  const lignes = proposer(m, p);
  assert.deepEqual(lignes.map((l) => (l.sorte === 'durable' ? [l.entree, l.statut, l.jouable, l.libelle] : l)), [
    ['srv.3', 'a_faire', false, 'Créer la fiche de combat de « Le Butor »'], ['srv.5', 'a_defaire', false, 'Annulé dans la séance : la fiche de combat créée pour « Le Butor » est à supprimer du catalogue'],
  ], 'ce vaisseau a déjà sa fiche : elle ne se crée pas une seconde fois');
  const choisir = (n: number, statut: 'fait' | 'ecarte' | 'defait'): ChoixReport => ({ v: 1, sorte: 'durable', entree: `srv.${n}`, n: 1, statut });
  assert.deepEqual(reporter(m, p, [choisir(3, 'ecarte'), choisir(5, 'defait')]), {
    ecarts: [], durables: [{ entree: 'srv.3', n: 1, statut: 'ecarte', resultat: null }, { entree: 'srv.5', n: 1, statut: 'defait', resultat: null }],
  });
  for (const c of [choisir(3, 'defait'), choisir(4, 'fait'), choisir(9, 'fait')]) assert.equal(code(() => reporter(m, p, [c])), 'invalide/choix_invalide');
  const colibri = aReporter(enSeance(m, 'le-colibri', [ecartCoque(espace, -7)]));
  assert.equal(code(() => reporter(m, colibri, [champ('/coque/pv', 'seance'), champ('/reglages/ca', 'seance')])), 'invalide/choix_invalide');
  assert.equal(lireEtat(m).version, null, 'tout ou rien');
  assert.equal(code(() => proposer(m, { ...colibri, etat: { n: 1 } })), 'invalide/etat_invalide');
});

test('les droits : le MJ de l\'univers seul ; ailleurs l\'univers n\'existe pas', () => {
  const m = monde();
  const p = aReporter(enSeance(m, 'le-colibri'));
  const portes: ((a: ReturnType<typeof A>) => unknown)[] = [
    (a) => T.amorcerVaisseau(m.db, a, m.u1, 'le-colibri', m.lire), (a) => T.reserveVaisseaux(m.db, a, m.u1, m.lire), (a) => T.proposerReportVaisseau(m.db, a, m.u1, p, fichesDe(m)),
    (a) => T.reporterVaisseau(m.db, a, m.u1, p, [champ('/coque/pv', 'seance')], LE, fichesDe(m)), (a) => T.lireEtatVaisseau(m.db, a, m.u1, 'le-colibri'),
    (a) => T.poserEtatVaisseau(m.db, a, m.u1, 'le-colibri', DURABLE_INTACT, null),
  ];
  for (const porte of portes) {
    assert.deepEqual([A(m.lea), A(m.antor, true), A(m.carl), A(m.dan)].map((a) => code(() => porte(a))), ['refuse', 'refuse', 'introuvable', 'introuvable']);
  }
  assert.equal(T.compterEtatsVaisseaux(m.db, m.u1), 0);
  assert.equal(code(() => T.lireEtatVaisseau(m.db, A(m.carl), m.u2, 'le-colibri')), 'introuvable', 'la fiche d\'un autre univers n\'existe pas ici');
});

test('les retraits et l\'effacement : par univers et par nature, deux fois le même geste ne fait rien de plus', () => {
  const m = monde();
  const poser = (u: number, nature: string, cle: string, retire: boolean) => T.poserRetraitSeance(m.db, u, nature, cle, retire);
  poser(m.u1, 'vaisseaux_combat', 'le-butor', true); poser(m.u1, 'vaisseaux_combat', 'le-butor', true);
  poser(m.u1, 'profils', 'le-butor', true); poser(m.u2, 'profils', 'gardes', true);
  assert.deepEqual(T.retraitsSeance(m.db, m.u1), [{ nature: 'profils', cle: 'le-butor' }, { nature: 'vaisseaux_combat', cle: 'le-butor' }]);
  poser(m.u1, 'profils', 'le-butor', false); poser(m.u1, 'profils', 'le-butor', false);
  assert.equal(T.compterRetraitsSeance(m.db, m.u1), 1);
  T.effacerRetraitsSeance(m.db, m.u1);
  assert.deepEqual([T.compterRetraitsSeance(m.db, m.u1), T.compterRetraitsSeance(m.db, m.u2)], [0, 1]);
  poserEtat(m, { ...DURABLE_INTACT, pv: 1 }, null);
  T.effacerEtatsVaisseaux(m.db, m.u2);
  assert.equal(T.compterEtatsVaisseaux(m.db, m.u1), 1);
  T.effacerEtatsVaisseaux(m.db, m.u1);
  assert.deepEqual(lireEtat(m), { etat: DURABLE_INTACT, version: null });
});

// ---- One hand per table (AD-2).

const RACINE = resolve('src'); // the folder it scans, named by a literal (AD-sous-systeme-5)
const sources = (dossier: string): string[] => readdirSync(dossier, { withFileTypes: true }).flatMap((e) => {
  const chemin = join(dossier, e.name);
  if (e.isDirectory()) return sources(chemin);
  return e.name.endsWith('.ts') && !e.name.endsWith('.test.ts') ? [chemin] : [];
});
const nomment = (textes: Record<string, string>, table: string): string[] => Object.keys(textes).filter((f) => new RegExp(`\\b${table}\\b`).test(textes[f]!)).sort();

test('un seul fichier nomme swn_vaisseaux_etat et swn_seance_retraits', () => {
  const textes = Object.fromEntries(sources(RACINE).map((f) => [relative(RACINE, f), readFileSync(f, 'utf8')]));
  for (const table of ['swn_vaisseaux_etat', 'swn_seance_retraits']) {
    assert.deepEqual(nomment(textes, table), ['services/swn/table-vaisseaux.ts'], table);
    assert.deepEqual(nomment({ 'a.ts': `db.prepare('DELETE FROM ${table}')`, 'b.ts': 'rien' }, table), ['a.ts'], 'le détecteur voit une seconde main');
  }
});
