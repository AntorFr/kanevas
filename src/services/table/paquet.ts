import { env } from '../../config/env.js';
import type { Db } from '../../db/db.js';
import { FORME_SOCLE, REGLES_SOCLE } from '../../outils/table/seance/appliquer.js';
import { MODULE_SOCLE, SORTE_ILLISIBLE } from '../../outils/table/seance/entree.js';
import type { Regles } from '../../outils/table/seance/frontiere.js';
import { HORS_EMPREINTE, VERSION_FORMAT, type Paquet, type VersionModule } from '../../outils/table/seance/paquet.js';
import type { Preparation } from '../../outils/table/seance/portes.js';
import { resoudreFiche } from '../cles.js';
import { empreinte } from '../empreintes.js';
import type { FichierRow } from '../fichiers.js';
import { ouvrirSon } from '../sons.js';
import { sha256Stocke } from '../stockage.js';
import type { Acteur } from '../types.js';
import { citations } from './elements.js';
import { lireDocuments, type Moteur } from './etats.js';
import { contributionsActives, ligneSeance } from './gardes.js';
import { journalDeSeance, lireRangees } from './journal.js';
import { fichierConnu, sonConnu } from './manques.js';
import { lirePreparation } from './preparation.js';
import { participantsDe } from './seances.js';

/**
 * The package of a session (session model § 11.2): everything the app needs to play without the server. Reading it changes
 * nothing on the server, and any status can be read; taking the pen is `baux.ts`.
 *
 * The bytes are not in it: `medias` lists them with the address of an existing door of the API. A file with no print in its
 * column is hashed first, which is why the reading is asynchronous; everything else is read at once, in one go, so that
 * the package is of ONE moment.
 */

/** Where the app serves a medium it holds, by its print. The page writes the same address (`adresseMediaLocale` of the bridge). */
export const ADRESSE_MEDIA_LOCALE = '/_app/medias/';

type Objet = Record<string, unknown>;
const EXTENSIONS: Readonly<Record<string, string>> = {
  'image/png': 'png', 'image/jpeg': 'jpg', 'image/gif': 'gif', 'image/webp': 'webp', 'application/pdf': 'pdf', 'application/zip': 'zip',
};
const TYPES_SON: Readonly<Record<string, string>> = { mp3: 'audio/mpeg', ogg: 'audio/ogg', flac: 'audio/flac', wav: 'audio/wav', m4a: 'audio/mp4' };
/** The extension the app files a medium under: the one of its type, else the one of its name when it is a plain one, else none. */
const extensionDe = (f: FichierRow): string => EXTENSIONS[f.type] ?? /\.([a-z0-9]{1,16})$/i.exec(f.nom)?.[1]?.toLowerCase() ?? '';

/** The print of the bytes of each stored file without one in its column, by its name on the disk; `null` when the bytes are gone. */
type Hachages = Map<string, string | null>;

/** Every text of a value, at any depth. */
function textesDe(v: unknown, dans: Set<string> = new Set()): Set<string> {
  if (typeof v === 'string') dans.add(v);
  else if (typeof v === 'object' && v !== null) for (const x of Object.values(v)) textesDe(x, dans);
  return dans;
}

/**
 * The files and the sheets a document names as a picture: the fields `portrait` (the key or the id of a file) and `fiche` (the
 * key of a sheet), at any depth. The core knows no game system: this is the ONE convention it asks of what a tool brings.
 * With `noms`, only under a thing of one of these names (its key, or its field `cle`): a catalogue holds many people the
 * session never meets.
 */
