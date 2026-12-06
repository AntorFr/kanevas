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
import { mesurerSon, mesuresDe, type MesuresDeSon } from './sons-mesures.js';
export { gainDe } from '../core/sons-niveaux.js';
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
  /** Duration (seconds), measures and playback gain: `mesuresDe` computes them, for the view and for the list. */
  duree: MesuresDeSon['duree'];
  mesure: MesuresDeSon['mesure'];
  gain: MesuresDeSon['gain'];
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
  constructor(readonly courant: SonVue) {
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
    ...mesuresDe(db, s.type, s.octets_id),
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
  /** Duration bounds in seconds; a sound with no duration yet matches neither. */
  dureeMin?: number;
  dureeMax?: number;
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
  for (const champ of ['dureeMin', 'dureeMax'] as const) {
    const n = filtres[champ];
    if (n !== undefined && (typeof n !== 'number' || !Number.isFinite(n) || n < 0)) throw invalide('Durée invalide.', undefined, champ);
  }
  if (filtres.dureeMin !== undefined && filtres.dureeMax !== undefined && filtres.dureeMin > filtres.dureeMax) {
    throw invalide('Durée minimale supérieure à la durée maximale.', undefined, 'dureeMin');
  }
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
    if (filtres.dureeMin !== undefined && (v.duree === null || v.duree < filtres.dureeMin)) ok = false;
    if (filtres.dureeMax !== undefined && (v.duree === null || v.duree > filtres.dureeMax)) ok = false;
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
    let aMesurer = 0;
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
      aMesurer = octetsId;
      return sonId;
    });
    await abandonner(ecrit.temporaire, racine); // gone already when promoted
    void mesurerSon(db, aMesurer, racine); // after the commit, outside the request (AD-sons-mesures-1)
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

/** Rule 2, common part: a GM (outside player mode) of the universe that reads the sound. */
export function modifierSon(db: Db, acteur: Acteur, universId: number, cle: string, m: ModificationSon): SonVue {
  return ecrire(db, acteur.compteId, () => {
    const { s, l, role } = sonLu(db, acteur, universId, cle);
    if (role !== 'mj' || acteur.modeJoueur) throw refuse();
    if (m.version !== s.version) throw sonModifie(db, s, l);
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

/**
 * Replaces the file of a sound (AD-sons-2): the same write path as the deposit. Name, key and tags stay, `version`
 * advances, « Écouté » goes back to false; the former `sons_octets` row and file wait for the purge.
 */
export async function remplacerFichier(
  db: Db,
  acteur: Acteur,
  universId: number,
  cle: string,
  version: number,
  flux: Readable | AsyncIterable<Buffer | Uint8Array>,
  racine: string = attachmentsDir,
): Promise<ResultatRemplacement> {
  const avant = sonLu(db, acteur, universId, cle);
  if (avant.role !== 'mj' || acteur.modeJoueur) throw refuse();
  if (version !== avant.s.version) throw sonModifie(db, avant.s, avant.l);
  const ecrit = await ecrireFlux(limiterFlux(flux, fichiersMaxMo(db)), racine);
  let disque: string | null = null;
  try {
    if (ecrit.taille === 0) throw invalide('Le fichier est vide.', 'fichier_vide');
    const format = formatAudio(ecrit.debut);
    if (!format) throw invalide('Ce fichier n’est pas un son (MP3, OGG, FLAC, WAV ou M4A).', 'format_inconnu');
    let aMesurer = 0;
    const resultat = ecrire(db, acteur.compteId, () => {
      const { s, l, role } = sonLu(db, acteur, universId, cle);
      if (role !== 'mj' || acteur.modeJoueur) throw refuse();
      if (version !== s.version) throw sonModifie(db, s, l);
      const actuel = db.prepare('SELECT empreinte FROM sons_octets WHERE id = ?').get(s.octets_id) as { empreinte: string };
      if (actuel.empreinte === ecrit.empreinte) return { resultat: 'inchange' as const, id: s.id, l };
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
      aMesurer = octetsId;
      return { resultat: 'remplace' as const, id: s.id, l };
    });
    await abandonner(ecrit.temporaire, racine); // gone already when promoted
    if (aMesurer > 0) void mesurerSon(db, aMesurer, racine);
    const s = db.prepare('SELECT * FROM sons WHERE id = ?').get(resultat.id) as LigneSon;
    return { resultat: resultat.resultat, son: vue(db, s, resultat.l) };
  } catch (e) {
    await abandonner(ecrit.temporaire, racine);
    if (disque) supprimerFichier(disque, racine);
    throw e;
  }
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
 * « Importer celui-là » (after `son_existant`): the sound of this key, which the GM reads here or holds in a library
 * he is a GM of, joins this universe's library « GM only ». Already held here: `son_existant` with its key.
 */
export function importerSon(db: Db, acteur: Acteur, universId: number, cle: string): SonVue {
  return ecrire(db, acteur.compteId, () => {
    exigerMJHorsModeJoueur(db, acteur, universId);
    const s = db
      .prepare(
        `SELECT * FROM sons WHERE cle = ?
         UNION ALL SELECT s.* FROM sons_cles_anciennes a JOIN sons s ON s.id = a.son_id WHERE a.cle = ?`,
      )
      .get(cle, cle) as LigneSon | undefined;
    if (!s) throw introuvable();
    const lisible =
      ligneLue(db, acteur, universId, 'mj', s.id) !== null ||
      db
        .prepare(
          `SELECT 1 FROM sons_bibliotheques b JOIN membres m ON m.univers_id = b.univers_id
           WHERE b.son_id = ? AND m.compte_id = ? AND m.role = 'mj'`,
        )
        .get(s.id, acteur.compteId) !== undefined;
    if (!lisible) throw introuvable();
    const ici = db.prepare('SELECT 1 FROM sons_bibliotheques WHERE son_id = ? AND univers_id = ?').get(s.id, universId);
    if (ici) throw new ErreurSonExistant(s.cle);
    db.prepare('INSERT INTO sons_bibliotheques (son_id, univers_id, visibilite, ajoute_le) VALUES (?, ?, ?, ?)').run(
      s.id,
      universId,
      'mj',
      new Date().toISOString(),
    );
    return vue(db, s, { visibilite: 'mj', propre: true, univers: universId, mj: true });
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
