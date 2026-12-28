// The accesses over the server (session model § 7.8, § 8.3, § 11.5): the GM's, the players' screen's, the preparation's. The
// server plays; this file only carries. A change is known from ONE light reading, `…/versions`, asked at each signal of the
// stream and at each turn of the fallback, so that a page follows the same way with or without a stream.
//
// The addresses the contracts do not name yet (`portes.ts`) are gathered in `adressesSeance`.
import type { z } from 'zod';

import type { CommandeEnvoyee, Hasard } from '../../../../../../src/outils/table/seance/contrat';
import type { ScenarioSeance, VersionModule } from '../../../../../../src/outils/table/seance/paquet';
import type {
  LotReponse, Preparation, RapportElements, SeanceLue, VueLue, schemaArtefactsLus, schemaElementsLus, schemaJournalLu, schemaManquesLus, schemaSeancesLues,
} from '../../../../../../src/outils/table/seance/portes';
import type { EtatFil } from '../../../../../../src/outils/table/seance/types-fil';
import { appeler } from '../../../../api';
import { ouvrirDirect, type Direct, type OptionsDirect } from '../../../battlemap/flux';
import { hasardDuNavigateur, jetonDeGeste } from './hasard';
import {
  ErreurAcces, estErreurAcces, type AccesPreparation, type AccesSeance, type AccesVue, type ArtefactJoue, type Changement, type ConnexionServeur, type EtatAcces, type EtatLu,
  type PorteurElements, type PreparationJouee,
} from './port';
import { erreurDuRefus } from './refus';

const seg = encodeURIComponent;

/** Every address of the session, from its universe. Those marked « named here » are not in `portes.ts`. */
export const adressesSeance = (univers: number) => {
  const racine = `/api/univers/${univers}/outils/table/seance`;
  const seance = (cle: string): string => `${racine}/seances/${seg(cle)}`;
  const porteur = (p: PorteurElements): string => ('scenario' in p ? `${racine}/scenarios/${seg(p.scenario)}` : seance(p.seance));
  return {
    seances: (curseur?: string) => `${racine}/seances${curseur === undefined ? '' : `?curseur=${seg(curseur)}`}`,
    seance,
    /** Named here. `{ role, seance, scenarios, modules }`: what the game screen opens with (`SeanceJouee`). */
    jeu: (cle: string) => `${seance(cle)}/jeu`,
    /** Named here. `{ etats: { "<space>": EtatLu } }`; `espaces`, separated by commas, asks only for those. */
    etats: (cle: string, espaces?: readonly string[]) => `${seance(cle)}/etats${espaces === undefined ? '' : `?espaces=${espaces.map(seg).join(',')}`}`,
    /** Named here. `VersionsLues`: what says that something changed. */
    versions: (cle: string) => `${seance(cle)}/versions`,
    /** Named here. The stream: `maj` on opening and at each change, `battement` every 20 s. `affichage` forces the view of a player. */
    flux: (cle: string, affichage = false) => `${seance(cle)}/flux${affichage ? '?role=affichage' : ''}`,
    preparation: (cle: string) => `${seance(cle)}/preparation`,
    manques: (cle: string) => `${seance(cle)}/manques`,
    journal: (cle: string) => `${seance(cle)}/journal`,
    commandes: (cle: string) => `${seance(cle)}/commandes`,
    composition: (cle: string, quoi: 'scenarios' | 'scenes' | 'participants') => `${seance(cle)}/${quoi}`,
    confie: (cle: string, participant: string) => `${seance(cle)}/participants/${seg(participant)}/confie`,
    vue: (cle: string) => `${seance(cle)}/vue`,
    mediaVue: (cle: string, jeton: string) => `${seance(cle)}/vue/medias/${seg(jeton)}`,
    /** Named here. One file of the display the view shows. */
    artefactVue: (cle: string, artefact: string, chemin: string) => `${seance(cle)}/vue/artefacts/${seg(artefact)}/${chemin.split('/').map(seg).join('/')}`,
    elements: (p: PorteurElements) => `${porteur(p)}/elements`,
    element: (p: PorteurElements, cle: string) => `${porteur(p)}/elements/${seg(cle)}`,
    artefacts: `${racine}/artefacts`,
    artefact: (cle: string) => `${racine}/artefacts/${seg(cle)}`,
    /** Named here. One file of the archive of a display, for the GM. */
    fichierArtefact: (cle: string, chemin: string) => `${racine}/artefacts/${seg(cle)}/fichiers/${chemin.split('/').map(seg).join('/')}`,
  };
};

