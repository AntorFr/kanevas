import type { Db } from '../../db/db.js';
import { profilCombat } from '../../outils/swn/regles/profil-combat.js';
import { migrerFicheCombat, resoudreFicheCombat, type ConceptionLue, type ManqueCombat } from '../../outils/swn/seance/combat-vaisseau.js';
import { NATURE_VAISSEAUX_COMBAT, type CombatResolu, type FicheCombat } from '../../outils/swn/seance/types-combat.js';
import { resoudreElements, type ElementResolu } from '../catalogues.js';
import { resoudreFiche } from '../cles.js';
import { exigerRole, peutVoirFiche, vueMJ } from '../droits.js';
import { ErreurService, introuvable } from '../erreurs.js';
import { exigerOutil } from '../outils.js';
import type { Acteur } from '../types.js';
import { resoudreChoix } from './calcul-vaisseau.js';
import { lireConception } from './conceptions.js';

// Reading the combat sheets (session model § 6.6): from the catalogue of the two levels, with the figures of the design read NOW
// through the Ships tool's own functions. Nothing is stored: a changed design changes the sheet at the next read. Apart from
// `catalogue-combat.ts`, which the declaration of the tool imports: the designs reach the sheet services (a cycle).

const OUTIL = 'swn/seance';

export interface VueFicheCombat {
  cle: string; nom: string; resume: string | null;
  /** Version of the catalogue element, for whoever writes it back or freezes it. */
  version: number;
  origine: ElementResolu['origine'];
  masque: boolean;
  donnees: FicheCombat;
}
export interface VueCombat extends VueFicheCombat {
  /** Every figure in full; `null` when the hull has none (see `manques`). */
  combat: CombatResolu | null;
  manques: ManqueCombat[];
  /** The design was computed with a catalogue or settings that have moved since; the figures are those its sheet shows. */
  perime: boolean;
}

interface Lecteur { db: Db; acteur: Acteur; universId: number; role: 'mj' | 'joueur'; mj: boolean }
function lecteur(db: Db, acteur: Acteur, universId: number): Lecteur {
  exigerOutil(db, acteur, universId, OUTIL);
  const role = exigerRole(db, universId, acteur.compteId);
  return { db, acteur, universId, role, mj: vueMJ(role, acteur) };
}

/** The lore sheet behind a key, when this reader may see it; its current key, whatever former one named it. */
function ficheVue(l: Lecteur, reference: string): { id: number; cle: string } | null {
  const f = resoudreFiche(l.db, l.universId, reference, l.acteur.compteId);
  return f && (l.mj || peutVoirFiche(l.db, l.role, f.id, l.acteur)) ? f : null;
}

/**
 * The sheets this reader has. The GM: all of them, hidden ones marked. Anybody else, when the tool is open to the players: the
 * ships flown by players whose lore sheet he reads, without the links he may not follow; a crew of NPCs is a secret of the GM.
 */
function fiches(l: Lecteur): VueFicheCombat[] {
  return resoudreElements(l.db, l.universId, OUTIL, NATURE_VAISSEAUX_COMBAT, { inclureMasques: l.mj }).flatMap((e): VueFicheCombat[] => {
    const lue = migrerFicheCombat(e.donnees.donnees);
    if (!lue) return [];
    const vue = { cle: e.cle, nom: e.nom, resume: (e.donnees.resume as string | undefined) ?? null, version: e.version, origine: e.origine, masque: e.masque };
    if (l.mj) return [{ ...vue, donnees: lue }];
    if (lue.equipage.genre !== 'joueurs' || lue.fiche === undefined || !ficheVue(l, lue.fiche)) return [];
    const { appartient, ...reste } = lue;
    const suivis = (appartient ?? []).filter((cle) => ficheVue(l, cle));
    return [{ ...vue, donnees: suivis.length === 0 ? reste : { ...reste, appartient: suivis } }];
  }).sort((a, b) => a.nom.localeCompare(b.nom, 'fr') || (a.cle < b.cle ? -1 : 1));
}

/** The combat sheets of a universe, by name; `appartient` keeps those bound to that lore sheet (faction, fleet, place). */
export function listerFichesCombat(db: Db, acteur: Acteur, universId: number, options: { appartient?: string } = {}): VueFicheCombat[] {
  const l = lecteur(db, acteur, universId);
  if (options.appartient === undefined) return fiches(l);
  const voulue = ficheVue(l, options.appartient);
  return voulue ? fiches(l).filter((f) => (f.donnees.appartient ?? []).some((cle) => ficheVue(l, cle)?.id === voulue.id)) : [];
}

/** One sheet, with its figures; `introuvable` for an unknown one and for one this reader may not have. */
export function lireCombat(db: Db, acteur: Acteur, universId: number, cle: string): VueCombat {
  const l = lecteur(db, acteur, universId);
  const f = fiches(l).find((x) => x.cle === cle);
  if (!f) throw introuvable();
  return resolue(l, f);
}

/** Several sheets with their figures, for a package; the keys not found are given apart, no error. All of them without `cles`. */
export function lireCombats(db: Db, acteur: Acteur, universId: number, cles?: readonly string[]): { combats: VueCombat[]; introuvables: string[] } {
  const l = lecteur(db, acteur, universId);
  const toutes = fiches(l);
  return {
    combats: toutes.filter((f) => cles === undefined || cles.includes(f.cle)).map((f) => resolue(l, f)),
    introuvables: [...new Set(cles ?? [])].filter((cle) => !toutes.some((f) => f.cle === cle)),
  };
}

/**
 * The combat sheet of a lore sheet, or `null`. One at most per level; when the system and the universe each have one under two
 * keys, the universe's is the one, as everywhere in the catalogue.
 */
export function combatDeFiche(db: Db, acteur: Acteur, universId: number, reference: string): VueCombat | null {
  const l = lecteur(db, acteur, universId);
  const voulue = ficheVue(l, reference);
  if (!voulue) return null;
  const liees = fiches(l).filter((f) => f.donnees.fiche !== undefined && ficheVue(l, f.donnees.fiche)?.id === voulue.id);
  const f = liees.find((x) => x.origine !== 'systeme') ?? liees[0];
  return f ? resolue(l, f) : null;
}

function resolue(l: Lecteur, f: VueFicheCombat): VueCombat {
  const { coque } = f.donnees;
  const lue = coque.source === 'conception' ? conceptionLue(l, coque.conception) : null;
  return { ...f, ...resoudreFicheCombat(f.donnees, lue?.conception ?? null), perime: lue?.perime ?? false };
}

/** The design a lore sheet carries, under the guards of the Ships tool; `null` for no sheet, no design, or none for this reader. */
function conceptionLue({ db, acteur, universId }: Lecteur, reference: string): { conception: ConceptionLue; perime: boolean } | null {
  const f = resoudreFiche(db, universId, reference);
  if (!f) return null;
  let vue: ReturnType<typeof lireConception>;
  try { vue = lireConception(db, acteur, universId, f.id); } catch (e) {
    if (e instanceof ErreurService && e.code === 'introuvable') return null;
    throw e;
  }
  const { lignes, coque } = vue.resultat;
  // The design carries its elements: one hidden since still resolves, as in the workshop.
  const r = resoudreChoix(db, universId, { coque: coque.cle, choix: lignes },
    { coque: coque.cle, lignes, noms: { coque: coque.nom, lignes } });
  return { conception: { cle: f.cle, profil: profilCombat(vue.resultat, r.lignes, r.coque) }, perime: vue.perime };
}
