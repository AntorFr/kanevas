import type { Db } from '../../db/db.js';
import { GENRE_COURSE } from '../../outils/swn/seance/elements-course.js';
import { GENRE_ENGAGEMENT } from '../../outils/swn/seance/elements-espace.js';
import { GENRE_RENCONTRE } from '../../outils/swn/seance/elements-sol.js';
import { MODULE_PNJ } from '../../outils/swn/seance/pnj.js';
import { NATURE_VAISSEAUX_COMBAT } from '../../outils/swn/seance/types-combat.js';
import { NATURE_PROFILS } from '../../outils/swn/seance/types-profil.js';
import { MODULE_VAISSEAU } from '../../outils/swn/seance/vaisseau.js';
import { resoudreElements } from '../catalogues.js';
import { surSourceModifiee } from '../crochets-outils.js';
import { roleDe } from '../droits.js';
import { ErreurService, introuvable, refuse } from '../erreurs.js';
import { elementsDeSeance, genresConnus } from '../table/elements.js';
import { contributionsActives, ligneSeance, scenariosDe } from '../table/gardes.js';
import { listerSeances, participantsDe } from '../table/seances.js';
import type { Acteur } from '../types.js';
import { stockageVaisseauxCombat } from './catalogue-combat.js';
import { OUTIL_SEANCE, stockageProfils } from './catalogue-seance.js';
import type { NatureDeSeance } from './portes-seance.js';
import { poserRetraitSeance } from './table-vaisseaux.js';

// What takes an element out of a universe's catalogue of `swn/seance`: deleting one the universe wrote, and giving back the one
// of the game system it had replaced. Both erase a row for good, so both ask the version that was read, and both refuse
// (`element_utilise`) what is still used until the caller says they know it. As the rest of the tidying of a catalogue, they are
// the GM's and they answer while the tool is off.
// The sessions are read through their own services (`services/table/`). This file reaches them, and through them the registry
// of the tools: no declaration of a tool imports it, a tool of an agent loads it at the call.

/** The refusals of these gestures, as `detail` of the error (the `code` a door answers). */
export const REFUS_SUPPRESSION = {
  /** Only the game system has it: it is withdrawn, not deleted. */
  systeme: 'element_systeme',
  /** It stands in place of the one of the game system: it is given back, not deleted. */
  remplace: 'element_remplace',
  /** Nothing to go back to: the game system has no element of this key. */
  sansOriginal: 'sans_original',
  /** A session or another profile uses it, and the caller did not say they know it. */
  utilise: 'element_utilise',
  modifie: 'donnee_modifiee',
} as const;

/** What uses an element of the catalogue. */
export interface UsagesElement {
  /** The sessions still to play, prepared or under way; `ou` says where, in words. A closed one reads nothing again. */
  seances: { cle: string; titre: string; statut: 'preparee' | 'ouverte'; ou: string[] }[];
  /** The profiles that inherit from it, or call it in as a reinforcement. */
  profils: { cle: string; nom: string; lien: 'herite' | 'appelle' }[];
}

const STOCKAGES = { [NATURE_PROFILS]: stockageProfils, [NATURE_VAISSEAUX_COMBAT]: stockageVaisseauxCombat } as const;
/** The kind of participant whose source is an element of the nature. */
const GENRES = { [NATURE_PROFILS]: MODULE_PNJ, [NATURE_VAISSEAUX_COMBAT]: MODULE_VAISSEAU } as const;

const invalide = (champ: string) => new ErreurService('invalide', 'Élément de catalogue invalide.', undefined, champ);
function natureDe(nature: string): NatureDeSeance {
  if (!Object.hasOwn(STOCKAGES, nature)) throw invalide('nature');
  return nature as NatureDeSeance;
}

type Objet = Record<string, unknown>;
const objet = (v: unknown): Objet => (v !== null && typeof v === 'object' && !Array.isArray(v) ? v as Objet : {});
const objets = (v: unknown): Objet[] => (Array.isArray(v) ? v.map(objet) : []);

