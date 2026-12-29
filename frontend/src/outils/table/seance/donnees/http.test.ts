// The accesses over the server, on a simulated one: what is asked, what is made of each answer and of each failure, and how a
// change reaches the screens with a stream and without.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import * as paquet from '../../../../../../src/outils/table/seance/paquet';
import * as portes from '../../../../../../src/outils/table/seance/portes';
import { ROUTES_SEANCE, schemaEtatsLus, schemaJeuLu, schemaLotCommandes, schemaPreparation, schemaVersionsLues, schemaVueLue } from '../../../../../../src/outils/table/seance/portes';
import { SEANCE_EXEMPLE as S } from '../../../../../../src/outils/swn/seance/exemples/seance-exemple';
import { ErreurApi } from '../../../../api';
import { DELAI_MAJ_INITIAL, PERIODE_SONDAGE, type Minuteries, type SourceFlux } from '../../../battlemap/flux';
import { accesPreparationHttp, accesSeanceHttp, accesVueHttp, adressesSeance, erreurDuServeur, type Reseau, type VersionsLues } from './http';
import type { Changement } from './port';

const RACINE = '/api/univers/7/outils/table/seance';
const CLE = S.paquet.seance.cle;
const JEU = `${RACINE}/seances/${CLE}`;

/** A server that answers by « METHOD address », keeps what it was asked, and holds one stream. */
function serveur(reponses: Record<string, unknown | ((corps: unknown) => unknown)>) {
  const demandes: { methode: string; chemin: string; corps?: unknown }[] = [];
  const flux: { url: string; ecouteurs: Record<string, (e: { data?: string }) => void>; source: SourceFlux; ferme: boolean }[] = [];
  const minuteurs: { f: () => void; ms: number; repete: boolean; vivant: boolean }[] = [];
  const armer = (repete: boolean) => (f: () => void, ms: number) => { const m = { f, ms, repete, vivant: true }; minuteurs.push(m); return m; };
  const oublier = (m: unknown) => { (m as { vivant: boolean }).vivant = false; };
  const minuteries: Minuteries = { setTimeout: armer(false), clearTimeout: oublier, setInterval: armer(true), clearInterval: oublier };
  const reseau: Reseau = {
    async appeler<T>(methode: string, chemin: string, corps?: unknown): Promise<T> {
      demandes.push({ methode, chemin, ...(corps === undefined ? {} : { corps: JSON.parse(JSON.stringify(corps)) as unknown }) });
      const r = reponses[`${methode} ${chemin}`];
      if (r === undefined) throw new ErreurApi(404, 'Page introuvable.');
      const v = await (typeof r === 'function' ? (r as (c: unknown) => unknown)(corps) : r);
      return JSON.parse(JSON.stringify(v ?? {})) as T;
    },
    flux: {
      minuteries,
      fabrique: (url) => {
        const f = { url, ecouteurs: {} as Record<string, (e: { data?: string }) => void>, ferme: false, source: null as unknown as SourceFlux };
        f.source = { addEventListener: (type, g) => { f.ecouteurs[type] = g; }, close: () => { f.ferme = true; }, onerror: null };
        flux.push(f);
        return f.source;
      },
    },
  };
  return {
    reseau, demandes, flux,
    maj: () => flux.at(-1)!.ecouteurs.maj!({}),
    /** Runs the timers armed for this length that were not cleared. */
    passer(ms: number) { for (const m of [...minuteurs]) if (m.vivant && m.ms === ms) { if (!m.repete) m.vivant = false; m.f(); } },
  };
}
/** Lets the answers already given be read. */
const poser = async (): Promise<void> => { for (let i = 0; i < 20; i += 1) await Promise.resolve(); };
const code = async (p: Promise<unknown>): Promise<string> => { try { await p; } catch (e) { return (e as { code: string }).code; } return 'aucun'; };
const vie = { sorte: 'swn/pj:pv', forme: 1, donnees: { delta: -1 }, pour: 'pj.ilse-varn' };

