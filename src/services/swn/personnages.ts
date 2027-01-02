import type { Db } from '../../db/db.js';
import type { BlocFiche } from '../../outils/declaration.js';
import {
  appliquerAction, calculer, departDe, ETAPES_CREATION, etapesCreation, etapesNiveau, fautes, fautesCreation, lireChoix, lireEtatJeu, normaliserJeu, NATURES, resumerCreation,
  type ActionNiveau, type Catalogue, type ChoixCreation, type Entree, type Histoire, type Jeu, type Nature, type Reglages, type Resultat,
} from '../../outils/swn/personnages/index.js';
import { calculerEtat } from '../../outils/swn/personnages/calcul.js';
import { compBonusDe, indexer, SANS_PROGRESSION } from '../../outils/swn/personnages/indexation.js';
import { resoudreElements } from '../catalogues.js';
import { brancherCrochetsPersonnages, declarationPersonnages } from './catalogue-personnages.js';
import { cleFicheValide, CLE_FICHE_MAX, slug, suffixer } from '../cles-forme.js';
import { peutVoirFiche, roleDe, vueMJ } from '../droits.js';
import { estImage, lisiblePar } from '../fichiers-lecture.js';
import type { FichierRow } from '../fichiers.js';
import { ErreurActionPersonnage, ErreurService, introuvable, refuse } from '../erreurs.js';
import { ecrire, type DetailLigne, type LigneHistorique, type LigneRow } from '../historique.js';
import { brancherPersonnagesAuCoeur } from '../crochets-personnages.js';
import { lireLigneOutil, resoudreOutil } from '../outils.js';
import type { Acteur, Role } from '../types.js';

// The characters of the tool `swn/personnages` (kanevas-personnages-socle, AD-personnages-4, 5, socle-2 to 5).
// Only this file reads or writes `swn_personnages*` (AD-2, a source-scan test) — except `swn_personnages_retraits`, which
// `catalogue-personnages.ts` reads and writes (withdrawals of the catalogue) — and it holds the one guard `peut` (AD-personnages-5):
// no other file tests a role against a character. The module (`outils/swn/personnages/`) computes; the catalogue is resolved here,
// through `services/catalogues.ts`, for the two levels.

export const OUTIL_PERSONNAGES = 'swn/personnages';

// ---- who may do what (AD-personnages-5, AD-personnages-socle-4) ----

/** The closed list of gestures (AD-personnages-5). */
export const GESTES = [
  'lire', 'jouer', 'equiper', 'monter', 'modifier_creation', 'identite', 'supprimer', 'creer',
  'xp', 'lier', 'libre', 'relancer', 'importer',
] as const;
export type Geste = (typeof GESTES)[number];

/** The ten gestures a view carries under `droits`; `lire` is the view itself, `creer` and `importer` belong to no character. */
export const GESTES_DROITS = ['jouer', 'equiper', 'monter', 'modifier_creation', 'identite', 'supprimer', 'xp', 'lier', 'libre', 'relancer'] as const;

/** What `reponse` reads: the facts of one request, nothing else. */
export interface Faits {
  /** The role in the character's universe, read from `membres` at this request; `null` = no role there (non-member, other universe). */
  role: Role | null;
  /** The actor plays in Player mode. */
  modeJoueur: boolean;
  /** The actor is the account linked to the character (`compte_id`), a member of its universe. */
  lie: boolean;
}

/** The table of AD-personnages-5: who answers yes to a gesture, the linked player and/or the GM (outside Player mode). */
export const TABLE_DES_REPONSES: Readonly<Record<Geste, { lie: boolean; mj: boolean }>> = {
  lire: { lie: true, mj: true },
  jouer: { lie: true, mj: true },
  equiper: { lie: true, mj: true },
  monter: { lie: true, mj: true },
  modifier_creation: { lie: true, mj: true },
  identite: { lie: true, mj: true },
  supprimer: { lie: true, mj: true },
  creer: { lie: true, mj: true },
  xp: { lie: false, mj: true },
  lier: { lie: false, mj: true },
  libre: { lie: false, mj: true },
  relancer: { lie: false, mj: true },
  importer: { lie: false, mj: true },
};

/** The answer of the table to the facts: a pure function, played cell by cell. */
export function reponse(faits: Faits, geste: Geste): boolean {
  const cellule = TABLE_DES_REPONSES[geste];
  if (cellule === undefined || faits.role === null) return false;
  if (cellule.mj && faits.role === 'mj' && !faits.modeJoueur) return true;
  return cellule.lie && faits.lie;
}

/** What `peut` needs to know of a character: its universe and its linked account (`null` = « sans joueur »). */
export interface RefPersonnage { universId: number; compteId: number | null }

/** The one guard: reads the role of this request, then hands the facts to `reponse`. */
export function peut(db: Db, acteur: Acteur, personnage: RefPersonnage, geste: Geste): boolean {
  const role = roleDe(db, personnage.universId, acteur.compteId);
  return reponse({
    role,
    modeJoueur: acteur.modeJoueur === true,
    lie: role !== null && personnage.compteId !== null && personnage.compteId === acteur.compteId,
  }, geste);
}

// ---- the row ----

interface LignePersonnage {
  id: number; univers_id: number; cle: string; fiche_id: number | null; compte_id: number | null; libre: number;
  histoire: string; etat_jeu: string; xp: number; credits: number;
  version_reglages: string | null; version_catalogue: string | null; resultat: string | null; version: number; version_jeu: number;
  portrait_import: number | null; fiche_import: number | null;
}

const ligneDe = (db: Db, universId: number, id: number): LignePersonnage | undefined =>
  db.prepare('SELECT * FROM swn_personnages WHERE id = ? AND univers_id = ?').get(id, universId) as LignePersonnage | undefined;
const refDe = (l: LignePersonnage): RefPersonnage => ({ universId: l.univers_id, compteId: l.compte_id });

/**
 * A character the caller may read, else the one `introuvable` of an absent address: no role, an unknown id, an id of another
 * universe and a hidden character are the same answer (AD-personnages-socle-3).
 */
function lisible(db: Db, acteur: Acteur, universId: number, personnageId: number): LignePersonnage {
  const l = Number.isInteger(personnageId) ? ligneDe(db, universId, personnageId) : undefined;
  if (!l || !peut(db, acteur, refDe(l), 'lire')) throw introuvable();
  return l;
}
/** For the journal's reader (`services/historique.ts`): throws `introuvable` unless `peut(lire)` holds now. */
export function exigerPersonnageLisible(db: Db, acteur: Acteur, universId: number, personnageId: number): void {
  lisible(db, acteur, universId, personnageId);
}

// ---- catalogue and settings (AD-personnages-socle-2) ----

const v = (x: string | number | null | undefined) => x ?? 0;

/** The versions of the catalogue (system level, universe level) and of the settings, as stored on a character (B-94). */
export function versionsDe(db: Db, universId: number): { catalogue: string; reglages: string } {
  const u = db.prepare('SELECT systeme_id FROM univers WHERE id = ?').get(universId) as { systeme_id: number | null } | undefined;
  const systemeId = u?.systeme_id ?? null;
  const sys = (cle: string) => systemeId === null ? undefined : lireLigneOutil(db, { niveau: 'systeme', id: systemeId }, cle);
  const uni = (cle: string) => lireLigneOutil(db, { niveau: 'univers', id: universId }, cle);
  const module = OUTIL_PERSONNAGES.split('/')[0]!;
  return {
    catalogue: `${v(sys(OUTIL_PERSONNAGES)?.version_catalogue)}.${v(uni(OUTIL_PERSONNAGES)?.version_catalogue)}`,
    reglages: `${v(uni(module)?.version_reglages)}.${v(sys(module)?.version_reglages)}/${v(uni(OUTIL_PERSONNAGES)?.version_reglages)}.${v(sys(OUTIL_PERSONNAGES)?.version_reglages)}`,
  };
}

/**
 * The nine natures at the two levels, one object for the calculation and for `GET …/catalogue` (no guard: the callers hold theirs).
 * The progression is kept even hidden: the browser computes on the table the server used (AD-personnages-progression-4).
 */
function catalogueResolu(db: Db, universId: number, inclureMasques = true): Catalogue {
  const natures: Catalogue['natures'] = {};
  for (const nature of NATURES) {
    natures[nature] = resoudreElements(db, universId, OUTIL_PERSONNAGES, nature, { declaree: declarationPersonnages, inclureMasques: inclureMasques || nature === 'progression' }).map((r): Entree => {
      const d = r.donnees as Record<string, unknown>;
      return {
        cle: r.cle, nom: r.nom,
        nom_en: (d.nom_en as string | undefined) ?? null, description: (d.description as string | undefined) ?? null,
        resume: (d.resume as string | undefined) ?? null, source: (d.source as string | undefined) ?? null,
        donnees: (d.donnees as Record<string, any> | undefined) ?? {},
      };
    });
  }
  return { version: versionsDe(db, universId).catalogue, natures };
}

const clesVisibles = (db: Db, universId: number, nature: string): Set<string> =>
  new Set(resoudreElements(db, universId, OUTIL_PERSONNAGES, nature, { declaree: declarationPersonnages, inclureMasques: false }).map((r) => r.cle));
const competencesVisibles = (db: Db, universId: number): Set<string> => clesVisibles(db, universId, 'competences');

/**
 * The keys a reader who is not a GM outside player mode may be offered, or may name to an action (AD-personnages-monter-9). A
 * talent whose bonus skills are all hidden is hidden with them: choosing it would hand over one of them. So is a technique of a
 * hidden discipline the character does not hold (`fiche`): its offer and its refusals would name the discipline.
 */
function visiblesDe(db: Db, universId: number, fiche: Resultat['fiche']): { competences: Set<string>; techniques: Set<string>; talents: Set<string> } {
  const competences = competencesVisibles(db, universId), techniques = clesVisibles(db, universId, 'techniques'), talents = clesVisibles(db, universId, 'talents');
  const ix = indexer(catalogueResolu(db, universId));
  for (const cle of talents) {
    const bonus = ix.tal[cle] ? compBonusDe(ix, ix.tal[cle]) : [];
    if (bonus.length > 0 && !bonus.some((c) => competences.has(c))) talents.delete(cle);
  }
  const tenues = new Set<string>((fiche.competences ?? []).map((c: { cle: string }) => c.cle));
  for (const cle of techniques) {
    const discipline = ix.tech[cle]?.discipline;
    if (discipline && ix.comp[discipline] && !competences.has(discipline) && !tenues.has(discipline)) techniques.delete(cle);
  }
  return { competences, techniques, talents };
}

