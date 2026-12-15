import type { Readable } from 'node:stream';

import type { Db } from '../db/db.js';
import { attachmentsDir } from '../config/env.js';
import { changerCleSon, tirerCleSon } from './cles.js';
import { cleFicheValide } from './cles-forme.js';
import { espaceDe, exigerRole, peutLireSection, poserResolveurSons } from './droits.js';
import { ErreurService, introuvable, refuse } from './erreurs.js';
import { contenuPublic, extraireSons, rendreMarkdown, type ResolveurSons } from './markdown.js';
import { MAX_CONTENU_SECTION } from './sections.js';
import { ecrire } from './historique.js';
import { mesurerSon, mesuresDe, type MesuresDeSon } from './sons-mesures.js';
export { gainDe } from '../core/sons-niveaux.js';
import { fichiersMaxMo, limiterFlux } from './reglages.js';
import { abandonner, ecrireFlux, lireFichier, promouvoir, supprimerFichier } from './stockage.js';
import type { Acteur, Role, SectionRow } from './types.js';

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

/**
 * The space a call addresses (AD-sons-9): a universe (a bare id, as before, or `{univers}`) or a system's library
 * (`{systeme}`, by id). One service for both: the door decides the right (`porteDe`), the rest is the same code.
 */
export type Espace = number | { univers: number } | { systeme: number };

/**
 * Rule 10, the one function that decides who enters a space. A universe's door keeps the caller's role in that
 * universe. A system's door admits a GM of the system only — a `membres` row of its hidden space, never
 * `lectureSysteme` — and everyone else (member or player of an attached universe, admin who is not a GM, stranger) gets
 * the `introuvable` of an unknown system. The system's door knows no player mode: the right is the account's.
 * Returns the id of the library (a universe, or the system's space) and the caller as it acts there.
 */
function porteDe(db: Db, acteur: Acteur, espace: Espace): { universId: number; acteur: Acteur } {
  if (typeof espace === 'number') return { universId: espace, acteur };
  if ('univers' in espace) return { universId: espace.univers, acteur };
  const espaceId = Number.isInteger(espace.systeme) ? espaceDe(db, espace.systeme) : null;
  const ligne =
    espaceId === null
      ? undefined
      : (db.prepare('SELECT role FROM membres WHERE univers_id = ? AND compte_id = ?').get(espaceId, acteur.compteId) as
          | { role: Role }
          | undefined);
  if (espaceId === null || ligne?.role !== 'mj') throw introuvable();
  return { universId: espaceId, acteur: { ...acteur, modeJoueur: false } };
}