test('chaque échec du serveur devient un code des accès, jamais un numéro', () => {
  const dit = (statut: number, c?: string, details?: Record<string, unknown>) => { const e = erreurDuServeur(new ErreurApi(statut, 'Le texte du serveur.', c, details)); return e.refus ? [e.code, e.refus] : [e.code]; };
  assert.deepEqual([dit(0), dit(401), dit(500), dit(503)], [['indisponible'], ['indisponible'], ['indisponible'], ['indisponible']]);
  assert.deepEqual([dit(404), dit(403)], [['introuvable'], ['introuvable']]);
  assert.deepEqual([dit(423, 'seance_emportee'), dit(409, 'seance_emportee')], [['seance_emportee'], ['seance_emportee']]);
  assert.deepEqual([dit(409, 'seance_perimee'), dit(409, 'elements_perimes'), dit(409)], [['seance_perimee'], ['seance_perimee'], ['seance_perimee']]);
  assert.deepEqual([dit(400), dit(413), dit(400, 'lot_invalide'), dit(400, 'donnees_invalides', { champ: '/delta' }), dit(400, 'curseur_inconnu')], [['invalide'], ['invalide'], ['invalide'], ['invalide'], ['invalide']]);
  assert.deepEqual(dit(400, 'coup_regle', { champ: 'coup' }), ['refuse', { code: 'coup_regle', raison: 'Le texte du serveur.', champ: 'coup' }]);
  assert.deepEqual(dit(409, 'page_perimee'), ['refuse', { code: 'page_perimee', raison: 'Le texte du serveur.' }]);
  assert.deepEqual([erreurDuServeur(new TypeError('x')).code, erreurDuServeur('x').code], ['indisponible', 'indisponible']);
});

