import type { Readable } from 'node:stream';

import type { Db } from '../db/db.js';
import { attachmentsDir } from '../config/env.js';
import { changerCleSon, tirerCleSon } from './cles.js';
import { cleFicheValide } from './cles-forme.js';
import { exigerRole } from './droits.js';
import { ErreurService, introuvable, refuse } from './erreurs.js';
import { contenuPublic, rendreMarkdown } from './markdown.js';
import { MAX_CONTENU_SECTION } from './sections.js';
import { ecrire } from './historique.js';
import { fichiersMaxMo, limiterFlux } from './reglages.js';
import { abandonner, ecrireFlux, lireFichier, promouvoir, supprimerFichier } from './stockage.js';
import type { Acteur } from './types.js';

/**
 * The sound library (AD-sons-1): the only reader and writer of `sons`, `sons_octets`, `sons_bibliotheques`,
 * `sons_cles_anciennes` (read here, written by `cles.ts`), `sections_sons`, `sons_categories` and `sons_valeurs`.
 * A library is a universe or a system's space (AD-151). Bytes go through `stockage.ts` only.
 */

export const TYPES_SON = ['musique', 'fond', 'bruitage'] as const;
export type TypeSon = (typeof TYPES_SON)[number];
export type VisibiliteSon = 'joueurs' | 'mj';
export type FormatAudio = 'mp3' | 'ogg' | 'flac' | 'wav' | 'm4a';

/** Audio format from the first bytes, never from the name or the declared type; null when it is none of the five. */
export function formatAudio(b: Buffer): FormatAudio | null {
  const txt = (de: number, a: number) => b.subarray(de, a).toString('latin1');
  if (b.length >= 3 && txt(0, 3) === 'ID3') return 'mp3';
  if (b.length >= 2 && b[0] === 0xff && (b[1]! & 0xe0) === 0xe0 && (b[1]! & 0x06) !== 0) return 'mp3';
  if (b.length >= 4 && txt(0, 4) === 'OggS') return 'ogg';
  if (b.length >= 4 && txt(0, 4) === 'fLaC') return 'flac';
  if (b.length >= 12 && txt(0, 4) === 'RIFF' && txt(8, 12) === 'WAVE') return 'wav';
  if (b.length >= 12 && txt(4, 8) === 'ftyp') return 'm4a';
  return null;
}

export interface SonVue {
  cle: string;
  nom: string;
  type: TypeSon;
  description: string;
  source: string;
  auteur: string;
  licence: string;
  adresse: string;
  referenceOrigine: string | null;
  boucleSansCouture: boolean;
  ecoute: boolean;
  prive: boolean;
  version: number;
  deposeLe: string;
  modifieLe: string;
  format: FormatAudio;
  taille: number;
  /** Visibility in the library that decides for the reader (`mj` shown to a GM only). */
  visibilite: VisibiliteSon;
  /** Whether the sound is a row of the universe's own library (else it comes from its system's). */
  propre: boolean;
  /** Generic tags of the common part: category → values, in the order of the categories and values. */
  etiquettes: Record<string, string[]>;
  /** Own tags of the library that decides for the reader, in alphabetical order. */
  etiquettesPropres: string[];
  /** The Notes of that library, rendered: a player's are those without GM blocks (AD-114). */
  notesHtml: string;
  /** The Notes source: only for a GM outside player mode who reads the sound in his own library, never for a player. */
  notes?: string;
}

/** The refusal of a stale `version`: `son_modifie`, carrying the current common part. */
export class ErreurSonModifie extends ErreurService {
  constructor(readonly courant: SonVue | SonGlobal) {
    super('conflit', 'Ce son a été modifié entre-temps.', 'son_modifie');
    this.name = 'ErreurSonModifie';
  }
}

/** The refusal of a deposit whose identical sound the depositor already sees: carries its key. */
export class ErreurSonExistant extends ErreurService {
  constructor(readonly cle: string) {
    super('conflit', 'Ce son existe déjà.', 'son_existant');
    this.name = 'ErreurSonExistant';
  }
}

interface LigneSon {
  id: number;
  cle: string;
  nom: string;
  type: TypeSon;
  description: string;
  source: string;
  auteur: string;
  licence: string;
  adresse: string;
  reference_origine: string | null;
  boucle_sans_couture: number;
  ecoute: number;
  prive: number;
  octets_id: number;
  version: number;
  depose_le: string;
  modifie_le: string;
}

/** Libraries a universe reads: itself and the space of its system (rule 1). */
function bibliotheques(db: Db, universId: number): { propre: number; systeme: number | null } {
  const r = db
    .prepare(
      `SELECT (SELECT e.id FROM univers e WHERE e.espace_systeme_id = u.systeme_id AND u.systeme_id IS NOT NULL) AS espace
       FROM univers u WHERE u.id = ?`,
    )
    .get(universId) as { espace: number | null } | undefined;
  const espace = r?.espace ?? null;
  return { propre: universId, systeme: espace !== null && espace !== universId ? espace : null };
}

/** Rule 1: the row that decides for this reader, or null when he reads nothing of this sound. */
function ligneLue(
  db: Db,
  acteur: Acteur,
  universId: number,
  role: 'mj' | 'joueur',
  sonId: number,
): LigneLue | null {
  const { propre, systeme } = bibliotheques(db, universId);
  const lire = db.prepare('SELECT visibilite FROM sons_bibliotheques WHERE son_id = ? AND univers_id = ?');
  const mj = role === 'mj' && !acteur.modeJoueur;
  for (const [id, estPropre] of [[systeme, false], [propre, true]] as const) {
    if (id === null) continue;
    const l = lire.get(sonId, id) as { visibilite: VisibiliteSon } | undefined;
    if (!l) continue; // the system's row decides when there is one, else the universe's own
    return mj || l.visibilite === 'joueurs' ? { visibilite: l.visibilite, propre: estPropre, univers: id, mj } : null;
  }
  return null;
}

interface LigneLue {
  visibilite: VisibiliteSon;
  propre: boolean;
  /** The library whose row decides (its Notes and own tags are the ones shown). */
  univers: number;
  /** Reader is a GM outside player mode. */
  mj: boolean;
}