function imagesDe(v: unknown, noms?: ReadonlySet<string>, retenu = noms === undefined): { portraits: string[]; fiches: string[] } {
  const sortie = { portraits: [] as string[], fiches: [] as string[] };
  if (typeof v !== 'object' || v === null) return sortie;
  const o = v as Objet;
  const ici = retenu || (typeof o.cle === 'string' && noms!.has(o.cle));
  if (ici && !Array.isArray(v)) {
    if (typeof o.portrait === 'string' || typeof o.portrait === 'number') sortie.portraits.push(String(o.portrait));
    if (typeof o.fiche === 'string') sortie.fiches.push(o.fiche);
  }
  for (const [cle, x] of Object.entries(o)) {
    const { portraits, fiches } = imagesDe(x, noms, ici || (!Array.isArray(v) && noms!.has(cle)));
    sortie.portraits.push(...portraits);
    sortie.fiches.push(...fiches);
  }
  return sortie;
}

/** The rules and shapes the server plays by: the core's own first, then those of the tools, in their order. */
export const modulesDesRegles = (regles: Regles): VersionModule[] => [
  { cle: MODULE_SOCLE, regles: REGLES_SOCLE, forme: FORME_SOCLE },
  ...[...regles.modules.values()].map(({ cle, regles: r, forme }) => ({ cle, regles: r, forme })),
];

/** The share of each active tool in a session, by tool key (`ContributionSeance.descendre`). */
export function partsDesOutils(db: Db, acteur: Acteur, universId: number, seanceId: number): Record<string, unknown> {
  const participants = participantsDe(db, seanceId);
  return Object.fromEntries(contributionsActives(db, universId).map(({ cle, seance }) => {
    const genres = new Set(seance.genresParticipant.map((g) => g.genre));
    const siens = participants.flatMap(({ genre, source }) => (source !== null && genres.has(genre) ? [{ genre, source }] : []));
    return [cle, seance.descendre(db, acteur, universId, siens)];
  }));
}

/** The print of a package: its canonical JSON without the two fields that would make it stale by themselves (§ 11.2). */
export const empreintePaquet = (p: Omit<Paquet, 'empreinte'>): string =>
  empreinte(Object.fromEntries(Object.entries(p).filter(([champ]) => !(HORS_EMPREINTE as readonly string[]).includes(champ))));

/** What a build gives: the package, or the names on the disk of the files that must be hashed before it can be made. */
export type Construit = { paquet: Paquet } | { aHacher: string[] };

/**
 * Builds the package from what the base holds now. Synchronous, so that the lease can check, in its own transaction, that the
 * package downloaded is still the one of the moment.
 */
