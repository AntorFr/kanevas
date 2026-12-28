// The take-away on a simulated bridge. First against the examples both sides read: what the page posts, and what it makes of each
// ending. Then ONE evening from end to end, against the real services of the site: taken away, played through the bridge, brought
// back, with the same prints on both sides, then off the device.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { SEANCE_EXEMPLE as S } from '../../../../../../src/outils/swn/seance/exemples/seance-exemple';
import { empreinte } from '../../../../../../src/outils/table/seance/empreinte';
import type { Bail, Paquet } from '../../../../../../src/outils/table/seance/paquet';
import type { SeanceLue } from '../../../../../../src/outils/table/seance/portes';
import type { OutilSeance, ReglesOutil } from '../modules';
import { modulesAbsents, modulesDeLaPage } from './appareil';
import { schemaMessagePont, schemaSeancesReponse, type MessagePont, type PartieLocale, type SeanceLocale } from './contrat';
import { VUE_ATTENTE } from './depot';
import { depotMemoire, type DepotMemoire } from './depot-memoire';
import { depotPont, pontDeLApp, type FenetreApp } from './depot-pont';
import { emportDuPont, type AccesEmport, type EtatEmport } from './emport';
import { SUITE_COMMUNE, mondeCommun } from './essai-commun';
import { accesMoteur } from './moteur';
import { rompreBail } from './rupture';

process.env.NODE_ENV = 'test';
delete process.env.KANEVAS_STUB;

const exemple = <T,>(nom: string): T => JSON.parse(readFileSync(`src/outils/table/seance/exemples/pont/${nom}.json`, 'utf8')) as T;
const [TENUE, LUE] = schemaSeancesReponse.parse(exemple('reponses/seances')).seances as [SeanceLocale, SeanceLocale];
const PARTIE = exemple<{ partie: PartieLocale; etats: Record<string, string> }>('reponses/lire-partie');
const DU_SITE = (JSON.parse(exemple<{ reponse: string }>('reponses/seances-serveur').reponse) as { seances: SeanceLue[] }).seances as [SeanceLue, SeanceLue];
const listeDuSite = (...seances: SeanceLue[]) => ({ reponse: JSON.stringify({ seances, curseur: null }) });
const outilDe = (modules: readonly { cle: string; regles: number; forme: number }[]): OutilSeance[] =>
  [{ outil: 'essai', modules: {}, regles: async () => ({ modules: () => modules.filter((m) => m.cle !== 'table/socle' && m.cle !== 'table/fil') }) as unknown as ReglesOutil }];
const OUTILS = outilDe(S.paquet.modules);

type Reponse = (m: never) => unknown;
/** An app that answers from the examples, or by `rendre`. An `Error` it throws is its refusal. */
function app(rendre: Partial<Record<MessagePont['type'], Reponse>> = {}) {
  const postes: MessagePont[] = [];
  const reponses: Record<string, unknown> = {
    seances: { seances: [TENUE, LUE] }, etat: { ...exemple<object>('reponses/etat'), reseau: true }, lire_paquet: { paquet: JSON.stringify(S.paquet) }, lire_partie: PARTIE,
    seances_serveur: exemple('reponses/seances-serveur'), emporter: exemple('reponses/emporter'), remonter: exemple('reponses/remonter'), descendre: exemple('reponses/descendre'),
    supprimer_paquet: { ok: true }, creer_partie: { version: 0 },
  };
  const fenetre: FenetreApp = { webkit: { messageHandlers: { kanevas: { async postMessage(brut) {
    const m = schemaMessagePont.parse(JSON.parse(JSON.stringify(brut)));
    postes.push(m);
    const r = await (rendre[m.type] ? (rendre[m.type] as (m: MessagePont) => unknown)(m) : reponses[m.type]);
    if (r === undefined) throw new Error('non_pris_en_charge');
    return JSON.parse(JSON.stringify(r)) as unknown;
  } } } } };
  const pont = pontDeLApp(fenetre)!;
  const mots = (type: MessagePont['type']) => postes.filter((m) => m.type === type);
  return { pont, postes, mots, dire: (e: unknown) => fenetre.__kanevas!.recevoir(e) };
}
const jusqua = (acces: AccesEmport, vrai: (e: EtatEmport) => boolean): Promise<EtatEmport> => new Promise((ok) => {
  if (vrai(acces.etat())) return ok(acces.etat());
  const arreter = acces.abonner(() => { if (vrai(acces.etat())) { arreter(); ok(acces.etat()); } });
});
const lu = (acces: AccesEmport) => jusqua(acces, (e) => e.pret && e.site !== 'attente');
const refuser = (code: string): Reponse => () => { throw new Error(code); };

