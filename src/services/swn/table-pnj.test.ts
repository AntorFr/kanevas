// What ties the NPCs of a session to what lasts (session model § 4.2, § 4.5, § 6.5): the start, the reserve, the report. The
// session is played by the pure module on the state the start gives; expectations come from the table of § 4.5.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { ChoixReport, ParticipantAReporter } from '../../outils/table/seance/contrat.js';

process.env.NODE_ENV = 'test';
delete process.env.KANEVAS_STUB;

const { element, mondeSeance, NU } = await import('./monde-seance.js');
const { OUTIL_SEANCE } = await import('./catalogue-seance.js');
const T = await import('./table-pnj.js');
const { pnj, naissancePnj, schemaAmorcePnj } = await import('../../outils/swn/seance/pnj.js');
const { appliquerEcart } = await import('../../outils/table/seance/ecarts.js');
const { schemaLigneReport, schemaResultatReport } = await import('../../outils/table/seance/contrat.js');
const { lireElement } = await import('../catalogues.js');
type EtatPnj = import('../../outils/swn/seance/pnj.js').EtatPnj;
type Monde = ReturnType<typeof mondeSeance>;

const code = (fn: () => unknown) => { try { fn(); } catch (e) { const x = e as { code: string; detail?: string }; return x.detail ?? x.code; } return assert.fail('aucune erreur levée'); };
const ESPACE = 'entite:pnj.rhea';
const RHEA = { dv: 4, ca: 15, attaque: 5, sauvegarde: 13, ressources: [{ cle: 'ecran', nom: 'Écran', genre: 'reserve' as const, max: 6, absorbe: true }] };

/** A universe with a named NPC and a squad. */
function monde(): Monde {
  const m = mondeSeance();
  m.importer([element('rhea', { ...RHEA, fiche: m.fiche('Rhea Maddox', true).cle }, 'Rhea Maddox'), element('gardes', { ...NU, escouade: { defaut: 3 } }, 'Gardes')]);
  return m;
}
/** The state a start gives, as the session files it. */
function naitre(m: Monde, amorce: unknown): EtatPnj {
  const r = naissancePnj(amorce, T.descendrePnj(m.db, m.mj, m.u));
  if (!('etat' in r)) assert.fail(r.raison);
  return r.etat;
}
/** Applies deltas as the fold does. */
function plier(e: EtatPnj, ecarts: Parameters<typeof appliquerEcart>[1][]): EtatPnj {
  return ecarts.reduce<EtatPnj>((doc, x) => { const r = appliquerEcart(doc, x); if (!('doc' in r)) assert.fail(r.impossible); return r.doc as EtatPnj; }, e);
}
/** Plays one command of the module on a state. */
function jouer(e: EtatPnj, nom: string, donnees: Record<string, unknown>): EtatPnj {
  const l = { etat: () => e, espaces: () => [], element: () => undefined, participant: () => undefined, systeme: {} } as never;
  const d = pnj.decider(l, { sorte: `swn/pnj:${nom}`, forme: 1, donnees, acteur: { role: 'mj', porte: 'ecran' }, ou: {}, espace: ESPACE }, {} as never);
  if ('refus' in d) assert.fail(d.refus.raison);
  return plier(e, d.entrees[0]!.ecarts);
}
const participant = (etat: EtatPnj, source: string | null = 'rhea', durables: ParticipantAReporter['durables'] = []): ParticipantAReporter =>
  ({ cle: 'pnj.rhea', genre: 'swn/pnj', source, espace: ESPACE, etat, durables });
const proposer = (m: Monde, p: ParticipantAReporter) => T.proposerReportPnj(m.db, m.mj, m.u, p).map((l) => schemaLigneReport.parse(l));
const ligne = (m: Monde, p: ParticipantAReporter, chemin: string) => {
  const l = proposer(m, p).find((x) => x.sorte === 'champ' && x.chemin === chemin);
  return l?.sorte === 'champ' ? l : assert.fail(`pas de ligne ${chemin}`);
};
const reporter = (m: Monde, e: EtatPnj, choix: ChoixReport[], source: string | null = 'rhea'): EtatPnj =>
  plier(e, schemaResultatReport.parse(T.reporterPnj(m.db, m.mj, m.u, participant(e, source), choix)).ecarts);
const PV = '/membres/m1/pv';
const champ = (chemin: string, choix: 'seance' | 'fiche' | 'difference'): ChoixReport => ({ v: 1, sorte: 'champ', chemin, choix });
const rangees = (m: Monde) => m.db.prepare('SELECT cle, forme, etat, version FROM swn_pnj_etats ORDER BY cle').all() as { cle: string; forme: number; etat: string; version: number }[];

test('sans état gardé, un PNJ part intact ; le départ nomme son profil et passe le schéma du module', () => {
  const m = monde();
  const a = T.amorcerPnj(m.db, m.mj, m.u, 'rhea');
  assert.deepEqual(a, { profil: 'rhea' });
  assert.deepEqual(schemaAmorcePnj.parse(a), a);
  assert.equal(naitre(m, a).membres.m1!.pv, 18);
  assert.equal(code(() => T.amorcerPnj(m.db, m.mj, m.u, 'personne')), 'introuvable');
});

