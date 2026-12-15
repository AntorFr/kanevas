import type { Db } from '../../db/db.js';
import { modulesActifs } from '../../outils/registre.js';
import { ErreurService } from '../erreurs.js';
import { resoudreOutil } from '../outils.js';
import { ELEMENTS_LIVRES_GLOBAUX } from './elements-livres/index.js';
import { lireEnTete } from './elements-frontmatter.js';

/** The three kinds of element of the library (B-141). */
export type SorteElement = 'instruction' | 'skill' | 'agent';
/** `globale`: active everywhere; `{outil}`: active where that tool (its key, e.g. `swn/galaxie`) is activated. */
export type PorteeElement = 'globale' | { outil: string };

/** A delivered element: code, no row, no version (AD-agentique-2). `outils` is for an agent only. */
export interface ElementLivre {
  cle: string;
  sorte: SorteElement;
  nom: string;
  description: string;
  contenu: string;
  outils?: string[];
  portee: PorteeElement;
  /** Set for an added element (a row of `elements_agentiques`); its `cle` is `ajoute:<id>`. */
  ajoute?: { id: number; global: boolean };
}

/** Who asks, read by the caller from `membres` (never an account): a GM or not. */
export interface Audience { mj: boolean }

const livres = (): ElementLivre[] => [
  ...ELEMENTS_LIVRES_GLOBAUX,
  ...modulesActifs().flatMap((m) => m.elementsAgentiques?.() ?? []),
];

function outilActif(db: Db, universId: number, cle: string): boolean {
  try {
    return resoudreOutil(db, universId, cle).active;
  } catch (e) {
    // A tool the universe's system does not offer, or an unknown universe: not active.
    if (e instanceof ErreurService) return false;
    throw e;
  }
}

interface LigneElement {
  id: number;
  sorte: SorteElement;
  nom: string;
  description: string;
  contenu: string;
  outils: string | null;
  global: number;
  version: number;
  cree_le: string;
  modifie_le: string;
  modifie_par: number;
}

const COLONNES = 'id, sorte, nom, description, contenu, outils, global, version, cree_le, modifie_le, modifie_par';

function enElement(l: LigneElement): ElementLivre {
  return {
    cle: `ajoute:${l.id}`,
    sorte: l.sorte,
    nom: l.nom,
    description: l.description,
    contenu: l.contenu,
    ...(l.outils ? { outils: JSON.parse(l.outils) as string[] } : {}),
    portee: 'globale',
    ajoute: { id: l.id, global: l.global === 1 },
  };
}

/**
 * What is active in a universe for an audience (AD-agentique-1), re-read at each call, never stored.
 * Delivered elements first, then the added ones (by id): global ones for everyone, imported ones for the audience the import
 * names; an element reached by several imports, of the universe or of its system (read from `univers.systeme_id` at each call,
 * AD-sourcesys-1), takes the widest (`tous`).
 */
export function elementsActifs(db: Db, universId: number, audience: Audience): ElementLivre[] {
  const livre = livres().filter((e) => e.portee === 'globale' || outilActif(db, universId, e.portee.outil));
  const lignes = db.prepare(
    `SELECT ${COLONNES} FROM elements_agentiques e
     WHERE e.global = 1
        OR EXISTS (SELECT 1 FROM elements_agentiques_imports i
                   WHERE i.element_id = e.id AND (i.visibilite = 'tous' OR ? = 1)
                     AND (i.univers_id = ?
                          OR i.systeme_id = (SELECT systeme_id FROM univers WHERE id = ?)))
     ORDER BY e.id`,
  ).all(audience.mj ? 1 : 0, universId, universId) as LigneElement[];
  return [...livre, ...lignes.map(enElement)];
}