/** The keys of a nature that an element of preparation names. It is read as it is stored: one that no longer reads still names them. */
function citees(nature: NatureDeSeance, genre: string, donnees: Objet): unknown[] {
  if (nature === NATURE_PROFILS) return genre === GENRE_RENCONTRE ? objets(donnees.lignes).map((l) => l.profil ?? l.pnj) : [];
  const lignes = genre === GENRE_ENGAGEMENT ? donnees.lignes : genre === GENRE_COURSE ? donnees.concurrents : [];
  return objets(lignes).map((l) => objet(l.source).combat);
}
const MOTS: Readonly<Record<string, string>> = { [GENRE_RENCONTRE]: 'combat au sol', [GENRE_ENGAGEMENT]: 'combat spatial', [GENRE_COURSE]: 'course' };

/** Whether something of a profile calls this other one in. */
const appelle = (v: unknown, cle: string): boolean => (Array.isArray(v) ? v.some((x) => appelle(x, cle))
  : v !== null && typeof v === 'object' && (((v as Objet).t === 'invocation' && (v as Objet).profil === cle) || Object.values(v).some((x) => appelle(x, cle))));

/** What uses the element: the caller has checked who asks. */
function usagesDe(db: Db, acteur: Acteur, universId: number, nature: NatureDeSeance, cle: string): UsagesElement {
  const profils: UsagesElement['profils'] = [];
  // Taking a base away breaks its heirs, and theirs: a session that plays one of them uses the base too. `null`: itself.
  const par = new Map<string, string | null>([[cle, null]]);
  if (nature === NATURE_PROFILS) {
    const tous = resoudreElements(db, universId, OUTIL_SEANCE, NATURE_PROFILS).filter((e) => e.cle !== cle).map((e) => ({ cle: e.cle, nom: e.nom, profil: objet(e.donnees.donnees) }));
    for (const e of tous) {
      if (e.profil.base === cle) profils.push({ cle: e.cle, nom: e.nom, lien: 'herite' });
      else if (appelle(e.profil, cle)) profils.push({ cle: e.cle, nom: e.nom, lien: 'appelle' });
    }
    // A Map visits what is added to it on the way: the whole descent, each heir once.
    for (const base of par.keys()) for (const e of tous) if (e.profil.base === base && !par.has(e.cle)) par.set(e.cle, e.nom);
  }
  const dit = (quoi: string, nom: string, source: string) => `${quoi} « ${nom} »${par.get(source) == null ? '' : `, par « ${par.get(source)} »`}`;

  const genres = genresConnus(contributionsActives(db, universId));
  const seances: UsagesElement['seances'] = [];
  let curseur: string | undefined;
  do {
    const page = listerSeances(db, acteur, universId, curseur);
    for (const s of page.seances) {
      if (s.statut === 'close') continue;
      const ligne = ligneSeance(db, universId, s.cle);
      const elements = elementsDeSeance(db, ligne, scenariosDe(db, ligne.id), [], genres).flatMap((e) => citees(nature, e.genre, e.donnees)
        .flatMap((c) => (typeof c === 'string' && par.has(c) ? [dit(MOTS[e.genre]!, typeof e.donnees.titre === 'string' ? e.donnees.titre : e.cle, c)] : [])));
      const participants = participantsDe(db, ligne.id)
        .flatMap((p) => (p.genre === GENRES[nature] && p.source !== null && par.has(p.source) ? [dit('participant', p.nom, p.source)] : []));
      const ou = [...new Set([...elements, ...participants])];
      if (ou.length > 0) seances.push({ cle: s.cle, titre: s.titre, statut: s.statut, ou });
    }
    curseur = page.curseur ?? undefined;
  } while (curseur !== undefined);
  return { seances, profils };
}

/** A GM of the universe, as for every tidying of a catalogue; the game system of the universe. */
function garde(db: Db, acteur: Acteur, universId: number): number {
  if (roleDe(db, universId, acteur.compteId) !== 'mj') throw introuvable();
  if (acteur.modeJoueur) throw refuse();
  const { systeme_id: systemeId } = db.prepare('SELECT systeme_id FROM univers WHERE id = ?').get(universId) as { systeme_id: number | null };
  if (systemeId === null) throw introuvable();
  return systemeId;
}