function vue(db: Db, s: LigneSon, l: LigneLue): SonVue {
  const o = db.prepare('SELECT format, taille FROM sons_octets WHERE id = ?').get(s.octets_id) as {
    format: FormatAudio;
    taille: number;
  };
  const n = db
    .prepare('SELECT notes, notes_public FROM sons_bibliotheques WHERE son_id = ? AND univers_id = ?')
    .get(s.id, l.univers) as { notes: string; notes_public: string } | undefined;
  return {
    cle: s.cle,
    nom: s.nom,
    type: s.type,
    description: s.description,
    source: s.source,
    auteur: s.auteur,
    licence: s.licence,
    adresse: s.adresse,
    referenceOrigine: s.reference_origine,
    boucleSansCouture: s.boucle_sans_couture === 1,
    ecoute: s.ecoute === 1,
    prive: s.prive === 1,
    version: s.version,
    deposeLe: s.depose_le,
    modifieLe: s.modifie_le,
    format: o.format,
    taille: o.taille,
    visibilite: l.visibilite,
    propre: l.propre,
    etiquettes: etiquettesDe(db, s.id),
    etiquettesPropres: (
      db.prepare('SELECT tag FROM sons_tags_locaux WHERE son_id = ? AND univers_id = ? ORDER BY tag COLLATE NOCASE').all(s.id, l.univers) as {
        tag: string;
      }[]
    ).map((r) => r.tag),
    notesHtml: n ? rendreMarkdown(l.mj ? n.notes : n.notes_public, { nature: l.mj ? 'section' : undefined, reglagesImage: false }) : '',
    ...(n && l.mj && l.propre ? { notes: n.notes } : {}),
  };
}

function etiquettesDe(db: Db, sonId: number): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  const rows = db
    .prepare(
      `SELECT c.nom AS categorie, v.nom AS valeur FROM sons_tags t
       JOIN sons_valeurs v ON v.id = t.valeur_id JOIN sons_categories c ON c.id = v.categorie_id
       WHERE t.son_id = ? ORDER BY c.position, v.position`,
    )
    .all(sonId) as { categorie: string; valeur: string }[];
  for (const r of rows) (out[r.categorie] ??= []).push(r.valeur);
  return out;
}

export interface CategorieSon {
  nom: string;
  valeurs: string[];
}

/** The generic categories and their values in their order; any account may read them. */
export function lireCategoriesSons(db: Db): CategorieSon[] {
  const out: CategorieSon[] = [];
  const cats = db.prepare('SELECT id, nom FROM sons_categories ORDER BY position, id').all() as { id: number; nom: string }[];
  const vals = db.prepare('SELECT nom FROM sons_valeurs WHERE categorie_id = ? ORDER BY position, id');
  for (const c of cats) out.push({ nom: c.nom, valeurs: (vals.all(c.id) as { nom: string }[]).map((v) => v.nom) });
  return out;
}

/** The sound of this key (current or former) as the reader reads it; unknown or unread are the same `introuvable`. */
function sonLu(db: Db, acteur: Acteur, universId: number, cle: string) {
  const role = exigerRole(db, universId, acteur.compteId);
  const s = db
    .prepare(
      `SELECT * FROM sons WHERE cle = ?
       UNION ALL SELECT s.* FROM sons_cles_anciennes a JOIN sons s ON s.id = a.son_id WHERE a.cle = ?`,
    )
    .get(cle, cle) as LigneSon | undefined;
  const l = s ? ligneLue(db, acteur, universId, role, s.id) : null;
  if (!s || !l) throw introuvable();
  return { s, l, role };
}

export function lireSon(db: Db, acteur: Acteur, universId: number, cle: string): SonVue {
  const { s, l } = sonLu(db, acteur, universId, cle);
  return vue(db, s, l);
}

export interface FiltresSons {
  /** Free text: the FTS indexes only deliver candidates (AD-63); a player's search never reaches the GM text of the Notes. */
  texte?: string;
  type?: TypeSon;
  /** Generic tags: values of one category add up (OR), categories accumulate (AND). */
  etiquettes?: Record<string, string[]>;
  /** Own tags of the library that decides for the reader: the sound carries all of them. */
  etiquettesPropres?: string[];
  /** « Sans étiquette dans X »: the sound has no value in any of these categories. */
  sansEtiquetteDans?: string[];
  /** The `source` field, compared whole, without case. */
  source?: string;
  boucleSansCouture?: boolean;
  /** GM only: a player's filter on it is ignored (it would tell what he may not read). */
  ecoute?: boolean;
  /** ISO date or instant: sounds deposited at or after it. */
  depuis?: string;
}

/** FTS5 match expression from free text: each word quoted and prefixed, never the user's syntax. */
function requeteFts(texte: string): string | null {
  const mots = texte.normalize('NFC').match(/[\p{L}\p{N}]+/gu);
  return mots ? mots.map((m) => `"${m}"*`).join(' ') : null;
}

function categorieInconnue(db: Db, nom: string): never {
  void db;
  throw invalide(`Catégorie d’étiquettes inconnue : ${nom}.`, undefined, 'etiquettes');
}

/**
 * Every sound of the universe's library and of its system's, as the reader reads them, by name, narrowed by the
 * filters. The only search of the sounds (AD-63).
 */