/** The inverse read for the screen: where an element is active, in the words of E-39. */
export function ouEstActif(db: Db, element: ElementLivre): string {
  if (element.ajoute) {
    if (element.ajoute.global) return 'Partout';
    const noms = db.prepare(
      `SELECT u.nom FROM elements_agentiques_imports i JOIN univers u ON u.id = i.univers_id
       WHERE i.element_id = ?
       UNION ALL
       SELECT s.nom FROM elements_agentiques_imports i JOIN systemes_jeu s ON s.id = i.systeme_id
       WHERE i.element_id = ? ORDER BY 1`,
    ).all(element.ajoute.id, element.ajoute.id) as { nom: string }[];
    return noms.length === 0 ? 'Nulle part' : noms.map((n) => n.nom).join(', ');
  }
  if (element.portee === 'globale') return 'Partout';
  const cle = element.portee.outil;
  const outil = modulesActifs().flatMap((m) => m.outils).find((o) => o.cle === cle);
  return `Là où l'outil ${outil?.libelle ?? cle} est activé`;
}

/** Every delivered element, whatever the universe: the administrator's library (E-39). */
export function elementsLivres(): ElementLivre[] {
  return livres();
}

/**
 * The system text of a request, composed once (AD-agentique-3): the instruction `base` opens it as is, without a heading;
 * the other instructions follow under « Instructions », one line per name; then « Skills disponibles » (name and
 * description, never the body); then « Agents disponibles » (AD-agents-1: name and description, ordered by name without
 * regard to case, never the body nor `outils`; no block, heading included, when the audience sees none). Without any other element, it is `base` alone, byte for byte.
 */
export function compositionAssistant(db: Db, universId: number, audience: Audience): string {
  const actifs = elementsActifs(db, universId, audience);
  const base = actifs.find((e) => e.sorte === 'instruction' && e.cle === 'base');
  const autres = actifs.filter((e) => e.sorte === 'instruction' && e !== base);
  const skills = actifs.filter((e) => e.sorte === 'skill');
  const blocs: string[] = [];
  if (base) blocs.push(base.contenu);
  if (autres.length > 0) blocs.push(['Instructions', ...autres.map((e) => `- ${e.nom} : ${e.contenu}`)].join('\n'));
  if (skills.length > 0) blocs.push(['Skills disponibles', ...skills.map((e) => `- ${e.nom} — ${e.description}`)].join('\n'));
  const agents = actifs
    .filter((e) => e.sorte === 'agent')
    .sort((a, b) => a.nom.toLowerCase().localeCompare(b.nom.toLowerCase()) || (a.nom < b.nom ? -1 : a.nom > b.nom ? 1 : 0));
  if (agents.length > 0) blocs.push(['Agents disponibles', ...agents.map((e) => `- ${e.nom} — ${e.description}`)].join('\n'));
  return blocs.join('\n\n');
}

/** The skills an audience sees in a universe, for `lire_skill` (AD-agentique-4). */
export const skillsActives = (db: Db, universId: number, audience: Audience): ElementLivre[] =>
  elementsActifs(db, universId, audience).filter((e) => e.sorte === 'skill');

// ---------------------------------------------------------------------------------------------------------------------
// The administrator's writes (AD-ajout-1 to 4). The caller has proved the administrator; nothing here judges him.
// ---------------------------------------------------------------------------------------------------------------------

export type Visibilite = 'tous' | 'mj';

/** An added element as the writes answer it (the shape `GET` gives it, with `version`). */
export interface ElementAjoute {
  id: string;
  sorte: SorteElement;
  nom: string;
  description: string;
  contenu: string;
  outils?: string[];
  global: boolean;
  version: number;
  cree_le: string;
  modifie_le: string;
}

/** An import into a game system: the chip of E-39; `nbUnivers` counts the universes attached to it (AD-sourcesys-1). */
export interface ImportSysteme { systeme: { id: number; nom: string; nbUnivers: number }; visibilite: Visibilite }

/** Where an import goes: a universe (its id) or a game system. */
export type CibleImport = number | { systeme: number };

export interface ImportUnivers { univers: { id: number; nom: string }; visibilite: Visibilite }

const refus = (code: 'introuvable' | 'refuse' | 'invalide' | 'conflit', message: string, detail?: string) =>
  new ErreurService(code, message, detail);
const introuvable = () => refus('introuvable', 'Introuvable.', 'introuvable');
const invalide = (message: string) => refus('invalide', message, 'contenu_invalide');
const nomPris = () => refus('conflit', 'Ce nom est déjà pris.', 'nom_pris');

