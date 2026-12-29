import type { z } from 'zod';

import type { Db } from '../../db/db.js';
import { fauteDeSchema, schemaSeLit } from '../../outils/table/seance/effets.js';
import {
  FICHIER_MANIFESTE, lireManifeste, schemaManifeste, type FichierArtefact, type Manifeste, type ObjetFerme,
} from '../../outils/table/seance/manifeste.js';
import { schemaArtefactPoser, type schemaArtefactLu } from '../../outils/table/seance/portes.js';
import { ErreurService, introuvable } from '../erreurs.js';
import { parcourirFichier } from '../stockage.js';
import type { Acteur } from '../types.js';
import { lireContenu, lireDansArchive } from './archive-artefact.js';
import { ArchiveRefusee, type Octets } from './archive-zip.js';
import { exigerPreparation, lireCorps, refusChamp } from './gardes.js';
import { artefactMontre } from './lecture-jeu.js';
import { fichierConnu } from './manques.js';

/**
 * The animated displays of a universe (session model § 7.7, § 7.8, AD-seance-5): laying one from an archive of the media library,
 * listing them, removing them, and reading ONE file of an archive for whoever may see it.
 *
 * An archive is never unpacked. What was judged at the deposit is what is served: each file is checked against the print the
 * deposit wrote, so an archive replaced in the library serves nothing until it is laid again (`manques` says so).
 */

/** A display as read. */
export type ArtefactLu = z.infer<typeof schemaArtefactLu>;

/** The refusals of a deposit, as `detail` of the error (the `code` a door answers). They are part of the contract of the doors. */
export const REFUS_ARTEFACT = {
  cle: 'cle_invalide',
  fichier: 'fichier_inconnu',
  archive: 'archive_refusee',
  manifeste: 'manifeste_refuse',
  existant: 'artefact_existant',
  perime: 'artefact_perime',
} as const;

const refuserManifeste = (raison: string): never => { throw refusChamp(REFUS_ARTEFACT.manifeste, 'fichier', `Le manifeste de l’archive ne va pas : ${raison}.`); };

/**
 * The schema with the ORDER of its fields as a list (`ordre`): the order of an object does not survive every way a manifest
 * takes (the bridge of the app sorts the keys). An author may write it; what they leave out follows, as it is written.
 */
function avecOrdre(ou: string, schema: ObjetFerme): ObjetFerme {
  const champs = Object.keys(schema.properties);
  const dit = schema.ordre ?? [];
  if (!Array.isArray(dit) || dit.some((c) => typeof c !== 'string' || !champs.includes(c)) || new Set(dit).size !== dit.length) {
    return refuserManifeste(`${ou}.ordre doit être la liste des champs, chacun une fois`);
  }
  return { ...schema, ordre: [...(dit as string[]), ...champs.filter((c) => !dit.includes(c))] };
}

/** The manifest of an archive, judged: what its schema says, then what only the files and the validator can tell. */
function manifesteDe(octets: Buffer, contenu: readonly FichierArtefact[]): Manifeste {
  let brut: unknown;
  try { brut = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(octets)); } catch { return refuserManifeste('ce n’est pas du JSON'); }
  const lu = lireManifeste(brut);
  if ('fautes' in lu) {
    // The sentence is for the GM; the paths, in the words of the format, are for whoever wrote the archive.
    const inconnu = schemaManifeste.safeParse(brut).error?.issues.find((i) => i.code === 'unrecognized_keys');
    return refuserManifeste(inconnu ? `champ inconnu : ${[...inconnu.path, inconnu.keys[0]].join('.')}` : lu.fautes.slice(0, 3).join(' ; '));
  }
  const m = lu.manifeste;
  for (const ou of ['reglages', 'etat'] as const) {
    const schema = m[ou];
    // A schema that does not convert fits nothing: said here, where it can still be mended, and not in the middle of a session.
    for (const [champ, s] of Object.entries(schema?.properties ?? {})) if (!schemaSeLit(s)) return refuserManifeste(`le schéma de ${ou}.${champ} ne se lit pas`);
    const requis = schema?.required?.find((c) => !Object.hasOwn(schema.properties, c));
    if (requis !== undefined) return refuserManifeste(`${ou}.required cite « ${requis} », qui n’est pas un champ`);
  }
  if (m.etat) {
    const faute = fauteDeSchema(m.etat, m.etat_depart ?? {});
    if (faute) return refuserManifeste(`etat_depart ne suit pas le schéma de etat (${faute})`);
  }
  const entree = contenu.find((f) => f.chemin === m.entree);
  if (!entree) return refuserManifeste(`la page d’entrée « ${m.entree} » n’est pas dans l’archive`);
  if (entree.type !== 'text/html') return refuserManifeste(`la page d’entrée « ${m.entree} » n’est pas une page HTML`);
  return { ...m, ...(m.reglages ? { reglages: avecOrdre('reglages', m.reglages) } : {}), ...(m.etat ? { etat: avecOrdre('etat', m.etat) } : {}) };
}