test('ce que l’appareil tient, prêt ou non, et ce que le site offre', async () => {
  const a = app();
  const acces = emportDuPont(a.pont, OUTILS);
  const { seances } = await lu(acces);
  const [tenue, lue] = seances as [EtatEmport['seances'][number], EtatEmport['seances'][number]];
  assert.deepEqual([tenue.titre, tenue.serie, tenue.courante!.etat, tenue.courante!.manques, tenue.courante!.aRemonter, tenue.courante!.retirable, tenue.empechement], ['La balise muette', 'Les confins', 'emportee', [], 4, false, 'deja_ici']);
  // Only downloaded, two files short, and not opened on the site: everything that is missing is named.
  assert.deepEqual([lue.courante!.etat, lue.courante!.manques, lue.courante!.fichiersManquants, lue.courante!.retirable, lue.empechement], ['descendue', ['bail', 'fichiers'], 2, true, 'non_ouverte']);
  acces.fermer();
});

test('emporter : la page dit ses règles, suit le geste, puis pose la partie dès que le bail est pris', async () => {
  let tenues = [LUE];
  const a = app({ seances: () => ({ seances: tenues }), seances_serveur: () => listeDuSite({ ...DU_SITE[0], bail: null }, DU_SITE[1]) });
  const acces = emportDuPont(a.pont, OUTILS);
  const depart = (await lu(acces)).seances.find((s) => s.seance === TENUE.seance)!;
  assert.deepEqual([depart.courante, depart.empechement], [null, null]);
  await acces.emporter(depart);
  assert.deepEqual(a.mots('emporter'), [exemple('emporter')], 'the message of the example, word for word');
  a.dire(exemple('evenements/progression'));
  assert.deepEqual([acces.etat().geste!.etape, acces.etat().geste!.fait, acces.etat().geste!.fini], ['medias', 5242880, false]);
  // A second gesture waits for the first.
  await acces.emporter(depart);
  assert.equal(a.mots('emporter').length, 1);
  tenues = [{ ...TENUE, partie: null }, LUE];
  a.dire(exemple('evenements/progression--emporter-fini'));
  const fin = await jusqua(acces, (e) => e.geste!.fini);
  assert.equal(fin.geste!.refus, null);
  const [cree] = a.mots('creer_partie') as Extract<MessagePont, { type: 'creer_partie' }>[];
  assert.deepEqual([cree!.partie, cree!.rang_depart, cree!.dernier_n], ['7.balise-muette-1.b3', 85, 0]);
  acces.fermer();
});

test('un refus dit lequel et laisse tout en place ; un refus d’emblée aussi', async () => {
  const a = app({ seances: () => ({ seances: [LUE] }), seances_serveur: () => listeDuSite({ ...DU_SITE[0], bail: null }) });
  const acces = emportDuPont(a.pont, OUTILS);
  const s = (await lu(acces)).seances.find((x) => x.seance === TENUE.seance)!;
  await acces.emporter(s);
  a.dire(exemple('evenements/progression--refus'));
  assert.equal((await jusqua(acces, (e) => e.geste!.fini)).geste!.refus, 'seance_emportee');
  assert.equal(a.mots('creer_partie').length, 0);
  acces.oublier();
  assert.equal(acces.etat().geste, null);
  acces.fermer();
  const occupee = app({ seances: () => ({ seances: [LUE] }), seances_serveur: () => listeDuSite({ ...DU_SITE[0], bail: null }), emporter: refuser('occupe') });
  const autre = emportDuPont(occupee.pont, OUTILS);
  await autre.emporter((await lu(autre)).seances.find((x) => x.seance === TENUE.seance)!);
  assert.deepEqual([autre.etat().geste!.fini, autre.etat().geste!.refus], [true, 'occupe']);
  autre.fermer();
});