test('la séance, la préparation, les états, le journal et la vue se lisent aux adresses de la séance', async () => {
  const seance = { ...S.paquet.seance, ouverte_le: '2027-03-06T19:00:00.000Z', close_le: null, bail: S.bail };
  const preparation = {
    seance, scenarios: S.paquet.scenarios, elements: S.paquet.elements, manques: S.paquet.manques,
    participants: S.paquet.participants.map((x, i) => ({ ...x, source: x.nom, portrait: i === 0 ? '/fichiers/7' : null, confie: i === 0 ? 12 : null })), fiches: { 'osric-tallow': { nom: 'Osric Tallow', portrait: '/fichiers/8' } }, fichiers: [{ cle: 'portrait-la-mante', nom: 'La Mante', adresse: '/fichiers/9' }], reserve: S.paquet.reserve,
    scenes: S.paquet.scenes.map((s) => ({ ...s, fiche: S.paquet.scenarios[0]!.fiche, sons: s.sons.map(({ media: _m, ...x }) => ({ ...x, nom: `Son ${x.cle}`, adresse: `/sons/${x.cle}` })), fichiers: s.fichiers.map(({ media: _m, ...x }) => ({ ...x, adresse: `/fichiers/${x.cle}` })) })),
  };
  assert.ok(schemaPreparation.safeParse(preparation).success);
  const { module, forme, version, etat, alerte } = S.paquet.etats.fil!;
  const fil = { module, forme, version, etat, alerte };
  const [a] = S.paquet.artefacts;
  const jeu = { role: 'mj', seance, scenarios: S.paquet.scenarios, modules: S.paquet.modules };
  assert.ok(schemaJeuLu.safeParse(jeu).success);
  assert.ok(schemaEtatsLus.safeParse({ etats: { fil } }).success);
  const s = serveur({
    [`GET ${JEU}/jeu`]: jeu,
    [`GET ${JEU}/preparation`]: preparation,
    [`GET ${RACINE}/artefacts`]: { artefacts: [{ cle: a!.cle, fichier: 'archive', forme: 1, manifeste: a!.manifeste, contenu: a!.contenu, version: 1 }] },
    [`GET ${JEU}/etats`]: { etats: { fil } },
    [`GET ${JEU}/etats?espaces=fil`]: { etats: { fil } },
    [`GET ${JEU}/etats?espaces=entite%3Apj.a,episode%3Ab`]: { etats: {} },
    [`GET ${JEU}/journal`]: { lignes: S.lignes.slice(0, 2), curseur: '2' },
    [`GET ${JEU}/journal?apres=2&sorte=table%2Ffil%3Anoter`]: { lignes: [], curseur: null },
    [`GET ${JEU}/vue`]: { vue: S.vues.fin },
  });
  const acces = accesSeanceHttp(7, CLE, s.reseau);
  assert.deepEqual(await acces.lireSeance(), { univers: 7, role: 'mj', entete: S.paquet.seance, bail: S.bail, scenarios: S.paquet.scenarios, modules: S.paquet.modules });
  const p = await acces.lirePreparation();
  const [scene] = S.paquet.scenes;
  assert.deepEqual(p.scenes[0]!.sons, scene!.sons.map((x) => ({ ...x, nom: `Son ${x.cle}`, media: `/sons/${x.cle}` })));
  assert.deepEqual(p.scenes[0]!.fichiers, scene!.fichiers.map((x) => ({ ...x, media: `/fichiers/${x.cle}` })));
  assert.deepEqual([p.reserve, p.artefacts, p.manques], [S.paquet.reserve, [{ cle: a!.cle, manifeste: a!.manifeste, contenu: a!.contenu }], S.paquet.manques]);
  assert.deepEqual(p.fichiers, [{ cle: 'portrait-la-mante', nom: 'La Mante', media: '/fichiers/9' }], 'le portrait de qui n’est pas encore entré');
  assert.ok(p.reserve.length > 0, 'la réserve de la préparation arrive aux écrans');
  assert.deepEqual([p.participants[0]!.confie, p.scenes[0]!.fiche], [12, S.paquet.scenarios[0]!.fiche], 'qui tient un participant, la fiche d’une scène');
  assert.deepEqual([p.participants[0]!.source, p.participants[0]!.portrait, p.fiches], [preparation.participants[0]!.source, '/fichiers/7', preparation.fiches], 'd’où il vient, son portrait, les fiches citées');
  assert.deepEqual(p.scenes.map((x) => x.section), S.paquet.scenes.map((x) => x.section));
  // A scene of the annex scenario: read under its own key, given to the screens under the name its elements carry.
  const annexe = serveur({ [`GET ${JEU}/preparation`]: { ...preparation, scenes: [{ ...preparation.scenes[0]!, fiche: S.paquet.scenarios[1]!.fiche, section: 'le-comptoir' }] }, [`GET ${RACINE}/artefacts`]: { artefacts: [] } });
  assert.equal((await accesSeanceHttp(7, CLE, annexe.reseau).lirePreparation()).scenes[0]!.section, 'dette.le-comptoir');
  assert.deepEqual(Object.keys(await acces.lireEtats()), ['fil']);
  assert.deepEqual(await acces.lireEtats(['entite:pj.a', 'episode:b']), {});
  assert.deepEqual(await acces.lireFil(), fil);
  assert.deepEqual(await acces.lireJournal(), { lignes: S.lignes.slice(0, 2), suite: 2 });
  assert.deepEqual(await acces.lireJournal({ apres: 2, sorte: 'table/fil:noter', scene: undefined }), { lignes: [], suite: null });
  assert.ok(schemaVueLue.safeParse(await acces.lireVue()).success);
  assert.equal(acces.adresseMedia('/sons/pluie'), '/sons/pluie');
  assert.equal(acces.adresseMediaVue('jlm3tvui0'), `${JEU}/vue/medias/jlm3tvui0`);
  assert.equal(acces.adresseArtefact('tableau', 'images/fond clair.png'), `${RACINE}/artefacts/tableau/fichiers/images/fond%20clair.png`);
  assert.equal(await code(accesSeanceHttp(7, 'inconnue', s.reseau).lireSeance()), 'introuvable');
});

