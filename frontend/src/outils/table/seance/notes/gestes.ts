// The gestures of the notes: each is ONE command of the thread, sent through the access, and the last one can always be taken
// back. What a gesture did, and what kept it from being done, is said by `memoire.ts` (`avis`), drawn by the part and its panels.
import { useMemo } from 'react';

import type { CommandeEnvoyee } from '../../../../../../src/outils/table/seance/contrat';
import { useEcritureOuverte, useSeance } from '../donnees/contexte';
import type { AccesSeance, ResultatCommandes } from '../donnees/port';
import { commandeFil, direEchec, refusDeClose } from '../gestes';
import { memoireDe } from './memoire';
import { marquerSelonJet } from './suite-jet';

export { commandeFil, direEchec };

/** What a list of effects skipped, as its entry says it. */
function sautesDe(r: ResultatCommandes): string[] {
  const sautes = r.entrees.flatMap(({ entree }) => (Array.isArray(entree.dit?.donnees.sautes) ? (entree.dit.donnees.sautes as { raison?: unknown }[]) : []));
  return sautes.map((s) => s.raison).filter((s) => typeof s === 'string');
}

export interface GestesNotes {
  /** Sends one command. `phrase` says what was done; `null` when nothing was written (the reason is said). */
  faire(phrase: string, commande: CommandeEnvoyee): Promise<ResultatCommandes | null>;
  /** The same for what must not be sent twice by a finger that bounces: ignored while the same one is on its way. */
  faireUneFois(phrase: string, commande: CommandeEnvoyee): Promise<ResultatCommandes | null>;
  /** Takes back the gesture whose entry this is. */
  annuler(cible: string, phrase: string): Promise<void>;
  /** Gives a find back: the thread has no command for it, so the last entry that gave it is taken back. */
  rendreTrouvaille(cle: string, nom: string): Promise<void>;
}

const enChemin = new WeakMap<AccesSeance, Set<string>>();

/** The gestures on one access. The hook below hands them to a component; a test takes them as they are. */
export function gestesDe(acces: AccesSeance): GestesNotes {
  const tenue = memoireDe(acces);
  const faire: GestesNotes['faire'] = async (phrase, commande) => {
    try {
      const r = await acces.commander([commande]);
      const mere = r.entrees[0]?.entree;
      tenue.changer({ avis: { phrase, sautes: sautesDe(r), cible: mere && mere.annulable !== 'jamais' ? mere.id : null } });
      // The roll is written whatever happens to what it marks: a refusal of the mark is said, and the roll is handed back.
      await marquerSelonJet(acces, commande, r).catch((e: unknown) => tenue.changer({ avis: { phrase: direEchec(e), sautes: [], cible: null, echec: true, ...refusDeClose(e) } }));
      return r;
    } catch (e) {
      tenue.changer({ avis: { phrase: direEchec(e), sautes: [], cible: null, echec: true, ...refusDeClose(e) } });
      return null;
    }
  };
  const annuler: GestesNotes['annuler'] = async (cible, phrase) => {
    const r = await faire(`Annulé : ${phrase}`, { sorte: 'table/socle:annuler', forme: 1, donnees: { cible } });
    const avis = tenue.lire().avis;
    if (r && avis) tenue.changer({ avis: { ...avis, cible: null } });
  };
  return {
    faire, annuler,
    async faireUneFois(phrase, commande) {
      const cle = JSON.stringify(commande);
      const partis = enChemin.get(acces) ?? new Set<string>();
      enChemin.set(acces, partis);
      if (partis.has(cle)) return null;
      partis.add(cle);
      try { return await faire(phrase, commande); } finally { partis.delete(cle); }
    },
    async rendreTrouvaille(cle, nom) {
      let derniere: string | null = null;
      try {
        for (let apres: number | null = 0; apres !== null;) {
          const page: Awaited<ReturnType<AccesSeance['lireJournal']>> = await acces.lireJournal({ sorte: 'table/fil:trouvaille', apres });
          for (const l of page.lignes) if (!('illisible' in l) && l.compte && l.entree.dit?.donnees.trouvaille === cle) derniere = l.entree.id;
          apres = page.suite;
        }
      } catch (e) {
        tenue.changer({ avis: { phrase: direEchec(e), sautes: [], cible: null, echec: true, ...refusDeClose(e) } });
        return;
      }
      if (derniere === null) tenue.changer({ avis: { phrase: `Rien dans le journal ne dit d’où vient « ${nom} » : elle ne se rend pas d’ici.`, sautes: [], cible: null, echec: true } });
      else await annuler(derniere, `« ${nom} » trouvé`);
    },
  };
}

/** The gestures, and whether one can be made now: a key is off otherwise. */
export function useGestesNotes(): GestesNotes & { ouvert: boolean } {
  const { acces } = useSeance();
  const ouvert = useEcritureOuverte();
  return useMemo(() => ({ ...gestesDe(acces), ouvert }), [acces, ouvert]);
}
