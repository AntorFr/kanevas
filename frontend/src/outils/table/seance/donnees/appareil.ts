// WHAT THE DEVICE HOLDS OF ONE SESSION, read over the bridge. The message `seances` gives one line PER PACKAGE, the most recent
// first: a session taken away and then downloaded again has two, and the most recent is not the one being played. Whoever wants
// « the session » asks here which of its lines counts, and never takes the first.
//
// The party under way is the one that has a lease: it goes first, whatever came down since.
import { MODULE_FIL, MODULE_SOCLE } from '../../../../../../src/outils/table/seance/entree';
import { FORME_SOCLE, REGLES_SOCLE } from '../../../../../../src/outils/table/seance/appliquer';
import { moduleFil } from '../../../../../../src/outils/table/seance/fil';
import type { Paquet, VersionModule } from '../../../../../../src/outils/table/seance/paquet';
import type { OutilSeance } from '../modules';
import { VERSION_PONT, type PartieLocale, type Pont, type ReponseDe, type SeanceLocale } from './contrat';
import { lirePaquet } from './depot';

/** A line of the device with its party: `null` when none was created, or when it did not read. */
export interface CopieLue {
  locale: SeanceLocale;
  lue: ReponseDe<'lire_partie'> | null;
}
/** One session of the device: the copy that counts, then the others in the order of the device. */
export interface SeanceTenue { courante: CopieLue; autres: CopieLue[] }

/** Whether the lease of a copy is over: given back, or broken from the site. */
export const bailFini = (partie: PartieLocale | null): boolean => partie !== null && (partie.statut_bail === 'rendu' || partie.statut_bail === 'rompu');

/** What a copy weighs: held under a lease; then over but not wholly brought back; then only to read. */
function poids({ locale, lue }: CopieLue): number {
  if (locale.bail !== null && !bailFini(lue?.partie ?? null)) return 2;
  return (lue?.partie.a_remonter ?? 0) > 0 ? 1 : 0;
}

/** The copy that counts among those of ONE session. Between two that weigh the same, the order of the device: the most recent. */
export function copieCourante(copies: readonly CopieLue[]): CopieLue | null {
  return copies.reduce<CopieLue | null>((une, c) => (une === null || poids(c) > poids(une) ? c : une), null);
}

/** Reads one line and its party. A party that does not read is `null`: its line still says it has a lease. */
export async function lireCopie(pont: Pont, locale: SeanceLocale): Promise<CopieLue> {
  if (locale.partie === null) return { locale, lue: null };
  try { return { locale, lue: await pont.envoyer('lire_partie', { v: VERSION_PONT, type: 'lire_partie', partie: locale.partie }) }; } catch { return { locale, lue: null }; }
}

/** The lines of the device gathered by session, in the order each one first appears. */
export async function seancesTenues(pont: Pont, lignes: readonly SeanceLocale[]): Promise<SeanceTenue[]> {
  const parSeance = new Map<string, CopieLue[]>();
  for (const copie of await Promise.all(lignes.map((l) => lireCopie(pont, l)))) {
    const cle = `${copie.locale.univers}.${copie.locale.seance}`;
    parSeance.set(cle, [...(parSeance.get(cle) ?? []), copie]);
  }
  return [...parSeance.values()].map((copies) => {
    const courante = copieCourante(copies)!;
    return { courante, autres: copies.filter((c) => c !== courante) };
  });
}

/** Reads the packages of the device: one never changes under its print, so each is read and checked once. */
export function lecteurDePaquets(pont: Pont): (empreinte: string) => Promise<Paquet> {
  const lus = new Map<string, Paquet>();
  return async (empreinte) => {
    const deja = lus.get(empreinte);
    if (deja) return deja;
    const paquet = lirePaquet((await pont.envoyer('lire_paquet', { v: VERSION_PONT, type: 'lire_paquet', empreinte })).paquet);
    lus.set(empreinte, paquet);
    return paquet;
  };
}

/**
 * The rules and shapes this page plays by, as the server lists its own: the core, the thread, then the modules of each tool
 * that registered its rules. A tool whose rules do not load brings none: the server refuses then, and the screen says it.
 */
export async function modulesDeLaPage(outils: readonly OutilSeance[]): Promise<VersionModule[]> {
  const siens = await Promise.all(outils.map(async (o): Promise<VersionModule[]> => {
    try { return (await o.regles?.())?.modules().map(({ cle, regles, forme }) => ({ cle, regles, forme })) ?? []; } catch { return []; }
  }));
  const fil = moduleFil({ elements: [], scenes: [] });
  return [{ cle: MODULE_SOCLE, regles: REGLES_SOCLE, forme: FORME_SOCLE }, { cle: MODULE_FIL, regles: fil.regles, forme: fil.forme }, ...siens.flat()];
}

/** The modules of a package this page does not play by the same rules, on the same shapes. */
export const modulesAbsents = (paquet: Paquet, page: readonly VersionModule[]): string[] =>
  paquet.modules.filter((m) => !page.some((p) => p.cle === m.cle && p.regles === m.regles && p.forme === m.forme)).map((m) => m.cle);