test('chaque adresse que la page appelle est une route nommée par les contrats, et chaque forme nommée y existe', () => {
  const a = adressesSeance(7);
  const motif = (chemin: string) => new RegExp(`^${chemin.replace(/:[a-z]+/g, '[^/?]+').replace('/*', '/.+')}$`);
  const routes = ROUTES_SEANCE.map((r) => ({ ...r, motif: motif(r.chemin) }));
  const appelees: [string, string][] = [
    ['GET', a.seances()], ['GET', a.seances('apres')], ['GET', a.seance('soir')], ['PUT', a.seance('soir')], ['DELETE', a.seance('soir')],
    ['GET', a.jeu('soir')], ['GET', a.etats('soir')], ['GET', a.etats('soir', ['fil', 'entite:pj.a'])], ['GET', a.versions('soir')],
    ['GET', a.flux('soir')], ['GET', a.flux('soir', true)], ['GET', a.preparation('soir')], ['GET', a.reserve('soir')], ['GET', a.manques('soir')],
    ['GET', a.journal('soir')], ['POST', a.commandes('soir')], ['PUT', a.direct('soir')],
    ['PUT', a.composition('soir', 'scenarios')], ['PUT', a.composition('soir', 'scenes')], ['PUT', a.composition('soir', 'participants')],
    ['PUT', a.confie('soir', 'heros.ilse-varn')], ['GET', a.vue('soir')], ['GET', a.vue('soir', true)], ['GET', a.mediaVue('soir', 'jlm3tvui0')],
    ['GET', a.artefactVue('soir', 'tableau', 'images/fond.png')],
    ['GET', a.elements({ seance: 'soir' })], ['PUT', a.elements({ scenario: 'la-balise' })], ['DELETE', a.element({ seance: 'soir' }, 'alarme')],
    ['DELETE', a.element({ scenario: 'la-balise' }, 'alarme')], ['GET', a.artefacts], ['PUT', a.artefact('tableau')], ['DELETE', a.artefact('tableau')],
    ['GET', a.fichierArtefact('tableau', 'images/fond.png')],
  ];
  // Every function of `adressesSeance` is called above: an address added tomorrow must be named too.
  assert.deepEqual(Object.keys(a).sort(), [
    'artefact', 'artefactVue', 'artefacts', 'commandes', 'composition', 'confie', 'direct', 'element', 'elements', 'etats', 'fichierArtefact', 'flux', 'jeu', 'journal',
    'manques', 'mediaVue', 'preparation', 'reserve', 'seance', 'seances', 'versions', 'vue',
  ]);
  for (const [methode, adresse] of appelees) {
    const chemin = adresse.slice('/api/univers/7/outils/table/seance'.length).split('?')[0]!;
    assert.ok(routes.some((r) => r.methode === methode && r.motif.test(chemin)), `${methode} ${chemin}`);
  }
  // A route names its body and its answer by the name of a schema `portes.ts` exports, or `paquet.ts` for what a device takes away.
  for (const r of ROUTES_SEANCE) for (const nom of [('corps' in r ? r.corps : undefined), ('reponse' in r ? r.reponse : undefined)]) {
    if (nom !== undefined) assert.equal(typeof ({ ...paquet, ...portes } as Record<string, unknown>)[nom], 'object', `${r.methode} ${r.chemin}: ${nom}`);
  }
  assert.equal(new Set(ROUTES_SEANCE.map((r) => `${r.methode} ${r.chemin}`)).size, ROUTES_SEANCE.length);
  assert.ok(schemaVersionsLues.safeParse({ versions: { fil: 4, 'entite:pj.a': 0 }, seance: 2, bail: null, preparation: 'p1' } satisfies VersionsLues).success);
});

test('un geste part avec son jeton et ses versions ; une réponse perdue repart avec le même jeton', async () => {
  const reponse = { entrees: [], versions: { 'entite:pj.ilse-varn': 3 } };
  let pannes = 1;
  const s = serveur({ [`POST ${JEU}/commandes`]: () => { if (pannes > 0) { pannes -= 1; throw new ErreurApi(0, 'Connexion perdue.'); } return reponse; } });
  const acces = accesSeanceHttp(7, CLE, s.reseau);
  const signaux: Changement[] = [];
  acces.suivre((c) => signaux.push(c));
  assert.deepEqual(await acces.commander([vie], { attendus: { 'entite:pj.ilse-varn': 2 } }), reponse);
  const lots = () => s.demandes.map((d) => d.corps as { geste: string });
  assert.equal(lots().length, 2);
  assert.deepEqual(lots()[0], lots()[1]);
  const lu = schemaLotCommandes.parse(lots()[0]);
  assert.deepEqual([lu.attendus, lu.commandes], [{ 'entite:pj.ilse-varn': 2 }, [vie]]);
  assert.deepEqual(signaux, [{ versions: { 'entite:pj.ilse-varn': 3 }, seance: false, preparation: false }]);
  await acces.commander([vie]);
  assert.notEqual(lots()[2]!.geste, lots()[0]!.geste, 'another gesture, another token');

  // Nothing comes back at all: the GM tries again by hand, and the server recognises the gesture.
  pannes = 2;
  assert.equal(await code(acces.commander([vie])), 'indisponible');
  await acces.commander([vie]);
  const jetons = lots().slice(3).map((l) => l.geste);
  assert.equal(jetons.length, 3);
  assert.equal(new Set(jetons).size, 1);
});

