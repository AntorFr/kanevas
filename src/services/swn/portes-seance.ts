import type { Db } from '../../db/db.js';
import { migrerProfil, resoudreProfil, type FauteProfil, type ProfilResolu } from '../../outils/swn/seance/profil.js';
import { NATURE_VAISSEAUX_COMBAT } from '../../outils/swn/seance/types-combat.js';
import { NATURE_PROFILS, type Profil } from '../../outils/swn/seance/types-profil.js';
import { appliquerCatalogue, resoudreElements, type ElementResolu, type RefusCatalogue } from '../catalogues.js';
import { resoudreFiche } from '../cles.js';
import { exigerRole, peutVoirFiche, roleDe, vueMJ } from '../droits.js';
import { ErreurService, introuvable } from '../erreurs.js';
import { exigerOutil } from '../outils.js';
import type { Acteur } from '../types.js';
import { OUTIL_SEANCE, partProfils, versionProfils } from './catalogue-seance.js';
import { combatDeFiche, listerFichesCombat, type VueCombat, type VueFicheCombat } from './lecture-combat.js';

// What the doors of the two catalogues of `swn/seance` add to the import every catalogue has (session model § 6.1, § 6.6):
// one profile unfolded, the combat sheets bound to a lore sheet, and one element written against the version that was read.
// It composes the services of the two natures and holds no SQL but the system of a universe. Apart from `catalogue-seance.ts`,
// which the declaration of the tool imports: the combat sheets reach the designs (a cycle). A tool loads it at the call.

/** The two natures of the catalogue of the session tool. */
export const NATURES_SEANCE = [NATURE_PROFILS, NATURE_VAISSEAUX_COMBAT] as const;
export type NatureDeSeance = (typeof NATURES_SEANCE)[number];
/** The texts of the envelope of an element, beside its name. */
const TEXTES = ['nom_en', 'description', 'source', 'resume'] as const;

/** A profile and the management of an element are the GM's: for anyone else there is nothing, and nothing says so. */
function exigerMeneur(db: Db, acteur: Acteur, universId: number): number {
  exigerOutil(db, acteur, universId, OUTIL_SEANCE);
  if (!vueMJ(roleDe(db, universId, acteur.compteId)!, acteur)) throw introuvable();
  return (db.prepare('SELECT systeme_id FROM univers WHERE id = ?').get(universId) as { systeme_id: number }).systeme_id;
}

export interface VueProfil {
  cle: string; nom: string; resume: string | null;
  /** Version of the element, for whoever writes it back. */
  version: number;
  origine: ElementResolu['origine'];
  masque: boolean;
  /** The profile as it is written: what a write sends back. */
  donnees: Profil;
  /** The same with its bases unfolded and its defaults written; `null` when its chain no longer holds (`faute` says why). */
  resolu: ProfilResolu | null;
  faute: FauteProfil | null;
}

/** One profile of the universe, hidden or not, as written and unfolded. The GM's; `introuvable` for one that was withdrawn. */
export function lireProfil(db: Db, acteur: Acteur, universId: number, cle: string): VueProfil {
  const systemeId = exigerMeneur(db, acteur, universId);
  const e = resoudreElements(db, universId, OUTIL_SEANCE, NATURE_PROFILS).find((x) => x.cle === cle);
  const donnees = e ? migrerProfil(e.donnees.donnees) : null;
  if (!e || !donnees) throw introuvable();
  const { profils, armes } = partProfils(db, universId, systemeId);
  const r = resoudreProfil(cle, donnees, {
    profil: (k) => (Object.hasOwn(profils, k) ? profils[k]!.donnees : null),
    arme: (k) => (armes === undefined ? undefined : Object.hasOwn(armes, k) ? armes[k]! : null),
  });
  return {
    cle: e.cle, nom: e.nom, resume: (e.donnees.resume as string | undefined) ?? null, version: e.version, origine: e.origine, masque: e.masque,
    donnees, resolu: 'resolu' in r ? r.resolu : null, faute: 'faute' in r ? r.faute : null,
  };
}