/**
 * The options of a sheet for a reader who is not a GM outside player mode: the offers (skills, techniques, free-technique
 * choices, talents and their bonus skills) that name a hidden element are dropped. The sheet itself keeps the hidden elements the
 * character carries (V-3).
 */
function sansMasques(db: Db, universId: number, options: Resultat['options'], fiche: Resultat['fiche']): Resultat['options'] {
  if (!options) return options;
  const visibles = visiblesDe(db, universId, fiche);
  const garde = (liste: any, ok: Set<string>) => (Array.isArray(liste) ? liste.filter((o) => ok.has(o.id)) : liste);
  const talentsVisibles = (liste: any) => (Array.isArray(liste)
    ? liste.filter((o) => visibles.talents.has(o.id) && (!o.competence || visibles.competences.has(o.competence)))
      .map((o) => (Array.isArray(o.bonus) ? { ...o, bonus: o.bonus.filter((c: string) => visibles.competences.has(c)) } : o))
    : liste);
  const o = { ...options };
  o.competences = garde(o.competences, visibles.competences);
  o.techniques = garde(o.techniques, visibles.techniques);
  if (o.gratuites) o.gratuites = { ...o.gratuites, choix: garde(o.gratuites.choix, visibles.techniques) };
  if (o.talents) o.talents = { ...o.talents, permis: talentsVisibles(o.talents.permis), exclus: talentsVisibles(o.talents.exclus) };
  return o;
}

/** The resolved catalogue of the universe's system for a member, `{version, natures}` (the `version` is `version_catalogue`). */
export function catalogueDe(db: Db, acteur: Acteur, universId: number): Catalogue {
  const role = roleDe(db, universId, acteur.compteId);
  if (role === null) throw introuvable();
  // Hidden elements stay in a character's calculation (V-3) but never leave in this answer, except for a GM outside player mode.
  return catalogueResolu(db, universId, vueMJ(role, acteur));
}

/**
 * The settings every calculation reads: their version and the house rule `report_au_dela_de_18` (AD-personnages-creer-4). A
 * universe the tool does not apply to keeps the module's default.
 */
export function reglagesDe(db: Db, universId: number): Reglages {
  const version = versionsDe(db, universId).reglages;
  try {
    const report = resoudreOutil(db, universId, OUTIL_PERSONNAGES).reglages.report_au_dela_de_18?.valeur;
    return { version, ...(typeof report === 'string' ? { report_au_dela_de_18: report } : {}) };
  } catch (e) {
    if (e instanceof ErreurService && e.code === 'introuvable') return { version };
    throw e;
  }
}

const parse = <T>(texte: string | null, defaut: T): T => {
  if (texte === null) return defaut;
  try { return JSON.parse(texte) as T; } catch { return defaut; }
};

/** The cache of a computation: the rules mark is recomputed at each read, never stored (AD-personnages-monter-7). */
const enCache = (r: Resultat): string => {
  // What only the sheet's page shows of a level is recomputed at each read too.
  const fiche = { ...r.fiche };   // the other keys keep their order
  delete fiche.etapes;
  delete fiche.pv_niveau;
  if (fiche.talents) fiche.talents = fiche.talents.map(({ pris_au: _, ...t }: Record<string, unknown>) => t);
  const options = r.options && { ...r.options };
  if (options) delete options.annulations;
  return JSON.stringify({ ...r, problemes: undefined, fiche, options });
};

/** The module's computation of a row: its history, its columns and its state of play, against the catalogue of now. */
function calculerLigne(db: Db, l: LignePersonnage, bonusOffrables?: ReadonlySet<string>): Resultat {
  const histoire = { ...parse<Histoire>(l.histoire, {} as Histoire), xp: l.xp, credits: l.credits, libre: l.libre === 1 };
  return calculer(histoire, catalogueResolu(db, l.univers_id), reglagesDe(db, l.univers_id), parse<Jeu>(l.etat_jeu, {}), bonusOffrables);
}

/** A write that recalculates is refused without a level progression: an empty calculation would wipe the cached sheet (AD-personnages-progression-3). */
function exigerCalcul(r: Resultat): Resultat {
  if (r.manque === 'progression') throw new ErreurService('invalide', r.erreurs[0]!, 'progression_absente');
  return r;
}

const estPerime = (db: Db, l: LignePersonnage): boolean => {
  const courantes = versionsDe(db, l.univers_id);
  return l.version_catalogue !== courantes.catalogue || l.version_reglages !== courantes.reglages;
};

// ---- placing a character (AD-personnages-socle-5) ----

export interface EntreePersonnage {
  cle?: string;
  nom: string;
  histoire: Histoire;
  etat_jeu?: Jeu;
  xp?: number;
  credits?: number;
  compteId?: number | null;
  /** The import's portrait and sheet, already resolved (AD-import-portrait-1): laid down, and traced as laid down. */
  liens?: LiensImport;
  /** The gesture of the journal line: `creer` (default) or `import` (kanevas-personnages-import, AD-personnages-import-5). */
  geste?: 'creer' | 'import';
}

const MAX_NIVEAUX = 20;
const MAX_LIGNES_EQUIPEMENT = 200;
const entier = (x: unknown) => typeof x === 'number' && Number.isInteger(x) && x >= 0;

/**
 * The only way to place a character in this slice (the stub seed, the tests): the GM alone (`peut(importer)`), one transaction,
 * the gesture `creer`. The module checks the history; a refusal names the entry or the rule and writes nothing.
 */
export function poserPersonnage(db: Db, acteur: Acteur, universId: number, entree: EntreePersonnage): { id: number; cle: string } {
  return ecrire(db, acteur.compteId, () => {
    if (roleDe(db, universId, acteur.compteId) === null) throw introuvable();
    if (!peut(db, acteur, { universId, compteId: null }, 'importer')) throw refuse();
    const nom = typeof entree?.nom === 'string' ? entree.nom.trim() : '';
    if (nom.length < 1 || nom.length > 120) throw new ErreurService('invalide', 'Le nom doit faire de 1 à 120 caractères.', undefined, 'nom');
    const h = entree.histoire as Histoire | undefined;
    if (h === null || typeof h !== 'object' || Array.isArray(h) || typeof h.classe !== 'string') {
      throw new ErreurService('invalide', "L'histoire du personnage est illisible.", undefined, 'histoire');
    }
    if ((h.niveaux?.length ?? 0) > MAX_NIVEAUX) throw new ErreurService('invalide', `Au plus ${MAX_NIVEAUX} niveaux.`, undefined, 'histoire');
    if ((h.equipement?.length ?? 0) > MAX_LIGNES_EQUIPEMENT) throw new ErreurService('invalide', `Au plus ${MAX_LIGNES_EQUIPEMENT} lignes d'équipement.`, undefined, 'histoire');
    const xp = entree.xp ?? 0, credits = entree.credits ?? 0;
    if (!entier(xp)) throw new ErreurService('invalide', "L'expérience est un entier positif ou nul.", undefined, 'xp');
    if (!entier(credits)) throw new ErreurService('invalide', 'Les crédits sont un entier positif ou nul.', undefined, 'credits');
    const compteId = entree.compteId ?? null;
    if (compteId !== null && roleDe(db, universId, compteId) === null) {
      throw new ErreurService('invalide', "Ce compte n'est pas membre de l'univers.", undefined, 'compteId');
    }
    return insererPersonnage(db, universId, { ...entree, nom, histoire: h, xp, credits, compteId });
  }, entree.geste ?? 'creer');
}