test('un refus du serveur n’est pas renvoyé et ne signale rien', async () => {
  const s = serveur({ [`POST ${JEU}/commandes`]: () => { throw new ErreurApi(423, 'La séance est emportée.', 'seance_emportee'); } });
  const acces = accesSeanceHttp(7, CLE, s.reseau);
  const signaux: Changement[] = [];
  acces.suivre((c) => signaux.push(c));
  assert.equal(await code(acces.commander([vie])), 'seance_emportee');
  assert.deepEqual([s.demandes.length, signaux.length], [1, 0]);
});

test('le flux signale ce qui a changé et rien d’autre : versions, en-tête ou bail, préparation', async () => {
  let v: VersionsLues = { versions: { fil: 4 }, seance: 2, bail: null, preparation: 'p1' };
  const s = serveur({ [`GET ${JEU}/versions`]: () => v, [`POST ${JEU}/commandes`]: { entrees: [], versions: { fil: 6 } } });
  const acces = accesSeanceHttp(7, CLE, s.reseau);
  assert.equal(s.flux.length, 0, 'no stream before someone follows');
  const signaux: Changement[] = [];
  const arreter = acces.suivre((c) => signaux.push(c));
  assert.deepEqual([s.flux.length, s.flux[0]!.url, acces.etat()], [1, `${JEU}/flux`, { mode: 'serveur', connexion: 'connexion' }]);
  s.maj();
  await poser();
  assert.deepEqual(signaux.splice(0), [{ versions: { fil: 4 }, seance: true, preparation: true }], 'the first signal tells everything');
  const direct = acces.etat();
  assert.deepEqual(direct, { mode: 'serveur', connexion: 'direct' });
  s.maj();
  await poser();
  assert.deepEqual(signaux, []);
  assert.equal(acces.etat(), direct);

  v = { versions: { fil: 5, 'episode:quai': 1 }, seance: 2, bail: null, preparation: 'p1' };
  s.maj();
  await poser();
  v = { ...v, bail: 'b3' };
  s.maj();
  await poser();
  v = { ...v, preparation: 'p2' };
  s.maj();
  await poser();
  assert.deepEqual(signaux.splice(0), [
    { versions: { fil: 5, 'episode:quai': 1 }, seance: false, preparation: false }, { versions: {}, seance: true, preparation: false }, { versions: {}, seance: false, preparation: true },
  ]);

  // Its own gesture is told once, and an answer that left before it does not take the version back.
  await acces.commander([vie]);
  s.maj();
  await poser();
  assert.deepEqual(signaux.splice(0), [{ versions: { fil: 6 }, seance: false, preparation: false }]);
  arreter();
  acces.fermer();
  assert.equal(s.flux[0]!.ferme, true);
});

test('sans flux, l’accès sonde ; le serveur muet, la connexion est perdue, puis revient', async () => {
  let muet = false;
  let fil = 1;
  const s = serveur({ [`GET ${JEU}/versions`]: () => { if (muet) throw new ErreurApi(0, 'Connexion perdue.'); return { versions: { fil }, seance: 1, bail: null, preparation: '' }; } });
  const acces = accesSeanceHttp(7, CLE, s.reseau);
  const signaux: Changement[] = [];
  const etats: string[] = [];
  acces.suivre((c) => signaux.push(c));
  acces.abonnerEtat(() => { const e = acces.etat(); etats.push(e.mode === 'serveur' ? e.connexion : e.mode); });
  s.passer(DELAI_MAJ_INITIAL);
  await poser();
  assert.equal(signaux.length, 1);
  fil = 2;
  s.passer(PERIODE_SONDAGE);
  await poser();
  assert.deepEqual(signaux[1], { versions: { fil: 2 }, seance: false, preparation: false });
  muet = true;
  s.passer(PERIODE_SONDAGE);
  await poser();
  muet = false;
  s.passer(PERIODE_SONDAGE);
  await poser();
  assert.deepEqual(etats, ['sondage', 'perdue', 'sondage']);
  assert.equal(signaux.length, 2);
});

