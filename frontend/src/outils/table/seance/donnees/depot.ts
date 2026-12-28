// Where the page that plays by itself files what it plays (session model § 11.3): the interface of the store, and how its
// texts are read back. Two stores answer it: `depot-memoire.ts` (the screens without a server, the tests) and
// `depot-pont.ts` (the local base of the app, behind the bridge). The engine (`moteur.ts`) knows only this file.
//
// A store holds NO rule: an entry, its public part and a state document are TEXTS, filed and given back as they came. It
// refuses with an `Error` whose `message` is a code of `REFUS_PONT` (`contrat.ts`), the only vocabulary of the two stores.
import type { z } from 'zod';

import { lireJournal } from '../../../../../../src/outils/table/seance/appliquer';
import type { Ligne } from '../../../../../../src/outils/table/seance/compter';
import type { Etats } from '../../../../../../src/outils/table/seance/frontiere';
import { schemaEtatPaquet, schemaPaquet, type Bail, type EtatPaquet, type Paquet } from '../../../../../../src/outils/table/seance/paquet';
import type { VueTable } from '../../../../../../src/outils/table/seance/types-fil';
import { clePartie, type LigneLocale, type MessageDe, type PartieLocale, type schemaCreerPartie } from './contrat';
import type { AccesVue, EtatAcces } from './port';

/** Everything the store holds of one party. */
export interface ContenuDepot {
  univers: number;
  /** The package, already read. It never changes while the session is taken away. */
  paquet: Paquet;
  /** The lease as the server gave it; where it stands on this device is `partie.statut_bail`. */
  bail: Bail;
  partie: PartieLocale;
  /** Every state document, by space, as text. */
  etats: Readonly<Record<string, string>>;
  /** The whole journal, by increasing rank. */
  journal: readonly LigneLocale[];
}

/** One gesture to file: the fields of the message `ecrire`, without its envelope and its party. */
export type GesteARanger = Omit<MessageDe<'ecrire'>, 'v' | 'type' | 'partie'>;
/** What the second screen is given: the fields of the message `joueurs`, without its envelope. */
export type VueAMontrer = Omit<MessageDe<'joueurs'>, 'v' | 'type'>;

/** The store of ONE party. */
export interface Depot {
  /** Everything, as it is filed right now. */
  lire(): Promise<ContenuDepot>;
  /** The row of the party alone: where the lease stands, what is left to upload. */
  lirePartie(): Promise<PartieLocale>;
  /**
   * Files ONE gesture: its entries and the states it touched, together or not at all; answers once it is safe. `version` is
   * the version of the party the writer read. Refusals: `perimee`, `partie_verrouillee`, `partie_inconnue`, `echec`. Sent
   * twice as it is, a gesture is answered twice and filed once.
   */
  ecrire(geste: GesteARanger): Promise<{ version: number }>;
  /** Shows a view to the players. A store without a second screen keeps it. */
  montrer(vue: VueAMontrer): Promise<void>;
  /** `surChangement` is called when the party may have moved without the engine (an upload, a lease): read it again. */
  suivre(surChangement: () => void): () => void;
  /** The address of a medium, by the print of its bytes. */
  adresseMedia(sha256: string): string;
  /** The address of one file of an archive, by the print of the archive. */
  adresseArtefact(sha256: string, chemin: string): string;
  fermer(): void;
}

/** The refusal of a store. */
export const refusDepot = (code: 'perimee' | 'partie_verrouillee' | 'partie_inconnue' | 'echec'): Error => new Error(code);

// ───────────────────────────────────────────────────────────── from the package to the store, and back

/** An unreadable entry of a package has no name the page can read: its row is filed under this pen, which no lease ever has. */
const PLUME_ILLISIBLE = 'illisible';
const idDe = (l: Paquet['journal']['entrees'][number]): string => {
  const id = (l.entree as { id?: unknown } | null)?.id;
  return l.sorte === undefined && typeof id === 'string' ? id : `${PLUME_ILLISIBLE}.${l.rang}`;
};

/** What a party starts from: the message `creer_partie`, cut out of the package, without its envelope. */
export function partieDuPaquet(univers: number, paquet: Paquet, bail: Bail): Omit<z.infer<typeof schemaCreerPartie>, 'v' | 'type'> {
  return {
    partie: clePartie(univers, paquet.seance.cle, bail.bail), univers, seance: paquet.seance.cle, empreinte: paquet.empreinte, plume: bail.bail, rang_depart: bail.depuis_rang, dernier_n: bail.dernier_n,
    etats: Object.fromEntries(Object.entries(paquet.etats).map(([espace, doc]) => [espace, JSON.stringify(doc)])),
    journal: paquet.journal.entrees.map((l) => ({ rang: l.rang, id: idDe(l), entree: JSON.stringify(l.entree), public: l.public === null ? null : JSON.stringify(l.public) })),
  };
}

/** The package a store holds, read from its text. It throws when it is not one this page can play. */
export const lirePaquet = (texte: string): Paquet => schemaPaquet.parse(JSON.parse(texte));

/** The state documents, read from their texts. It throws on one that is not a document. */
export const lireEtatsEnTexte = (textes: Readonly<Record<string, string>>): Etats =>
  Object.fromEntries(Object.entries(textes).map(([espace, texte]): [string, EtatPaquet] => [espace, schemaEtatPaquet.parse(JSON.parse(texte))]));

const enJson = (texte: string): unknown => { try { return JSON.parse(texte); } catch { return texte; } };

/**
 * The journal in memory. A row of the store says neither that its entry was never folded nor that it is of the reserved
 * kind: the package does, and a row that came with it is read with what the package says of its rank.
 */
export function relireJournal(contenu: Pick<ContenuDepot, 'paquet' | 'journal'>): readonly Ligne[] {
  const duPaquet = new Map(contenu.paquet.journal.entrees.map((l) => [l.rang, l]));
  return lireJournal(contenu.journal.map((l) => {
    const p = l.origine === 'paquet' ? duPaquet.get(l.rang) : undefined;
    return {
      rang: l.rang, entree: enJson(l.entree), public: l.public === null ? null : enJson(l.public),
      ...(p?.pliee === undefined ? {} : { pliee: p.pliee }), ...(p?.sorte === undefined ? {} : { sorte: p.sorte }),
    };
  }));
}

// ───────────────────────────────────────────────────────────── the players' screen that is handed its view

/** The view before anything was shown: the waiting screen. */
export const VUE_ATTENTE: VueTable = { v: 1, vue: { genre: 'rien' }, calques: {}, annuaire: {}, efface: [], calme: false };

/**
 * The access of a players' screen that reads nothing: each view is handed to it. In the app by the event `vue`; beside a
 * store in memory by the engine itself.
 */
export function accesVueRecue(adresses: { media(jeton: string): string; artefact(cle: string, chemin: string): string }): { acces: AccesVue; recevoir(vue: VueTable): void } {
  const etat: EtatAcces = { mode: 'local', aRemonter: 0, bail: 'actif' };
  const abonnes = new Set<() => void>();
  let derniere = VUE_ATTENTE;
  return {
    recevoir(vue) { derniere = vue; for (const f of [...abonnes]) f(); },
    acces: {
      lireVue: async () => ({ vue: derniere }),
      suivre: (f) => { const abonne = () => f(); abonnes.add(abonne); return () => void abonnes.delete(abonne); },
      adresseMedia: adresses.media,
      adresseArtefact: adresses.artefact,
      etat: () => etat,
      abonnerEtat: () => () => undefined,
      fermer: () => abonnes.clear(),
    },
  };
}