/**
 * What `GET …/versions` answers: the version of every state document (one whose creation was undone included), the version of
 * the header and who holds the lease, and any text that changes with the preparation (a print, a counter).
 */
export interface VersionsLues { versions: Record<string, number>; seance: number; bail: string | null; preparation: string }
/** What `GET …/jeu` answers. */
export interface JeuLu { role: 'mj' | 'joueur'; seance: SeanceLue; scenarios: ScenarioSeance[]; modules: VersionModule[] }

/** What a test replaces: the client of the API, the stream, the chance of the tokens. */
export interface Reseau {
  appeler?<T>(methode: string, chemin: string, corps?: unknown): Promise<T>;
  flux?: Pick<OptionsDirect, 'fabrique' | 'minuteries'>;
  hasard?: Hasard;
}

// ───────────────────────────────────────────────────────────── failures

/** What the server says with a code of its own that is a fault of the page, or nothing a GM can act on. */
const DEMANDES_FAUSSES: readonly string[] = ['demande_invalide', 'curseur_inconnu'];
const PERIMEES: readonly string[] = ['seance_perimee', 'elements_perimes', 'empreinte_perimee'];

/** A failure of the server, in the words of the accesses. It reads the shape of `ErreurApi`, not its class. */
export function erreurDuServeur(e: unknown): ErreurAcces {
  if (estErreurAcces(e)) return e;
  const { statut, code, message, details } = (typeof e === 'object' && e !== null ? e : {}) as { statut?: unknown; code?: unknown; message?: unknown; details?: { champ?: unknown } };
  const texte = typeof message === 'string' ? message : String(e);
  if (typeof statut !== 'number' || statut <= 0 || statut === 401 || statut >= 500) return new ErreurAcces('indisponible', texte);
  if (statut === 423 || code === 'seance_emportee') return new ErreurAcces('seance_emportee', texte);
  if (statut === 403 || statut === 404) return new ErreurAcces('introuvable', texte);
  if (typeof code !== 'string') return new ErreurAcces(statut === 409 || statut === 412 ? 'seance_perimee' : 'invalide', texte);
  if (PERIMEES.includes(code)) return new ErreurAcces('seance_perimee', texte);
  if (DEMANDES_FAUSSES.includes(code)) return new ErreurAcces('invalide', `${code}: ${texte}`);
  return erreurDuRefus({ code, raison: texte, ...(typeof details?.champ === 'string' ? { champ: details.champ } : {}) });
}

function client(reseau: Reseau) {
  const demander = reseau.appeler ?? appeler;
  return async <T>(methode: string, chemin: string, corps?: unknown): Promise<T> => {
    try { return await demander<T>(methode, chemin, corps); } catch (e) { throw erreurDuServeur(e); }
  };
}

// ───────────────────────────────────────────────────────────── following

/** The state of the link, and the stream itself: opened when someone first follows, closed with the access. */
function suivi(url: string, recharger: () => Promise<void>, reseau: Reseau) {
  let etat: EtatAcces = { mode: 'serveur', connexion: 'connexion' };
  let direct: Direct | null = null;
  let ferme = false;
  const abonnes = new Set<() => void>();
  const changer = (connexion: ConnexionServeur): void => {
    if (ferme) return;
    etat = { mode: 'serveur', connexion };
    for (const f of [...abonnes]) f();
  };
  return {
    ouvrir(): void { if (!ferme) direct ??= ouvrirDirect({ url, recharger, surEtat: changer, ...reseau.flux }); },
    etat: () => etat,
    abonner(f: () => void): () => void { const abonne = () => f(); abonnes.add(abonne); return () => void abonnes.delete(abonne); },
    ferme: () => ferme,
    fermer(): void { ferme = true; abonnes.clear(); direct?.fermer(); direct = null; },
  };
}

const preparationJouee = (p: Preparation, artefacts: ArtefactJoue[]): PreparationJouee => ({
  scenes: p.scenes.map((s) => ({
    ...s, sons: s.sons.map(({ adresse, ...x }) => ({ ...x, media: adresse })), fichiers: s.fichiers.map(({ adresse, ...x }) => ({ ...x, media: adresse })),
  })),
  // The server amorces the one who walks in by itself: nobody waits in a reserve online.
  elements: p.elements, participants: p.participants, reserve: [], artefacts, manques: p.manques,
});

