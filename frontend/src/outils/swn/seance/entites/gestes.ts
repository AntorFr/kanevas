// The gestures on a character, an NPC and a ship: each is ONE command, sent through the access, and what it did can be taken back.
import { useMemo } from 'react';

import type { CommandeEnvoyee } from '../../../../../../src/outils/table/seance/contrat';
import { useEcritureOuverte, useSeance } from '../../../table/seance/donnees/contexte';
import { estErreurAcces, type AccesSeance, type ResultatCommandes } from '../../../table/seance/donnees/port';
import type { FamilleTable } from '../../../table/seance/ui';
import { memoireDe, type JetLu, type JetMontre } from './memoire';

/** Why a gesture was not made, for the GM. Nothing was written, whatever the reason. */
export function direEchec(e: unknown): string {
  switch (estErreurAcces(e) ? e.code : 'indisponible') {
    case 'refuse': return (estErreurAcces(e) && e.refus?.raison) || 'Ce geste est refusé.';
    case 'seance_perimee': return 'La séance a changé entre-temps : recommence.';
    case 'seance_emportee': return 'La séance est emportée sur un appareil : elle ne se joue plus ici.';
    case 'partie_verrouillee': return 'La partie est rendue au site : cet appareil ne l’écrit plus.';
    case 'introuvable': return 'La séance n’existe plus.';
    case 'invalide': return 'Ce geste ne s’écrit pas.';
    default: return 'Pas de réponse : rien n’est écrit. Recommence.';
  }
}

/** A command of an entity, on its own document. */
export const surEntite = (module: 'swn/pj' | 'swn/pnj' | 'swn/vaisseau', nom: string, participant: string, donnees: Record<string, unknown>): CommandeEnvoyee =>
  ({ sorte: `${module}:${nom}`, forme: 1, espace: `entite:${participant}`, donnees });
/** A command of the thread. */
export const surFil = (nom: string, donnees: Record<string, unknown>): CommandeEnvoyee => ({ sorte: `table/fil:${nom}`, forme: 1, donnees });

/** The rolls of an answer, as its entries carry them. */
export const jetsDe = (r: ResultatCommandes): JetLu[] => r.entrees.flatMap(({ entree }) => (entree.jets ?? []).map((j) => ({
  cle: j.cle, total: j.total ?? null, des: (j.des ?? []).map((d) => ({ faces: d.faces, valeur: d.valeur, garde: d.garde !== false })),
  ...(j.formule === undefined ? {} : { formule: j.formule }), ...(j.seuil === undefined ? {} : { seuil: j.seuil }),
})));

export interface Gestes {
  /** Sends one command. `phrase` says what was done; `null` when nothing was written (the reason is said). */
  faire(phrase: string, commande: CommandeEnvoyee): Promise<ResultatCommandes | null>;
  /** Takes back the last gesture. */
  annuler(cible: string, phrase: string): Promise<void>;
  /** Rolls for a character, and shows the dice. */
  jeter(qui: { participant: string; nom: string }, quoi: string, famille: FamilleTable, donnees: Record<string, unknown>, attribut?: JetMontre['attribut']): Promise<void>;
}

/** The gestures on one access. The hook below hands them to a component; a test takes them as they are. */
export function gestesDe(acces: AccesSeance): Gestes {
  const tenue = memoireDe(acces);
  const faire: Gestes['faire'] = async (phrase, commande) => {
    try {
      const r = await acces.commander([commande]);
      const mere = r.entrees[0]?.entree;
      tenue.changer({ avis: { phrase, cible: mere && mere.annulable !== 'jamais' ? mere.id : null } });
      return r;
    } catch (e) {
      tenue.changer({ avis: { phrase: direEchec(e), cible: null, echec: true } });
      return null;
    }
  };
  return {
    faire,
    async annuler(cible, phrase) {
      const r = await faire(`Annulé : ${phrase}`, { sorte: 'table/socle:annuler', forme: 1, donnees: { cible } });
      if (!r) return;
      const { avis, jet } = tenue.lire();
      tenue.changer({ avis: avis && { ...avis, cible: null }, ...(jet?.entree === cible ? { jet: null } : {}) });
    },
    async jeter({ participant, nom }, quoi, famille, donnees, attribut) {
      const r = await faire(`${nom} · ${quoi}`, surEntite('swn/pj', 'jet', participant, donnees));
      // The dice say what was done: no second message over them.
      if (r) tenue.changer({ avis: null, jet: { entree: r.entrees[0]!.entree.id, participant, nom: `${nom} · ${quoi}`, famille, jets: jetsDe(r), ...(attribut ? { attribut } : {}) } });
    },
  };
}

/** The gestures, and whether one can be made now: a key is off otherwise. */
export function useGestes(): Gestes & { ouvert: boolean } {
  const { acces } = useSeance();
  const ouvert = useEcritureOuverte();
  return useMemo(() => ({ ...gestesDe(acces), ouvert }), [acces, ouvert]);
}