/** The insertion `poserPersonnage` and « Créer » share: inside the caller's write, whose right and entry are already checked. */
function insererPersonnage(db: Db, universId: number,
  entree: Omit<EntreePersonnage, 'geste'> & { xp: number; credits: number; compteId: number | null },
  refusees: (r: Resultat) => string[] = (r) => r.erreurs): { id: number; cle: string } {
  const { nom, histoire: h, xp, credits, compteId } = entree;
  const prise = db.prepare('SELECT 1 FROM swn_personnages WHERE univers_id = ? AND cle = ?');
  let cle: string;
  if (entree.cle !== undefined) {
    if (!cleFicheValide(entree.cle) || entree.cle.length > 64) throw new ErreurService('invalide', 'Clé invalide.', undefined, 'cle');
    if (prise.get(universId, entree.cle) !== undefined) throw new ErreurService('conflit', 'Cette clé est déjà prise.', 'cle_prise');
    cle = entree.cle;
  } else cle = suffixer(slug(nom) || 'personnage', Math.min(64, CLE_FICHE_MAX), (c) => prise.get(universId, c) !== undefined);

  // xp, credits and « modification libre » are columns, never part of the stored history.
  const { xp: _xp, credits: _credits, libre: _libre, ...histoireStockee } = h;
  const { portrait, fiche } = entree.liens ?? {};
  const histoire: Histoire = { ...histoireStockee, identite: { ...h.identite, nom, ...(portrait === undefined ? {} : { portrait }) } };
  const jeu = entree.etat_jeu ?? {};
  const catalogue = catalogueResolu(db, universId);
  const reglages = reglagesDe(db, universId);
  const resultat = calculer({ ...histoire, xp, credits, libre: false }, catalogue, reglages, jeu);
  const refusee = refusees(resultat)[0];
  if (refusee !== undefined) throw new ErreurService('invalide', refusee, 'histoire_invalide', 'histoire');
  const versions = versionsDe(db, universId);
  const id = Number(db.prepare(`INSERT INTO swn_personnages
    (univers_id, cle, compte_id, histoire, etat_jeu, xp, credits, version_reglages, version_catalogue, resultat,
      fiche_id, portrait_import, fiche_import)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
    .run(universId, cle, compteId, JSON.stringify(histoire), JSON.stringify(jeu), xp, credits, versions.reglages, versions.catalogue,
      enCache(resultat), fiche ?? null, portrait ?? null, fiche ?? null).lastInsertRowid);
  return { id, cle };
}

// ---- import (kanevas-personnages-import, AD-personnages-import-4, 5) ----

/** What the import compares: the stored history without its portrait, the columns, the keys of the levels. */
export interface PersonnageStocke { id: number; histoire: Histoire; xp: number; credits: number }

/** A character of the universe by its own key, for the import: `undefined` when absent. */
export function personnageParCle(db: Db, universId: number, cle: string): PersonnageStocke | undefined {
  const l = db.prepare('SELECT * FROM swn_personnages WHERE univers_id = ? AND cle = ?').get(universId, cle) as LignePersonnage | undefined;
  return l ? { id: l.id, histoire: parse<Histoire>(l.histoire, {} as Histoire), xp: l.xp, credits: l.credits } : undefined;
}

/**
 * The first error of the module for a history against the catalogue of now, `null` when it computes (an imported base is taken
 * as given). The stored state of play is the one used for an existing character.
 */
export function erreurDeHistoire(db: Db, universId: number, histoire: Histoire, xp: number, credits: number, jeu: Jeu = {}): string | null {
  const r = calculer({ ...histoire, xp, credits, libre: false }, catalogueResolu(db, universId), reglagesDe(db, universId), jeu);
  return r.erreurs[0] ?? null;
}

// ---- the portrait and the sheet of an import (kanevas-personnage-import-portrait, AD-import-portrait-1) ----

export type ChampImport = 'portrait' | 'fiche';
/** The values an element names, already resolved in the universe; an absent one leaves the stored value without a word. */
export interface LiensImport { portrait?: number; fiche?: number }
export interface AvertissementImport { champ: ChampImport; raison: string }

const GARDE: Record<ChampImport, { choisi: string; retire: string }> = {
  portrait: { choisi: "Portrait gardé : il a été choisi à l'écran.", retire: "Portrait laissé vide : il a été retiré à l'écran." },
  fiche: {
    choisi: "Fiche de la base gardée : elle a été reliée à l'écran.",
    retire: "Fiche de la base laissée vide : elle a été déliée à l'écran.",
  },
};

/** Whether another character than `saufId` holds the sheet (one character per sheet), for the import's check of an element. */
export function ficheDunAutrePersonnage(db: Db, ficheId: number, saufId: number | null): boolean {
  return db.prepare('SELECT 1 FROM swn_personnages WHERE fiche_id = ? AND id IS NOT ?').get(ficheId, saufId) !== undefined;
}

/**
 * What the import makes of a row for the values it asks: the screen's choice is what differs from the trace of the last
 * import (both empty included), and is kept with a warning. A portrait whose file no longer exists counts as none.
 */
function arbitrerLiens(db: Db, l: LignePersonnage, liens: LiensImport) {
  const avertissements: AvertissementImport[] = [];
  const arbitrer = (champ: ChampImport, garde: number | null, trace: number | null, voulu: number | undefined) => {
    if (voulu === undefined) return { pose: false, trace };
    if (garde === voulu) return { pose: false, trace: voulu };
    if (garde === trace) return { pose: true, trace: voulu };
    avertissements.push({ champ, raison: GARDE[champ][garde === null ? 'retire' : 'choisi'] });
    return { pose: false, trace };
  };
  const histoire = parse<Histoire>(l.histoire, {} as Histoire);
  const stocke = histoire.identite?.portrait;
  const existe = typeof stocke === 'number'
    && db.prepare('SELECT 1 FROM fichiers WHERE id = ? AND univers_id = ?').get(stocke, l.univers_id) !== undefined;
  const portrait = arbitrer('portrait', existe ? stocke as number : null, l.portrait_import, liens.portrait);
  const fiche = arbitrer('fiche', l.fiche_id, l.fiche_import, liens.fiche);
  return {
    /** The portrait of the history after the import: the asked one when laid down, else the stored one as it stands. */
    portrait: portrait.pose ? liens.portrait : stocke,
    ficheId: fiche.pose ? liens.fiche! : l.fiche_id,
    traces: { portrait: portrait.trace, fiche: fiche.trace },
    posePortrait: portrait.pose,
    pose: portrait.pose || fiche.pose,
    avertissements,
  };
}

const ligneAImporter = (db: Db, acteur: Acteur, personnageId: number): LignePersonnage => {
  const l = db.prepare('SELECT * FROM swn_personnages WHERE id = ?').get(personnageId) as LignePersonnage | undefined;
  if (!l) throw introuvable();
  if (!peut(db, acteur, refDe(l), 'importer')) throw refuse();
  return l;
};

/**
 * The import's replay of an unchanged character: only the portrait and the sheet, nothing computed, the cache untouched.
 * `version` moves with the portrait (it is in the history), not for the sheet alone. `pose` says whether a value was laid down;
 * a trace alone writes no line of the history.
 */
export function poserLiensImport(db: Db, acteur: Acteur, personnageId: number, liens: LiensImport):
  { pose: boolean; avertissements: AvertissementImport[] } {
  return ecrire(db, acteur.compteId, () => {
    const l = ligneAImporter(db, acteur, personnageId);
    const a = arbitrerLiens(db, l, liens);
    let histoire = l.histoire;
    if (a.posePortrait) {
      const h = parse<Histoire>(l.histoire, {} as Histoire);
      histoire = JSON.stringify({ ...h, identite: { ...h.identite, portrait: a.portrait } });
    }
    db.prepare('UPDATE swn_personnages SET histoire = ?, fiche_id = ?, portrait_import = ?, fiche_import = ?, version = version + ? WHERE id = ?')
      .run(histoire, a.ficheId, a.traces.portrait, a.traces.fiche, a.posePortrait ? 1 : 0, personnageId);
    return { pose: a.pose, avertissements: a.avertissements };
  }, 'import');
}

/**
 * The import's replay of a character that differs (the caller checked the advancement is kept): history, `xp` and `credits`
 * written with the portrait and the sheet in one write, `version` bumped, the cache and the versions recomputed; the stored
 * portrait is kept unless the file's is laid down; `etat_jeu`, the player and « libre » are never touched. The gesture is `import`.
 */
export function remplacerParImport(db: Db, acteur: Acteur, personnageId: number,
  entree: { histoire: Histoire; xp: number; credits: number; liens?: LiensImport }): { avertissements: AvertissementImport[] } {
  return ecrire(db, acteur.compteId, () => {
    const l = ligneAImporter(db, acteur, personnageId);
    const a = arbitrerLiens(db, l, entree.liens ?? {});
    const { xp: _xp, credits: _credits, libre: _libre, ...fichier } = entree.histoire;
    const histoire: Histoire = { ...fichier, identite: { ...fichier.identite, ...(a.portrait === undefined ? {} : { portrait: a.portrait }) } };
    const resultat = calculer({ ...histoire, xp: entree.xp, credits: entree.credits, libre: l.libre === 1 }, catalogueResolu(db, l.univers_id),
      reglagesDe(db, l.univers_id), parse<Jeu>(l.etat_jeu, {}));
    if (resultat.erreurs.length > 0) throw new ErreurService('invalide', resultat.erreurs[0]!, 'histoire_invalide', 'histoire');
    const versions = versionsDe(db, l.univers_id);
    db.prepare(`UPDATE swn_personnages SET histoire = ?, xp = ?, credits = ?, version_reglages = ?, version_catalogue = ?, resultat = ?,
      fiche_id = ?, portrait_import = ?, fiche_import = ?, version = version + 1 WHERE id = ?`)
      .run(JSON.stringify(histoire), entree.xp, entree.credits, versions.reglages, versions.catalogue, enCache(resultat),
        a.ficheId, a.traces.portrait, a.traces.fiche, personnageId);
    return { avertissements: a.avertissements };
  }, 'import');
}

// ---- play (kanevas-personnages-jouer, AD-personnages-jouer-3) ----

/** A JSON text with its keys sorted, to compare two states of play whatever the order they were written in. */
const canonique = (x: unknown): string => JSON.stringify(x, (_k, val) =>
  val !== null && typeof val === 'object' && !Array.isArray(val)
    ? Object.fromEntries(Object.entries(val as Record<string, unknown>).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)))
    : val);

/**
 * Replaces the state of play under its counter and answers the view. `peut(jouer)` once; a character the caller cannot read is the
 * same `introuvable` as the reading; a stale `version_jeu` is `conflit` `personnage_modifie`, nothing written. The state is read by
 * the module, normalised against the sheet, written with `version_jeu + 1` (gesture `jeu`); one equal to the stored state after
 * normalisation writes nothing. `version` is neither read nor moved.
 */
export function jouerPersonnage(db: Db, acteur: Acteur, universId: number, personnageId: number,
  entree: { version_jeu: unknown; etat_jeu: unknown }): VuePersonnage {
  ecrire(db, acteur.compteId, () => {
    const l = lisible(db, acteur, universId, personnageId);
    if (!peut(db, acteur, refDe(l), 'jouer')) throw introuvable();
    const versionJeu = entree?.version_jeu;
    if (typeof versionJeu !== 'number' || !Number.isInteger(versionJeu) || versionJeu < 0) {
      throw new ErreurService('invalide', 'La version du jeu est un entier positif ou nul.', undefined, 'version_jeu');
    }
    const lu = lireEtatJeu(entree?.etat_jeu);
    if ('erreur' in lu) throw new ErreurService('invalide', lu.erreur.raison, undefined, lu.erreur.chemin);
    if (versionJeu !== l.version_jeu) throw new ErreurService('conflit', 'Cette fiche a changé', 'personnage_modifie');
    const jeu = normaliserJeu(exigerCalcul(calculerLigne(db, l)).fiche, lu.jeu);
    if (canonique(jeu) === canonique(parse<Jeu>(l.etat_jeu, {}))) return;
    const resultat = calculer({ ...parse<Histoire>(l.histoire, {} as Histoire), xp: l.xp, credits: l.credits, libre: l.libre === 1 },
      catalogueResolu(db, l.univers_id), reglagesDe(db, l.univers_id), jeu);
    db.prepare('UPDATE swn_personnages SET etat_jeu = ?, resultat = ?, version_jeu = version_jeu + 1 WHERE id = ?')
      .run(JSON.stringify(jeu), enCache(resultat), l.id);
  }, 'jeu');
  return lirePersonnage(db, acteur, universId, personnageId);
}

// ---- reading (AD-personnages-socle-3) ----

export interface PersonnageListe {
  id: number; cle: string; nom: string; niveau: number | null; classe: string | null;
  joueur: { nom: string } | null; perime: boolean; portrait: Portrait | null;
}
/** A picture of the library as a reader opens it. */
export interface Image { id: number; url: string }
/** The picture of a character; `deLaFiche` when it is the illustration of the linked sheet (AD-import-portrait-2). */
export type Portrait = Image & { deLaFiche?: true };
/** A skill of the catalogue the character has not learnt, rolled at −1 (B-178). */
export interface CompetenceNonApprise {
  cle: string; nom: string; niveau: -1; attribut: string | null; psychique: false; resume: string | null; description: string | null;
}
export type Droits = Record<(typeof GESTES_DROITS)[number], boolean>;
export interface GestesNiveau {
  /** Whether « passer_niveau » would be accepted, the experience aside (the screen holds it). */
  passer: boolean;
  /** Why dice and typed maximum of the level in progress would be refused, else `null`. */
  refus_pv: string | null;
}

/** Judged by the route's own function (AD-personnages-2): a history naming a missing entry has no `problemes` and still refuses. */
function gestesNiveau(db: Db, l: LignePersonnage, niveau: number | undefined): GestesNiveau {
  const histoire = parse<Histoire>(l.histoire, {} as Histoire);
  const contexte = { catalogue: catalogueResolu(db, l.univers_id), reglages: reglagesDe(db, l.univers_id), xp: l.xp, libre: true };
  const des = niveau === undefined ? null : appliquerAction(histoire, { geste: 'poser_des_pv', niveau, des: Array(niveau).fill(1) }, contexte);
  return {
    passer: !('refus' in appliquerAction(histoire, { geste: 'passer_niveau' }, contexte)),
    refus_pv: des && 'refus' in des ? des.refus.raison : null,
  };
}

export interface VuePersonnage {
  id: number; cle: string; nom: string; joueur: { nom: string } | null;
  fiche: Resultat['fiche']; non_apprises: CompetenceNonApprise[]; options: Resultat['options']; erreurs: string[]; droits: Droits;
  /** The rules mark (B-197): `[]` conforming, one line per problem of the first broken level, `null` when it cannot be judged. */
  problemes: string[] | null;
  /** What the route would refuse of the level's gestures the screen cannot read from `options`: the passing and the dice. */
  gestes_niveau: GestesNiveau;
  /** The catalogue has no level progression: `fiche` is empty (AD-personnages-progression-3); absent otherwise. */
  manque?: 'progression';
  version: number; version_jeu: number; etat_jeu: Jeu; xp: number; credits: number; libre: boolean; perime: boolean;
  ficheDeLaBase: { id: number; titre: string; illustration: Image | null } | null; portrait: Portrait | null;
  /** The identity's notes, plain text (the dialog of « Modifier l'identité… » starts from them). */
  notes: string;
}

const joueurDe = (db: Db, compteId: number | null): { nom: string } | null => {
  if (compteId === null) return null;
  const c = db.prepare('SELECT nom_affiche AS username FROM comptes WHERE id = ?').get(compteId) as { username: string } | undefined;
  return c ? { nom: c.username } : null;
};

/** The characters the caller may read, by name; a player's own, with no count of the others. `resultat` (the cache) is read here only. */
export function listerPersonnages(db: Db, acteur: Acteur, universId: number): { personnages: PersonnageListe[]; brouillon: boolean } {
  if (roleDe(db, universId, acteur.compteId) === null) throw introuvable();
  const lignes = db.prepare('SELECT * FROM swn_personnages WHERE univers_id = ?').all(universId) as LignePersonnage[];
  const versions = versionsDe(db, universId);
  const personnages = lignes.filter((l) => peut(db, acteur, refDe(l), 'lire')).map((l): PersonnageListe => {
    const fiche = parse<Partial<Resultat> | null>(l.resultat, null)?.fiche ?? {};
    const nomHistoire = parse<Histoire>(l.histoire, {} as Histoire).identite?.nom;
    return {
      id: l.id, cle: l.cle, nom: (fiche.identite?.nom as string | undefined) ?? nomHistoire ?? l.cle,
      niveau: typeof fiche.niveau === 'number' ? fiche.niveau : null,
      classe: (fiche.classe?.nom as string | undefined) ?? null,
      joueur: joueurDe(db, l.compte_id), perime: l.version_catalogue !== versions.catalogue || l.version_reglages !== versions.reglages,
      portrait: portraitDe(db, acteur, universId, l),
    };
  });
  personnages.sort((a, b) => a.nom.localeCompare(b.nom, 'fr') || a.id - b.id);
  // Whether the caller has a draft of their own: nothing is ever said of another's (AD-personnages-creer-5).
  return { personnages, brouillon: ligneBrouillon(db, universId, acteur.compteId) !== undefined };
}

/** The file of the portrait the history holds, `undefined` when it names none or the file is gone from the library. */
function portraitPropre(db: Db, l: LignePersonnage): FichierRow | undefined {
  const id = parse<Histoire>(l.histoire, {} as Histoire).identite?.portrait;
  return typeof id === 'number' ? fichierDe(db, l.univers_id, id) : undefined;
}

const fichierDe = (db: Db, universId: number, id: number): FichierRow | undefined =>
  db.prepare('SELECT * FROM fichiers WHERE id = ? AND univers_id = ?').get(id, universId) as FichierRow | undefined;

/** The illustration of a sheet of the universe, whoever reads; a live one (a drawn body) is no file and gives none. */
function illustrationDe(db: Db, universId: number, ficheId: number): FichierRow | undefined {
  const f = db.prepare('SELECT illustration_fichier_id AS id FROM fiches WHERE id = ? AND univers_id = ?').get(ficheId, universId) as
    { id: number | null } | undefined;
  return f?.id === null || f === undefined ? undefined : fichierDe(db, universId, f.id);
}

const imageDe = (universId: number, f: FichierRow): Image => ({ id: f.id, url: `/api/univers/${universId}/fichiers/${f.id}` });

/** The illustration of a sheet for a reader who reads the sheet and opens the file, else null. */
function illustrationLue(db: Db, acteur: Acteur, universId: number, ficheId: number): Image | null {
  const role = roleDe(db, universId, acteur.compteId);
  if (role === null || !peutVoirFiche(db, role, ficheId, acteur)) return null;
  const f = illustrationDe(db, universId, ficheId);
  return f && fichierLisible(db, acteur, f) ? imageDe(universId, f) : null;
}

/**
 * The picture of a character, the one rule of the list and the sheet (AD-import-portrait-2): its own portrait when the file
 * exists, for who may open it and nothing else; without one, the illustration of the linked sheet for who reads that sheet and
 * opens the file.
 */
function portraitDe(db: Db, acteur: Acteur, universId: number, l: LignePersonnage): Portrait | null {
  const propre = portraitPropre(db, l);
  if (propre) return fichierLisible(db, acteur, propre) ? imageDe(universId, propre) : null;
  const illustration = l.fiche_id === null ? null : illustrationLue(db, acteur, universId, l.fiche_id);
  return illustration && { ...illustration, deLaFiche: true };
}

/** A player of the universe who wrote nothing: what « the players see » means (no account has this id). */
const JOUEUR_SANS_PLUME: Acteur = { compteId: -1 };

/**
 * The file of a character's picture at the session table, one for every screen (AD-import-portrait-3): its own portrait when
 * the file exists, else the illustration of its linked sheet only when the players may see it; `null` without either.
 */
export function imageDeTable(db: Db, universId: number, cle: string): number | null {
  const l = db.prepare('SELECT * FROM swn_personnages WHERE univers_id = ? AND cle = ?').get(universId, cle) as LignePersonnage | undefined;
  if (!l) return null;
  const propre = portraitPropre(db, l);
  if (propre) return propre.id;
  if (l.fiche_id === null || !peutVoirFiche(db, 'joueur', l.fiche_id, JOUEUR_SANS_PLUME)) return null;
  const f = illustrationDe(db, universId, l.fiche_id);
  return f?.visibilite === 'joueurs' ? f.id : null;
}

/**
 * The catalogue's skills the sheet does not hold, beside it: the stored sheet keeps the learnt ones only. A psychic skill not
 * learnt cannot be used and is left out; a hidden element is named to a GM outside player mode only.
 */
function nonApprises(db: Db, universId: number, fiche: Resultat['fiche'], inclureMasques: boolean): CompetenceNonApprise[] {
  if (!Array.isArray(fiche.competences)) return [];
  const acquises = new Set(fiche.competences.map((c: { cle: string }) => c.cle));
  return (catalogueResolu(db, universId, inclureMasques).natures.competences ?? [])
    .filter((c) => !acquises.has(c.cle) && !c.donnees?.psychique)
    .map((c): CompetenceNonApprise => ({
      cle: c.cle, nom: c.nom, niveau: -1, attribut: (c.donnees?.attribut as string | undefined) ?? null, psychique: false,
      resume: c.resume ?? null, description: c.description ?? null,
    }));
}

/** The sheet of a character, recomputed from its history and the catalogue of now at each read (a stale cache never reaches it). */
export function lirePersonnage(db: Db, acteur: Acteur, universId: number, personnageId: number): VuePersonnage {
  const l = lisible(db, acteur, universId, personnageId);
  const role = roleDe(db, universId, acteur.compteId);
  const mj = role !== null && vueMJ(role, acteur);
  const r = calculerLigne(db, l, mj ? undefined : competencesVisibles(db, universId));
  const non_apprises = nonApprises(db, universId, r.fiche, mj);
  const options = mj ? r.options : sansMasques(db, universId, r.options, r.fiche);
  // A step is judged on what this reader is offered: a level whose only choices are hidden from him can still be finished.
  const fiche = mj || r.manque ? r.fiche : { ...r.fiche, etapes: etapesNiveau(parse<Histoire>(l.histoire, {} as Histoire), options) };
  const ref = refDe(l);
  const droits = Object.fromEntries(GESTES_DROITS.map((g) => [g, peut(db, acteur, ref, g)])) as Droits;
  const base = l.fiche_id === null || role === null || !peutVoirFiche(db, role, l.fiche_id, acteur) ? undefined
    : db.prepare('SELECT id, titre FROM fiches WHERE id = ? AND univers_id = ?').get(l.fiche_id, universId) as { id: number; titre: string } | undefined;
  const portrait = portraitDe(db, acteur, universId, l);
  const identite = parse<Histoire>(l.histoire, {} as Histoire).identite;
  return {
    id: l.id, cle: l.cle, nom: (r.fiche.identite?.nom as string | undefined) ?? identite?.nom ?? l.cle, joueur: joueurDe(db, l.compte_id),
    fiche, non_apprises, options, erreurs: r.erreurs, problemes: r.problemes, ...(r.manque ? { manque: r.manque } : {}), droits,
    gestes_niveau: gestesNiveau(db, l, r.options?.niveau),
    version: l.version, version_jeu: l.version_jeu, etat_jeu: parse<Jeu>(l.etat_jeu, {}), xp: l.xp, credits: l.credits, libre: l.libre === 1,
    perime: estPerime(db, l),
    ficheDeLaBase: base ? { id: base.id, titre: base.titre, illustration: illustrationLue(db, acteur, universId, base.id) } : null, portrait,
    notes: identite?.notes ?? '',
  };
}

// ---- managing a character (kanevas-personnages-gerer, AD-personnages-gerer-1, 4) ----

const MAX_XP = 1_000_000;
const MAX_NOM = 80;
const MAX_NOTES = 10_000;
/** The one read rule of a file (`lisiblePar`, the core of `fichierLisible`, which `fichiers.ts` would pull into a cycle). */
const fichierLisible = (db: Db, acteur: Acteur, f: FichierRow): boolean => lisiblePar(roleDe(db, f.univers_id, acteur.compteId), acteur, f);

/** A readable character on which the gesture is allowed: `introuvable` when unreadable, `refuse` when readable but not allowed. */
function pourGeste(db: Db, acteur: Acteur, universId: number, personnageId: number, geste: Geste): LignePersonnage {
  const l = lisible(db, acteur, universId, personnageId);
  if (!peut(db, acteur, refDe(l), geste)) throw new ErreurService('refuse', 'Vous ne pouvez pas modifier ce personnage.', 'refuse');
  return l;
}

const perime = (): ErreurService => new ErreurService('conflit', 'Ce personnage a été modifié entre-temps.', 'personnage_modifie');
const exigerVersion = (l: LignePersonnage, version: unknown): void => {
  if (typeof version !== 'number' || !Number.isInteger(version)) throw new ErreurService('invalide', 'Version illisible.', undefined, 'version');
  if (version !== l.version) throw perime();
};

/** Rewrites the cache of a row after a write that moves the calculation; `version` moves with it. */
function recalculer(db: Db, l: LignePersonnage, champs: Partial<Pick<LignePersonnage, 'xp' | 'libre' | 'histoire'>>): void {
  const n = { ...l, ...champs };
  const resultat = exigerCalcul(calculerLigne(db, n));
  const versions = versionsDe(db, l.univers_id);
  const r = db.prepare(`UPDATE swn_personnages SET xp = ?, libre = ?, histoire = ?, version_reglages = ?, version_catalogue = ?, resultat = ?,
    version = version + 1 WHERE id = ? AND version = ?`)
    .run(n.xp, n.libre, n.histoire, versions.reglages, versions.catalogue, enCache(resultat), l.id, l.version);
  if (r.changes !== 1) throw perime();
}

// ---- level actions (kanevas-personnages-monter, AD-personnages-monter-4, 9) ----

/** The body's form: the fields an action names are of their type; what they are worth is the module's to judge. */
function lireAction(brut: unknown): ActionNiveau {
  const faute = (champ: string) => new ErreurService('invalide', 'Action illisible.', undefined, champ);
  if (brut === null || typeof brut !== 'object' || Array.isArray(brut)) throw faute('action');
  const a = brut as Record<string, unknown>;
  if (typeof a.geste !== 'string') throw faute('action.geste');
  for (const k of ['type', 'id', 'competence', 'competence_bonus']) {
    if (a[k] !== undefined && (typeof a[k] !== 'string' || a[k].length > 100)) throw faute(`action.${k}`);
  }
  if (a.niveau !== undefined && !(typeof a.niveau === 'number' && Number.isInteger(a.niveau))) throw faute('action.niveau');
  return a as unknown as ActionNiveau;
}

/**
 * Does the action name an element to take that this reader has no option on? Unknown and hidden are the same answer
 * (AD-personnages-monter-9). Undoing names what the character holds already, which stays (V-3): the module answers it.
 */
function nommeUnElementAbsent(db: Db, l: LignePersonnage, mj: boolean, action: ActionNiveau): boolean {
  const nommes: [keyof ReturnType<typeof visiblesDe>, string | undefined][] = [];
  if (action.geste === 'acheter' && action.type === 'competence') nommes.push(['competences', action.id]);
  if (action.geste === 'acheter' && action.type === 'technique') nommes.push(['techniques', action.id]);
  if (action.geste === 'prendre_technique_gratuite') nommes.push(['techniques', action.id]);
  if (action.geste === 'choisir_talent') {
    nommes.push(['talents', action.id], ['competences', action.competence], ['competences', action.competence_bonus]);
  }
  if (nommes.length === 0) return false;
  const universId = l.univers_id;
  let permis: ReturnType<typeof visiblesDe>;
  if (mj) {
    const n = catalogueResolu(db, universId).natures;
    const cles = (liste: Entree[] | undefined) => new Set((liste ?? []).map((e) => e.cle));
    permis = { competences: cles(n.competences), techniques: cles(n.techniques), talents: cles(n.talents) };
  } else permis = visiblesDe(db, universId, calculerLigne(db, l).fiche);
  return nommes.some(([nature, cle]) => cle !== undefined && !permis[nature].has(cle));
}

/**
 * One level action of the linked player or the GM (`relancer`: the GM alone), under the history's counter, and the view after it.
 * The module edits a copy and judges it; accepted, the history is written and the cache recomputed, the journal line named by the
 * action. `etat_jeu` and `version_jeu` are never touched.
 */
export function agirPersonnage(db: Db, acteur: Acteur, universId: number, personnageId: number,
  entree: { action: unknown; version: unknown }): VuePersonnage {
  const geste = (entree?.action as { geste?: unknown } | null | undefined)?.geste;
  ecrire(db, acteur.compteId, () => {
    lisible(db, acteur, universId, personnageId);
    const action = lireAction(entree?.action);
    const l = pourGeste(db, acteur, universId, personnageId, action.geste === 'relancer' ? 'relancer' : 'monter');
    exigerVersion(l, entree.version);
    // Before the choice is judged: without a progression nothing of the sheet is computed (AD-personnages-progression-3).
    if (!indexer(catalogueResolu(db, l.univers_id)).progression) throw new ErreurService('invalide', SANS_PROGRESSION, 'progression_absente');
    const role = roleDe(db, universId, acteur.compteId)!;
    if (nommeUnElementAbsent(db, l, vueMJ(role, acteur), action)) {
      throw new ErreurActionPersonnage("Ce choix n'existe pas dans le catalogue.", 'action_refusee');
    }
    const issue = appliquerAction(parse<Histoire>(l.histoire, {} as Histoire), action, {
      catalogue: catalogueResolu(db, l.univers_id), reglages: reglagesDe(db, l.univers_id), xp: l.xp, libre: l.libre === 1,
    });
    if ('refus' in issue) throw new ErreurActionPersonnage(issue.refus.raison, issue.refus.code);
    let histoire = JSON.stringify(issue.histoire);
    // The journal's trigger writes a line only for a changed text, and a re-roll that lands on the same dice is still to be
    // traced (B-196): the same history is then written with, or without, a trailing newline.
    if (action.geste === 'relancer' && histoire === l.histoire.trimEnd()) histoire = l.histoire.endsWith('\n') ? histoire : `${histoire}\n`;
    recalculer(db, l, { histoire });
  }, typeof geste === 'string' ? geste : undefined);
  return lirePersonnage(db, acteur, universId, personnageId);
}

/** The GM gives (or takes back, when negative) experience: a non-zero integer, the result within 0 to 1 000 000. */
export function donnerXp(db: Db, acteur: Acteur, universId: number, personnageId: number, entree: { ajout: number; version: number }): void {
  ecrire(db, acteur.compteId, () => {
    const l = pourGeste(db, acteur, universId, personnageId, 'xp');
    const ajout = entree?.ajout;
    if (typeof ajout !== 'number' || !Number.isInteger(ajout) || ajout === 0) {
      throw new ErreurService('invalide', "L'ajout est un entier non nul.", undefined, 'ajout');
    }
    exigerVersion(l, entree.version);
    const xp = l.xp + ajout;
    if (xp < 0 || xp > MAX_XP) throw new ErreurService('invalide', `L'expérience reste entre 0 et ${MAX_XP}.`, undefined, 'ajout');
    recalculer(db, l, { xp });
  }, 'xp');
}

