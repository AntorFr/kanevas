import type { Db } from '../../db/db.js';
import type { BlocFiche } from '../../outils/declaration.js';
import { calculer, lireEtatJeu, normaliserJeu, NATURES, type Catalogue, type Entree, type Histoire, type Jeu, type Reglages, type Resultat } from '../../outils/swn/personnages/index.js';
import { resoudreElements } from '../catalogues.js';
import { brancherCrochetsPersonnages, declarationPersonnages } from './catalogue-personnages.js';
import { cleFicheValide, CLE_FICHE_MAX, slug, suffixer } from '../cles-forme.js';
import { peutVoirFiche, roleDe, vueMJ } from '../droits.js';
import { estImage, lisiblePar } from '../fichiers-lecture.js';
import type { FichierRow } from '../fichiers.js';
import { ErreurService, introuvable, refuse } from '../erreurs.js';
import { ecrire, type DetailLigne, type LigneHistorique, type LigneRow } from '../historique.js';
import { brancherPersonnagesAuCoeur } from '../crochets-personnages.js';
import { lireLigneOutil } from '../outils.js';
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

/**
 * The options of a sheet for a reader who is not a GM outside player mode: the offers (skills, techniques, free-technique
 * choices, talents) that name a hidden element are dropped. The sheet itself keeps the hidden elements the character carries (V-3).
 */
function sansMasques(db: Db, universId: number, options: Resultat['options']): Resultat['options'] {
  if (!options) return options;
  const visibles = (nature: string) => new Set(resoudreElements(db, universId, OUTIL_PERSONNAGES, nature, { declaree: declarationPersonnages, inclureMasques: false }).map((r) => r.cle));
  const comp = visibles('competences'), tech = visibles('techniques'), tal = visibles('talents');
  const garde = (liste: any, ok: Set<string>) => (Array.isArray(liste) ? liste.filter((o) => ok.has(o.id)) : liste);
  const o = { ...options };
  o.competences = garde(o.competences, comp);
  o.techniques = garde(o.techniques, tech);
  if (o.gratuites) o.gratuites = { ...o.gratuites, choix: garde(o.gratuites.choix, tech) };
  if (o.talents) o.talents = { ...o.talents, permis: garde(o.talents.permis, tal), exclus: garde(o.talents.exclus, tal) };
  return o;
}

/** The resolved catalogue of the universe's system for a member, `{version, natures}` (the `version` is `version_catalogue`). */
export function catalogueDe(db: Db, acteur: Acteur, universId: number): Catalogue {
  const role = roleDe(db, universId, acteur.compteId);
  if (role === null) throw introuvable();
  // Hidden elements stay in a character's calculation (V-3) but never leave in this answer, except for a GM outside player mode.
  return catalogueResolu(db, universId, vueMJ(role, acteur));
}

function reglagesDe(db: Db, universId: number): Reglages {
  // No setting yet (the tool declares none): the module's defaults stand, only the version rides.
  return { version: versionsDe(db, universId).reglages };
}

const parse = <T>(texte: string | null, defaut: T): T => {
  if (texte === null) return defaut;
  try { return JSON.parse(texte) as T; } catch { return defaut; }
};

/** The module's computation of a row: its history, its columns and its state of play, against the catalogue of now. */
function calculerLigne(db: Db, l: LignePersonnage): Resultat {
  const histoire = { ...parse<Histoire>(l.histoire, {} as Histoire), xp: l.xp, credits: l.credits, libre: l.libre === 1 };
  return calculer(histoire, catalogueResolu(db, l.univers_id), reglagesDe(db, l.univers_id), parse<Jeu>(l.etat_jeu, {}));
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
    if (resultat.erreurs.length > 0) throw new ErreurService('invalide', resultat.erreurs[0]!, 'histoire_invalide', 'histoire');
    const versions = versionsDe(db, universId);
    const id = Number(db.prepare(`INSERT INTO swn_personnages
      (univers_id, cle, compte_id, histoire, etat_jeu, xp, credits, version_reglages, version_catalogue, resultat,
        fiche_id, portrait_import, fiche_import)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
      .run(universId, cle, compteId, JSON.stringify(histoire), JSON.stringify(jeu), xp, credits, versions.reglages, versions.catalogue,
        JSON.stringify(resultat), fiche ?? null, portrait ?? null, fiche ?? null).lastInsertRowid);
    return { id, cle };
  }, entree.geste ?? 'creer');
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
      .run(JSON.stringify(histoire), entree.xp, entree.credits, versions.reglages, versions.catalogue, JSON.stringify(resultat),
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
      .run(JSON.stringify(jeu), JSON.stringify(resultat), l.id);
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
export interface VuePersonnage {
  id: number; cle: string; nom: string; joueur: { nom: string } | null;
  fiche: Resultat['fiche']; non_apprises: CompetenceNonApprise[]; options: Resultat['options']; erreurs: string[]; droits: Droits;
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
export function listerPersonnages(db: Db, acteur: Acteur, universId: number): { personnages: PersonnageListe[] } {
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
  return { personnages };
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
  const r = calculerLigne(db, l);
  const role = roleDe(db, universId, acteur.compteId);
  const non_apprises = nonApprises(db, universId, r.fiche, role !== null && vueMJ(role, acteur));
  const options = role !== null && vueMJ(role, acteur) ? r.options : sansMasques(db, universId, r.options);
  const ref = refDe(l);
  const droits = Object.fromEntries(GESTES_DROITS.map((g) => [g, peut(db, acteur, ref, g)])) as Droits;
  const base = l.fiche_id === null || role === null || !peutVoirFiche(db, role, l.fiche_id, acteur) ? undefined
    : db.prepare('SELECT id, titre FROM fiches WHERE id = ? AND univers_id = ?').get(l.fiche_id, universId) as { id: number; titre: string } | undefined;
  const portrait = portraitDe(db, acteur, universId, l);
  const identite = parse<Histoire>(l.histoire, {} as Histoire).identite;
  return {
    id: l.id, cle: l.cle, nom: (r.fiche.identite?.nom as string | undefined) ?? identite?.nom ?? l.cle, joueur: joueurDe(db, l.compte_id),
    fiche: r.fiche, non_apprises, options, erreurs: r.erreurs, ...(r.manque ? { manque: r.manque } : {}), droits,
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
    .run(n.xp, n.libre, n.histoire, versions.reglages, versions.catalogue, JSON.stringify(resultat), l.id, l.version);
  if (r.changes !== 1) throw perime();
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