test('tout est au MJ : une joueuse et un étranger n\'ont ni départ, ni réserve, ni report', () => {
  const m = monde();
  const p = participant(naitre(m, { profil: 'rhea' }));
  for (const [acteur, attendu] of [[m.joueuse, 'introuvable'], [m.etranger, 'introuvable']] as const) {
    for (const f of [() => T.amorcerPnj(m.db, acteur, m.u, 'rhea'), () => T.reservePnj(m.db, acteur, m.u), () => T.descendrePnj(m.db, acteur, m.u),
      () => T.proposerReportPnj(m.db, acteur, m.u, p), () => T.reporterPnj(m.db, acteur, m.u, p, [])]) assert.equal(code(f), attendu);
  }
  m.montrerAuxJoueurs();
  assert.equal(code(() => T.descendrePnj(m.db, m.joueuse, m.u)), 'refuse');
  assert.equal(code(() => T.reservePnj(m.db, { ...m.mj, modeJoueur: true }, m.u)), 'refuse');
});

test('le report écrit l\'état gardé, le PNJ revient blessé, et la réserve l\'offre', () => {
  const m = monde();
  let e = naitre(m, T.amorcerPnj(m.db, m.mj, m.u, 'rhea'));
  assert.deepEqual(proposer(m, participant(e)).map((l) => (l.sorte === 'champ' ? l.proposition : null)), ['rien', 'rien', 'rien']);
  e = jouer(jouer(e, 'pv', { delta: -10 }), 'objet', { cle: 'badge', objet: { nom: 'Badge', qte: 1 } });
  const l = ligne(m, participant(e), PV);
  assert.deepEqual([l.proposition, l.repere, l.seance, l.fiche], ['ecrire', { seance: 18, fiche: 18 }, 14, 18]);
  assert.deepEqual(rangees(m), [], 'proposer n\'écrit rien');
  e = reporter(m, e, [champ(PV, 'seance'), champ('/ressources/ecran/reste', 'seance'), champ('/objets', 'seance')]);
  assert.deepEqual(rangees(m).map((r) => [r.cle, r.forme, JSON.parse(r.etat), r.version]), [['rhea', 1, { pv: 14, objets: { badge: { nom: 'Badge', qte: 1 } }, ressources: { ecran: 0 } }, 1]]);
  assert.deepEqual(proposer(m, participant(e)).map((x) => (x.sorte === 'champ' ? x.proposition : null)), ['rien', 'rien', 'rien']);
  const suite = naitre(m, T.amorcerPnj(m.db, m.mj, m.u, 'rhea'));
  assert.deepEqual([suite.membres.m1!.pv, suite.ressources.ecran!.reste, Object.keys(suite.objets)], [14, 0, ['badge']]);
  assert.deepEqual(T.reservePnj(m.db, m.mj, m.u).map((r) => [r.genre, r.source, r.nom]), [['swn/pnj', 'rhea', 'Rhea Maddox']]);
});

test('les quatre rangs du report et le conflit : ses trois choix, et le report d\'après ne le revoit pas', () => {
  // Two sessions opened from the same durable state: what the first reports moves the sheet under the second.
  for (const [choix, ecrit] of [['seance', 11], ['fiche', 13], ['difference', 6]] as const) {
    const m = monde();
    const sansEcran = (e: EtatPnj) => jouer(e, 'ressource', { cle: 'ecran', delta: -6 });
    const debut = sansEcran(naitre(m, { profil: 'rhea' }));
    const premiere = jouer(debut, 'pv', { delta: -5 });
    let seconde = debut;
    reporter(m, premiere, [champ(PV, 'seance')]);
    assert.equal(ligne(m, participant(seconde), PV).proposition, 'garder');
    seconde = jouer(seconde, 'pv', { delta: -7 });
    const l = ligne(m, participant(seconde), PV);
    assert.deepEqual([l.proposition, l.seance, l.fiche, l.difference], ['conflit', 11, 13, 6]);
    seconde = reporter(m, seconde, [champ(PV, choix)]);
    assert.equal(JSON.parse(rangees(m)[0]!.etat).pv, ecrit);
    assert.equal(ligne(m, participant(seconde), PV).proposition, 'rien');
    assert.equal(seconde.membres.m1!.pv, 11, 'la séance ne bouge pas');
    const encore = jouer(seconde, 'pv', { delta: -1 });
    assert.deepEqual([ligne(m, participant(encore), PV).proposition, ligne(m, participant(encore), PV).seance], ['ecrire', 10]);
  }
});

test('un choix qui ne correspond à aucune ligne n\'écrit rien, même après un choix valable', () => {
  const m = monde();
  const e = jouer(naitre(m, { profil: 'rhea' }), 'pv', { delta: -9 });
  assert.equal(code(() => reporter(m, e, [champ(PV, 'seance'), champ('/membres/m2/pv', 'seance')])), 'choix_inconnu');
  assert.equal(code(() => reporter(m, e, [champ('/objets', 'difference')])), 'choix_inconnu');
  assert.equal(code(() => reporter(m, e, [{ v: 1, sorte: 'durable', entree: 'srv.1', n: 1, statut: 'fait' }])), 'choix_inconnu');
  assert.deepEqual(rangees(m), []);
});