/** What a lore sheet shows of the combat sheets (§ 6.6): the one of THIS ship, with its figures, and those that belong to it. */
export interface CombatsDeFiche { fiche: VueCombat | null; rattaches: VueFicheCombat[] }

/** The combat sheets linked to a lore sheet, as its reader may read them: the twin of `profilsDeFiche`, same silence. */
export function combatsDeFiche(db: Db, acteur: Acteur, universId: number, reference: string): CombatsDeFiche {
  exigerOutil(db, acteur, universId, OUTIL_SEANCE);
  const role = exigerRole(db, universId, acteur.compteId);
  const f = resoudreFiche(db, universId, reference, acteur.compteId);
  if (!f || !peutVoirFiche(db, role, f.id, acteur)) throw introuvable();
  const fiche = combatDeFiche(db, acteur, universId, f.cle);
  return { fiche, rattaches: listerFichesCombat(db, acteur, universId, { appartient: f.cle }).filter((c) => c.cle !== fiche?.cle) };
}

/** One element to write: the envelope and its `donnees`, whole. A text left out stays as it is; `null` takes it away. */
export interface ElementAPoser extends Partial<Record<(typeof TEXTES)[number], string | null>> { cle: string; nom: string; donnees: unknown }
export interface ElementPose {
  issue: 'cree' | 'modifie' | 'inchange';
  /** What was noticed without being refused: a link that names no sheet. */
  signalements: Pick<RefusCatalogue, 'champ' | 'raison'>[];
}

/**
 * Writes ONE element of the universe through the import of the catalogue: same checks, same refusals, same replay without a
 * change. What the import does not hold is held here: an element the universe sees, that of its game system included, is
 * written only by whoever gives the version they read. Writing over one of the system replaces it for this universe alone.
 */
export function poserElement(
  db: Db, acteur: Acteur, universId: number, nature: NatureDeSeance, element: ElementAPoser, versionLue: number | undefined,
): ElementPose {
  const systemeId = exigerMeneur(db, acteur, universId);
  return db.transaction((): ElementPose => {
    const avant = resoudreElements(db, universId, OUTIL_SEANCE, nature).find((e) => e.cle === element.cle);
    if (avant && versionLue === undefined) {
      throw new ErreurService('conflit', 'Cette clé existe déjà : lisez cet élément et donnez la version lue.', 'element_existant', 'cle');
    }
    if (!avant && versionLue !== undefined) throw introuvable();
    if (avant && versionLue !== avant.version) {
      throw new ErreurService('conflit', 'Cet élément a changé depuis que vous l\'avez lu. Relisez-le.', 'donnee_modifiee');
    }
    const textes = Object.fromEntries(TEXTES.flatMap((t) => {
      const v = element[t] === undefined ? avant?.donnees[t] : element[t];
      return typeof v === 'string' ? [[t, v]] : [];
    }));
    const r = appliquerCatalogue(db, acteur, { niveau: 'univers', id: universId }, OUTIL_SEANCE, {
      // One element does not make a new edition of the catalogue: its label stays.
      catalogue: OUTIL_SEANCE, version: versionProfils(db, universId, systemeId) ?? 'seance',
      [nature]: [{ cle: element.cle, nom: element.nom, ...textes, donnees: element.donnees }],
    });
    const refus = r.refus[0];
    if (refus) throw new ErreurService('invalide', `Champ « ${refus.champ} » : ${refus.raison}.`, 'element_refuse', refus.champ);
    const c = r.natures[nature]!;
    return {
      issue: c.ajoutes ? 'cree' : c.modifies ? 'modifie' : 'inchange',
      signalements: (r.signalements ?? []).map(({ champ, raison }) => ({ champ, raison })),
    };
  })();
}