/** The error of a write of a library part reached through a universe's door on a sound of its system (rule 10). */
const bibliothequeSysteme = () => new ErreurService('refuse', 'Seuls les MJ du système modifient cette partie.', 'bibliotheque_systeme');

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
  /** Where the library that decides lives: a universe or a system's space. A system's sound read from a universe is `systeme`. */
  origine: 'univers' | 'systeme';
  /** « MJ seul » (`visibilite` is `mj`): only a GM reads such a sound, so only a GM ever sees the mark. */
  mjSeul: boolean;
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
  /** `precondition`: the stale fingerprint came from an `If-Match` header, which the door answers 412 (AD-sons-api-1). */
  constructor(readonly courant: SonVue | SonGlobal, readonly precondition = false) {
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
    origine: (db.prepare('SELECT espace_systeme_id AS e FROM univers WHERE id = ?').get(l.univers) as { e: number | null } | undefined)?.e
      ? 'systeme'
      : 'univers',
    mjSeul: l.visibilite === 'mj',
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

export function lireSon(db: Db, appelant: Acteur, espace: Espace, cle: string): SonVue {
  const { universId, acteur } = porteDe(db, appelant, espace);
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

/** The filters shared by every search of the sounds: unknown type or category is refused the same way. */
function validerFiltres(db: Db, filtres: FiltresSons): void {
  if (filtres.type !== undefined) typeValide(filtres.type);
  const categories = new Set((db.prepare('SELECT nom FROM sons_categories').all() as { nom: string }[]).map((c) => c.nom));
  for (const nom of [...Object.keys(filtres.etiquettes ?? {}), ...(filtres.sansEtiquetteDans ?? [])]) {
    if (!categories.has(nom)) categorieInconnue(db, nom);
  }
}

/**
 * Candidate ids of the free text (null: no text). `recherche_sons` always; the Notes index only when `notes` names the
 * column the reader may query and the libraries it covers.
 */
function candidatsTexte(
  db: Db,
  texte: string | undefined,
  notes?: { colonne: 'notes' | 'notes_public'; univers: [number, number] },
): Set<number> | null {
  if (texte === undefined || texte.trim() === '') return null;
  const candidats = new Set<number>();
  const q = requeteFts(texte);
  if (!q) return candidats;
  for (const r of db.prepare('SELECT rowid AS id FROM recherche_sons WHERE recherche_sons MATCH ?').all(q) as { id: number }[]) {
    candidats.add(r.id);
  }
  if (notes) {
    for (const r of db
      .prepare(`SELECT son_id AS id FROM recherche_sons_notes WHERE recherche_sons_notes MATCH ? AND univers_id IN (?, ?)`)
      .all(`${notes.colonne} : (${q})`, notes.univers[0], notes.univers[1]) as { id: number }[]) {
      candidats.add(r.id);
    }
  }
  return candidats;
}

/** Generic tags: values of a category in OR, categories in AND, « sans étiquette dans » in AND. */
function etiquettesRetenues(etiquettes: Record<string, string[]>, filtres: FiltresSons): boolean {
  for (const [cat, valeurs] of Object.entries(filtres.etiquettes ?? {})) {
    if (valeurs.length > 0 && !valeurs.some((x) => etiquettes[cat]?.includes(x))) return false;
  }
  return !(filtres.sansEtiquetteDans ?? []).some((cat) => (etiquettes[cat] ?? []).length > 0);
}

/**
 * Every sound of the universe's library and of its system's, as the reader reads them, by name, narrowed by the
 * filters. The only search of the sounds (AD-63).
 */
export function listerSons(db: Db, appelant: Acteur, espace: Espace, filtres: FiltresSons = {}): SonVue[] {
  const { universId, acteur } = porteDe(db, appelant, espace);
  const role = exigerRole(db, universId, acteur.compteId);
  const mj = role === 'mj' && !acteur.modeJoueur;
  const { propre, systeme } = bibliotheques(db, universId);
  validerFiltres(db, filtres);
  // The column is chosen by the role, here: a player's query is on `notes_public` and never sees `notes`.
  const candidats = candidatsTexte(db, filtres.texte, { colonne: mj ? 'notes' : 'notes_public', univers: [propre, systeme ?? propre] });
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
    let ok = etiquettesRetenues(v.etiquettes, filtres);
    if (filtres.dureeMin !== undefined && (v.duree === null || v.duree < filtres.dureeMin)) ok = false;
    if (filtres.dureeMax !== undefined && (v.duree === null || v.duree > filtres.dureeMax)) ok = false;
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
  appelant: Acteur,
  espace: Espace,
  flux: Readable | AsyncIterable<Buffer | Uint8Array>,
  nom: string,
  depot: DepotSon,
  racine: string = attachmentsDir,
): Promise<SonVue> {
  const { universId, acteur } = porteDe(db, appelant, espace);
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
export function modifierSon(db: Db, appelant: Acteur, espace: Espace, cle: string, m: ModificationSon): SonVue {
  const { universId, acteur } = porteDe(db, appelant, espace);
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
  if (role !== 'mj' || acteur.modeJoueur) throw refuse();
  if (!l.propre) throw bibliothequeSysteme(); // a system's sound seen from a universe: its library part is the system's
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
export function modifierBibliotheque(db: Db, appelant: Acteur, espace: Espace, cle: string, m: ModificationBibliotheque): SonVue {
  const { universId, acteur } = porteDe(db, appelant, espace);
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
    let aMesurer = 0;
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
      aMesurer = octetsId;
      return { resultat: 'remplace' as const, id: s.id, voir };
    });
    await abandonner(ecrit.temporaire, racine); // gone already when promoted
    if (aMesurer > 0) void mesurerSon(db, aMesurer, racine);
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
  appelant: Acteur,
  espace: Espace,
  cle: string,
  version: number,
  flux: Readable | AsyncIterable<Buffer | Uint8Array>,
  racine: string = attachmentsDir,
): Promise<ResultatRemplacement> {
  const { universId, acteur } = porteDe(db, appelant, espace);
  return remplacerOctets(db, acteur.compteId, version, flux, racine, {
    lire: () => {
      const { s, l, role } = sonLu(db, acteur, universId, cle);
      if (role !== 'mj' || acteur.modeJoueur) throw refuse();
      return { s, vue: (n) => vue(db, n, l) };
    },
  });
}

/** The refusal of a removal that leaves entries: carries the sections the caller reads that hold the sound. */
export class ErreurSonUtilise extends ErreurService {
  constructor(readonly sections: UtilisationSon[]) {
    super('conflit', 'Ce son est placé dans des sections.', 'son_utilise');
    this.name = 'ErreurSonUtilise';
  }
}

/**
 * Rule 5: removes the sound from this library only; the sound, its file and its places stay (B-131). `vu` is the list
 * of section ids the caller has read: the sections he reads that carry the sound are counted again here, and one
 * `vu` leaves out is a `conflit` `son_utilise` with their list. A sound with no readable entry goes without `vu`.
 */
export function retirerDeBibliotheque(db: Db, appelant: Acteur, espace: Espace, cle: string, vu: readonly number[] = []): void {
  const { universId, acteur } = porteDe(db, appelant, espace);
  ecrire(db, acteur.compteId, () => {
    const { s } = ecritureBibliotheque(db, acteur, universId, cle);
    const lues = utilisationsLues(db, acteur, universId, s.id);
    if (lues.some((u) => !vu.includes(u.sectionId))) throw new ErreurSonUtilise(lues);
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

// ---------------------------------------------------------------------------------------------------------------
// The global library (AD-sons-globale-1): a query, not a table. One function decides who sees a sound there.
// The global doors take the account alone: the player mode is the state of a universe's frame, never read here.
// ---------------------------------------------------------------------------------------------------------------

/** Rule 3: the account is a GM of at least one universe or system's space (read in `membres`). */
export function estMJQuelquePart(db: Db, compteId: number): boolean {
  return db.prepare("SELECT 1 FROM membres WHERE compte_id = ? AND role = 'mj' LIMIT 1").get(compteId) !== undefined;
}

/** The libraries the account writes (GM of the universe or of the system's space) that hold the sound. */
function bibliothequesEcritesQuiTiennent(db: Db, compteId: number, sonId: number): { id: number; nom: string; systeme: boolean; systemeId?: number }[] {
  const r = db
    .prepare(
      `SELECT u.id AS id, u.nom AS nom, u.espace_systeme_id AS espace
       FROM sons_bibliotheques b JOIN membres m ON m.univers_id = b.univers_id JOIN univers u ON u.id = b.univers_id
       WHERE b.son_id = ? AND m.compte_id = ? AND m.role = 'mj' ORDER BY u.nom COLLATE NOCASE, u.id`,
    )
    .all(sonId, compteId) as { id: number; nom: string; espace: number | null }[];
  // `id` is the library's own (a system's hidden space); `systemeId` is what its door is addressed by (`/api/systemes/:sys/sons`).
  return r.map((x) => ({ id: x.id, nom: x.nom, systeme: x.espace !== null, ...(x.espace !== null ? { systemeId: x.espace } : {}) }));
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
  /** Duration, measures and playback gain, computed by `mesuresDe` on the bytes as in a library. */
  duree: MesuresDeSon['duree'];
  mesure: MesuresDeSon['mesure'];
  gain: MesuresDeSon['gain'];
  etiquettes: Record<string, string[]>;
  /** Only the libraries the account writes and that hold the sound, never the others nor their number. */
  dejaDans: { id: number; nom: string; systeme: boolean; systemeId?: number }[];
}

/** A row of the global list: key, name, type, generic tags, `prive`, `dejaDans`. */
export interface LigneSonGlobal {
  cle: string;
  nom: string;
  type: TypeSon;
  etiquettes: Record<string, string[]>;
  prive: boolean;
  dejaDans: { id: number; nom: string; systeme: boolean; systemeId?: number }[];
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
    ...mesuresDe(db, s.type, s.octets_id),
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
  validerFiltres(db, filtres);
  const limite = Math.min(Math.max(Math.trunc(page.limite ?? SONS_PAGE_DEFAUT) || SONS_PAGE_DEFAUT, 1), SONS_PAGE_MAX);
  const depart = page.apres === undefined || page.apres === '' ? null : decurseur(page.apres);
  const candidats = candidatsTexte(db, filtres.texte);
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
    if (!etiquettesRetenues(etiquettes, filtres)) continue;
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
  appelant: Acteur,
  espace: Espace,
  cle: string,
  options: { visibilite?: VisibiliteSon } = {},
): ResultatImport {
  const { universId, acteur } = porteDe(db, appelant, espace);
  const visibilite = options.visibilite ?? 'mj';
  if (visibilite !== 'joueurs' && visibilite !== 'mj') throw invalide('Visibilité inconnue.', undefined, 'visibilite');
  return ecrire(db, acteur.compteId, () => {
    exigerMJHorsModeJoueur(db, acteur, universId);
    const s = sonGlobalLu(db, acteur.compteId, cle);
    const { systeme } = bibliotheques(db, universId);
    if (systeme !== null && db.prepare('SELECT 1 FROM sons_bibliotheques WHERE son_id = ? AND univers_id = ?').get(s.id, systeme)) {
      throw bibliothequeSysteme(); // the system already holds it: the universe reads it, it does not import it
    }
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
export function ouvrirSon(db: Db, appelant: Acteur, espace: Espace, cle: string, racine: string = attachmentsDir): SonOuvert {
  const { universId, acteur } = porteDe(db, appelant, espace);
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

// ---------------------------------------------------------------------------------------------------------------
// The sounds of a section (AD-sons-7, rules 4 and 9): an ordered list per section, replaced as a block.
// ---------------------------------------------------------------------------------------------------------------

export const MAX_SONS_PAR_SECTION = 50;
export const UTILISATIONS_PAGE = 50;
const LECTURES = ['fond', 'musique', 'bruitage'] as const;
type Lecture = (typeof LECTURES)[number];

interface LigneEntree {
  section_id: number;
  position: number;
  son_id: number | null;
  manquant_nom: string | null;
  manquant_description: string | null;
  manquant_ou: string | null;
  libelle: string;
  lecture: Lecture | null;
  gain_db: number;
  boucle: number;
  consigne: string;
}

/** An entry as a reader reads it: either a sound he reads, or (GM only) a missing sound under its name. */
export interface EntreeSon {
  position: number;
  /** The sound, when the reader reads it; null for a missing sound. */
  son: { cle: string; nom: string; type: TypeSon; visibilite: VisibiliteSon; boucleSansCouture: boolean } | null;
  /** A missing sound (GM only): its name, what it was and where to find it; `cle` when the sound still exists. */
  manquant: { nom: string; description: string; ou: string; cle?: string } | null;
  libelle: string;
  /** Null: the sound's own type. */
  lecture: Lecture | null;
  gainDb: number;
  boucle: boolean;
  consigne: string;
}

export interface UtilisationSon {
  ficheId: number;
  ficheTitre: string;
  sectionId: number;
  sectionTitre: string;
}

interface Lecteur {
  acteur: Acteur;
  universId: number;
  role: Role;
}

/**
 * Rules 1 and 4, the one function that decides whether a reader sees an entry of a section he reads: a sound he reads
 * shows as it is; a sound he does not read is, for a GM of the universe outside player mode, a missing sound under its
 * name (computed here, nothing written); for anyone else it is nothing — no name, no trace.
 */
function entreeLue(db: Db, lecteur: Lecteur, e: LigneEntree): EntreeSon | null {
  const commun = {
    position: e.position,
    libelle: e.libelle,
    lecture: e.lecture,
    gainDb: e.gain_db,
    boucle: e.boucle === 1,
    consigne: e.consigne,
  };
  const manquant = (nom: string, cle?: string): EntreeSon => ({
    ...commun,
    son: null,
    manquant: {
      nom,
      description: e.manquant_description ?? '',
      ou: e.manquant_ou ?? '',
      ...(cle !== undefined ? { cle } : {}),
    },
  });
  const mj = lecteur.role === 'mj' && !lecteur.acteur.modeJoueur;
  if (e.son_id === null) return mj ? manquant(e.manquant_nom ?? '') : null;
  const s = db.prepare('SELECT * FROM sons WHERE id = ?').get(e.son_id) as LigneSon | undefined;
  const l = s ? ligneLue(db, lecteur.acteur, lecteur.universId, lecteur.role, s.id) : null;
  if (!s) return mj ? manquant(e.manquant_nom ?? '') : null;
  if (!l) return mj ? manquant(s.nom, s.cle) : null;
  return {
    ...commun,
    son: { cle: s.cle, nom: s.nom, type: s.type, visibilite: l.visibilite, boucleSansCouture: s.boucle_sans_couture === 1 },
    manquant: null,
  };
}

function sectionLecteur(db: Db, acteur: Acteur, sectionId: number): { s: SectionRow; universId: number; lecteur: Lecteur } | null {
  const r = db
    .prepare('SELECT s.*, f.univers_id AS univers_id FROM sections s JOIN fiches f ON f.id = s.fiche_id WHERE s.id = ?')
    .get(sectionId) as (SectionRow & { univers_id: number }) | undefined;
  if (!r) return null;
  const role = exigerRole(db, r.univers_id, acteur.compteId);
  return { s: r, universId: r.univers_id, lecteur: { acteur, universId: r.univers_id, role } };
}

const AvecTable = new WeakSet<Db>();
/** A base still climbing (the seed of a migration test at an earlier schema) has no entries table yet: no entries. */
function tableDesEntrees(db: Db): boolean {
  if (AvecTable.has(db)) return true;
  const la = db.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'sections_sons'").get() !== undefined;
  if (la) AvecTable.add(db);
  return la;
}

const ENTREES = 'SELECT * FROM sections_sons WHERE section_id = ? ORDER BY position';

/**
 * The entries of a section the reader reads, in order. A section he does not read (or that does not exist) gives
 * none; a caller with no role in the universe gets `introuvable`.
 */
export function sonsDeSection(db: Db, acteur: Acteur, sectionId: number): EntreeSon[] {
  if (!tableDesEntrees(db)) return [];
  const c = sectionLecteur(db, acteur, sectionId);
  if (!c || !peutLireSection(c.lecteur.role, c.s, acteur)) return [];
  return (db.prepare(ENTREES).all(sectionId) as LigneEntree[])
    .map((e) => entreeLue(db, c.lecteur, e))
    .filter((e): e is EntreeSon => e !== null);
}

export interface EntreeTable {
  position: number;
  libelle: string;
  lecture: Lecture | null;
  boucle: boolean;
  gainDb: number;
  consigne: string;
  son?: { cle: string; nom: string; type: TypeSon; duree: number | null; octets: number; gainMesure: number };
  manquant?: { nom: string; description: string; ou: string };
}

export interface SectionDeTable {
  id: number;
  titre: string;
  entrees: EntreeTable[];
}

/**
 * The table of a sheet (AD-table-1): the sections that carry at least one entry, in the order of the sheet, each with
 * the entries `sonsDeSection` gives (no second reader of `sections_sons`). For a GM outside player mode only; anyone
 * else, an unknown sheet or a sheet of another universe gets the same `introuvable`. Neither a count of the sections
 * left out nor a section's source text leaves here.
 */
export function tableDeFiche(db: Db, acteur: Acteur, universId: number, ficheId: number): { sections: SectionDeTable[] } {
  if (exigerRole(db, universId, acteur.compteId) !== 'mj' || acteur.modeJoueur) throw introuvable();
  if (!db.prepare('SELECT 1 FROM fiches WHERE id = ? AND univers_id = ?').get(ficheId, universId)) throw introuvable();
  const sections = db.prepare('SELECT id, titre FROM sections WHERE fiche_id = ? ORDER BY ordre, id').all(ficheId) as {
    id: number;
    titre: string;
  }[];
  const out: SectionDeTable[] = [];
  for (const sec of sections) {
    const entrees: EntreeTable[] = sonsDeSection(db, acteur, sec.id).map((e) => {
      const commun = { position: e.position, libelle: e.libelle, lecture: e.lecture, boucle: e.boucle, gainDb: e.gainDb, consigne: e.consigne };
      if (e.son) {
        const v = lireSon(db, acteur, universId, e.son.cle);
        return {
          ...commun,
          son: { cle: v.cle, nom: v.nom, type: v.type, duree: v.duree, octets: v.taille, gainMesure: v.gain ?? 0 },
        };
      }
      return { ...commun, manquant: { nom: e.manquant!.nom, description: e.manquant!.description, ou: e.manquant!.ou } };
    });
    if (entrees.length > 0) out.push({ id: sec.id, titre: sec.titre, entrees });
  }
  return { sections: out };
}

/** Sections of this universe, read by the caller, whose entries he sees as this sound (a missing one included for a GM). */
function utilisationsLues(db: Db, acteur: Acteur, universId: number, sonId: number): UtilisationSon[] {
  const role = exigerRole(db, universId, acteur.compteId);
  const lecteur: Lecteur = { acteur, universId, role };
  const rows = db
    .prepare(
      `SELECT DISTINCT s.*, f.titre AS fiche_titre, f.id AS fiche_id, e.position AS pos
       FROM sections_sons e JOIN sections s ON s.id = e.section_id JOIN fiches f ON f.id = s.fiche_id
       WHERE e.son_id = ? AND f.univers_id = ? GROUP BY s.id ORDER BY lower(f.titre), f.id, s.ordre`,
    )
    .all(sonId, universId) as (SectionRow & { fiche_titre: string; fiche_id: number })[];
  const out: UtilisationSon[] = [];
  for (const r of rows) {
    if (!peutLireSection(role, r, acteur)) continue;
    const entrees = db.prepare('SELECT * FROM sections_sons WHERE section_id = ? AND son_id = ?').all(r.id, sonId) as LigneEntree[];
    if (!entrees.some((e) => entreeLue(db, lecteur, e) !== null)) continue;
    out.push({ ficheId: r.fiche_id, ficheTitre: r.fiche_titre, sectionId: r.id, sectionTitre: r.titre });
  }
  return out;
}

export interface PageUtilisations {
  utilisations: UtilisationSon[];
  page: number;
  /** Whether a further page exists; never a total (a reader never learns the count of sections he does not read). */
  suivante: boolean;
}

/** « Utilisé dans » of a sound the reader reads: his readable sections only, 50 per page (`page` from 1). */
export function utilisationsDeSon(db: Db, appelant: Acteur, espace: Espace, cle: string, page = 1): PageUtilisations {
  const { universId, acteur } = porteDe(db, appelant, espace);
  const { s } = sonLu(db, acteur, universId, cle);
  const p = Number.isInteger(page) && page >= 1 ? page : 1;
  const toutes = utilisationsLues(db, acteur, universId, s.id);
  const debut = (p - 1) * UTILISATIONS_PAGE;
  return { utilisations: toutes.slice(debut, debut + UTILISATIONS_PAGE), page: p, suivante: toutes.length > debut + UTILISATIONS_PAGE };
}

/** What a caller sends for one entry: a sound by key, or a missing sound by name. */
export interface EntreeSonSaisie {
  son?: string;
  manquant?: { nom: string; description?: string; ou?: string };
  libelle?: string;
  lecture?: Lecture | null;
  gainDb?: number;
  boucle?: boolean;
  consigne?: string;
}

interface EntreePreparee {
  son: string | null;
  manquant: { nom: string; description: string; ou: string } | null;
  libelle: string;
  lecture: Lecture | null;
  gainDb: number;
  boucle: boolean;
  consigne: string;
}

function texteBorne(v: unknown, max: number, champ: string, defaut = ''): string {
  if (v === undefined || v === null) return defaut;
  if (typeof v !== 'string' || v.length > max) throw invalide(`Ce champ fait au plus ${max} caractères.`, 'borne', champ);
  return v;
}

function preparerEntree(e: EntreeSonSaisie): EntreePreparee {
  if (e === null || typeof e !== 'object') throw invalide('Entrée invalide.', undefined, 'sons');
  const aSon = e.son !== undefined && e.son !== null;
  const aManquant = e.manquant !== undefined && e.manquant !== null;
  if (aSon === aManquant) throw invalide('Une entrée porte un son ou un son manquant.', undefined, aSon ? 'son' : 'sons');
  if (aSon && (typeof e.son !== 'string' || e.son === '')) throw invalide('Clé de son invalide.', undefined, 'son');
  let manquant: EntreePreparee['manquant'] = null;
  if (aManquant) {
    const m = e.manquant!;
    const nom = typeof m?.nom === 'string' ? m.nom.trim() : '';
    if (nom === '' || nom.length > 120) throw invalide('Le nom du son manquant fait de 1 à 120 caractères.', undefined, 'manquant');
    manquant = {
      nom,
      description: texteBorne(m.description, 1000, 'manquant'),
      ou: texteBorne(m.ou, 500, 'manquant'),
    };
  }
  if (e.lecture != null && !LECTURES.includes(e.lecture)) throw invalide('Mode de lecture inconnu.', undefined, 'lecture');
  const gain = e.gainDb ?? 0;
  if (!Number.isInteger(gain) || gain < -24 || gain > 12) throw invalide('Le gain est un entier de −24 à 12 dB.', undefined, 'gainDb');
  if (e.boucle !== undefined && typeof e.boucle !== 'boolean') throw invalide('Boucle invalide.', undefined, 'boucle');
  return {
    son: aSon ? (e.son as string) : null,
    manquant,
    libelle: texteBorne(e.libelle, 120, 'libelle'),
    lecture: e.lecture ?? null,
    gainDb: gain,
    boucle: e.boucle === true,
    consigne: texteBorne(e.consigne, 500, 'consigne'),
  };
}

function estEspaceSysteme(db: Db, universId: number): boolean {
  return (db.prepare('SELECT espace_systeme_id AS e FROM univers WHERE id = ?').get(universId) as { e: number | null } | undefined)?.e != null;
}

/** Whether a library other than this one, that the account writes, holds the sound (a universe's, another system's). */
function tenuAilleurs(db: Db, compteId: number, sonId: number, universId: number): boolean {
  return bibliothequesEcritesQuiTiennent(db, compteId, sonId).some((b) => b.id !== universId);
}

/**
 * Replaces the whole list of a section (one transaction, no history line, no `version` check: last write wins, the
 * section's `version` and `modifie_le` do not move). GM outside player mode only. A sound the universe holds (own
 * library or its system's) is placed by reference; one it does not hold but the GM sees globally is imported into the
 * universe's library « GM only » in the same transaction (rule 9); an unknown key and an invisible sound are the same
 * `introuvable`. A sound already in the section's list but no longer read keeps its place when its key is sent back.
 */
export function poserSonsDeSection(
  db: Db,
  appelant: Acteur,
  espace: Espace,
  ficheId: number,
  sectionId: number,
  entrees: readonly EntreeSonSaisie[],
): EntreeSon[] {
  const { universId, acteur } = porteDe(db, appelant, espace);
  const role = exigerRole(db, universId, acteur.compteId);
  const section = db
    .prepare('SELECT s.* FROM sections s JOIN fiches f ON f.id = s.fiche_id WHERE s.id = ? AND s.fiche_id = ? AND f.univers_id = ?')
    .get(sectionId, ficheId, universId) as SectionRow | undefined;
  if (!section) throw introuvable();
  if (!peutLireSection(role, section, acteur)) throw introuvable();
  if (role !== 'mj' || acteur.modeJoueur) throw refuse();
  if (!Array.isArray(entrees)) throw invalide('La liste des sons est attendue.', undefined, 'sons');
  if (entrees.length > MAX_SONS_PAR_SECTION) {
    throw invalide(`Une section porte au plus ${MAX_SONS_PAR_SECTION} sons.`, 'limite_sons', 'sons');
  }
  const preparees = entrees.map(preparerEntree);
  return ecrire(db, acteur.compteId, () => {
    const lecteur: Lecteur = { acteur, universId, role };
    const dansEspaceSysteme = estEspaceSysteme(db, universId);
    const gardes = new Map<string, number>(); // sounds already in the list that this GM no longer reads
    for (const e of db.prepare(ENTREES).all(sectionId) as LigneEntree[]) {
      if (e.son_id === null) continue;
      const s = db.prepare('SELECT cle FROM sons WHERE id = ?').get(e.son_id) as { cle: string } | undefined;
      if (s) gardes.set(s.cle, e.son_id);
    }
    const resolus = preparees.map((p) => {
      if (p.son === null) return { sonId: null as number | null };
      const s = db
        .prepare(
          `SELECT * FROM sons WHERE cle = ?
           UNION ALL SELECT s.* FROM sons_cles_anciennes a JOIN sons s ON s.id = a.son_id WHERE a.cle = ?`,
        )
        .get(p.son, p.son) as LigneSon | undefined;
      if (!s) throw introuvable();
      if (ligneLue(db, acteur, universId, role, s.id)) return { sonId: s.id };
      if (dansEspaceSysteme && gardes.get(s.cle) !== s.id && tenuAilleurs(db, acteur.compteId, s.id, universId)) {
        // A system's section holds sounds of its library only: one of a universe or of another system is for the GM to import first.
        throw invalide('Ce son n’est pas de la bibliothèque du système.', 'section_systeme', 'son');
      }
      if (sonVisibleGlobalement(db, acteur.compteId, s.id)) {
        importerSon(db, acteur, universId, s.cle); // « GM only », no own tag, empty Notes
        return { sonId: s.id };
      }
      if (gardes.get(s.cle) === s.id) return { sonId: s.id };
      throw introuvable();
    });
    db.prepare('DELETE FROM sections_sons WHERE section_id = ?').run(sectionId);
    const poser = db.prepare(
      `INSERT INTO sections_sons (section_id, position, son_id, manquant_nom, manquant_description, manquant_ou,
         libelle, lecture, gain_db, boucle, consigne) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    );
    preparees.forEach((p, i) => {
      poser.run(
        sectionId,
        i + 1,
        resolus[i]!.sonId,
        p.manquant?.nom ?? null,
        p.manquant?.description ?? null,
        p.manquant?.ou ?? null,
        p.libelle,
        p.lecture,
        p.gainDb,
        p.boucle ? 1 : 0,
        p.consigne,
      );
    });
    return (db.prepare(ENTREES).all(sectionId) as LigneEntree[])
      .map((e) => entreeLue(db, lecteur, e))
      .filter((e): e is EntreeSon => e !== null);
  });
}

/**
 * The resolver of the `son:cle:K` of a text for one reader (AD-sons-7, AD-100): one query per key, the sound read by the
 * one rule of the library (`ligneLue`); a sound he does not read and an unknown key read the same, so the text tells
 * nothing of a sound he cannot see. Undefined when the text holds none.
 */
export function resolveurSons(db: Db, acteur: Acteur, universId: number, role: Role, source: string): ResolveurSons | undefined {
  if (!source.includes('son:cle:')) return undefined;
  const cles = extraireSons(source);
  if (cles.length === 0) return undefined;
  const lus = new Map<string, { cle: string; nom: string }>();
  for (const cle of cles) {
    const s = db
      .prepare(
        `SELECT * FROM sons WHERE cle = ?
         UNION ALL SELECT s.* FROM sons_cles_anciennes a JOIN sons s ON s.id = a.son_id WHERE a.cle = ?`,
      )
      .get(cle, cle) as LigneSon | undefined;
    if (s && ligneLue(db, acteur, universId, role, s.id)) lus.set(cle, { cle: s.cle, nom: s.nom });
  }
  return (cle) => {
    const l = lus.get(cle);
    return l ? { genre: 'son', cle: l.cle, nom: l.nom } : { genre: 'cache' };
  };
}

poserResolveurSons((db, universId, role, acteur, source) => resolveurSons(db, acteur, universId, role, source));

/** Called by `retirerSection` in its transaction: the entries of this section go. */
export function supprimerSonsDeSection(db: Db, sectionId: number): void {
  db.prepare('DELETE FROM sections_sons WHERE section_id = ?').run(sectionId);
}

/** Called by `supprimerFiche` in its transaction: the entries of this sheet's sections go. */
export function supprimerSonsDeFiche(db: Db, ficheId: number): void {
  db.prepare('DELETE FROM sections_sons WHERE section_id IN (SELECT id FROM sections WHERE fiche_id = ?)').run(ficheId);
}

/** The reached libraries that hold a sound. */
export function bibliothequesAtteintesDuSon(db: Db, atteintes: readonly { id: number; ecriture: boolean }[], cle: string): { id: number; ecriture: boolean }[] {
  const tenues = new Set(
    (db.prepare('SELECT b.univers_id AS id FROM sons_bibliotheques b JOIN sons s ON s.id = b.son_id WHERE s.cle = ?').all(cle) as { id: number }[]).map((r) => r.id),
  );
  return atteintes.filter((a) => tenues.has(a.id));
}