test('l’écran des joueurs lit la vue d’un joueur, et n’est prévenu que si elle a changé', async () => {
  let vue = S.vues.attente!;
  const s = serveur({ [`GET ${JEU}/vue?role=affichage`]: () => ({ vue }) });
  const acces = accesVueHttp(7, CLE, s.reseau);
  let signaux = 0;
  acces.suivre(() => { signaux += 1; });
  assert.equal(s.flux[0]!.url, `${JEU}/flux?role=affichage`);
  for (const v of [S.vues.attente!, S.vues.attente!, S.vues.quai!, S.vues.quai!]) { vue = v; s.maj(); await poser(); }
  assert.equal(signaux, 2);
  assert.deepEqual((await acces.lireVue()).vue, S.vues.quai);
  assert.equal(acces.adresseMedia('jlm3tvui0'), `${JEU}/vue/medias/jlm3tvui0`);
  assert.equal(acces.adresseArtefact('tableau', 'index.html'), `${JEU}/vue/artefacts/tableau/index.html`);
  assert.ok(s.demandes.every((d) => d.chemin.endsWith('/vue?role=affichage')), 'nothing else is ever asked');
});

test('chaque geste de la préparation a sa route, et son corps passe tel quel', async () => {
  const s = serveur({});
  const p = accesPreparationHttp(7, s.reseau);
  const element = { cle: 'ronde', genre: 'suivi', forme: 1, donnees: {} };
  const gestes: [Promise<unknown>, string, unknown?][] = [
    [p.listerSeances(), 'GET /seances'], [p.listerSeances('a b'), 'GET /seances?curseur=a%20b'], [p.lireSeance(CLE), `GET /seances/${CLE}`],
    [p.poserSeance(CLE, { titre: 'La balise' }), `PUT /seances/${CLE}`, { titre: 'La balise' }], [p.supprimerSeance(CLE), `DELETE /seances/${CLE}`],
    [p.poserScenarios(CLE, { version_lue: 1, scenarios: [] }), `PUT /seances/${CLE}/scenarios`, { version_lue: 1, scenarios: [] }],
    [p.poserScenes(CLE, { version_lue: 1, scenes: [] }), `PUT /seances/${CLE}/scenes`, { version_lue: 1, scenes: [] }],
    [p.poserParticipants(CLE, { version_lue: 1, participants: [] }), `PUT /seances/${CLE}/participants`, { version_lue: 1, participants: [] }],
    [p.confier(CLE, 'pnj.rhea-maddox', null), `PUT /seances/${CLE}/participants/pnj.rhea-maddox/confie`, { compteId: null }],
    [p.lireManques(CLE), `GET /seances/${CLE}/manques`], [p.lireElements({ scenario: 'le quai' }), 'GET /scenarios/le%20quai/elements'],
    [p.poserElements({ seance: CLE }, [element], 'e'.repeat(32)), `PUT /seances/${CLE}/elements`, { elements: [element], empreinte: 'e'.repeat(32) }],
    [p.poserElements({ seance: CLE }, [element]), `PUT /seances/${CLE}/elements`, { elements: [element] }],
    [p.retirerElement({ scenario: 'quai' }, 'ronde'), 'DELETE /scenarios/quai/elements/ronde'], [p.listerArtefacts(), 'GET /artefacts'],
    [p.poserArtefact('tableau', 'archive', 2), 'PUT /artefacts/tableau', { fichier: 'archive', version_lue: 2 }], [p.retirerArtefact('tableau'), 'DELETE /artefacts/tableau'],
  ];
  assert.deepEqual(await Promise.all(gestes.map(([promesse]) => code(promesse))), gestes.map(() => 'introuvable'));
  assert.deepEqual(s.demandes.map((d) => [`${d.methode} ${d.chemin.slice(RACINE.length)}`, d.corps]), gestes.map(([, chemin, corps]) => [chemin, corps]));
});