const SORTES: readonly string[] = ['instruction', 'skill', 'agent'];
const NOM_OUTIL = /^[a-z0-9_]{1,80}$/;

function enAjoute(l: LigneElement): ElementAjoute {
  return {
    id: String(l.id),
    sorte: l.sorte,
    nom: l.nom,
    description: l.description,
    contenu: l.contenu,
    ...(l.outils ? { outils: JSON.parse(l.outils) as string[] } : {}),
    global: l.global === 1,
    version: l.version,
    cree_le: l.cree_le,
    modifie_le: l.modifie_le,
  };
}

/** `livre:<cle>` is refused first; a non-numeric id is unknown. */
function idLigne(id: string): number {
  if (id.startsWith('livre:')) throw refus('refuse', 'Un élément livré ne se modifie pas.', 'element_livre');
  if (!/^[0-9]+$/.test(id)) throw introuvable();
  return Number(id);
}

function ligne(db: Db, id: number): LigneElement {
  const l = db.prepare(`SELECT ${COLONNES} FROM elements_agentiques WHERE id = ?`).get(id) as LigneElement | undefined;
  if (!l) throw introuvable();
  return l;
}

function nomLivre(sorte: SorteElement, nom: string): boolean {
  return livres().some((e) => e.sorte === sorte && e.nom.toLowerCase() === nom.toLowerCase());
}

function nomPrisParAjoute(db: Db, sorte: SorteElement, nom: string, sauf?: number): boolean {
  // SQLite's NOCASE folds ASCII only: the fold is done here, like `nomLivre`, so accents fold too.
  const plie = nom.toLowerCase();
  const lignes = db.prepare('SELECT id, nom FROM elements_agentiques WHERE sorte = ? AND id IS NOT ?').all(sorte, sauf ?? null) as { id: number; nom: string }[];
  return lignes.some((l) => l.nom.toLowerCase() === plie);
}

interface Champs { nom: string; description: string; contenu: string; outils: string[] | null }

/** The limits of `donnees.md` on the final values; a violation is `contenu_invalide`, never a truncation. */
function verifier(sorte: SorteElement, c: Champs): void {
  const nom = c.nom.trim();
  if (nom.length < 1 || nom.length > 80) throw invalide('Le nom fait de 1 à 80 caractères.');
  if (c.description.length > 500) throw invalide('La description fait au plus 500 caractères.');
  if (sorte !== 'instruction' && c.description.trim().length < 1) throw invalide('La description est obligatoire.');
  const max = sorte === 'instruction' ? 10_000 : 100_000;
  if (c.contenu.trim().length < 1) throw invalide('Le contenu est vide.');
  if (c.contenu.length > max) throw invalide(`Le contenu fait au plus ${max} caractères.`);
  if (c.outils !== null) {
    if (sorte !== 'agent') throw invalide('Seul un agent porte une liste d\u2019outils.');
    if (!Array.isArray(c.outils) || c.outils.length > 60 || c.outils.some((o) => typeof o !== 'string' || !NOM_OUTIL.test(o))) {
      throw invalide('Liste d\u2019outils invalide.');
    }
  }
}

export interface AjoutElement {
  sorte: SorteElement;
  nom?: string;
  description?: string;
  contenu: string;
  outils?: string[] | null;
  global?: boolean;
}

export function ajouterElement(db: Db, compteId: number, d: AjoutElement): ElementAjoute {
  if (!SORTES.includes(d.sorte)) throw invalide('Sorte inconnue.');
  let contenu = d.contenu;
  let nom = d.nom;
  let description = d.description;
  if (d.sorte === 'skill') {
    const t = lireEnTete(d.contenu);
    contenu = t.corps;
    nom = nom ?? t.nom;
    description = description ?? t.description;
  }
  if (nom === undefined || nom.trim() === '') throw invalide('Le nom est obligatoire.');
  const c: Champs = { nom: nom.trim(), description: description ?? '', contenu, outils: d.outils ?? null };
  verifier(d.sorte, c);
  return db.transaction(() => {
    if (nomLivre(d.sorte, c.nom) || nomPrisParAjoute(db, d.sorte, c.nom)) throw nomPris();
    const now = new Date().toISOString();
    const r = db.prepare(
      `INSERT INTO elements_agentiques (sorte, nom, description, contenu, outils, global, version, cree_le, modifie_le, modifie_par)
       VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?, ?)`,
    ).run(d.sorte, c.nom, c.description, c.contenu, c.outils ? JSON.stringify(c.outils) : null, d.global ? 1 : 0, now, now, compteId);
    return enAjoute(ligne(db, Number(r.lastInsertRowid)));
  })();
}