export function construirePaquet(db: Db, moteur: Moteur, acteur: Acteur, universId: number, cle: string, connus: Hachages): Construit {
  // A GM outside player mode, or `introuvable`: the preparation is read first, and holds the guard.
  const p: Preparation = lirePreparation(db, acteur, universId, cle);
  const seance = ligneSeance(db, universId, cle);
  const etats = lireDocuments(db, seance.id);
  const journal = journalDeSeance(db, seance.id);
  const contributions = partsDesOutils(db, acteur, universId, seance.id);
  const aHacher = new Set<string>();
  const medias = new Map<string, Paquet['medias'][number]>();
  const manques = [...p.manques];

  const rangee = (id: number): FichierRow | undefined => db.prepare('SELECT * FROM fichiers WHERE id = ? AND univers_id = ?').get(id, universId) as FichierRow | undefined;
  /** The print of a file, its medium listed; `null` when its bytes are gone from the disk, said in `manques`. */
  const media = (f: FichierRow | undefined, ou: string): string | null => {
    if (!f) return null;
    const sha = f.empreinte ?? connus.get(f.disque);
    if (sha === undefined) { aHacher.add(f.disque); return null; }
    if (sha === null) {
      const manque = { quoi: 'image', cle: f.cle_origine ?? String(f.id), ou };
      if (!manques.some((m) => m.quoi === manque.quoi && m.cle === manque.cle)) manques.push(manque);
      return null;
    }
    if (!medias.has(sha)) {
      const reference = encodeURIComponent(f.cle_origine ?? String(f.id));
      medias.set(sha, { sha256: sha, taille: f.taille, type: f.type, extension: extensionDe(f), adresse: `/api/v1/univers/${universId}/fichiers/${reference}/contenu` });
    }
    return sha;
  };
  const mediaSon = (son: string): string => {
    const { empreinte: sha, taille, format } = ouvrirSon(db, acteur, universId, son);
    if (!medias.has(sha)) {
      medias.set(sha, { sha256: sha, taille, type: TYPES_SON[format] ?? 'application/octet-stream', extension: format, adresse: `/api/v1/univers/${universId}/sons/${encodeURIComponent(son)}/fichier` });
    }
    return sha;
  };
  const fichiers = new Map<string, Paquet['fichiers'][number]>();
  /** A file by the key that cites it: what no library holds is already in `manques`, or is no fault of the preparation. */
  const fichier = (cite: string, ou: string): Paquet['fichiers'][number] | null => {
    const deja = fichiers.get(cite);
    if (deja) return deja;
    const f = fichierConnu(db, acteur, universId, cite);
    const sha = f && media(rangee(f.id), ou);
    if (!f || !sha) return null;
    const lu = { cle: cite, media: sha, nom: f.nom };
    fichiers.set(cite, lu);
    return lu;
  };

  const adresseSite = new RegExp(`/api/univers/${universId}/fichiers/([0-9]+)(\\?[^"'\\s<>]*)?`, 'g');
  const scenes = p.scenes.map(({ fiche: _fiche, ...s }): Paquet['scenes'][number] => {
    const ou = `scène « ${s.titre} »`.slice(0, 200);
    const sons = s.sons.map(({ adresse: _adresse, ...son }) => ({ ...son, media: mediaSon(son.cle) }));
    // A sound the text itself plays (`son:cle:…`) is a button in the rendered text: its bytes go with the scene.
    for (const [, joue] of s.html.matchAll(/ data-son="([^"]+)"/g)) {
      const son = sons.some((x) => x.cle === joue) ? null : sonConnu(db, acteur, universId, joue!);
      if (son) sons.push({ cle: son.cle, media: mediaSon(son.cle), lecture: son.type, boucle: son.type !== 'bruitage', gain_db: 0 });
    }
    const html = s.html.replace(adresseSite, (_adresse, id: string) => {
      const sha = media(rangee(Number(id)), ou);
      return sha === null ? '' : `${ADRESSE_MEDIA_LOCALE}${sha}`;
    });
    return { ...s, html, sons, fichiers: s.fichiers.flatMap((f) => fichier(f.cle, ou) ?? []) };
  });

  // What no scene lists: the files an element of no scene cites, those the screen shows now, and the portraits.
  const fil = etats.fil?.etat as Objet | null | undefined;
  const cites = p.elements.flatMap((e) => citations(e.genre, e.donnees).map((c) => ({ ...c, ou: `élément « ${e.cle} »` })));
  const montre = citations('action', { effets: [fil?.ecran, (fil?.ecran as Objet | undefined)?.garde].map((e) => ({ effet: 'montrer', vue: (e as Objet | null | undefined)?.vue })) })
    .map((c) => ({ ...c, ou: 'écran des joueurs' }));
  for (const c of [...cites, ...montre]) if (c.nature === 'fichier') fichier(c.cle, c.ou);
  const sources = participantsDe(db, seance.id).flatMap((x) => (x.source === null ? [] : [x.source]));
  const noms = new Set([...textesDe(p.elements.map((e) => e.donnees)), ...sources, ...p.reserve.map((r) => r.source)]);
  const images = [imagesDe(Object.fromEntries(Object.entries(etats).map(([espace, d]) => [espace, d.etat]))), imagesDe(p.reserve), imagesDe(contributions, noms)];
  for (const portrait of images.flatMap((i) => i.portraits)) fichier(portrait, 'portraits');
  for (const fiche of new Set([...[...cites, ...montre].filter((c) => c.nature === 'fiche').map((c) => c.cle), ...images.flatMap((i) => i.fiches)])) {
    const id = resoudreFiche(db, universId, fiche, acteur.compteId)?.id;
    const f = id === undefined ? undefined : db.prepare('SELECT illustration_fichier_id AS image FROM fiches WHERE id = ? AND univers_id = ?')
      .get(id, universId) as { image: number | null } | undefined;
    // Named by its id, as the engine of the server names the picture of a sheet.
    if (f && f.image !== null) fichier(String(f.image), 'portraits');
  }

  // The displays the preparation cites, and those the play already holds.
  const affichages = new Set([...[...cites, ...montre].flatMap((c) => (c.nature === 'artefact' || c.nature === 'affichage' ? [c.cle] : [])), ...Object.keys((fil?.artefacts as Objet | undefined) ?? {})]);
  const artefacts = [...affichages].flatMap((a): Paquet['artefacts'] => {
    const l = db.prepare('SELECT fichier_id, manifeste, contenu FROM seance_artefacts WHERE univers_id = ? AND cle = ?').get(universId, a) as
      { fichier_id: number; manifeste: string; contenu: string } | undefined;
    const archive = l && media(rangee(l.fichier_id), `affichage « ${a} »`);
    return l && archive ? [{ cle: a, media: archive, manifeste: JSON.parse(l.manifeste) as Objet, contenu: JSON.parse(l.contenu) as Paquet['artefacts'][number]['contenu'] }] : [];
  });
  if (aHacher.size > 0) return { aHacher: [...aHacher] };

  const corps = {
    version_format: VERSION_FORMAT, version_kanevas: env.APP_VERSION.slice(0, 32),
    seance: { cle: seance.cle, titre: seance.titre, serie: seance.serie, statut: seance.statut, ouverture: seance.ouverture, version: seance.version },
    scenarios: p.scenarios, scenes, elements: p.elements,
    participants: p.participants.map(({ cle: c, pid, genre, nom }) => ({ cle: c, pid, genre, nom })),
    reserve: p.reserve,
    modules: modulesDesRegles(moteur.regles(db, acteur, seance)),
    etats,
    journal: {
      dernier_rang: journal?.dernier_rang ?? 0,
      entrees: (journal ? lireRangees(db, journal.id) : []).map((l) => ({
        rang: l.rang, entree: l.entree, public: l.public,
        ...(l.pliee ? {} : { pliee: false as const }), ...(l.sorte === SORTE_ILLISIBLE ? { sorte: SORTE_ILLISIBLE } : {}),
      })),
    },
    contributions, artefacts, fichiers: [...fichiers.values()], medias: [...medias.values()], manques,
  };
  // As the app will read it: what JSON drops must not count in the print.
  const lu = JSON.parse(JSON.stringify(corps)) as Omit<Paquet, 'empreinte'>;
  return { paquet: { ...lu, empreinte: empreintePaquet(lu) } };
}

/**
 * Does `faire` with the prints of the files that have none in their column, hashing them as `faire` asks for them. A file laid
 * meanwhile is hashed at the next turn.
 */
export async function avecHachages<T extends object>(faire: (connus: Hachages) => T | { aHacher: string[] }, racine?: string): Promise<T> {
  const connus: Hachages = new Map();
  for (;;) {
    const r = faire(connus);
    if (!('aHacher' in r)) return r;
    for (const disque of r.aHacher) connus.set(disque, await sha256Stocke(disque, racine));
  }
}

/** The package of a session (`GET /seances/:cle/paquet`), for a GM outside player mode, or `introuvable`. It writes nothing. */
export async function lirePaquet(db: Db, moteur: Moteur, acteur: Acteur, universId: number, cle: string, racine?: string): Promise<Paquet> {
  return (await avecHachages<{ paquet: Paquet }>((connus) => construirePaquet(db, moteur, acteur, universId, cle, connus), racine)).paquet;
}