/** The GM links a member of the universe, or nobody. No counter moves (AD-personnages-3). */
export function lierJoueur(db: Db, acteur: Acteur, universId: number, personnageId: number, compteId: number | null): void {
  ecrire(db, acteur.compteId, () => {
    const l = pourGeste(db, acteur, universId, personnageId, 'lier');
    if (compteId !== null && (typeof compteId !== 'number' || !Number.isInteger(compteId) || roleDe(db, universId, compteId) === null)) {
      throw new ErreurService('invalide', "Ce compte n'est pas membre de l'univers.", undefined, 'compteId');
    }
    db.prepare('UPDATE swn_personnages SET compte_id = ? WHERE id = ?').run(compteId, l.id);
  }, 'joueur');
}

/** The GM links a sheet of type `personnage` of the universe that he reads, or none. A sheet serves one character only. */
export function lierFiche(db: Db, acteur: Acteur, universId: number, personnageId: number, ficheId: number | null): void {
  ecrire(db, acteur.compteId, () => {
    const l = pourGeste(db, acteur, universId, personnageId, 'lier');
    if (ficheId !== null) {
      const f = typeof ficheId === 'number' && Number.isInteger(ficheId)
        ? db.prepare('SELECT id, type FROM fiches WHERE id = ? AND univers_id = ?').get(ficheId, universId) as { id: number; type: string } | undefined
        : undefined;
      const role = roleDe(db, universId, acteur.compteId);
      if (!f || f.type !== 'personnage' || role === null || !peutVoirFiche(db, role, f.id, acteur)) {
        throw new ErreurService('invalide', 'Fiche inconnue.', undefined, 'ficheId');
      }
      const autre = db.prepare('SELECT 1 FROM swn_personnages WHERE fiche_id = ? AND id <> ?').get(ficheId, l.id);
      if (autre !== undefined) throw new ErreurService('conflit', 'Cette fiche est déjà reliée à un autre personnage.', 'fiche_deja_liee');
    }
    db.prepare('UPDATE swn_personnages SET fiche_id = ? WHERE id = ?').run(ficheId, l.id);
  }, 'fiche');
}

