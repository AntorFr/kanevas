// The notes on a session that really PLAYS: the engine of the page on the store in memory, with a package given by the caller
// and an invented tool that brings the cited rolls (the core has none of its own). For the tests of this folder alone; never
// imported by a screen, and it names no game system.
import type { OutilFil } from '../../../../../../src/outils/table/seance/effets';
import { ecrireLien } from '../../../../../../src/outils/table/seance/liens';
import type { Bail, Paquet } from '../../../../../../src/outils/table/seance/paquet';
import { depotMemoire } from '../donnees/depot-memoire';
import { monterJeu } from '../donnees/jeu';
import { accesMoteur } from '../donnees/moteur';
import type { AccesSeance } from '../donnees/port';
import type { OutilSeance } from '../modules';

/** The key of the invented tool, whose share is added to the package. */
const OUTIL = 'essai/jets';
const jets: NonNullable<OutilFil['jets']> = {
  verifier: (cle) => ['reparation', 'persuasion'].includes(cle),
  // The characters only: a ship does not repair a gate.
  candidats: (l) => l.espaces('entite:pj.').map((e) => ({ participant: e.slice('entite:'.length), bonus: 1 })),
  preparer: (_l, _cle, _sujet, choix) => ({ des: '2d6', bonus: 1 + (ATTRIBUTS.find((a) => a.id === choix?.attribut)?.mod ?? 0), sys: { ...choix } }),
};
const ATTRIBUTS = [{ id: 'VIF', mod: 2 }, { id: 'FIN', mod: 0 }, { id: 'DUR', mod: -1 }];
const outil: OutilSeance = {
  outil: OUTIL, modules: {},
  candidats: async (acces, cle) => ({
    candidats: jets.verifier(cle, null) ? Object.entries((await acces.lireFil()).etat.participants).filter(([c]) => c.startsWith('pj.')).map(([participant, x]) => ({ participant, nom: x.nom, bonus: 1, des: 2, attributs: ATTRIBUTS })) : [],
    sans_fiche: [],
  }),
  regles: async () => ({ modules: () => [], mesures: [], genresParticipant: [], jets, contexte: () => null }),
};
/** Puts the invented tool among those of the page: a panel reads it as it reads any other. */
export const poserOutilEssai = (outils: readonly OutilSeance[], plus: Partial<OutilSeance> = {}): void => { (outils as OutilSeance[]).push({ ...outil, ...plus }); };

/** The buttons the example sketches, as the Markdown reader of the server marks them (`src/services/markdown.ts`). */
export const balisesDuServeur = (html: string): string => html
  .replace(/<button type="button" data-jet="([^"]*)" data-seuil="(\d+)">(.*?)<\/button>/g, '<span class="lien-seance" data-lien="jet" data-cle="$1" data-seuil="$2">$3</span>')
  .replace(/<button type="button" data-action="([^"]*)">(.*?)<\/button>/g, '<span class="lien-seance" data-lien="action" data-cle="$1">$2</span>');
/** The Markdown of the same two links, to hold the marks above to what the server really renders. */
export const LIENS_EXEMPLE = {
  jet: `[Réparation 8](${ecrireLien({ genre: 'jet', cle: 'reparation', seuil: 8 })})`,
  action: `[Déclencher l’alarme](${ecrireLien({ genre: 'action', cle: 'declencher-l-alarme' })})`,
};

/** The access of the GM on this package, played by the page. */
export function accesJoue(paquet: Paquet, bail: Bail, options: { univers?: number; adresseMedia?: (ref: string) => string; /** Real tools beside the invented one. */ outils?: readonly OutilSeance[] } = {}): AccesSeance {
  const lu: Paquet = { ...paquet, scenes: paquet.scenes.map((s) => ({ ...s, html: balisesDuServeur(s.html) })), contributions: { ...paquet.contributions, [OUTIL]: {} } };
  const depot = depotMemoire({ univers: options.univers ?? 1, paquet: lu, bail, ...(options.adresseMedia ? { adresseMedia: options.adresseMedia } : {}) });
  return accesMoteur({ depot, monter: (p) => monterJeu(p, [outil, ...(options.outils ?? [])]) });
}

/** Takes back what the evening of the example found, moved and marked: a table where everything is still to be done. */
export async function reprendre(acces: AccesSeance): Promise<void> {
  const commander = (sorte: string, donnees: Record<string, unknown>) => acces.commander([{ sorte, forme: 1, donnees }]);
  const { lignes } = await acces.lireJournal();
  for (const l of [...lignes].reverse()) if (!('illisible' in l) && l.compte && ['table/fil:trouvaille', 'table/fil:jalon'].includes(l.entree.sorte)) await commander('table/socle:annuler', { cible: l.entree.id });
  for (const [element, facons] of Object.entries((await acces.lireFil()).etat.marques)) for (const approche of Object.keys(facons)) await commander('table/fil:marque', { element, approche, marque: null });
}
