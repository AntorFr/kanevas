import type { Readable } from 'node:stream';

import type { Db } from '../db/db.js';
import { attachmentsDir } from '../config/env.js';
import { tirerCleSon } from './cles.js';
import { cleFicheValide } from './cles-forme.js';
import { exigerRole } from './droits.js';
import { ErreurService, introuvable, refuse } from './erreurs.js';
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
): { visibilite: VisibiliteSon; propre: boolean } | null {
  const { propre, systeme } = bibliotheques(db, universId);
  const lire = db.prepare('SELECT visibilite FROM sons_bibliotheques WHERE son_id = ? AND univers_id = ?');
  const mj = role === 'mj' && !acteur.modeJoueur;
  for (const [id, estPropre] of [[systeme, false], [propre, true]] as const) {
    if (id === null) continue;
    const l = lire.get(sonId, id) as { visibilite: VisibiliteSon } | undefined;
    if (!l) continue; // the system's row decides when there is one, else the universe's own
    return mj || l.visibilite === 'joueurs' ? { visibilite: l.visibilite, propre: estPropre } : null;
  }
  return null;
}

function vue(db: Db, s: LigneSon, l: { visibilite: VisibiliteSon; propre: boolean }): SonVue {
  const o = db.prepare('SELECT format, taille FROM sons_octets WHERE id = ?').get(s.octets_id) as {
    format: FormatAudio;
    taille: number;
  };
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
  };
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

/** Every sound of the universe's library and of its system's, as the reader reads them, by name. */
export function listerSons(db: Db, acteur: Acteur, universId: number): SonVue[] {
  const role = exigerRole(db, universId, acteur.compteId);
  const { propre, systeme } = bibliotheques(db, universId);
  const ids = db
    .prepare(
      `SELECT DISTINCT s.* FROM sons s JOIN sons_bibliotheques b ON b.son_id = s.id
       WHERE b.univers_id IN (?, ?) ORDER BY s.nom COLLATE NOCASE, s.id`,
    )
    .all(propre, systeme ?? propre) as LigneSon[];
  const out: SonVue[] = [];
  for (const s of ids) {
    const l = ligneLue(db, acteur, universId, role, s.id);
    if (l) out.push(vue(db, s, l));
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
    return vue(db, s, { visibilite, propre: true });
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
  type?: TypeSon;
  description?: string;
  source?: string;
  auteur?: string;
  licence?: string;
  adresse?: string;
  referenceOrigine?: string | null;
  boucleSansCouture?: boolean;
}

/** Rule 2, common part: a GM (outside player mode) of the universe that reads the sound. */
export function modifierSon(db: Db, acteur: Acteur, universId: number, cle: string, m: ModificationSon): SonVue {
  return ecrire(db, acteur.compteId, () => {
    const { s, l, role } = sonLu(db, acteur, universId, cle);
    if (role !== 'mj' || acteur.modeJoueur) throw refuse();
    if (m.version !== s.version) {
      throw new ErreurService('conflit', 'Ce son a été modifié entre-temps.', 'son_modifie');
    }
    const nom = m.nom === undefined ? s.nom : nomValide(m.nom);
    const type = m.type === undefined ? s.type : typeValide(m.type);
    db.prepare(
      `UPDATE sons SET nom = ?, type = ?, description = ?, source = ?, auteur = ?, licence = ?, adresse = ?,
         reference_origine = ?, boucle_sans_couture = ?, version = version + 1, modifie_le = ? WHERE id = ?`,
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
      new Date().toISOString(),
      s.id,
    );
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

/** Rule 2, library part: « Ouvert aux joueurs » / « MJ seul ». */
export function modifierBibliotheque(
  db: Db,
  acteur: Acteur,
  universId: number,
  cle: string,
  m: { visibilite: VisibiliteSon },
): SonVue {
  if (m.visibilite !== 'joueurs' && m.visibilite !== 'mj') throw invalide('Visibilité inconnue.', undefined, 'visibilite');
  return ecrire(db, acteur.compteId, () => {
    const { s } = ecritureBibliotheque(db, acteur, universId, cle);
    db.prepare('UPDATE sons_bibliotheques SET visibilite = ? WHERE son_id = ? AND univers_id = ?').run(
      m.visibilite,
      s.id,
      universId,
    );
    return vue(db, s, { visibilite: m.visibilite, propre: true });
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
    return vue(db, s, { visibilite: 'mj', propre: true });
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