export interface ModifElement {
  version: number;
  nom?: string;
  description?: string;
  contenu?: string;
  outils?: string[] | null;
  global?: boolean;
}

export function modifierElement(db: Db, compteId: number, id: string, d: ModifElement): ElementAjoute {
  const n = idLigne(id);
  return db.transaction(() => {
    const l = ligne(db, n);
    if (d.version !== l.version) throw refus('conflit', 'L\u2019élément a été modifié entre-temps.', 'element_modifie');
    let contenu = d.contenu ?? l.contenu;
    let nom = d.nom ?? l.nom;
    let description = d.description ?? l.description;
    if (d.contenu !== undefined && l.sorte === 'skill') {
      const t = lireEnTete(d.contenu);
      contenu = t.corps;
      nom = d.nom ?? t.nom ?? l.nom;
      description = d.description ?? t.description ?? l.description;
    }
    const outils = d.outils === undefined ? (l.outils ? (JSON.parse(l.outils) as string[]) : null) : d.outils;
    const c: Champs = { nom: nom.trim(), description, contenu, outils };
    verifier(l.sorte, c);
    const global = d.global === undefined ? l.global : d.global ? 1 : 0;
    const json = outils ? JSON.stringify(outils) : null;
    if (c.nom === l.nom && description === l.description && contenu === l.contenu && json === l.outils && global === l.global) {
      return enAjoute(l);
    }
    if (c.nom !== l.nom && (nomLivre(l.sorte, c.nom) || nomPrisParAjoute(db, l.sorte, c.nom, n))) throw nomPris();
    if (global === 1 && l.global === 0) {
      const imports = db.prepare('SELECT COUNT(*) AS n FROM elements_agentiques_imports WHERE element_id = ?').get(n) as { n: number };
      if (imports.n > 0) throw refus('conflit', 'L\u2019élément a des imports : retire-les d\u2019abord.', 'imports_existants');
    }
    db.prepare(
      `UPDATE elements_agentiques SET nom = ?, description = ?, contenu = ?, outils = ?, global = ?,
         version = version + 1, modifie_le = ?, modifie_par = ? WHERE id = ?`,
    ).run(c.nom, description, contenu, json, global, new Date().toISOString(), compteId, n);
    return enAjoute(ligne(db, n));
  })();
}

/** Removes the element and, by the cascade, its imports (B-148); no sheet or section is touched. */
export function retirerElement(db: Db, id: string): void {
  const n = idLigne(id);
  db.transaction(() => {
    ligne(db, n);
    db.prepare('DELETE FROM elements_agentiques WHERE id = ?').run(n);
  })();
}

/** The column and the id a target names; an unknown universe or system is `introuvable` (checked in the caller's transaction). */
function cibleExistante(db: Db, cible: CibleImport): { colonne: 'univers_id' | 'systeme_id'; id: number } {
  const systeme = typeof cible === 'object';
  const id = systeme ? cible.systeme : cible;
  const table = systeme ? 'systemes_jeu' : 'univers';
  if (!Number.isInteger(id) || !db.prepare(`SELECT 1 FROM ${table} WHERE id = ?`).get(id)) throw introuvable();
  return { colonne: systeme ? 'systeme_id' : 'univers_id', id };
}