/** The GM lifts or restores « modification libre »: only `libre` and `version` change. */
export function poserLibre(db: Db, acteur: Acteur, universId: number, personnageId: number, entree: { libre: boolean; version: number }): void {
  ecrire(db, acteur.compteId, () => {
    const l = pourGeste(db, acteur, universId, personnageId, 'libre');
    if (typeof entree?.libre !== 'boolean') throw new ErreurService('invalide', 'Valeur illisible.', undefined, 'libre');
    exigerVersion(l, entree.version);
    recalculer(db, l, { libre: entree.libre ? 1 : 0 });
  }, 'libre');
}

/** Name, notes and portrait, written into the history's identity; the character's `cle` never follows the name. */
export function changerIdentite(db: Db, acteur: Acteur, universId: number, personnageId: number,
  entree: { nom?: string; notes?: string; portrait?: number | null; version: number }): void {
  ecrire(db, acteur.compteId, () => {
    const l = pourGeste(db, acteur, universId, personnageId, 'identite');
    const histoire = parse<Histoire>(l.histoire, {} as Histoire);
    const identite: Record<string, unknown> = { ...histoire.identite };
    if (entree.nom !== undefined) {
      const nom = typeof entree.nom === 'string' ? entree.nom.trim() : '';
      if (nom.length < 1 || nom.length > MAX_NOM) throw new ErreurService('invalide', `Le nom doit faire de 1 à ${MAX_NOM} caractères.`, undefined, 'nom');
      identite.nom = nom;
    }
    if (entree.notes !== undefined) {
      if (typeof entree.notes !== 'string' || entree.notes.length > MAX_NOTES) {
        throw new ErreurService('invalide', `Les notes font au plus ${MAX_NOTES} caractères.`, undefined, 'notes');
      }
      identite.notes = entree.notes;
    }
    if (entree.portrait !== undefined) {
      if (entree.portrait === null) delete identite.portrait;
      else {
        const f = typeof entree.portrait === 'number' && Number.isInteger(entree.portrait)
          ? db.prepare('SELECT * FROM fichiers WHERE id = ? AND univers_id = ?').get(entree.portrait, universId) as FichierRow | undefined : undefined;
        if (!f || !fichierLisible(db, acteur, f)) throw new ErreurService('invalide', 'Fichier inconnu.', undefined, 'portrait');
        if (!estImage(f.type)) throw new ErreurService('invalide', "Ce fichier n'est pas une image.", 'pas_une_image', 'portrait');
        identite.portrait = f.id;
      }
    }
    exigerVersion(l, entree.version);
    recalculer(db, l, { histoire: JSON.stringify({ ...histoire, identite }) });
  }, 'identite');
}