/** An archive as a display: its files with their prints, and its manifest. */
function ouvrir(o: Octets): { manifeste: Manifeste; contenu: FichierArtefact[] } {
  const { contenu, manifeste } = lireContenu(o);
  return { manifeste: manifesteDe(manifeste, contenu), contenu };
}

type Ligne = Omit<ArtefactLu, 'manifeste' | 'contenu'> & { manifeste: string; contenu: string };
const LIRE = `SELECT a.cle, COALESCE(f.cle_origine, CAST(f.id AS TEXT)) AS fichier, a.forme, a.manifeste, a.contenu, a.version
  FROM seance_artefacts a JOIN fichiers f ON f.id = a.fichier_id WHERE a.univers_id = ?`;
const lu = (l: Ligne): ArtefactLu => ({ ...l, manifeste: JSON.parse(l.manifeste) as ArtefactLu['manifeste'], contenu: JSON.parse(l.contenu) as FichierArtefact[] });

/** Every display of the universe, by key; `fichier` is the key of its archive in the library, its id when it has none. */
export function listerArtefacts(db: Db, acteur: Acteur, universId: number): { artefacts: ArtefactLu[] } {
  exigerPreparation(db, acteur, universId);
  return { artefacts: (db.prepare(`${LIRE} ORDER BY a.cle`).all(universId) as Ligne[]).map(lu) };
}

/**
 * Lays a display, or lays it again (`PUT /artefacts/:cle`): the body names an archive of the media library. Without
 * `version_lue` it is a new one, refused when the key is taken; with it, the version read. The same archive laid again changes
 * nothing, the version neither.
 *
 * Laying a display does not touch the sessions that show it: a state already written that no longer fits the new manifest is
 * brought back to it by the core (`etatTenu`, `effets.ts`).
 */
export function deposerArtefact(db: Db, acteur: Acteur, universId: number, cle: string, corps: unknown): ArtefactLu {
  return db.transaction((): ArtefactLu => {
    exigerPreparation(db, acteur, universId);
    if (!/^[a-z0-9][a-z0-9-]{0,63}$/.test(cle)) {
      throw refusChamp(REFUS_ARTEFACT.cle, 'cle', 'La clé d’un affichage : lettres minuscules, chiffres et tirets, 64 au plus.');
    }
    const c = lireCorps(schemaArtefactPoser, corps);
    const avant = db.prepare('SELECT fichier_id, manifeste, contenu, version FROM seance_artefacts WHERE univers_id = ? AND cle = ?').get(universId, cle) as
      { fichier_id: number; manifeste: string; contenu: string; version: number } | undefined;
    if (c.version_lue === undefined && avant) throw new ErreurService('conflit', `L’affichage « ${cle} » existe déjà.`, REFUS_ARTEFACT.existant);
    if (c.version_lue !== undefined && !avant) throw introuvable();
    if (avant && avant.version !== c.version_lue) throw new ErreurService('conflit', 'Cet affichage a changé depuis que vous l’avez lu.', REFUS_ARTEFACT.perime);
    const fichier = fichierConnu(db, acteur, universId, c.fichier);
    if (!fichier) throw refusChamp(REFUS_ARTEFACT.fichier, 'fichier', `Aucun fichier « ${c.fichier} » dans la médiathèque.`);

    let archive: ReturnType<typeof ouvrir> | null;
    try {
      archive = parcourirFichier(fichier.jeton, ouvrir);
    } catch (e) {
      if (!(e instanceof ArchiveRefusee)) throw e;
      throw refusChamp(REFUS_ARTEFACT.archive, 'fichier', `« ${fichier.nom} » ne peut pas être un affichage : ${e.message}.`);
    }
    if (!archive) throw refusChamp(REFUS_ARTEFACT.fichier, 'fichier', `Le fichier « ${fichier.nom} » n’est plus sur le disque.`);
    const [manifeste, contenu] = [JSON.stringify(archive.manifeste), JSON.stringify(archive.contenu)];
    const le = new Date().toISOString();
    if (!avant) {
      db.prepare('INSERT INTO seance_artefacts (univers_id, cle, fichier_id, manifeste, contenu, modifie_le) VALUES (?, ?, ?, ?, ?, ?)').run(universId, cle, fichier.id, manifeste, contenu, le);
    } else if (avant.fichier_id !== fichier.id || avant.manifeste !== manifeste || avant.contenu !== contenu) {
      db.prepare('UPDATE seance_artefacts SET fichier_id = ?, manifeste = ?, contenu = ?, version = version + 1, modifie_le = ? WHERE univers_id = ? AND cle = ?')
        .run(fichier.id, manifeste, contenu, le, universId, cle);
    }
    return lu(db.prepare(`${LIRE} AND a.cle = ?`).get(universId, cle) as Ligne);
  })();
}