// ───────────────────────────────────────────────────────────── the GM, in play

export function accesSeanceHttp(univers: number, cle: string, reseau: Reseau = {}): AccesSeance {
  const a = adressesSeance(univers);
  const api = client(reseau);
  const hasard = reseau.hasard ?? hasardDuNavigateur();
  const suiveurs = new Set<(c: Changement) => void>();
  /** What the screens were last told of; `null` before the first reading, which tells them everything. */
  let connues: VersionsLues | null = null;
  /**
   * A gesture whose answer never came: sent again as it is, it keeps its token and is played once. Forgotten as soon as the
   * session is seen to have moved: the same gesture asked again is then another gesture.
   */
  let enSuspens: { texte: string; geste: string } | null = null;

  const annoncer = (c: Changement): void => { if (!lien.ferme()) for (const f of [...suiveurs]) f(c); };
  async function comparer(): Promise<void> {
    const v = await api<VersionsLues>('GET', a.versions(cle));
    const avant = connues;
    connues = v;
    // An answer that left before a gesture of this page may come after it: a version never goes back.
    if (avant) for (const [espace, n] of Object.entries(avant.versions)) v.versions[espace] = Math.max(n, v.versions[espace] ?? 0);
    const versions = Object.fromEntries(Object.entries(v.versions).filter(([espace, n]) => avant?.versions[espace] !== n));
    const c = { versions, seance: avant?.seance !== v.seance || avant.bail !== v.bail, preparation: avant?.preparation !== v.preparation };
    if (Object.keys(versions).length > 0) enSuspens = null;
    if (Object.keys(versions).length > 0 || c.seance || c.preparation) annoncer(c);
  }
  const lien = suivi(a.flux(cle), comparer, reseau);

  async function commander(commandes: readonly CommandeEnvoyee[], attendus?: Readonly<Record<string, number>>): Promise<LotReponse> {
    const lot = { ...(attendus === undefined ? {} : { attendus }), commandes };
    const texte = JSON.stringify(lot);
    const geste = enSuspens?.texte === texte ? enSuspens.geste : jetonDeGeste(hasard);
    enSuspens = null;
    const envoyer = () => api<LotReponse>('POST', a.commandes(cle), { geste, ...lot });
    try {
      return await envoyer().catch((e: unknown) => { if (estErreurAcces(e, 'indisponible')) return envoyer(); throw e; });
    } catch (e) {
      if (estErreurAcces(e, 'indisponible')) enSuspens = { texte, geste };
      throw e;
    }
  }

  return {
    async lireSeance() {
      const { role, seance, scenarios, modules } = await api<JeuLu>('GET', a.jeu(cle));
      const { ouverte_le: _ouverte, close_le: _close, bail, ...entete } = seance;
      return { univers, role, entete, bail, scenarios, modules };
    },
    async lirePreparation() {
      const [p, { artefacts }] = await Promise.all([api<Preparation>('GET', a.preparation(cle)), api<z.infer<typeof schemaArtefactsLus>>('GET', a.artefacts)]);
      return preparationJouee(p, artefacts.map((x) => ({ cle: x.cle, manifeste: x.manifeste, contenu: x.contenu })));
    },
    lireEtats: async (espaces) => (await api<{ etats: Record<string, EtatLu> }>('GET', a.etats(cle, espaces))).etats,
    async lireFil() {
      const { fil } = (await api<{ etats: Record<string, EtatLu> }>('GET', a.etats(cle, ['fil']))).etats;
      if (!fil) throw new ErreurAcces('introuvable', 'The session was never opened.');
      return fil as EtatLu<EtatFil>;
    },
    async lireJournal(d = {}) {
      const q = new URLSearchParams(Object.entries(d).filter(([, v]) => v !== undefined).map(([k, v]) => [k, String(v)])).toString();
      const { lignes, curseur } = await api<z.infer<typeof schemaJournalLu>>('GET', `${a.journal(cle)}${q === '' ? '' : `?${q}`}`);
      return { lignes, suite: curseur === null ? null : Number(curseur) };
    },
    lireVue: () => api<VueLue>('GET', a.vue(cle)),
    async commander(commandes, options) {
      const r = await commander(commandes, options?.attendus);
      // The screens hear of their own gesture at once; the signal of the server then finds nothing new in it. The status, which a
      // gesture may change, is in the header: the next reading of the versions says it.
      if (connues) connues = { ...connues, versions: { ...connues.versions, ...r.versions } };
      annoncer({ versions: r.versions, seance: false, preparation: false });
      return r;
    },
    suivre(f) {
      const suiveur = (c: Changement) => f(c);
      suiveurs.add(suiveur);
      lien.ouvrir();
      return () => void suiveurs.delete(suiveur);
    },
    adresseMedia: (ref) => ref,
    adresseMediaVue: (jeton) => a.mediaVue(cle, jeton),
    adresseArtefact: (artefact, chemin) => a.fichierArtefact(artefact, chemin),
    etat: lien.etat,
    abonnerEtat: lien.abonner,
    fermer() { suiveurs.clear(); lien.fermer(); },
  };
}