/** The guard of a portrait added from the library (AD-personnages-gerer-2): `introuvable` when unreadable, `refuse` when `identite` is not allowed. */
export function exigerIdentite(db: Db, acteur: Acteur, universId: number, personnageId: number): void {
  pourGeste(db, acteur, universId, personnageId, 'identite');
}

/** The GM or the linked player deletes the character; the journal's trigger keeps the whole row. The sheet of the base stays. */
export function supprimerPersonnage(db: Db, acteur: Acteur, universId: number, personnageId: number): void {
  ecrire(db, acteur.compteId, () => {
    const l = pourGeste(db, acteur, universId, personnageId, 'supprimer');
    db.prepare('DELETE FROM swn_personnages WHERE id = ?').run(l.id);
  }, 'supprimer');
}

/** Hook of `retirerMembreNoyau`: the member's characters of the universe become « sans joueur », in the same transaction. */
export function delierCompte(db: Db, universId: number, compteId: number): void {
  ecrire(db, null, () => {
    db.prepare('UPDATE swn_personnages SET compte_id = NULL WHERE univers_id = ? AND compte_id = ?').run(universId, compteId);
  }, 'joueur');
}

/** Hook of `supprimerFiche`: the character linked to this sheet loses the link, in the same transaction. */
export function delierFiche(db: Db, universId: number, ficheId: number): void {
  ecrire(db, null, () => {
    db.prepare('UPDATE swn_personnages SET fiche_id = NULL WHERE univers_id = ? AND fiche_id = ?').run(universId, ficheId);
  }, 'fiche');
}

/** The block of a sheet (AD-personnages-gerer-3): one line to the linked character's page, only for who reads that character; else `null`. */
export function blocDeFiche(db: Db, acteur: Acteur, universId: number, ficheId: number): BlocFiche | null {
  const l = db.prepare('SELECT * FROM swn_personnages WHERE univers_id = ? AND fiche_id = ?').get(universId, ficheId) as LignePersonnage | undefined;
  if (!l || !peut(db, acteur, refDe(l), 'lire')) return null;
  return { cle: 'personnage', titre: 'Personnage', lignes: [{ texte: 'Ouvrir le personnage', adresse: `/univers/${universId}/outils/swn/personnages/${l.id}` }] };
}

brancherCrochetsPersonnages({ delierCompte, delierFiche, blocDeFiche });

// ---- the draft and « Créer » (kanevas-personnages-creer, AD-personnages-creer-5, 6, 10) ----

interface LigneBrouillon { choix: string; etape: string; modifie_le: string }

/** The only read of a draft: the caller's own row, never another account's. */
const ligneBrouillon = (db: Db, universId: number, compteId: number): LigneBrouillon | undefined =>
  db.prepare('SELECT choix, etape, modifie_le FROM swn_personnages_brouillons WHERE univers_id = ? AND compte_id = ?')
    .get(universId, compteId) as LigneBrouillon | undefined;

const MAX_CHOIX = 50_000;

/** A member may create for themselves (`peut(creer)`); no role is the `introuvable` of an unknown address. */
function exigerCreateur(db: Db, acteur: Acteur, universId: number): { ref: RefPersonnage; mj: boolean } {
  const role = roleDe(db, universId, acteur.compteId);
  if (role === null) throw introuvable();
  const ref = { universId, compteId: acteur.compteId };
  if (!peut(db, acteur, ref, 'creer')) throw refuse();
  return { ref, mj: vueMJ(role, acteur) };
}

type Tenables = 'classes' | 'especes' | 'origines' | 'competences' | 'talents' | 'techniques' | 'equipement';
const chaines = (...x: unknown[]): string[] => x.flatMap((v) => (typeof v === 'string' && v ? v.split('|') : []));

/**
 * The catalogue keys a draft holds, by nature: those its choices name, and those the module gives for them (a background's free
 * skill, a talent's bonus, a discipline's basic power, the objects of a kit).
 */
function clesTenues(db: Db, universId: number, choix: ChoixCreation): Record<Tenables, Set<string>> {
  const C = choix.creation;
  const I = (C.instantane ?? {}) as Record<string, any>;
  const catalogue = catalogueResolu(db, universId);
  const fiche = calculer({ ...choix }, catalogue, reglagesDe(db, universId)).fiche;
  const talents: any[] = [...(C.talents ?? []), ...(Array.isArray(I.talents) ? I.talents : []), ...(fiche.talents ?? [])];
  const kit = (catalogue.natures.equipement ?? []).find((o) => o.cle === (C.paquetage as { cle?: string } | undefined)?.cle);
  return {
    classes: new Set(chaines(choix.classe, ...choix.partielles)),
    especes: new Set(chaines(C.espece)),
    origines: new Set(chaines(C.historique)),
    competences: new Set(chaines(
      C.choix_gratuite, C.discipline_partielle, I.discipline_partielle, C.loisir, ...(C.competences_psy ?? []),
      ...(C.gains_historique ?? []).flatMap((g: any) => [g?.code, g?.choix, g?.remplacement]),
      ...talents.flatMap((t) => [t?.competence, t?.competence_bonus, t?.bonus, t?.remplacement]),
      ...Object.keys(I.competences ?? {}), ...(fiche.competences ?? []).map((c: any) => c.cle),
    )),
    talents: new Set(chaines(...talents.map((t) => t?.id))),
    techniques: new Set(chaines(...(C.techniques ?? []), ...(Array.isArray(I.techniques) ? I.techniques : []), ...(fiche.techniques ?? []).map((t: any) => t.id))),
    equipement: new Set(chaines(kit?.cle, ...((kit?.donnees?.contenu ?? []) as any[]).map((o) => o?.cle))),
  };
}

/** The hidden entries a draft holds (V-3, AD-personnages-creer-3): what the browser adds to its catalogue and never offers. */
function elementsTenus(db: Db, universId: number, choix: ChoixCreation): Catalogue['natures'] {
  const tenues = clesTenues(db, universId, choix);
  const toutes = catalogueResolu(db, universId).natures;
  const sortie: Catalogue['natures'] = {};
  for (const nature of NATURES) {
    // A discipline is held with its skill, under the same key.
    const ok: Set<string> | undefined = nature === 'disciplines' ? tenues.competences : tenues[nature as Tenables];
    if (!ok) continue;
    const visibles = clesVisibles(db, universId, nature);
    const masques = (toutes[nature] ?? []).filter((e) => ok.has(e.cle) && !visibles.has(e.cle));
    if (masques.length > 0) sortie[nature] = masques;
  }
  return sortie;
}

/**
 * The catalogue a caller's choices are judged on: everything for a GM outside player mode; else what is visible and what the
 * stored draft already holds, so that a hidden element newly named is refused as an unknown one (AD-personnages-creer-3).
 */
function catalogueDesChoix(db: Db, universId: number, mj: boolean, tenu: ChoixCreation | null): Catalogue {
  if (mj) return catalogueResolu(db, universId);
  const visible = catalogueResolu(db, universId, false);
  const tenus = tenu === null ? {} : elementsTenus(db, universId, tenu);
  const tenues = tenu === null ? null : clesTenues(db, universId, tenu);
  // As for a level: a talent whose bonus skills are all hidden, a technique of a hidden discipline, are hidden with them,
  // unless the draft holds it already.
  const permis = visiblesDe(db, universId, {});
  const natures: Catalogue['natures'] = {};
  for (const nature of NATURES) {
    let liste = visible.natures[nature] ?? [];
    if (nature === 'talents' || nature === 'techniques') liste = liste.filter((e) => permis[nature].has(e.cle) || tenues?.[nature].has(e.cle));
    const presentes = new Set(liste.map((e) => e.cle));
    natures[nature as Nature] = [...liste, ...(tenus[nature] ?? []).filter((e) => !presentes.has(e.cle))];
  }
  return { ...visible, natures };
}

