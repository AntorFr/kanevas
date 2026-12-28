// The gestures of a fight on the ground. Each touch is one lot of commands sent through the journal, whose banner says what was done
// and takes it back: this part has no message of its own. Nothing here is sent but by a touch.
import { useMemo } from 'react';

import type { CommandeEnvoyee } from '../../../../../../src/outils/table/seance/contrat';
import { useJournal } from '../../../table/seance/journal/crochets';
import type { TenueJournal } from '../../../table/seance/journal/tenue';

/** A command of a fight. `pour`: the character whose dice they are. */
export const surSol = (episode: string, nom: string, donnees: Record<string, unknown> = {}, plus: Partial<Pick<CommandeEnvoyee, 'pour' | 'remplace'>> = {}): CommandeEnvoyee =>
  ({ sorte: `swn/sol:${nom}`, forme: 1, espace: `episode:${episode}`, donnees, ...plus });
/** A command of the core. */
export const surSocle = (nom: string, donnees: Record<string, unknown>): CommandeEnvoyee => ({ sorte: `table/socle:${nom}`, forme: 1, donnees });

export interface Gestes {
  /** Sends one gesture; `false` when nothing was written. The same gesture sent again while it is on its way is dropped. */
  faire(...commandes: CommandeEnvoyee[]): Promise<boolean>;
  /** The same for a step (− and +): two quick touches are two gestures. */
  pas(...commandes: CommandeEnvoyee[]): Promise<boolean>;
}

type Envoi = Pick<TenueJournal, 'jouer' | 'lire' | 'abonner'>;
const files = new WeakMap<Envoi, { fin: Promise<unknown>; partis: Set<string> }>();

/** The gestures on one journal, one after the other: the journal drops what comes while it writes, and a finger is quicker than a server. */
export function gestesDe(tenue: Envoi): Gestes {
  const libre = (): Promise<void> => new Promise((suite) => {
    if (!tenue.lire().occupe) return suite();
    const arreter = tenue.abonner(() => { if (!tenue.lire().occupe) { arreter(); suite(); } });
  });
  const file = files.get(tenue) ?? { fin: Promise.resolve(), partis: new Set<string>() };
  files.set(tenue, file);
  const pas: Gestes['pas'] = (...commandes) => {
    const fait = file.fin.then(libre).then(() => tenue.jouer(commandes));
    file.fin = fait.catch(() => false);
    return fait;
  };
  return {
    pas,
    async faire(...commandes) {
      const cle = JSON.stringify(commandes);
      if (file.partis.has(cle)) return false;
      file.partis.add(cle);
      try { return await pas(...commandes); } finally { file.partis.delete(cle); }
    },
  };
}

/** The gestures, and why none can be made now (`null`: they can). */
export function useGestesSol(): Gestes & { fermee: string | null; ouvert: boolean } {
  const { tenue, fermee } = useJournal();
  return useMemo(() => ({ ...gestesDe(tenue), fermee, ouvert: fermee === null }), [tenue, fermee]);
}