/** What uses an element the universe sees, so that a screen says it before the gesture. `introuvable` for an unknown key. */
export function usagesElement(db: Db, acteur: Acteur, universId: number, nature: string, cle: string): UsagesElement {
  const systemeId = garde(db, acteur, universId);
  const n = natureDe(nature);
  if (!STOCKAGES[n].lirePar(db, { universId }, n, cle) && !STOCKAGES[n].lirePar(db, { systemeId }, n, cle)) throw introuvable();
  return usagesDe(db, acteur, universId, n, cle);
}

/** `version`: the one that was read. `confirme`: whoever asks knows what uses the element, and goes on. */
export interface DemandeSuppression { version: number; confirme?: boolean }

const liste = (noms: readonly string[]): string => noms.map((n) => `« ${n} »`).join(', ');
/** The refusal names who uses it: an agent that has no list to read learns it here. */
function direUsages({ seances, profils }: UsagesElement): string {
  return [
    ...(seances.length > 0 ? [`séances à jouer : ${seances.map((s) => `« ${s.titre} » (${s.ou.join(' ; ')})`).join(', ')}`] : []),
    ...(profils.length > 0 ? [`profils : ${liste(profils.map((p) => p.nom))}`] : []),
  ].join(' ; ');
}

/** Erases the universe's row. `original`: the one of the game system takes its place again, else nothing does. */
function effacer(db: Db, acteur: Acteur, universId: number, nature: string, cle: string, demande: DemandeSuppression, original: boolean): void {
  db.transaction(() => {
    const systemeId = garde(db, acteur, universId);
    const n = natureDe(nature);
    if (!Number.isInteger(demande.version) || demande.version < 1) throw invalide('version');
    if (demande.confirme !== undefined && typeof demande.confirme !== 'boolean') throw invalide('confirme');
    const sien = STOCKAGES[n].lirePar(db, { universId }, n, cle);
    const systeme = STOCKAGES[n].lirePar(db, { systemeId }, n, cle);
    const refus = (message: string, detail: string) => new ErreurService('invalide', message, detail, 'cle');
    if (!sien) {
      if (!systeme) throw introuvable();
      throw refus(original ? 'Cet élément est déjà celui du système de jeu.' : 'Cet élément vient du système de jeu : il ne se supprime pas, il se retire de cet univers.', REFUS_SUPPRESSION.systeme);
    }
    if (original && !systeme) throw refus('Cet élément n’a pas d’original dans le système de jeu : il se supprime.', REFUS_SUPPRESSION.sansOriginal);
    if (!original && systeme) throw refus('Cet élément remplace celui du système de jeu : revenez à l’original.', REFUS_SUPPRESSION.remplace);
    if (sien.version !== demande.version) throw new ErreurService('conflit', "Cet élément a changé depuis que vous l'avez ouvert.", REFUS_SUPPRESSION.modifie);
    if (demande.confirme !== true) {
      const usages = usagesDe(db, acteur, universId, n, cle);
      if (usages.seances.length + usages.profils.length > 0) {
        throw new ErreurService('conflit', `Cet élément sert encore (${direUsages(usages)}). Rien n’a été effacé : confirmez pour continuer.`, REFUS_SUPPRESSION.utilise);
      }
    }
    STOCKAGES[n].supprimer(db, universId, cle);
    // Withdrawn before it was replaced, the original would come back withdrawn.
    if (original) poserRetraitSeance(db, universId, n, cle, false);
    surSourceModifiee.appeler(db, acteur.compteId, universId, OUTIL_SEANCE);
  })();
}

/** Deletes an element the universe wrote itself. */
export const supprimerElement = (db: Db, acteur: Acteur, universId: number, nature: string, cle: string, demande: DemandeSuppression): void =>
  effacer(db, acteur, universId, nature, cle, demande, false);

/** Gives an element replaced in the universe back to the one of the game system, hidden or withdrawn no more. */
export const revenirOriginal = (db: Db, acteur: Acteur, universId: number, nature: string, cle: string, demande: DemandeSuppression): void =>
  effacer(db, acteur, universId, nature, cle, demande, true);