export interface VueBrouillon {
  brouillon: { choix: ChoixCreation; etape: string; modifieLe: string } | null;
  reglages: Reglages;
  /** The hidden entries the draft's choices hold, by nature; `{}` for a GM outside player mode, whose catalogue has them. */
  elements_tenus: Catalogue['natures'];
  droits: { choisirJoueur: boolean; relancer: boolean; poserBase: boolean };
}

/** The caller's own draft of the universe, as stored: nothing is computed, nothing taken off. */
export function lireBrouillon(db: Db, acteur: Acteur, universId: number): VueBrouillon {
  const { ref, mj } = exigerCreateur(db, acteur, universId);
  const l = ligneBrouillon(db, universId, acteur.compteId);
  const choix = l ? parse<ChoixCreation | null>(l.choix, null) : null;
  return {
    brouillon: l && choix ? { choix, etape: l.etape, modifieLe: l.modifie_le } : null,
    reglages: reglagesDe(db, universId),
    elements_tenus: mj || !choix ? {} : elementsTenus(db, universId, choix),
    droits: { choisirJoueur: peut(db, acteur, ref, 'lier'), relancer: peut(db, acteur, ref, 'relancer'), poserBase: peut(db, acteur, ref, 'importer') },
  };
}

const progressionAbsente = (): ErreurService => new ErreurService('invalide', SANS_PROGRESSION, 'progression_absente');

/** Refuses, with the module's words, choices that hold a fault against the catalogue given and the house rule of now. */
function exigerSansFaute(db: Db, universId: number, choix: ChoixCreation, catalogue: Catalogue): void {
  let faute: string | undefined;
  try {
    faute = fautesCreation(choix, { catalogue, reglages: reglagesDe(db, universId) })[0];
  } catch {
    faute = 'Choix illisibles.';
  }
  if (faute !== undefined) throw new ErreurActionPersonnage(faute, 'action_refusee');
}

/** Saves the caller's draft whole, replacing the former one; a fault, or a base from who may not lay one, writes nothing. */
export function enregistrerBrouillon(db: Db, acteur: Acteur, universId: number, entree: { choix: unknown; etape: unknown }): VueBrouillon {
  ecrire(db, acteur.compteId, () => {
    const { ref, mj } = exigerCreateur(db, acteur, universId);
    const lu = lireChoix(entree?.choix);
    if ('erreur' in lu) throw new ErreurService('invalide', lu.erreur.raison, undefined, lu.erreur.chemin);
    const etape = entree.etape;
    if (typeof etape !== 'string' || (etape !== 'base' && !(ETAPES_CREATION as readonly string[]).includes(etape))) {
      throw new ErreurService('invalide', 'Étape inconnue.', undefined, 'etape');
    }
    const texte = JSON.stringify(lu.choix);
    if (texte.length > MAX_CHOIX) throw new ErreurService('invalide', 'Brouillon trop long.', undefined, 'choix');
    if (lu.choix.creation.methode === 'import' && !peut(db, acteur, ref, 'importer')) throw refuse();
    if (!indexer(catalogueResolu(db, universId)).progression) throw progressionAbsente();
    const avant = ligneBrouillon(db, universId, acteur.compteId);
    exigerSansFaute(db, universId, lu.choix, catalogueDesChoix(db, universId, mj, avant ? parse<ChoixCreation | null>(avant.choix, null) : null));
    db.prepare(`INSERT INTO swn_personnages_brouillons (compte_id, univers_id, choix, etape, modifie_le) VALUES (?, ?, ?, ?, ?)
      ON CONFLICT (compte_id, univers_id) DO UPDATE SET choix = excluded.choix, etape = excluded.etape, modifie_le = excluded.modifie_le`)
      .run(acteur.compteId, universId, texte, etape, new Date().toISOString());
  }, 'brouillon');
  return lireBrouillon(db, acteur, universId);
}

/** Drops the caller's draft; without one, nothing happens. */
export function abandonnerBrouillon(db: Db, acteur: Acteur, universId: number): void {
  ecrire(db, acteur.compteId, () => {
    exigerCreateur(db, acteur, universId);
    db.prepare('DELETE FROM swn_personnages_brouillons WHERE univers_id = ? AND compte_id = ?').run(universId, acteur.compteId);
  }, 'brouillon');
}

/**
 * « Créer »: the character from the caller's draft, its starting equipment, and the draft deleted, in one transaction. No sheet
 * of the base is created. A GM outside player mode may name a member or nobody (`joueur`); anyone else, only themselves.
 */
export function creerPersonnage(db: Db, acteur: Acteur, universId: number, entree: { joueur?: unknown }): { id: number } {
  return ecrire(db, acteur.compteId, () => {
    const { ref } = exigerCreateur(db, acteur, universId);
    const l = ligneBrouillon(db, universId, acteur.compteId);
    const choix = l ? parse<ChoixCreation | null>(l.choix, null) : null;
    if (!choix) throw new ErreurService('invalide', "Ce brouillon n'existe plus : il a été créé ou abandonné ailleurs.", 'brouillon_absent');
    const base = choix.creation.methode === 'import';
    if (base && !peut(db, acteur, ref, 'importer')) throw refuse();
    const catalogue = catalogueResolu(db, universId);
    if (!indexer(catalogue).progression) throw progressionAbsente();
    exigerSansFaute(db, universId, choix, catalogue);
    const reste = etapesCreation(choix, { catalogue, reglages: reglagesDe(db, universId) }).find((e) => !e.fait);
    if (reste) throw new ErreurService('invalide', reste.manque[0]!, 'creation_incomplete', reste.etape);

    const joueur = entree?.joueur === undefined ? acteur.compteId : entree.joueur;
    if (joueur !== acteur.compteId) {
      if (!peut(db, acteur, { universId, compteId: null }, 'lier')) throw refuse();
      if (joueur !== null && (typeof joueur !== 'number' || !Number.isInteger(joueur) || roleDe(db, universId, joueur) === null)) {
        throw new ErreurService('invalide', "Ce compte n'est plus membre de l'univers.", undefined, 'joueur');
      }
    }
    const depart = departDe(choix, catalogue);
    if ('refus' in depart) throw new ErreurActionPersonnage(depart.refus.raison, depart.refus.code);
    const nom = choix.identite.nom!.trim();
    const histoire: Histoire = {
      version: 1, identite: { nom }, classe: choix.classe, partielles: choix.partielles, creation: choix.creation,
      niveaux: [], equipement: depart.equipement, ligne_suivante: depart.ligne_suivante,
    };
    // Only a fault refuses: a base laid at a level holds no experience for it, which is not one (B-183).
    const { id } = insererPersonnage(db, universId, { nom, histoire, xp: 0, credits: depart.credits, compteId: joueur as number | null }, fautes);
    db.prepare('DELETE FROM swn_personnages_brouillons WHERE univers_id = ? AND compte_id = ?').run(universId, acteur.compteId);
    return { id };
  }, 'creer');
}

/**
 * What each line of the caller's draft says (B-192, R-13): the choices before it (kept by the line) against those after it (the
 * next line that kept them, else the row now). Nothing once the values are purged. No guard: the journal's reader holds its own.
 */
export function motsDeBrouillon(db: Db, acteur: Acteur, universId: number, lignes: (LigneRow & { geste: string | null })[]): Map<number, string> {
  const sortie = new Map<number, string>();
  if (lignes.length === 0) return sortie;
  const catalogue = catalogueResolu(db, universId);
  const courant = ligneBrouillon(db, universId, acteur.compteId);
  const suivante = db.prepare(`SELECT valeur_avant FROM historique WHERE univers_id = ? AND compte_id = ? AND objet = 'brouillon' AND id > ?
    AND json_type(valeur_avant, '$.choix') IS NOT NULL ORDER BY id LIMIT 1`);
  const choixDe = (texte: string | null) => parse<{ choix?: ChoixCreation }>(texte, {}).choix ?? null;
  for (const l of lignes) {
    if (l.action === 'supprimee') {
      sortie.set(l.id, l.geste === 'creer' ? 'Personnage créé' : resumerCreation(choixDe(l.valeur_avant), null, catalogue));
      continue;
    }
    const avant = l.action === 'creee' ? null : choixDe(l.valeur_avant);
    if (l.action !== 'creee' && !avant) continue;
    const s = suivante.get(universId, acteur.compteId, l.id) as { valeur_avant: string } | undefined;
    const apres = s ? choixDe(s.valeur_avant) : courant ? parse<ChoixCreation | null>(courant.choix, null) : null;
    if (apres) sortie.set(l.id, resumerCreation(avant, apres, catalogue));
  }
  return sortie;
}

// ---- reading for the history (kanevas-personnages-gerer, AD-personnages-gerer-5) ----
// The history's detail reads a character's row and recomputes a kept `histoire` here, never in `historique.ts` (this file alone reads `swn_personnages`).

export interface ValeursPersonnage {
  histoire?: Histoire; etat_jeu?: Jeu; xp?: number; credits?: number; libre?: number; compte_id?: number | null; fiche_id?: number | null;
}

/** The columns of a character as they stand now, by key; `null` once it is deleted. No guard: the caller (E-24, GM only) holds its own. */
export function valeursCourantesPersonnage(db: Db, universId: number, cle: string): Required<ValeursPersonnage> | null {
  const l = db.prepare('SELECT * FROM swn_personnages WHERE univers_id = ? AND cle = ?').get(universId, cle) as LignePersonnage | undefined;
  if (!l) return null;
  return { histoire: parse<Histoire>(l.histoire, {} as Histoire), etat_jeu: parse<Jeu>(l.etat_jeu, {}), xp: l.xp, credits: l.credits,
    libre: l.libre, compte_id: l.compte_id, fiche_id: l.fiche_id };
}

/**
 * The sheet the module computes from kept values against the catalogue of now; `null` when it cannot (a catalogue that moved, a
 * history it refuses): the caller then says so in words.
 */