/** Removes a display. Its archive stays in the library; an element that still cites it is told by `manques`. */
export function retirerArtefact(db: Db, acteur: Acteur, universId: number, cle: string): void {
  exigerPreparation(db, acteur, universId);
  if (db.prepare('DELETE FROM seance_artefacts WHERE univers_id = ? AND cle = ?').run(universId, cle).changes === 0) throw introuvable();
}

// ---- The bytes of a display.

/** Who asks for a file of a display: a GM who prepares or leads (`seance` absent), or whoever watches the view of a session. */
export interface DemandeFichierArtefact { cle: string; seance?: string | undefined }

/** One file of a display, whole. `sha256` is the print the deposit wrote, and the one these bytes have. */
export interface FichierLu { octets: Buffer; type: string; sha256: string }

/** The display, once whoever asks was found to be allowed to see it NOW; `introuvable` otherwise. */
function artefactLisible(db: Db, acteur: Acteur, universId: number, d: DemandeFichierArtefact): { disque: string; manifeste: Manifeste; contenu: FichierArtefact[] } {
  if (d.seance === undefined) exigerPreparation(db, acteur, universId);
  else if (artefactMontre(db, acteur, universId, d.seance) !== d.cle) throw introuvable();
  const l = db.prepare('SELECT f.disque, a.manifeste, a.contenu FROM seance_artefacts a JOIN fichiers f ON f.id = a.fichier_id WHERE a.univers_id = ? AND a.cle = ?')
    .get(universId, d.cle) as { disque: string; manifeste: string; contenu: string } | undefined;
  if (!l) throw introuvable();
  return { disque: l.disque, manifeste: JSON.parse(l.manifeste) as Manifeste, contenu: JSON.parse(l.contenu) as FichierArtefact[] };
}

/**
 * The file a path names in a display, once whoever asks was found to be allowed to see it. No path is the page its frame opens:
 * the view of the players names none (`VueRendue`). `introuvable`, all alike: a display one may not see, a path the archive does not
 * hold and, on the side of the view, the MANIFEST: it names the fields kept for the GM and may hold their start.
 */
export function trouverFichierArtefact(db: Db, acteur: Acteur, universId: number, d: DemandeFichierArtefact, chemin: string): FichierArtefact & { disque: string } {
  const a = artefactLisible(db, acteur, universId, d);
  const vise = chemin === '' ? a.manifeste.entree : chemin;
  const range = a.contenu.find((f) => f.chemin === vise);
  if (!range || (d.seance !== undefined && vise === FICHIER_MANIFESTE)) throw introuvable();
  return { ...range, disque: a.disque };
}

/** The bytes of that file. `introuvable` too when the archive is no longer the one that was laid. */
export function lireFichierArtefact(db: Db, acteur: Acteur, universId: number, d: DemandeFichierArtefact, chemin: string): FichierLu {
  const range = trouverFichierArtefact(db, acteur, universId, d, chemin);
  const octets = lireDansArchive(range.disque, range);
  if (!octets) throw introuvable();
  return { octets, type: range.type, sha256: range.sha256 };
}