test('rapporter : le message de l’exemple, la réponse du site, et une fin perdue pendant la veille retrouvée sur l’appareil', async () => {
  let partie = PARTIE;
  const a = app({ lire_partie: () => partie });
  const acces = emportDuPont(a.pont, OUTILS);
  const [s] = (await lu(acces)).seances;
  await acces.rapporter(s!, s!.courante!);
  assert.deepEqual(a.mots('remonter'), [{ v: 1, type: 'remonter', partie: TENUE.partie, fin: true }]);
  partie = { ...PARTIE, partie: { ...PARTIE.partie, statut_bail: 'rendu', a_remonter: 0 } };
  a.dire(exemple('evenements/progression--remonter-fini'));
  // The end and what the device then holds are told together: no moment shows « done » beside the state of before.
  const fin = await jusqua(acces, (e) => e.geste!.fini);
  assert.deepEqual([fin.seances[0]!.courante!.etat, fin.geste!.retour!.rangees_en, fin.seances[0]!.courante!.retirable], ['rendue', 'seance', true]);
  acces.fermer();

  partie = PARTIE;
  const b = app({ lire_partie: () => partie });
  const veille = emportDuPont(b.pont, OUTILS);
  const [t] = (await lu(veille)).seances;
  await veille.rapporter(t!, t!.courante!);
  partie = { ...PARTIE, partie: { ...PARTIE.partie, statut_bail: 'fin_demandee' } };
  b.dire(exemple('evenements/reprise'));
  assert.equal((await jusqua(veille, (e) => e.seances[0]!.courante!.etat === 'retour')).geste!.fini, false, 'asked, not yet answered');
  partie = { ...PARTIE, partie: { ...PARTIE.partie, statut_bail: 'rendu', a_remonter: 0 } };
  b.dire(exemple('evenements/reprise'));
  assert.deepEqual((await jusqua(veille, (e) => e.geste!.fini)).geste!.refus, null);
  veille.fermer();
});

test('ce qui empêche d’emporter se dit : ailleurs, close, d’un autre univers, à rapporter d’abord, site muet', async () => {
  const empechement = async (rendre: Parameters<typeof app>[0], cle = TENUE.seance) => {
    const acces = emportDuPont(app(rendre).pont, OUTILS);
    const s = (await lu(acces)).seances.find((x) => x.seance === cle);
    acces.fermer();
    return s?.empechement;
  };
  const vide = () => ({ seances: [] });
  const bail = DU_SITE[0].bail!;
  const etat = exemple<object>('reponses/etat');
  assert.equal(await empechement({ seances: vide, seances_serveur: () => listeDuSite({ ...DU_SITE[0], bail: { ...bail, appareil: 'Une autre tablette' } }) }), 'ailleurs');
  // Its own name on the site with no copy here: the answer that gave the lease was lost. Asking again finds it back.
  assert.equal(await empechement({ seances: vide }), null);
  assert.equal(await empechement({ seances: vide, seances_serveur: () => listeDuSite({ ...DU_SITE[0], statut: 'close', bail: null }) }), 'close');
  const descendue = () => ({ seances: [{ ...TENUE, bail: null, partie: null }] });
  assert.equal(await empechement({ seances: descendue, seances_serveur: () => listeDuSite() }), 'inconnue_du_site');
  assert.equal(await empechement({ seances: descendue, etat: () => ({ ...etat, reseau: true, univers: 8 }), seances_serveur: () => listeDuSite() }), 'autre_univers');
  assert.equal(await empechement({ seances: descendue, etat: () => ({ ...etat, reseau: false }) }), 'site_absent');
  assert.equal(await empechement({ seances: descendue, seances_serveur: refuser('jeton_refuse') }), 'site_absent');
  const rompue = { ...PARTIE, partie: { ...PARTIE.partie, statut_bail: 'rompu' } };
  assert.equal(await empechement({ seances: () => ({ seances: [{ ...TENUE, empreinte: 'd'.repeat(32), bail: null, partie: null }, TENUE] }), lire_partie: () => rompue }), 'a_rapporter');
});

test('un bail que le site ne connaît plus se voit avant le retour ; les règles manquantes aussi', async () => {
  const acces = emportDuPont(app({ seances_serveur: () => listeDuSite({ ...DU_SITE[0], bail: null }) }).pont, []);
  const [s] = (await lu(acces)).seances;
  assert.deepEqual([s!.rompueAuSite, s!.courante!.manques], [true, ['regles']]);
  acces.fermer();
  const page = await modulesDeLaPage(OUTILS);
  assert.deepEqual(modulesAbsents(S.paquet, page), []);
  assert.deepEqual(modulesAbsents(S.paquet, page.map((m) => (m.cle === 'table/fil' ? { ...m, forme: 9 } : m))), ['table/fil']);
});

test('retirer : le message de l’exemple ; un refus revient à qui l’a demandé, une copie déjà partie n’en est pas un', async () => {
  for (const [code, rendu] of [[null, null], ['paquet_inconnu', null], ['partie_existante', 'partie_existante']] as const) {
    const a = app(code === null ? {} : { supprimer_paquet: refuser(code) });
    const acces = emportDuPont(a.pont, OUTILS);
    const lue = (await lu(acces)).seances[1]!.courante!;
    assert.equal(await acces.retirer(lue), rendu);
    assert.deepEqual(a.mots('supprimer_paquet'), [{ ...exemple<object>('supprimer-paquet'), empreinte: LUE.empreinte }]);
    acces.fermer();
  }
});