export function ficheDeValeursConservees(db: Db, universId: number, v: ValeursPersonnage): Resultat['fiche'] | null {
  if (!v.histoire || typeof v.histoire !== 'object') return null;
  try {
    const histoire = { ...v.histoire, xp: v.xp ?? 0, credits: v.credits ?? 0, libre: v.libre === 1 };
    const r = calculer(histoire, catalogueResolu(db, universId), reglagesDe(db, universId), v.etat_jeu ?? {});
    return r.erreurs.length > 0 ? null : r.fiche;
  } catch {
    return null;
  }
}

// ---- what a level line of the journal names (kanevas-personnages-monter) ----

export interface DetailNiveau { niveau?: number; nom?: string }

const ATTRIBUTS_NOMS: Record<string, string> = { FOR: 'Force', DEX: 'Dextérité', CON: 'Constitution', INT: 'Intelligence', SAG: 'Sagesse', CHA: 'Charisme' };
const GESTES_NIVEAU = ['passer_niveau', 'annuler_niveau', 'acheter', 'annuler_achat', 'choisir_talent', 'poser_des_pv', 'poser_pv', 'relancer',
  'prendre_technique_gratuite', 'retirer_technique_gratuite'];

/** The elements of `a` that `b` has not, each as often as it is missing. */
function enPlus(a: string[], b: string[]): string[] {
  const reste = [...b];
  return a.filter((x) => {
    const i = reste.indexOf(x);
    if (i < 0) return true;
    reste.splice(i, 1);
    return false;
  });
}

/**
 * For the journal of a character: what each level line did, read from the history before it (kept by the line) and after it (the
 * next line's, else the row now). Nothing once the values are purged. No guard: the journal's reader holds its own.
 */
export function detailsDeNiveau(db: Db, universId: number, lignes: (LigneRow & { geste: string | null })[]): Map<number, DetailNiveau> {
  const sortie = new Map<number, DetailNiveau>();
  const miennes = lignes.filter((l) => l.geste !== null && GESTES_NIVEAU.includes(l.geste) && l.valeur_avant !== null && l.objet_cle !== null);
  if (miennes.length === 0) return sortie;
  const ix = indexer(catalogueResolu(db, universId));
  const reglages = reglagesDe(db, universId);
  const courant = valeursCourantesPersonnage(db, universId, miennes[0]!.objet_cle!);
  for (const l of miennes) {
    const avant = (JSON.parse(l.valeur_avant!) as { histoire?: Histoire }).histoire;
    const apres = valeurApres(db, l, 'histoire', courant) as Histoire | undefined;
    if (!avant || !apres) continue;
    const dernier = (h: Histoire) => (h.niveaux ?? []).reduce<NonNullable<Histoire['niveaux']>[number] | undefined>((m, n) => (!m || n.niveau > m.niveau ? n : m), undefined);
    const geste = l.geste!;
    const N = dernier(geste === 'annuler_niveau' ? avant : apres);
    if (!N) continue;
    if (geste !== 'acheter' && geste !== 'annuler_achat' && geste !== 'choisir_talent' && !geste.endsWith('technique_gratuite')) {
      sortie.set(l.id, { niveau: N.niveau });
      continue;
    }
    const M = dernier(avant)?.niveau === N.niveau ? dernier(avant) : undefined;
    let nom: string | undefined;
    if (geste === 'choisir_talent') nom = N.talent ? ix.tal[N.talent.id]?.nom : undefined;
    else if (geste.endsWith('technique_gratuite')) {
      const [a, b] = [N.techniques_gratuites ?? [], M?.techniques_gratuites ?? []];
      const id = (geste === 'prendre_technique_gratuite' ? enPlus(a, b) : enPlus(b, a))[0];
      nom = id === undefined ? undefined : ix.tech[id]?.nom;
    } else {
      const cles = (n: typeof N | undefined) => (n?.achats ?? []).map((a) => `${a.type}:${a.id}`);
      const change = (geste === 'acheter' ? enPlus(cles(N), cles(M)) : enPlus(cles(M), cles(N)))[0];
      const [type, id] = change?.split(/:(.*)/s) ?? [];
      if (type === 'attribut') nom = ATTRIBUTS_NOMS[id!];
      else if (type === 'technique') nom = ix.tech[id!]?.nom;
      else if (type === 'competence' && ix.comp[id!]) {
        // The rank bought, or the one taken back.
        const h = geste === 'acheter' ? apres : avant;
        let rang: unknown;
        try { rang = calculerEtat(h, ix, reglages).competences[id!]; } catch { rang = undefined; }
        nom = typeof rang === 'number' ? `${ix.comp[id!]!.nom}-${rang}` : ix.comp[id!]!.nom;
      }
    }
    if (nom !== undefined) sortie.set(l.id, { nom });
  }
  return sortie;
}

// ---- the history detail of a character line (AD-personnages-gerer-5), asked by `historique.ts` through its hook ----

const lireAvant = <T>(l: LigneRow): T | null => (l.valeur_avant === null ? null : (JSON.parse(l.valeur_avant) as T));
const PEU = '—';
const texteValeur = (v: unknown): string => (v === null || v === undefined || v === '' ? PEU : typeof v === 'object' ? JSON.stringify(v) : String(v));

/** The value of a column of a character after a line: the next line that changed it keeps it as its value before, else the row now. */
function valeurApres(db: Db, l: LigneRow, colonne: string, courant: Required<ValeursPersonnage> | null): unknown {
  const suivante = db
    .prepare(
      `SELECT valeur_avant FROM historique WHERE univers_id = ? AND objet = 'personnage' AND objet_cle = ? AND id > ?
        AND json_type(valeur_avant, ?) IS NOT NULL ORDER BY id LIMIT 1`,
    )
    .get(l.univers_id, l.objet_cle, l.id, `$.${colonne}`) as { valeur_avant: string } | undefined;
  if (suivante !== undefined) return (JSON.parse(suivante.valeur_avant) as Record<string, unknown>)[colonne];
  return courant === null ? undefined : (courant as Record<string, unknown>)[colonne];
}

function changementsDePersonnage(db: Db, l: LigneRow): DetailLigne['changements'] {
  const avant = lireAvant<Record<string, unknown>>(l);
  if (avant === null || l.objet_cle === null) return undefined;
  const courant = valeursCourantesPersonnage(db, l.univers_id, l.objet_cle);
  const compte = (id: unknown) =>
    typeof id !== 'number' ? 'Personne' : ((db.prepare('SELECT nom_affiche AS username FROM comptes WHERE id = ?').get(id) as { username: string } | undefined)?.username ?? 'Personne');
  const fiche = (id: unknown) =>
    typeof id !== 'number' ? 'Aucune' : ((db.prepare('SELECT titre FROM fiches WHERE id = ?').get(id) as { titre: string } | undefined)?.titre ?? 'Aucune');
  const sortie: NonNullable<DetailLigne['changements']> = [];
  const ajoute = (libelle: string, a: string, b: string) => { if (a !== b) sortie.push({ libelle, avant: a, apres: b }); };
  for (const colonne of Object.keys(avant)) {
    const apres = valeurApres(db, l, colonne, courant);
    const avantV = avant[colonne];
    if (colonne === 'xp') ajoute('Expérience', texteValeur(avantV), texteValeur(apres));
    else if (colonne === 'credits') ajoute('Crédits', texteValeur(avantV), texteValeur(apres));
    else if (colonne === 'libre') ajoute('Modification libre', avantV === 1 ? 'Posée' : 'Levée', apres === 1 ? 'Posée' : 'Levée');
    else if (colonne === 'compte_id') ajoute('Joueur', compte(avantV), compte(apres));
    else if (colonne === 'fiche_id') ajoute('Fiche de la base', fiche(avantV), fiche(apres));
    else if (colonne === 'histoire') {
      const h0 = (avantV ?? {}) as { identite?: { nom?: string; notes?: string } };
      const h1 = (apres ?? {}) as { identite?: { nom?: string; notes?: string } };
      const n = sortie.length;
      ajoute('Nom', texteValeur(h0.identite?.nom), texteValeur(h1.identite?.nom));
      ajoute('Notes', texteValeur(h0.identite?.notes), texteValeur(h1.identite?.notes));
      const xp = (courant?.xp ?? 0), credits = courant?.credits ?? 0;
      const niv = (h: unknown) => {
        const f = ficheDeValeursConservees(db, l.univers_id, { histoire: h as ValeursPersonnage['histoire'], xp, credits });
        return f === null || typeof f.niveau !== 'number' ? PEU : String(f.niveau);
      };
      ajoute('Niveau', niv(avantV), niv(apres));
      if (sortie.length === n) sortie.push({ libelle: 'Histoire', avant: 'Précédente', apres: 'Modifiée' });
    } else if (colonne === 'etat_jeu') {
      const e0 = (avantV ?? {}) as Record<string, unknown>;
      const e1 = (apres ?? {}) as Record<string, unknown>;
      const n = sortie.length;
      for (const k of new Set([...Object.keys(e0), ...Object.keys(e1)])) {
        ajoute(`Jeu : ${k}`, texteValeur(e0[k]), texteValeur(e1[k]));
      }
      if (sortie.length === n) sortie.push({ libelle: 'Valeurs de jeu', avant: 'Précédentes', apres: 'Modifiées' });
    }
  }
  return sortie;
}

function detailPersonnage(db: Db, l: LigneRow, ligne: LigneHistorique, gardee: boolean): DetailLigne {
  if (l.action === 'supprimee') {
    const v = gardee ? lireAvant<ValeursPersonnage>(l) : null;
    if (v === null) return { ligne, avant: null, courante: null };
    const fiche = ficheDeValeursConservees(db, l.univers_id, v);
    const niveau = fiche !== null && typeof fiche.niveau === 'number' ? fiche.niveau : null;
    return { ligne, avant: null, courante: null, personnage: { nom: l.fiche_titre, niveau, xp: v.xp ?? 0, credits: v.credits ?? 0, fiche } };
  }
  const changements = l.action === 'modifiee' && gardee ? changementsDePersonnage(db, l) : undefined;
  return { ligne, avant: null, courante: null, ...(changements === undefined ? {} : { changements }) };
}

brancherPersonnagesAuCoeur({ exigerIdentite, changerIdentite, detailHistorique: detailPersonnage });