export function listerSons(db: Db, acteur: Acteur, universId: number, filtres: FiltresSons = {}): SonVue[] {
  const role = exigerRole(db, universId, acteur.compteId);
  const mj = role === 'mj' && !acteur.modeJoueur;
  const { propre, systeme } = bibliotheques(db, universId);
  if (filtres.type !== undefined) typeValide(filtres.type);
  const categories = new Set((db.prepare('SELECT nom FROM sons_categories').all() as { nom: string }[]).map((c) => c.nom));
  for (const nom of [...Object.keys(filtres.etiquettes ?? {}), ...(filtres.sansEtiquetteDans ?? [])]) {
    if (!categories.has(nom)) categorieInconnue(db, nom);
  }
  let candidats: Set<number> | null = null;
  if (filtres.texte !== undefined && filtres.texte.trim() !== '') {
    const q = requeteFts(filtres.texte);
    candidats = new Set();
    if (q) {
      for (const r of db.prepare('SELECT rowid AS id FROM recherche_sons WHERE recherche_sons MATCH ?').all(q) as { id: number }[]) {
        candidats.add(r.id);
      }
      // The column is chosen by the role, here: a player's query is on `notes_public` and never sees `notes`.
      const colonne = mj ? 'notes' : 'notes_public';
      for (const r of db
        .prepare(`SELECT son_id AS id FROM recherche_sons_notes WHERE recherche_sons_notes MATCH ? AND univers_id IN (?, ?)`)
        .all(`${colonne} : (${q})`, propre, systeme ?? propre) as { id: number }[]) {
        candidats.add(r.id);
      }
    }
  }
  const ids = db
    .prepare(
      `SELECT DISTINCT s.* FROM sons s JOIN sons_bibliotheques b ON b.son_id = s.id
       WHERE b.univers_id IN (?, ?) ORDER BY s.nom COLLATE NOCASE, s.id`,
    )
    .all(propre, systeme ?? propre) as LigneSon[];
  const propres = (filtres.etiquettesPropres ?? []).map((t) => t.trim().toLowerCase()).filter((t) => t !== '');
  const depuis = filtres.depuis === undefined || filtres.depuis === '' ? null : filtres.depuis;
  const out: SonVue[] = [];
  for (const s of ids) {
    if (candidats && !candidats.has(s.id)) continue;
    if (filtres.type !== undefined && s.type !== filtres.type) continue;
    if (filtres.source !== undefined && s.source.trim().toLowerCase() !== filtres.source.trim().toLowerCase()) continue;
    if (filtres.boucleSansCouture !== undefined && (s.boucle_sans_couture === 1) !== filtres.boucleSansCouture) continue;
    if (mj && filtres.ecoute !== undefined && (s.ecoute === 1) !== filtres.ecoute) continue;
    if (depuis !== null && s.depose_le < depuis) continue;
    const l = ligneLue(db, acteur, universId, role, s.id);
    if (!l) continue;
    const v = vue(db, s, l);
    let ok = true;
    for (const [cat, valeurs] of Object.entries(filtres.etiquettes ?? {})) {
      if (valeurs.length > 0 && !valeurs.some((x) => v.etiquettes[cat]?.includes(x))) ok = false;
    }
    for (const cat of filtres.sansEtiquetteDans ?? []) if ((v.etiquettes[cat] ?? []).length > 0) ok = false;
    if (propres.length > 0) {
      const miennes = v.etiquettesPropres.map((t) => t.toLowerCase());
      if (!propres.every((t) => miennes.includes(t))) ok = false;
    }
    if (ok) out.push(v);
  }
  return out;
}

function exigerMJHorsModeJoueur(db: Db, acteur: Acteur, universId: number): void {
  if (exigerRole(db, universId, acteur.compteId) !== 'mj') throw refuse();
  if (acteur.modeJoueur) throw refuse();
}

export interface DepotSon {
  type: TypeSon;
  visibilite?: VisibiliteSon;
  description?: string;
  source?: string;
  auteur?: string;
  licence?: string;
  adresse?: string;
  referenceOrigine?: string | null;
  boucleSansCouture?: boolean;
  /** A key the caller carries (the `PUT`); absent, the key is drawn from the name (AD-146). */
  cle?: string;
}

const invalide = (message: string, detail: string | undefined, champ?: string) =>
  new ErreurService('invalide', message, detail, champ);

function nomValide(nom: unknown): string {
  const n = typeof nom === 'string' ? nom.trim() : '';
  if (n.length < 1 || n.length > 200) throw invalide('Le nom doit faire de 1 à 200 caractères.', undefined, 'nom');
  return n;
}

function typeValide(type: unknown): TypeSon {
  if (!TYPES_SON.includes(type as TypeSon)) throw invalide('Type de son inconnu.', 'type_invalide', 'type');
  return type as TypeSon;
}

/**
 * Deposits a sound in the library of a universe (or of a system's space the caller is a GM of). The file is
 * stored once per SHA-256 (AD-sons-2). When the identical sound is already visible to the depositor nothing is
 * created and `ErreurSonExistant` carries its key; when it is not, a new sound shares the bytes and says nothing.
 */