/** Upsert of an import into a universe or a system: `cree` tells a creation (201) from a change or a no-op (200). */
export function importerElement(
  db: Db,
  compteId: number,
  id: string,
  cible: CibleImport,
  visibilite: Visibilite,
): { cree: boolean; visibilite: Visibilite } {
  const n = idLigne(id);
  if (visibilite !== 'tous' && visibilite !== 'mj') throw refus('invalide', 'Visibilité inconnue.', 'visibilite_invalide');
  return db.transaction(() => {
    const l = ligne(db, n);
    const { colonne, id: cibleId } = cibleExistante(db, cible);
    if (l.global === 1) throw refus('conflit', 'Un élément global n\u2019a pas d\u2019import.', 'element_global');
    const existant = db.prepare(`SELECT id, visibilite FROM elements_agentiques_imports WHERE element_id = ? AND ${colonne} = ?`)
      .get(n, cibleId) as { id: number; visibilite: Visibilite } | undefined;
    const now = new Date().toISOString();
    if (!existant) {
      db.prepare(
        `INSERT INTO elements_agentiques_imports (element_id, ${colonne}, visibilite, importe_le, importe_par) VALUES (?, ?, ?, ?, ?)`,
      ).run(n, cibleId, visibilite, now, compteId);
      return { cree: true, visibilite };
    }
    if (existant.visibilite !== visibilite) {
      db.prepare('UPDATE elements_agentiques_imports SET visibilite = ?, importe_le = ?, importe_par = ? WHERE id = ?')
        .run(visibilite, now, compteId, existant.id);
    }
    return { cree: false, visibilite };
  })();
}

/** An import that does not exist is `introuvable`, never a silent success. */
export function retirerImport(db: Db, id: string, cible: CibleImport): void {
  const n = idLigne(id);
  db.transaction(() => {
    ligne(db, n);
    const colonne = typeof cible === 'object' ? 'systeme_id' : 'univers_id';
    const cibleId = typeof cible === 'object' ? cible.systeme : cible;
    const r = db.prepare(`DELETE FROM elements_agentiques_imports WHERE element_id = ? AND ${colonne} = ?`).run(n, cibleId);
    if (r.changes === 0) throw introuvable();
  })();
}

/** The administrator's reads of the added elements (AD-ajout-5): the rows, and the universe imports of one. */
export function elementsAjoutes(db: Db): ElementAjoute[] {
  return (db.prepare(`SELECT ${COLONNES} FROM elements_agentiques ORDER BY id`).all() as LigneElement[]).map(enAjoute);
}

export function lireElementAjoute(db: Db, id: string): ElementAjoute {
  return enAjoute(ligne(db, idLigne(id)));
}

export function importsUnivers(db: Db, id: string): ImportUnivers[] {
  const n = idLigne(id);
  ligne(db, n);
  return (db.prepare(
    `SELECT u.id AS uid, u.nom AS nom, i.visibilite AS visibilite FROM elements_agentiques_imports i
     JOIN univers u ON u.id = i.univers_id WHERE i.element_id = ? ORDER BY u.nom`,
  ).all(n) as { uid: number; nom: string; visibilite: Visibilite }[]).map((r) => ({ univers: { id: r.uid, nom: r.nom }, visibilite: r.visibilite }));
}

/** The system imports of an added element, with the count of universes attached to each (AD-sourcesys-1). */
export function importsSysteme(db: Db, id: string): ImportSysteme[] {
  const n = idLigne(id);
  ligne(db, n);
  return (db.prepare(
    `SELECT s.id AS sid, s.nom AS nom, i.visibilite AS visibilite,
            (SELECT COUNT(*) FROM univers u WHERE u.systeme_id = s.id) AS nb
     FROM elements_agentiques_imports i JOIN systemes_jeu s ON s.id = i.systeme_id
     WHERE i.element_id = ? ORDER BY s.nom`,
  ).all(n) as { sid: number; nom: string; visibilite: Visibilite; nb: number }[])
    .map((r) => ({ systeme: { id: r.sid, nom: r.nom, nbUnivers: r.nb }, visibilite: r.visibilite }));
}

/** The agents an audience sees in a universe, for `demander_a_agent` (AD-agents-2, AD-agents-3). */
export const agentsActifs = (db: Db, universId: number, audience: Audience): ElementLivre[] =>
  elementsActifs(db, universId, audience).filter((e) => e.sorte === 'agent');
