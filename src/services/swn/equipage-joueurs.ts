import type { Db } from '../../db/db.js';
import {
  POSTES_VAISSEAU, pointsDeCommandement, REGLES_DE_POSTE, valeursEquipier,
  type PosteVaisseau, type PresenceABord, type RegleDePoste, type ValeursEquipier,
} from '../../outils/swn/seance/equipage-joueurs.js';
import { ErreurService } from '../erreurs.js';
import type { Acteur } from '../types.js';
import { lirePersonnage, personnageParCle } from './personnages.js';

// The crew of the players' ship, from the real sheets of the characters present (session model § 6.6): read through the
// character tool's own functions, with the actor's rights, at each call. Nothing is stored, nothing is copied on a combat sheet.

/** A member aboard as the session gives him: `personnage` is the key of a character, or `null` for an NPC (he counts for the command points only). */
export interface MembreABord extends PresenceABord { personnage: string | null }
/** A character aboard, with his figures. */
export interface EquipierLu { personnage: string; nom: string; postes: readonly string[]; valeurs: ValeursEquipier }
export interface EquipageLu {
  /** Command points at the start of a round. */
  pc: number;
  equipiers: EquipierLu[];
  /** The keys no sheet answers for this reader; unknown and hidden are the same answer. They still count as aboard. */
  introuvables: string[];
  /** The skills of the posts the catalogue of this universe does not have: everyone reads as not having learnt them. */
  competencesInconnues: string[];
}

/** The crew of a players' ship, computed now. */
export function lireEquipageJoueurs(db: Db, acteur: Acteur, universId: number, membres: readonly MembreABord[],
  regles: Readonly<Record<PosteVaisseau, RegleDePoste>> = REGLES_DE_POSTE): EquipageLu {
  const equipiers: EquipierLu[] = [];
  const introuvables: string[] = [];
  const connues = new Set<string>();
  for (const m of membres) {
    if (m.personnage === null) continue;
    const vue = lisible(db, acteur, universId, m.personnage);
    if (!vue) { introuvables.push(m.personnage); continue; }
    for (const c of [...vue.fiche.competences, ...vue.non_apprises]) connues.add(c.cle);
    equipiers.push({ personnage: vue.cle, nom: vue.nom, postes: m.postes, valeurs: valeursEquipier(vue.fiche, regles) });
  }
  const demandees = [...new Set(POSTES_VAISSEAU.map((p) => regles[p].competence))];
  return {
    pc: pointsDeCommandement(membres), equipiers, introuvables,
    competencesInconnues: equipiers.length === 0 ? [] : demandees.filter((c) => !connues.has(c)),
  };
}

/** The sheet of a character, or `null` when this reader has none: absent, hidden, or a history that no longer computes. */
function lisible(db: Db, acteur: Acteur, universId: number, cle: string) {
  const p = personnageParCle(db, universId, cle);
  if (!p) return null;
  try {
    const vue = lirePersonnage(db, acteur, universId, p.id);
    return Array.isArray(vue.fiche.competences) ? vue : null;
  } catch (e) {
    if (e instanceof ErreurService && e.code === 'introuvable') return null;
    throw e;
  }
}