test('une escouade n\'a pas d\'état gardé : aucune ligne de champ', () => {
  const m = monde();
  const e = naitre(m, T.amorcerPnj(m.db, m.mj, m.u, 'gardes'));
  assert.deepEqual(proposer(m, participant(jouer(e, 'pv', { delta: -9 }), 'gardes')), []);
});

const durable = (action: Record<string, unknown>, statut: ParticipantAReporter['durables'][number]['statut'] = 'a_faire') => ({ entree: 'srv.7', n: 1, forme: 1, action, statut, resultat: null });

test('un improvisé n\'a que des actions durables ; `creer_fiche` en fait un profil, avec les chiffres réglés en jeu', () => {
  const m = monde();
  m.equiper();
  let e = naitre(m, { profil: { v: 1, espece: 'humain', base: 'gardes', ca: 11, actions: [{ cle: 'fusil', nom: 'Fusil', t: 'arme', arme: 'fusil-d-essai' }] }, nombre: 1, nom: 'Un docker' });
  e = jouer(e, 'regler', { dv: 3, toucher: 4 });
  const action = { type: 'creer_fiche', cle: 'docker', nom: 'Le docker' };
  const p = participant(e, null, [durable(action)]);
  assert.deepEqual(proposer(m, p), [{ sorte: 'durable', entree: 'srv.7', n: 1, libelle: 'Ranger « Le docker » au catalogue des profils', statut: 'a_faire', action, jouable: true }]);
  const r = T.reporterPnj(m.db, m.mj, m.u, p, [{ v: 1, sorte: 'durable', entree: 'srv.7', n: 1, statut: 'fait' }]);
  assert.deepEqual(r, { ecarts: [], durables: [{ entree: 'srv.7', n: 1, statut: 'fait', resultat: { profil: 'docker' } }] });
  const { nom, donnees } = lireElement(m.db, m.u, OUTIL_SEANCE, 'profils', 'docker');
  const profil = donnees.donnees as Record<string, unknown>;
  assert.deepEqual([nom, profil.base, profil.dv, profil.ca, profil.attaque, profil.pv_fixe], ['Le docker', undefined, 3, 11, 4, undefined]);
  assert.equal(naitre(m, { profil: 'docker', nombre: 1 }).derive.pv_max, 14);
  assert.equal(code(() => T.reporterPnj(m.db, m.mj, m.u, p, [{ v: 1, sorte: 'durable', entree: 'srv.7', n: 1, statut: 'fait' }])), 'profil_existe');
  assert.equal(T.reporterPnj(m.db, m.mj, m.u, p, [{ v: 1, sorte: 'durable', entree: 'srv.7', n: 1, statut: 'ecarte' }]).durables[0]!.resultat, null);
});

test('rejoint et mort se listent, le MJ les fait à la main', () => {
  const m = monde();
  const p = participant(naitre(m, { profil: 'rhea' }), 'rhea', [durable({ type: 'rejoint' }), { ...durable({ type: 'mort' }), n: 2 }]);
  const lignes = proposer(m, p).filter((l) => l.sorte === 'durable');
  assert.deepEqual(lignes.map((l) => [l.libelle, l.jouable]), [['Rhea Maddox rejoint l\'équipage', false], ['Rhea Maddox est mort', false]]);
  assert.deepEqual(T.reporterPnj(m.db, m.mj, m.u, p, [{ v: 1, sorte: 'durable', entree: 'srv.7', n: 2, statut: 'fait' }]).durables, [{ entree: 'srv.7', n: 2, statut: 'fait', resultat: null }]);
});

test('un état gardé illisible est dit, jamais pris pour un PNJ intact ; un profil retiré sort de la réserve', () => {
  const m = monde();
  reporter(m, jouer(naitre(m, { profil: 'rhea' }), 'pv', { delta: -9 }), [champ(PV, 'seance')]);
  m.db.prepare('UPDATE swn_pnj_etats SET forme = 9').run();
  assert.equal(code(() => T.amorcerPnj(m.db, m.mj, m.u, 'rhea')), 'etat_durable_illisible');
  m.db.prepare('UPDATE swn_pnj_etats SET forme = 1, cle = ?').run('parti');
  assert.deepEqual(T.reservePnj(m.db, m.mj, m.u), []);
});

test('compter et effacer : l\'univers seul', () => {
  const m = monde();
  reporter(m, jouer(naitre(m, { profil: 'rhea' }), 'pv', { delta: -9 }), [champ(PV, 'seance')]);
  assert.deepEqual(T.donneesPnj.compter(m.db, { niveau: 'systeme', systemeId: m.sys }), []);
  T.donneesPnj.effacer(m.db, { niveau: 'systeme', systemeId: m.sys });
  assert.equal(T.donneesPnj.compter(m.db, { niveau: 'univers', universId: m.u })[0]!.nombre, 1);
  T.donneesPnj.effacer(m.db, { niveau: 'univers', universId: m.u });
  assert.deepEqual(rangees(m), []);
});