export async function deposerSon(
  db: Db,
  acteur: Acteur,
  universId: number,
  flux: Readable | AsyncIterable<Buffer | Uint8Array>,
  nom: string,
  depot: DepotSon,
  racine: string = attachmentsDir,
): Promise<SonVue> {
  exigerMJHorsModeJoueur(db, acteur, universId);
  const nomPropre = nomValide(nom);
  const type = typeValide(depot.type);
  const visibilite = depot.visibilite ?? 'mj';
  if (visibilite !== 'joueurs' && visibilite !== 'mj') throw invalide('Visibilité inconnue.', undefined, 'visibilite');
  const cleVoulue = depot.cle;
  if (cleVoulue !== undefined && (typeof cleVoulue !== 'string' || !cleFicheValide(cleVoulue))) {
    throw invalide('Clé de son invalide.', undefined, 'cle');
  }
  const ecrit = await ecrireFlux(limiterFlux(flux, fichiersMaxMo(db)), racine);
  let disque: string | null = null;
  try {
    if (ecrit.taille === 0) throw invalide('Le fichier est vide.', 'fichier_vide');
    const format = formatAudio(ecrit.debut);
    if (!format) throw invalide('Ce fichier n’est pas un son (MP3, OGG, FLAC, WAV ou M4A).', 'format_inconnu');
    const id = ecrire(db, acteur.compteId, () => {
      exigerMJHorsModeJoueur(db, acteur, universId);
      const maintenant = new Date().toISOString();
      if (cleVoulue !== undefined) {
        const porteur = db
          .prepare(
            `SELECT s.id FROM sons s WHERE s.cle = ?
             UNION ALL SELECT a.son_id FROM sons_cles_anciennes a WHERE a.cle = ?`,
          )
          .get(cleVoulue, cleVoulue) as { id: number } | undefined;
        if (porteur) {
          // The key is the only thing told: its holder is in this library (a replay), or it is another's.
          const ici = db.prepare('SELECT 1 FROM sons_bibliotheques WHERE son_id = ? AND univers_id = ?').get(porteur.id, universId);
          if (ici) throw new ErreurSonExistant(cleVoulue);
          throw new ErreurService('conflit', 'Cette clé est déjà prise.', 'cle_prise');
        }
      }
      let octetsId: number;
      const connu = db.prepare('SELECT id FROM sons_octets WHERE empreinte = ?').get(ecrit.empreinte) as
        | { id: number }
        | undefined;
      if (connu) {
        octetsId = connu.id;
        // Rule 6: « visible to the account » — judged in every universe where he has a role, with his role there.
        const roles = db
          .prepare('SELECT univers_id AS u, role FROM membres WHERE compte_id = ? ORDER BY (univers_id = ?) DESC, univers_id')
          .all(acteur.compteId, universId) as { u: number; role: 'mj' | 'joueur' }[];
        for (const s of db.prepare('SELECT * FROM sons WHERE octets_id = ? ORDER BY id').all(octetsId) as LigneSon[]) {
          if (roles.some((r) => ligneLue(db, acteur, r.u, r.role, s.id))) throw new ErreurSonExistant(s.cle);
        }
      } else {
        disque = promouvoir(ecrit.temporaire, racine);
        octetsId = Number(
          db
            .prepare('INSERT INTO sons_octets (empreinte, disque, taille, format) VALUES (?, ?, ?, ?)')
            .run(ecrit.empreinte, disque, ecrit.taille, format).lastInsertRowid,
        );
      }
      const sonId = Number(
        db
          .prepare(
            `INSERT INTO sons (cle, nom, type, description, source, auteur, licence, adresse, reference_origine,
               boucle_sans_couture, octets_id, depose_le, modifie_le)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          )
          .run(
            cleVoulue ?? tirerCleSon(db, nomPropre),
            nomPropre,
            type,
            depot.description ?? '',
            depot.source ?? '',
            depot.auteur ?? '',
            depot.licence ?? '',
            depot.adresse ?? '',
            depot.referenceOrigine ?? null,
            depot.boucleSansCouture ? 1 : 0,
            octetsId,
            maintenant,
            maintenant,
          ).lastInsertRowid,
      );
      db.prepare(
        'INSERT INTO sons_bibliotheques (son_id, univers_id, visibilite, ajoute_le) VALUES (?, ?, ?, ?)',
      ).run(sonId, universId, visibilite, maintenant);
      return sonId;
    });
    await abandonner(ecrit.temporaire, racine); // gone already when promoted
    const s = db.prepare('SELECT * FROM sons WHERE id = ?').get(id) as LigneSon;
    return vue(db, s, { visibilite, propre: true, univers: universId, mj: true });
  } catch (e) {
    await abandonner(ecrit.temporaire, racine);
    if (disque) supprimerFichier(disque, racine);
    throw e;
  }
}

export interface ModificationSon {
  /** The `version` the editor read: a stale one is refused `son_modifie`. */
  version: number;
  nom?: string;
  /** Another key: the former one keeps resolving (AD-146). */
  cle?: string;
  type?: TypeSon;
  description?: string;
  source?: string;
  auteur?: string;
  licence?: string;
  adresse?: string;
  referenceOrigine?: string | null;
  boucleSansCouture?: boolean;
  ecoute?: boolean;
  prive?: boolean;
  /** Generic tags, category → values: REPLACES the whole set of the sound. */
  etiquettes?: Record<string, string[]>;
}

/** The ids of the values named by `etiquettes`; an unknown category or value is `invalide` (`champ: etiquettes`). */
function valeursConnues(db: Db, etiquettes: unknown): number[] {
  const mal = () => invalide('Étiquette inconnue.', undefined, 'etiquettes');
  if (typeof etiquettes !== 'object' || etiquettes === null || Array.isArray(etiquettes)) throw mal();
  const ids = new Set<number>();
  const chercher = db.prepare(
    `SELECT v.id FROM sons_valeurs v JOIN sons_categories c ON c.id = v.categorie_id WHERE c.nom = ? AND v.nom = ?`,
  );
  for (const [cat, valeurs] of Object.entries(etiquettes)) {
    if (!Array.isArray(valeurs)) throw mal();
    for (const v of valeurs) {
      const r = typeof v === 'string' ? (chercher.get(cat, v) as { id: number } | undefined) : undefined;
      if (!r) throw mal();
      ids.add(r.id);
    }
  }
  return [...ids];
}

function sonModifie(db: Db, s: LigneSon, l: LigneLue): ErreurSonModifie {
  return new ErreurSonModifie(vue(db, db.prepare('SELECT * FROM sons WHERE id = ?').get(s.id) as LigneSon, l));
}

/**
 * Writes the common part of a sound the caller may write (`version` already checked): the one write of it, shared by
 * the library's `modifierSon` and the global library's `modifierSonGlobal`.
 */
function ecrireCommun(db: Db, s: LigneSon, m: ModificationSon): void {
  const nom = m.nom === undefined ? s.nom : nomValide(m.nom);
  const type = m.type === undefined ? s.type : typeValide(m.type);
  const etiquettes = m.etiquettes === undefined ? null : valeursConnues(db, m.etiquettes);
  if (m.cle !== undefined && m.cle !== s.cle) changerCleSon(db, s.id, m.cle);
  db.prepare(
    `UPDATE sons SET nom = ?, type = ?, description = ?, source = ?, auteur = ?, licence = ?, adresse = ?,
       reference_origine = ?, boucle_sans_couture = ?, ecoute = ?, prive = ?, version = version + 1, modifie_le = ? WHERE id = ?`,
  ).run(
    nom,
    type,
    m.description ?? s.description,
    m.source ?? s.source,
    m.auteur ?? s.auteur,
    m.licence ?? s.licence,
    m.adresse ?? s.adresse,
    m.referenceOrigine === undefined ? s.reference_origine : m.referenceOrigine,
    m.boucleSansCouture === undefined ? s.boucle_sans_couture : m.boucleSansCouture ? 1 : 0,
    m.ecoute === undefined ? s.ecoute : m.ecoute ? 1 : 0,
    m.prive === undefined ? s.prive : m.prive ? 1 : 0,
    new Date().toISOString(),
    s.id,
  );
  if (etiquettes) {
    db.prepare('DELETE FROM sons_tags WHERE son_id = ?').run(s.id);
    const poser = db.prepare('INSERT INTO sons_tags (son_id, valeur_id) VALUES (?, ?)');
    for (const id of etiquettes) poser.run(s.id, id);
  }
}

/** Rule 2, common part: a GM (outside player mode) of the universe that reads the sound. */
export function modifierSon(db: Db, acteur: Acteur, universId: number, cle: string, m: ModificationSon): SonVue {
  return ecrire(db, acteur.compteId, () => {
    const { s, l, role } = sonLu(db, acteur, universId, cle);
    if (role !== 'mj' || acteur.modeJoueur) throw refuse();
    if (m.version !== s.version) throw sonModifie(db, s, l);
    ecrireCommun(db, s, m);
    return vue(db, db.prepare('SELECT * FROM sons WHERE id = ?').get(s.id) as LigneSon, l);
  });
}

/** The library row of this very universe, required for a write of the library part: a system's sound is read-only here. */
function ecritureBibliotheque(db: Db, acteur: Acteur, universId: number, cle: string) {
  const { s, l, role } = sonLu(db, acteur, universId, cle);
  if (role !== 'mj' || acteur.modeJoueur || !l.propre) throw refuse();
  const propre = db.prepare('SELECT 1 FROM sons_bibliotheques WHERE son_id = ? AND univers_id = ?').get(s.id, universId);
  if (!propre) throw refuse();
  return { s, l };
}

export interface ModificationBibliotheque {
  /** « Ouvert aux joueurs » (`joueurs`) / « MJ seul » (`mj`). */
  visibilite?: VisibiliteSon;
  /** Own tags: REPLACES the library's; trimmed, 1 to 40 characters, duplicates ignored. */
  etiquettesPropres?: string[];
  /** Notes in Markdown; the public copy is computed here (AD-114). */
  notes?: string;
}

/** Rule 2, library part. No `version`: last write wins. */
export function modifierBibliotheque(db: Db, acteur: Acteur, universId: number, cle: string, m: ModificationBibliotheque): SonVue {
  if (m.visibilite !== undefined && m.visibilite !== 'joueurs' && m.visibilite !== 'mj') {
    throw invalide('Visibilité inconnue.', undefined, 'visibilite');
  }
  let tags: string[] | null = null;
  if (m.etiquettesPropres !== undefined) {
    if (!Array.isArray(m.etiquettesPropres)) throw invalide('Étiquettes propres : une liste.', undefined, 'etiquettesPropres');
    const vus = new Map<string, string>();
    for (const t of m.etiquettesPropres) {
      const n = typeof t === 'string' ? t.trim() : '';
      if (n.length < 1 || n.length > 40) {
        throw invalide('Une étiquette fait de 1 à 40 caractères.', undefined, 'etiquettesPropres');
      }
      if (!vus.has(n.toLowerCase())) vus.set(n.toLowerCase(), n);
    }
    tags = [...vus.values()];
  }
  if (m.notes !== undefined && (typeof m.notes !== 'string' || m.notes.length > MAX_CONTENU_SECTION)) {
    throw invalide('Notes trop longues.', undefined, 'notes');
  }
  return ecrire(db, acteur.compteId, () => {
    const { s } = ecritureBibliotheque(db, acteur, universId, cle);
    if (m.visibilite !== undefined) {
      db.prepare('UPDATE sons_bibliotheques SET visibilite = ? WHERE son_id = ? AND univers_id = ?').run(m.visibilite, s.id, universId);
    }
    if (m.notes !== undefined) {
      db.prepare('UPDATE sons_bibliotheques SET notes = ?, notes_public = ? WHERE son_id = ? AND univers_id = ?').run(
        m.notes,
        contenuPublic(m.notes),
        s.id,
        universId,
      );
    }
    if (tags) {
      db.prepare('DELETE FROM sons_tags_locaux WHERE son_id = ? AND univers_id = ?').run(s.id, universId);
      const poser = db.prepare('INSERT INTO sons_tags_locaux (son_id, univers_id, tag) VALUES (?, ?, ?)');
      for (const t of tags) poser.run(s.id, universId, t);
    }
    const ligne = db.prepare('SELECT visibilite FROM sons_bibliotheques WHERE son_id = ? AND univers_id = ?').get(s.id, universId) as {
      visibilite: VisibiliteSon;
    };
    return vue(db, s, { visibilite: ligne.visibilite, propre: true, univers: universId, mj: true });
  });
}

export interface ResultatRemplacement {
  /** `inchange`: the same bytes, nothing moved. */
  resultat: 'remplace' | 'inchange';
  son: SonVue;
}

/** What a replacement needs from its door: the sound as the caller may write it, and how it shows afterwards. */
interface PorteRemplacement<V> {
  /** Throws `introuvable` / `refuse` when the caller may not write the sound; read twice (before and inside the write). */
  lire(): { s: LigneSon; vue(s: LigneSon): V };
}

/** The one replacement of a file (AD-sons-2), shared by the library's door and the global one. */
async function remplacerOctets<V extends SonVue | SonGlobal>(
  db: Db,
  compteId: number,
  version: number,
  flux: Readable | AsyncIterable<Buffer | Uint8Array>,
  racine: string,
  porte: PorteRemplacement<V>,
): Promise<{ resultat: 'remplace' | 'inchange'; son: V }> {
  const relire = (s: LigneSon) => db.prepare('SELECT * FROM sons WHERE id = ?').get(s.id) as LigneSon;
  const avant = porte.lire();
  if (version !== avant.s.version) throw new ErreurSonModifie(avant.vue(relire(avant.s)));
  const ecrit = await ecrireFlux(limiterFlux(flux, fichiersMaxMo(db)), racine);
  let disque: string | null = null;
  try {
    if (ecrit.taille === 0) throw invalide('Le fichier est vide.', 'fichier_vide');
    const format = formatAudio(ecrit.debut);
    if (!format) throw invalide('Ce fichier n’est pas un son (MP3, OGG, FLAC, WAV ou M4A).', 'format_inconnu');
    const resultat = ecrire(db, compteId, () => {
      const { s, vue: voir } = porte.lire();
      if (version !== s.version) throw new ErreurSonModifie(voir(relire(s)));
      const actuel = db.prepare('SELECT empreinte FROM sons_octets WHERE id = ?').get(s.octets_id) as { empreinte: string };
      if (actuel.empreinte === ecrit.empreinte) return { resultat: 'inchange' as const, id: s.id, voir };
      let octetsId: number;
      const connu = db.prepare('SELECT id FROM sons_octets WHERE empreinte = ?').get(ecrit.empreinte) as { id: number } | undefined;
      if (connu) octetsId = connu.id;
      else {
        disque = promouvoir(ecrit.temporaire, racine);
        octetsId = Number(
          db
            .prepare('INSERT INTO sons_octets (empreinte, disque, taille, format) VALUES (?, ?, ?, ?)')
            .run(ecrit.empreinte, disque, ecrit.taille, format).lastInsertRowid,
        );
      }
      db.prepare('UPDATE sons SET octets_id = ?, ecoute = 0, version = version + 1, modifie_le = ? WHERE id = ?').run(
        octetsId,
        new Date().toISOString(),
        s.id,
      );
      return { resultat: 'remplace' as const, id: s.id, voir };
    });
    await abandonner(ecrit.temporaire, racine); // gone already when promoted
    const s = db.prepare('SELECT * FROM sons WHERE id = ?').get(resultat.id) as LigneSon;
    return { resultat: resultat.resultat, son: resultat.voir(s) };
  } catch (e) {
    await abandonner(ecrit.temporaire, racine);
    if (disque) supprimerFichier(disque, racine);
    throw e;
  }
}

/**
 * Replaces the file of a sound (AD-sons-2): the same write path as the deposit. Name, key and tags stay, `version`
 * advances, « Écouté » goes back to false; the former `sons_octets` row and file wait for the purge.
 */
export function remplacerFichier(
  db: Db,
  acteur: Acteur,
  universId: number,
  cle: string,
  version: number,
  flux: Readable | AsyncIterable<Buffer | Uint8Array>,
  racine: string = attachmentsDir,
): Promise<ResultatRemplacement> {
  return remplacerOctets(db, acteur.compteId, version, flux, racine, {
    lire: () => {
      const { s, l, role } = sonLu(db, acteur, universId, cle);
      if (role !== 'mj' || acteur.modeJoueur) throw refuse();
      return { s, vue: (n) => vue(db, n, l) };
    },
  });
}

/** Rule 5: removes the sound from this library only; the sound, its file and its places stay (B-131). */
export function retirerDeBibliotheque(db: Db, acteur: Acteur, universId: number, cle: string): void {
  ecrire(db, acteur.compteId, () => {
    const { s } = ecritureBibliotheque(db, acteur, universId, cle);
    db.prepare('DELETE FROM sons_bibliotheques WHERE son_id = ? AND univers_id = ?').run(s.id, universId);
  });
}

/** Called by `supprimerUnivers` in its transaction: the library rows and the entries of its sections go. */
export function supprimerSonsDeUnivers(db: Db, universId: number): void {
  db.prepare(
    `DELETE FROM sections_sons WHERE section_id IN
       (SELECT s.id FROM sections s JOIN fiches f ON f.id = s.fiche_id WHERE f.univers_id = ?)`,
  ).run(universId);
  db.prepare('DELETE FROM sons_bibliotheques WHERE univers_id = ?').run(universId);
}

/**
 * « Importer celui-là » (after `son_existant`; the library's own door, `POST /univers/:id/sons/:cle/importer`; the
 * global library's door is `importerSon`): the sound of this key, which the GM reads here or holds in a library
 * he is a GM of, joins this universe's library « GM only ». Already held here: `son_existant` with its key.
 */
export function importerCeluiLa(
  db: Db,
  acteur: Acteur,
  universId: number,
  cle: string,
  options: { visibilite?: VisibiliteSon } = {},
): SonVue {
  const visibilite = options.visibilite ?? 'mj';
  if (visibilite !== 'joueurs' && visibilite !== 'mj') throw invalide('Visibilité inconnue.', undefined, 'visibilite');
  return ecrire(db, acteur.compteId, () => {
    exigerMJHorsModeJoueur(db, acteur, universId);
    const s = db
      .prepare(
        `SELECT * FROM sons WHERE cle = ?
         UNION ALL SELECT s.* FROM sons_cles_anciennes a JOIN sons s ON s.id = a.son_id WHERE a.cle = ?`,
      )
      .get(cle, cle) as LigneSon | undefined;
    if (!s) throw introuvable();
    // Rule 3: the sound is read here or anywhere the account sees it in the global library.
    if (!sonVisibleGlobalement(db, acteur.compteId, s.id)) throw introuvable();
    const ici = db.prepare('SELECT 1 FROM sons_bibliotheques WHERE son_id = ? AND univers_id = ?').get(s.id, universId);
    if (ici) throw new ErreurSonExistant(s.cle);
    db.prepare('INSERT INTO sons_bibliotheques (son_id, univers_id, visibilite, ajoute_le) VALUES (?, ?, ?, ?)').run(
      s.id,
      universId,
      visibilite,
      new Date().toISOString(),
    );
    return vue(db, s, { visibilite, propre: true, univers: universId, mj: true });
  });
}

// ---------------------------------------------------------------------------------------------------------------
// The global library (AD-sons-globale-1): a query, not a table. One function decides who sees a sound there.
// The global doors take the account alone: the player mode is the state of a universe's frame, never read here.
// ---------------------------------------------------------------------------------------------------------------

/** Rule 3: the account is a GM of at least one universe or system's space (read in `membres`). */
export function estMJQuelquePart(db: Db, compteId: number): boolean {
  return db.prepare("SELECT 1 FROM membres WHERE compte_id = ? AND role = 'mj' LIMIT 1").get(compteId) !== undefined;
}

/** The libraries the account writes (GM of the universe or of the system's space) that hold the sound. */
function bibliothequesEcritesQuiTiennent(db: Db, compteId: number, sonId: number): { id: number; nom: string; systeme: boolean }[] {
  const r = db
    .prepare(
      `SELECT u.id AS id, u.nom AS nom, u.espace_systeme_id AS espace
       FROM sons_bibliotheques b JOIN membres m ON m.univers_id = b.univers_id JOIN univers u ON u.id = b.univers_id
       WHERE b.son_id = ? AND m.compte_id = ? AND m.role = 'mj' ORDER BY u.nom COLLATE NOCASE, u.id`,
    )
    .all(sonId, compteId) as { id: number; nom: string; espace: number | null }[];
  return r.map((x) => ({ id: x.id, nom: x.nom, systeme: x.espace !== null }));
}

/**
 * Rule 3, the only function that decides: the account is a GM somewhere and the sound is not private, or it is
 * private and a library the account writes holds it. An orphan is public or private as it was.
 */
export function sonVisibleGlobalement(db: Db, compteId: number, sonId: number): boolean {
  if (!estMJQuelquePart(db, compteId)) return false;
  const s = db.prepare('SELECT prive FROM sons WHERE id = ?').get(sonId) as { prive: number } | undefined;
  if (!s) return false;
  return s.prive === 0 || bibliothequesEcritesQuiTiennent(db, compteId, sonId).length > 0;
}

/** The common part of a sound as the global library shows it: no Notes, no own tags, no library's visibility. */
export interface SonGlobal {
  cle: string;
  nom: string;
  type: TypeSon;
  description: string;
  source: string;
  auteur: string;
  licence: string;
  adresse: string;
  referenceOrigine: string | null;
  boucleSansCouture: boolean;
  ecoute: boolean;
  prive: boolean;
  version: number;
  deposeLe: string;
  modifieLe: string;
  format: FormatAudio;
  taille: number;
  etiquettes: Record<string, string[]>;
  /** Only the libraries the account writes and that hold the sound, never the others nor their number. */
  dejaDans: { id: number; nom: string; systeme: boolean }[];
}

/** A row of the global list: key, name, type, generic tags, `prive`, `dejaDans`. */
export interface LigneSonGlobal {
  cle: string;
  nom: string;
  type: TypeSon;
  etiquettes: Record<string, string[]>;
  prive: boolean;
  dejaDans: { id: number; nom: string; systeme: boolean }[];
}

function vueGlobale(db: Db, compteId: number, s: LigneSon): SonGlobal {
  const o = db.prepare('SELECT format, taille FROM sons_octets WHERE id = ?').get(s.octets_id) as { format: FormatAudio; taille: number };
  return {
    cle: s.cle,
    nom: s.nom,
    type: s.type,
    description: s.description,
    source: s.source,
    auteur: s.auteur,
    licence: s.licence,
    adresse: s.adresse,
    referenceOrigine: s.reference_origine,
    boucleSansCouture: s.boucle_sans_couture === 1,
    ecoute: s.ecoute === 1,
    prive: s.prive === 1,
    version: s.version,
    deposeLe: s.depose_le,
    modifieLe: s.modifie_le,
    format: o.format,
    taille: o.taille,
    etiquettes: etiquettesDe(db, s.id),
    dejaDans: bibliothequesEcritesQuiTiennent(db, compteId, s.id),
  };
}

export interface FiltresSonsGlobaux {
  /** Free text on `recherche_sons` only (name, description, author, reference), never on the Notes. */
  texte?: string;
  type?: TypeSon;
  /** Generic tags: values of one category add up (OR), categories accumulate (AND). */
  etiquettes?: Record<string, string[]>;
  /** « Sans étiquette »: the sound has no value in any of these categories. */
  sansEtiquetteDans?: string[];
}

export interface PageSonsGlobaux {
  sons: LigneSonGlobal[];
  /** The `apres` of the next page; null at the end. */
  suivant: string | null;
}

export const SONS_PAGE_DEFAUT = 50;
export const SONS_PAGE_MAX = 100;

function curseur(s: { nom: string; id: number }): string {
  return Buffer.from(JSON.stringify([s.nom, s.id])).toString('base64url');
}

function decurseur(apres: string): { nom: string; id: number } {
  try {
    const v = JSON.parse(Buffer.from(apres, 'base64url').toString('utf8')) as unknown;
    if (Array.isArray(v) && typeof v[0] === 'string' && Number.isInteger(v[1])) return { nom: v[0], id: v[1] as number };
  } catch {
    /* falls through */
  }
  throw invalide('Curseur de page invalide.', undefined, 'apres');
}

/**
 * The global library for an account: every sound `sonVisibleGlobalement` lets through, by name then id, narrowed by
 * the filters, a page at a time (keyset on `(nom, id)`). An account that is a GM nowhere gets nothing.
 */
export function sonsGlobaux(
  db: Db,
  compteId: number,
  filtres: FiltresSonsGlobaux = {},
  page: { apres?: string; limite?: number } = {},
): PageSonsGlobaux {
  if (!estMJQuelquePart(db, compteId)) return { sons: [], suivant: null };
  if (filtres.type !== undefined) typeValide(filtres.type);
  const categories = new Set((db.prepare('SELECT nom FROM sons_categories').all() as { nom: string }[]).map((c) => c.nom));
  for (const nom of [...Object.keys(filtres.etiquettes ?? {}), ...(filtres.sansEtiquetteDans ?? [])]) {
    if (!categories.has(nom)) categorieInconnue(db, nom);
  }
  const limite = Math.min(Math.max(Math.trunc(page.limite ?? SONS_PAGE_DEFAUT) || SONS_PAGE_DEFAUT, 1), SONS_PAGE_MAX);
  const depart = page.apres === undefined || page.apres === '' ? null : decurseur(page.apres);
  let candidats: Set<number> | null = null;
  if (filtres.texte !== undefined && filtres.texte.trim() !== '') {
    candidats = new Set();
    const q = requeteFts(filtres.texte);
    if (q) {
      for (const r of db.prepare('SELECT rowid AS id FROM recherche_sons WHERE recherche_sons MATCH ?').all(q) as { id: number }[]) {
        candidats.add(r.id);
      }
    }
  }
  const sql = `SELECT * FROM sons s WHERE 1 = 1
       ${filtres.type !== undefined ? 'AND s.type = @type' : ''}
       ${depart ? 'AND (s.nom COLLATE NOCASE > @nom OR (s.nom COLLATE NOCASE = @nom AND s.id > @id))' : ''}
       ORDER BY s.nom COLLATE NOCASE, s.id`;
  const params: Record<string, unknown> = {};
  if (filtres.type !== undefined) params.type = filtres.type;
  if (depart) Object.assign(params, { nom: depart.nom, id: depart.id });
  const sons: LigneSonGlobal[] = [];
  let suivant: string | null = null;
  let dernier: LigneSon | null = null;
  for (const s of db.prepare(sql).iterate(params) as Iterable<LigneSon>) {
    if (candidats && !candidats.has(s.id)) continue;
    if (!sonVisibleGlobalement(db, compteId, s.id)) continue;
    const etiquettes = etiquettesDe(db, s.id);
    let ok = true;
    for (const [cat, valeurs] of Object.entries(filtres.etiquettes ?? {})) {
      if (valeurs.length > 0 && !valeurs.some((x) => etiquettes[cat]?.includes(x))) ok = false;
    }
    for (const cat of filtres.sansEtiquetteDans ?? []) if ((etiquettes[cat] ?? []).length > 0) ok = false;
    if (!ok) continue;
    if (sons.length === limite) {
      suivant = dernier ? curseur(dernier) : null;
      break;
    }
    sons.push({
      cle: s.cle,
      nom: s.nom,
      type: s.type,
      etiquettes,
      prive: s.prive === 1,
      dejaDans: bibliothequesEcritesQuiTiennent(db, compteId, s.id),
    });
    dernier = s;
  }
  return { sons, suivant };
}

/** The sound of this key (current or former) when the account sees it globally; else the one `introuvable`. */
function sonGlobalLu(db: Db, compteId: number, cle: string): LigneSon {
  const s = db
    .prepare(
      `SELECT * FROM sons WHERE cle = ?
       UNION ALL SELECT s.* FROM sons_cles_anciennes a JOIN sons s ON s.id = a.son_id WHERE a.cle = ?`,
    )
    .get(cle, cle) as LigneSon | undefined;
  if (!s || !sonVisibleGlobalement(db, compteId, s.id)) throw introuvable();
  return s;
}

export function lireSonGlobal(db: Db, compteId: number, cle: string): SonGlobal {
  return vueGlobale(db, compteId, sonGlobalLu(db, compteId, cle));
}

/** The fields of a library's part: refused by the global door (`invalide`, `champ`). */
const CHAMPS_BIBLIOTHEQUE = ['visibilite', 'etiquettesPropres', 'notes'] as const;

function refuserPartieBibliotheque(m: object): void {
  for (const champ of CHAMPS_BIBLIOTHEQUE) {
    if ((m as Record<string, unknown>)[champ] !== undefined) {
      throw invalide('Ce champ est celui d’une bibliothèque, pas du son commun.', 'champ_bibliotheque', champ);
    }
  }
}

/**
 * Rule 2, common part, from the global library: any GM who sees the sound. `prive` only by a GM of a library that
 * holds it (B-129). Any field of a library's part is refused.
 */
export function modifierSonGlobal(db: Db, acteur: Acteur, cle: string, m: ModificationSon): SonGlobal {
  refuserPartieBibliotheque(m);
  return ecrire(db, acteur.compteId, () => {
    const s = sonGlobalLu(db, acteur.compteId, cle);
    if (m.prive !== undefined && bibliothequesEcritesQuiTiennent(db, acteur.compteId, s.id).length === 0) {
      throw new ErreurService('refuse', 'Seul un MJ d’une bibliothèque qui tient le son peut le rendre privé.', 'prive_reserve');
    }
    if (m.version !== s.version) throw new ErreurSonModifie(vueGlobale(db, acteur.compteId, s));
    ecrireCommun(db, s, m);
    return vueGlobale(db, acteur.compteId, db.prepare('SELECT * FROM sons WHERE id = ?').get(s.id) as LigneSon);
  });
}

export interface ResultatRemplacementGlobal {
  resultat: 'remplace' | 'inchange';
  /** The same bytes: nothing moved. */
  inchange: boolean;
  son: SonGlobal;
}

/**
 * The file of a sound replaced by a GM who sees it (rule 2): `remplacerFichier`'s write, the file changing for every
 * library that holds the sound.
 */
export async function remplacerFichierGlobal(
  db: Db,
  acteur: Acteur,
  cle: string,
  version: number,
  flux: Readable | AsyncIterable<Buffer | Uint8Array>,
  racine: string = attachmentsDir,
): Promise<ResultatRemplacementGlobal> {
  const r = await remplacerOctets(db, acteur.compteId, version, flux, racine, {
    lire: () => ({ s: sonGlobalLu(db, acteur.compteId, cle), vue: (n) => vueGlobale(db, acteur.compteId, n) }),
  });
  return { resultat: r.resultat, inchange: r.resultat === 'inchange', son: r.son };
}

export interface ResultatImport {
  son: SonVue;
  /** Already held by this library: nothing written, the row untouched. */
  inchange: boolean;
}

/**
 * Imports a sound the account sees (`sonVisibleGlobalement`) into a library he writes: one `sons_bibliotheques` row,
 * « GM only » unless `visibilite: 'joueurs'`, not a byte copied. Held already: `inchange`, the row untouched. A sound
 * he does not see, or an unknown key, is the same `introuvable`. Serves `-sections` and `-systeme` as it is.
 */
export function importerSon(
  db: Db,
  acteur: Acteur,
  universId: number,
  cle: string,
  options: { visibilite?: VisibiliteSon } = {},
): ResultatImport {
  const visibilite = options.visibilite ?? 'mj';
  if (visibilite !== 'joueurs' && visibilite !== 'mj') throw invalide('Visibilité inconnue.', undefined, 'visibilite');
  return ecrire(db, acteur.compteId, () => {
    exigerMJHorsModeJoueur(db, acteur, universId);
    const s = sonGlobalLu(db, acteur.compteId, cle);
    const ici = db.prepare('SELECT visibilite FROM sons_bibliotheques WHERE son_id = ? AND univers_id = ?').get(s.id, universId) as
      | { visibilite: VisibiliteSon }
      | undefined;
    if (ici) return { son: vue(db, s, { visibilite: ici.visibilite, propre: true, univers: universId, mj: true }), inchange: true };
    db.prepare('INSERT INTO sons_bibliotheques (son_id, univers_id, visibilite, ajoute_le) VALUES (?, ?, ?, ?)').run(
      s.id,
      universId,
      visibilite,
      new Date().toISOString(),
    );
    return { son: vue(db, s, { visibilite, propre: true, univers: universId, mj: true }), inchange: false };
  });
}

export interface SonOuvert {
  /** The digest, the `ETag`. */
  empreinte: string;
  taille: number;
  format: FormatAudio;
  /** A stream of the bytes `debut..fin` (both included), read from the disk. */
  flux(plage?: { debut: number; fin: number }): Promise<Readable>;
}

/** AD-sons-4: the file of a sound as the reader reads it; unknown, hidden and unread are the same `introuvable`. */
export function ouvrirSon(db: Db, acteur: Acteur, universId: number, cle: string, racine: string = attachmentsDir): SonOuvert {
  const { s } = sonLu(db, acteur, universId, cle);
  const o = db.prepare('SELECT empreinte, disque, taille, format FROM sons_octets WHERE id = ?').get(s.octets_id) as {
    empreinte: string;
    disque: string;
    taille: number;
    format: FormatAudio;
  };
  return {
    empreinte: o.empreinte,
    taille: o.taille,
    format: o.format,
    flux: async (plage) => {
      const f = await lireFichier(o.disque, racine, plage);
      if (!f) throw introuvable();
      return f.flux;
    },
  };
}

/** The file of a sound the account sees in the global library (AD-sons-4); hidden and unknown are the same `introuvable`. */
export function ouvrirSonGlobal(db: Db, compteId: number, cle: string, racine: string = attachmentsDir): SonOuvert {
  const s = sonGlobalLu(db, compteId, cle);
  const o = db.prepare('SELECT empreinte, disque, taille, format FROM sons_octets WHERE id = ?').get(s.octets_id) as {
    empreinte: string;
    disque: string;
    taille: number;
    format: FormatAudio;
  };
  return {
    empreinte: o.empreinte,
    taille: o.taille,
    format: o.format,
    flux: async (plage) => {
      const f = await lireFichier(o.disque, racine, plage);
      if (!f) throw introuvable();
      return f.flux;
    },
  };
}
