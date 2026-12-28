import { useSyncExternalStore } from 'react';

import { ErreurApi, appeler } from '../../api';

/** AD-75 limits, mirrored from the server: the screen refuses before the route does. */
export const MAX_MESSAGE = 2000;
export const MAX_HISTORIQUE = 20;

export type TypeEvenement = 'fiche_creee' | 'section_modifiee' | 'section_completee' | 'image_attachee' | 'proposition_creee' | 'direction_ecrite' | 'lot_prepare' | 'carte_composee' | 'son_ecrit' | 'seance_ecrite';

/** The client never gives up before this (an image request lasts 270 s at most, AD-90). */
export const DELAI_REQUETE_MS = 300_000;

/** What an agent write adds to an answer (AD-76); the client builds the link from `cible`. */
export interface Evenement {
  type: TypeEvenement;
  libelle: string;
  cible: { type: 'fiche' | 'proposition' | 'direction' | 'lot' | 'carte' | 'son' | 'seance'; [cle: string]: string | number };
}

export interface MessageAffiche {
  role: 'user' | 'assistant';
  content: string;
  evenements?: Evenement[];
}

export type EtatFil = 'repos' | 'attente' | 'erreur';

export interface InstantaneFil {
  universId: number | null;
  messages: MessageAffiche[];
  etat: EtatFil;
  /** Text of the failure, when `etat` is `erreur`. */
  erreur?: string;
}

export const TEXTE_ERREUR = 'Je n’ai pas pu répondre — réessayer';
const TEXTE_OCCUPE = 'Une demande est déjà en cours. Patientez.';

/**
 * The thread lives here, in memory (AD-28): it outlives screens and the panel being closed, and is
 * written nowhere — not the browser storage, not the server. A page reload empties it; so does
 * a change of universe and « Nouvelle conversation ».
 */
let etat: InstantaneFil = { universId: null, messages: [], etat: 'repos' };
let generation = 0;
const abonnes = new Set<() => void>();

function poser(suite: InstantaneFil) {
  etat = suite;
  abonnes.forEach((f) => f());
}

export const instantane = () => etat;

export function useFil(): InstantaneFil {
  return useSyncExternalStore(
    (f) => {
      abonnes.add(f);
      return () => abonnes.delete(f);
    },
    () => etat,
  );
}

/** A new universe starts an empty thread; an answer still in flight for the old one is dropped. */
export function choisirUnivers(universId: number | null) {
  if (etat.universId === universId) return;
  generation++;
  poser({ universId, messages: [], etat: 'repos' });
}

export function nouvelleConversation() {
  if (etat.etat === 'attente') return;
  generation++;
  poser({ universId: etat.universId, messages: [], etat: 'repos' });
}

async function demander(universId: number, message: string, historique: MessageAffiche[]) {
  const mine = ++generation;
  poser({ ...etat, etat: 'attente', erreur: undefined });
  try {
    const r = await appeler<{ reponse: string; evenements?: Evenement[] }>(
      'POST',
      `/api/univers/${universId}/assistant/messages`,
      {
        message,
        historique: historique.slice(-MAX_HISTORIQUE).map((m) => ({ role: m.role, content: m.content })),
      },
      DELAI_REQUETE_MS,
    );
    if (mine !== generation) return;
    poser({
      ...etat,
      etat: 'repos',
      messages: [...etat.messages, { role: 'assistant', content: r.reponse, evenements: r.evenements ?? [] }],
    });
    if (r.evenements?.some((ev) => ev.type === 'direction_ecrite')) directionsEcrites.forEach((f) => f());
  } catch (e) {
    if (mine !== generation) return;
    const occupe = e instanceof ErreurApi && e.statut === 429;
    poser({ ...etat, etat: 'erreur', erreur: occupe ? TEXTE_OCCUPE : TEXTE_ERREUR });
  }
}

/** Sends a question: it joins the thread once, whatever happens next. */
export function envoyer(texte: string) {
  if (etat.universId === null || etat.etat === 'attente') return;
  const historique = etat.messages;
  poser({ ...etat, messages: [...historique, { role: 'user', content: texte }] });
  void demander(etat.universId, texte, historique);
}

/** Sends the last question again, as is; it is not shown a second time. */
export function reessayer() {
  if (etat.universId === null || etat.etat !== 'erreur') return;
  const derniere = etat.messages[etat.messages.length - 1];
  if (!derniere || derniere.role !== 'user') return;
  void demander(etat.universId, derniere.content, etat.messages.slice(0, -1));
}

const demandesOuverture = new Set<() => void>();

/** The panel opens when a screen asks for it (the banner of a managed section: « Voir la proposition »). */
export function surDemandeOuverture(f: () => void): () => void {
  demandesOuverture.add(f);
  return () => demandesOuverture.delete(f);
}

/** Opens the panel (the request of a screen, or a proposal to show). */
export function demanderOuverture() {
  demandesOuverture.forEach((f) => f());
}

const directionsEcrites = new Set<() => void>();

/** E-26 reloads its text when an answer carries `direction_ecrite` (the banner survives from the server's `source`). */
export function surDirectionEcrite(f: () => void): () => void {
  directionsEcrites.add(f);
  return () => directionsEcrites.delete(f);
}

/** Shows a proposal in the thread (once) and asks the panel to open on it. */
export function montrerProposition(universId: number, propositionId: number) {
  if (etat.universId !== universId) return;
  const deja = etat.messages.some((m) => m.evenements?.some((e) => e.type === 'proposition_creee' && Number(e.cible.propositionId) === propositionId));
  if (!deja) {
    poser({
      ...etat,
      messages: [
        ...etat.messages,
        {
          role: 'assistant',
          content: 'Voici la proposition de recalcul.',
          evenements: [{ type: 'proposition_creee', libelle: 'Recalcul proposé', cible: { type: 'proposition', propositionId } }],
        },
      ],
    });
  }
  demandesOuverture.forEach((f) => f());
}