// ───────────────────────────────────────────────────────────── the players' screen

export function accesVueHttp(univers: number, cle: string, reseau: Reseau = {}): AccesVue {
  const a = adressesSeance(univers);
  const api = client(reseau);
  const abonnes = new Set<() => void>();
  let derniere: string | null = null;
  const lire = (): Promise<VueLue> => api<VueLue>('GET', `${a.vue(cle)}?role=affichage`);
  const lien = suivi(a.flux(cle, true), async () => {
    // The fallback reads again and again: the screen is told only when what it shows is another view.
    const texte = JSON.stringify(await lire());
    if (texte === derniere) return;
    derniere = texte;
    if (!lien.ferme()) for (const f of [...abonnes]) f();
  }, reseau);
  return {
    lireVue: lire,
    suivre(f) { const abonne = () => f(); abonnes.add(abonne); lien.ouvrir(); return () => void abonnes.delete(abonne); },
    adresseMedia: (jeton) => a.mediaVue(cle, jeton),
    adresseArtefact: (artefact, chemin) => a.artefactVue(cle, artefact, chemin),
    etat: lien.etat,
    abonnerEtat: lien.abonner,
    fermer() { abonnes.clear(); lien.fermer(); },
  };
}

// ───────────────────────────────────────────────────────────── the preparation

export function accesPreparationHttp(univers: number, reseau: Reseau = {}): AccesPreparation {
  const a = adressesSeance(univers);
  const api = client(reseau);
  return {
    listerSeances: (curseur) => api<z.infer<typeof schemaSeancesLues>>('GET', a.seances(curseur)),
    lireSeance: (cle) => api('GET', a.seance(cle)),
    poserSeance: (cle, entete) => api('PUT', a.seance(cle), entete),
    supprimerSeance: async (cle) => { await api('DELETE', a.seance(cle)); },
    poserScenarios: (cle, scenarios) => api('PUT', a.composition(cle, 'scenarios'), scenarios),
    poserScenes: (cle, scenes) => api('PUT', a.composition(cle, 'scenes'), scenes),
    poserParticipants: (cle, participants) => api('PUT', a.composition(cle, 'participants'), participants),
    confier: async (cle, participant, compteId) => { await api('PUT', a.confie(cle, participant), { compteId }); },
    async lirePreparation(cle) {
      const [p, { artefacts }] = await Promise.all([api<Preparation>('GET', a.preparation(cle)), api<z.infer<typeof schemaArtefactsLus>>('GET', a.artefacts)]);
      return { seance: p.seance, scenarios: p.scenarios, preparation: preparationJouee(p, artefacts.map((x) => ({ cle: x.cle, manifeste: x.manifeste, contenu: x.contenu }))) };
    },
    lireManques: async (cle) => (await api<z.infer<typeof schemaManquesLus>>('GET', a.manques(cle))).manques,
    lireElements: (porteur) => api<z.infer<typeof schemaElementsLus>>('GET', a.elements(porteur)),
    poserElements: (porteur, elements, empreinte) => api<RapportElements>('PUT', a.elements(porteur), { elements, ...(empreinte === undefined ? {} : { empreinte }) }),
    retirerElement: async (porteur, element) => { await api('DELETE', a.element(porteur, element)); },
    listerArtefacts: async () => (await api<z.infer<typeof schemaArtefactsLus>>('GET', a.artefacts)).artefacts,
    poserArtefact: (cle, fichier, versionLue) => api('PUT', a.artefact(cle), { fichier, ...(versionLue === undefined ? {} : { version_lue: versionLue }) }),
    retirerArtefact: async (cle) => { await api('DELETE', a.artefact(cle)); },
    adresseMedia: (ref) => ref,
  };
}