test('sur le site, rompre vise la plume que l’écran montre', async () => {
  const demandes: string[] = [];
  const bail = { ...S.bail, statut: 'rompu', rendu_le: '2027-03-07T10:00:00.000Z' };
  await rompreBail(7, 'balise-muette-1', 'b3', { appeler: async <T,>(methode: string, chemin: string) => { demandes.push(`${methode} ${chemin}`); return bail as T; } });
  assert.deepEqual(demandes, ['DELETE /api/univers/7/outils/table/seance/seances/balise-muette-1/bail?bail=b3&rompre=1']);
  await assert.rejects(rompreBail(7, 'balise-muette-1', 'b3', { appeler: async () => { throw Object.assign(new Error('x'), { statut: 404 }); } }), { code: 'introuvable' });
});

// ───────────────────────────────────────────────────────────── one evening, end to end

test('emportée, jouée par le pont, rapportée au vrai service : mêmes empreintes des deux côtés, bail rendu, puis retirée de l’appareil', async () => {
  const { prendreBail, bailDePlume } = await import('../../../../../../src/services/table/baux');
  const { lireDocuments } = await import('../../../../../../src/services/table/etats');
  const { MondeJournal } = await import('../../../../../../src/services/table/monde-journal');
  const { lirePaquet } = await import('../../../../../../src/services/table/paquet');
  const { remonter } = await import('../../../../../../src/services/table/remontee');
  const { listerSeances } = await import('../../../../../../src/services/table/seances');
  const c = mondeCommun();
  const m = new MondeJournal({ moteur: { regles: () => c.regles, hasard: c.hasard, maintenant: c.maintenant, apport: (_d, _a, _s, _l, cs) => (cs.some((x) => x.sorte.endsWith(':ouvrir')) ? c.venus : undefined) } });
  m.ouvrir();
  const mj = { compteId: m.antor };

  // The device: packages, their lease and the party laid on each, as the app keeps them; the site is asked for real.
  const rangs: { paquet: Paquet; bail: Bail; depot: DepotMemoire; cree: boolean }[] = [];
  const parCle = (cle: string) => rangs.find((r) => r.depot.contenu().partie.cle === cle && r.cree) ?? assert.fail('partie_inconnue');
  const progression = (suivi: string, geste: string, plus: object) => ({ v: 1, type: 'progression', suivi, geste, etape: 'envoi', fait: 0, total: 0, fini: true, refus: null, reponse: null, empreinte: null, ...plus });
  const a = app({
    seances: () => ({ seances: rangs.map((r) => ({ ...TENUE, univers: m.u, seance: m.cle, titre: r.paquet.seance.titre, empreinte: r.paquet.empreinte, medias: { attendus: 0, presents: 0 }, bail: JSON.stringify(r.bail), partie: r.cree ? r.depot.contenu().partie.cle : null })) }),
    etat: () => ({ ...exemple<object>('reponses/etat'), reseau: true, univers: m.u }),
    seances_serveur: () => ({ reponse: JSON.stringify(listerSeances(m.db, mj, m.u)) }),
    lire_paquet: (x: { empreinte: string }) => ({ paquet: JSON.stringify(rangs.find((r) => r.paquet.empreinte === x.empreinte)!.paquet) }),
    creer_partie: (x: { empreinte: string; partie: string }) => { const r = rangs.find((y) => y.paquet.empreinte === x.empreinte)!; assert.equal(x.partie, r.depot.contenu().partie.cle); r.cree = true; return { version: 0 }; },
    lire_partie: (x: { partie: string }) => { const { partie, etats } = parCle(x.partie).depot.contenu(); return { partie, etats }; },
    lire_journal: (x: { partie: string; apres_rang: number; limite: number }) => { const { journal, partie } = parCle(x.partie).depot.contenu(); return { entrees: journal.filter((l) => l.rang > x.apres_rang).slice(0, x.limite), dernier_rang: partie.dernier_rang }; },
    ecrire: ({ v: _v, type: _t, partie, ...geste }: Extract<MessagePont, { type: 'ecrire' }>) => parCle(partie).depot.ecrire(geste),
    joueurs: () => ({ branche: false }),
    emporter: (x: Extract<MessagePont, { type: 'emporter' }>) => {
      void (async () => {
        const paquet = await lirePaquet(m.db, m.moteur, mj, m.u, x.seance);
        const bail = await prendreBail(m.db, m.moteur, mj, m.u, x.seance, { empreinte: paquet.empreinte, appareil: 'Tablette de la table', modules: x.modules });
        rangs.unshift({ paquet, bail, depot: depotMemoire({ univers: m.u, paquet, bail }), cree: false });
        a.dire(progression('un', 'emporter', { etape: 'verification', reponse: JSON.stringify(bail), empreinte: paquet.empreinte }));
      })();
      return { suivi: 'un' };
    },
    remonter: (x: { partie: string; fin: boolean }) => {
      const r = parCle(x.partie);
      void (async () => {
        if (x.fin) r.depot.poserBail({ statut: 'fin_demandee' });
        const entrees = r.depot.aRemonter();
        const reponse = remonter(m.db, m.moteur, mj, m.u, m.cle, { version_format: 1, bail: r.bail.bail, empreinte_paquet: r.paquet.empreinte, depuis_n: 0, entrees, fin: x.fin });
        r.depot.poserBail({ rangRemonte: r.depot.contenu().partie.dernier_rang, ...(x.fin ? { statut: 'rendu' as const } : {}) });
        a.dire(progression('deux', 'remonter', { fait: entrees.length, total: entrees.length, reponse: JSON.stringify(reponse) }));
      })();
      return { suivi: 'deux' };
    },
    supprimer_paquet: (x: { empreinte: string }) => {
      const i = rangs.findIndex((r) => r.paquet.empreinte === x.empreinte);
      const { partie } = rangs[i]!.depot.contenu();
      if (partie.statut_bail === 'actif' || partie.statut_bail === 'fin_demandee' || partie.a_remonter > 0) throw new Error('partie_existante');
      rangs.splice(i, 1);
      return { ok: true };
    },
  });
  const acces = emportDuPont(a.pont, outilDe([...c.regles.modules.values()]));

  const depart = (await lu(acces)).seances[0]!;
  assert.equal(depart.empechement, null);
  await acces.emporter(depart);
  const emportee = await jusqua(acces, (e) => e.geste!.fini && e.site === 'lu' && e.seances[0]!.courante !== null);
  assert.deepEqual([emportee.geste!.refus, emportee.seances[0]!.courante!.etat, emportee.seances[0]!.courante!.manques, emportee.seances[0]!.rompueAuSite], [null, 'emportee', [], false]);
  assert.ok(rangs[0]!.cree, 'the party is laid as soon as the lease is held');

  const jeu = accesMoteur({
    depot: depotPont(a.pont, (await a.pont.envoyer('seances', { v: 1, type: 'seances' })).seances[0]!), hasard: c.hasard, maintenant: c.maintenant,
    monter: () => ({ regles: c.regles, vue: () => ({ vue: VUE_ATTENTE, medias: {} }) }),
  });
  const vus: Parameters<(typeof SUITE_COMMUNE)[number]['commandes']>[0] = {};
  for (const etape of SUITE_COMMUNE) {
    try { vus[etape.nom] = (await jeu.commander(etape.commandes(vus), etape.attendus ? { attendus: etape.attendus } : {})).entrees[0]!.entree; } catch (e) { if (!etape.refus) throw e; }
  }
  const ici = await jeu.lireEtats();
  jeu.fermer();
  assert.ok(rangs[0]!.depot.aRemonter().length > 5);
  await acces.relire();
  assert.equal(await acces.retirer(acces.etat().seances[0]!.courante!), 'partie_existante', 'what was played never leaves before it is brought back');

  const [s] = acces.etat().seances;
  await acces.rapporter(s!, s!.courante!);
  const rapportee = await jusqua(acces, (e) => e.geste!.geste === 'rapporter' && e.geste!.fini && e.seances[0]!.courante!.etat === 'rendue');
  assert.deepEqual([rapportee.geste!.refus, rapportee.geste!.retour!.rangees_en, rapportee.geste!.retour!.non_pliees, rapportee.geste!.retour!.avertissements], [null, 'seance', 0, []]);
  const la = lireDocuments(m.db, m.seance.id);
  assert.deepEqual(Object.keys(la).sort(), Object.keys(ici).sort());
  for (const [espace, d] of Object.entries(ici)) assert.equal(empreinte(la[espace]!.etat), empreinte(d.etat), espace);
  assert.equal(bailDePlume(m.db, m.seance.id, rangs[0]!.bail.bail)!.statut, 'rendu');

  assert.equal(await acces.retirer(rapportee.seances[0]!.courante!), null);
  const fin = await jusqua(acces, (e) => e.site === 'lu' && e.seances[0]?.courante === null);
  assert.deepEqual([rangs.length, fin.seances[0]!.empechement], [0, null], 'the site has it, and it can go again');
  acces.fermer();
});
