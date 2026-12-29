// The share of ONE tool, for the screens that tool draws: what its modules compute with, and that no state document holds
// (a resolved catalogue). The engine of the page has it in the app; the port has no method for it, hence this file.
//
// - In the app: the share is in the package the device holds (`paquet.contributions[outil]`), read through the bridge.
// - On the site: the server serves the same data at an address of the tool, under its universe (`chemin`, « swn/… »).
//
// This file names no game system: the caller says which tool, which address, and reads what it gets.
import { appeler } from '../../../../api';
import { VERSION_PONT, type Pont } from './contrat';
import { lirePaquet } from './depot';
import { pontDeLaPage } from './depot-pont';
import { erreurDuServeur, type Reseau } from './http';
import { ErreurAcces } from './port';

/** Which share: of which session, of which tool, and where the site serves it. */
export interface DemandePart {
  univers: number;
  seance: string;
  outil: string;
  /** Under `/api/univers/<univers>/outils/`. */
  chemin: string;
}

/** The share as it came. `paquet`: what the tool put in the package; `site`: the body of its address. The two shapes may differ. */
export type PartLue = { source: 'paquet' | 'site'; part: unknown };

/** Reads the share of a tool. A failure is an `ErreurAcces`, as for every access. */
export async function lirePartOutil(d: DemandePart, reseau: Reseau & { pont?: Pont | null } = {}): Promise<PartLue> {
  const pont = reseau.pont === undefined ? pontDeLaPage() : reseau.pont;
  if (!pont) {
    try { return { source: 'site', part: await (reseau.appeler ?? appeler)<unknown>('GET', `/api/univers/${d.univers}/outils/${d.chemin}`) }; } catch (e) { throw erreurDuServeur(e); }
  }
  try {
    const { seances } = await pont.envoyer('seances', { v: VERSION_PONT, type: 'seances' });
    const ligne = seances.find((s) => s.univers === d.univers && s.seance === d.seance);
    if (!ligne) throw new ErreurAcces('introuvable', 'the device does not hold this session');
    const { paquet } = await pont.envoyer('lire_paquet', { v: VERSION_PONT, type: 'lire_paquet', empreinte: ligne.empreinte });
    const { contributions } = lirePaquet(paquet);
    if (!Object.hasOwn(contributions, d.outil)) throw new ErreurAcces('introuvable', 'the package carries no share of this tool');
    return { source: 'paquet', part: contributions[d.outil] };
  } catch (e) {
    throw e instanceof ErreurAcces ? e : new ErreurAcces('indisponible', e instanceof Error ? e.message : String(e));
  }
}
