import { z } from 'zod';

import type { Db } from '../../db/db.js';
import type { ContributionSeance } from '../../outils/declaration.js';
import { MODULE_SOCLE, schemaCleParticipant } from '../../outils/table/seance/entree.js';
import { documentDe } from '../../outils/table/seance/frontiere.js';
import { schemaBailDemande, schemaPlume, type Bail, type StatutBail, type VersionModule } from '../../outils/table/seance/paquet.js';
import type { EtatFil } from '../../outils/table/seance/types-fil.js';
import { empreinte } from '../empreintes.js';
import { ErreurService, introuvable } from '../erreurs.js';
import type { Acteur } from '../types.js';
import type { LigneSeance, Moteur } from './etats.js';
import { bailActif, contributionsActives, exigerPreparation, ligneSeance, lireCorps } from './gardes.js';
import { apportRafraichir, lireSeance, seanceEmportee } from './jouer.js';
import { journalDeSeance } from './journal.js';
import { lireMatiere } from './manques.js';
import { avecHachages, construirePaquet, modulesDesRegles, partsDesOutils } from './paquet.js';

/**
 * The lease of a session (session model § 11.1): which device holds the pen. Taken with the print of the package downloaded,
 * given back by the last slice of the upload or by itself, broken from the site when the device is gone. While it is held,
 * nothing of the play is written here (`estEmportee`, `exigerNonEmportee`). The only writer of `seance_baux` with
 * `remontee.ts`.
 *
 * It is also here that a device asks whether the sheets it carries have changed (`fraicheur`).
 */

/** A row of `seance_baux`. */
export interface LigneBail {
  id: number; seance_id: number; plume: string; compte_id: number | null; appareil: string; empreinte_paquet: string; modules: string;
  versions: string; depuis_rang: number; dernier_n: number; statut: StatutBail; fin_rang: number | null; pris_le: string; rendu_le: string | null;
}

/** The refusals of the lease that `REFUS_EMPORT` does not name, as `detail`. All are `conflit`, but the last one (`refuse`). */
export const REFUS_BAIL = {
  /** Only an open session is taken away: opening it reads the sheets, which a device cannot do. */
  nonOuverte: 'seance_non_ouverte',
  /** Breaking a lease is a gesture of the site, not of a token (§ 11.1). */
  rompreAuSite: 'rompre_sur_le_site',
} as const;

/** What a package was made of and that the rules read: the control replay runs only while all of it is the same. */
export interface Versions { elements: string; scenes: string; contributions: Record<string, string> }

/** The prints of what the rules read outside the states: the elements, the scenes, the share of each tool. */
export function versionsDe(db: Db, acteur: Acteur, seance: LigneSeance): Versions {
  const m = lireMatiere(db, acteur, seance.univers_id, seance.cle);
  return {
    elements: empreinte(m.elements), scenes: empreinte(m.scenes.map(({ cle, position, titre }) => ({ cle, position, titre }))),
    contributions: Object.fromEntries(Object.entries(partsDesOutils(db, acteur, seance.univers_id, seance.id)).map(([outil, part]) => [outil, empreinte(part)])),
  };
}

const vueDe = ({ plume, appareil, statut, depuis_rang, dernier_n, pris_le, rendu_le }: LigneBail): Bail =>
  ({ bail: plume, appareil, statut, depuis_rang, dernier_n, pris_le, rendu_le });
/** The lease of a pen in a session, whatever its status. */
export const bailDePlume = (db: Db, seanceId: number, plume: string): LigneBail | undefined =>
  db.prepare('SELECT * FROM seance_baux WHERE seance_id = ? AND plume = ?').get(seanceId, plume) as LigneBail | undefined;
const heure = (moteur: Moteur): string => moteur.maintenant?.() ?? new Date().toISOString();

/** Whether the page plays by the same rules and on the same shapes as the server, module by module. What it has more is its own business. */
const memesModules = (serveur: readonly VersionModule[], page: readonly VersionModule[]): boolean =>
  serveur.every((m) => page.some((p) => p.cle === m.cle && p.regles === m.regles && p.forme === m.forme));

/**
 * Takes the pen of a session (`POST …/bail`, `schemaBailDemande`), for a GM outside player mode, or `introuvable`.
 *
 * Refused, in this order: `seance_emportee` (a device holds it, this one included: its lease is read in the session),
 * `seance_non_ouverte`, `page_perimee`, `paquet_perime` (the package made now is not the one downloaded). Nothing is
 * written then.
 */
export async function prendreBail(db: Db, moteur: Moteur, acteur: Acteur, universId: number, cle: string, corps: unknown, racine?: string): Promise<Bail> {
  exigerPreparation(db, acteur, universId);
  const demande = lireCorps(schemaBailDemande, corps);
  const { bail } = await avecHachages<{ bail: Bail }>((connus) => db.transaction(() => {
    exigerPreparation(db, acteur, universId);
    const seance = ligneSeance(db, universId, cle);
    if (bailActif(db, seance.id)) throw seanceEmportee();
    if (seance.statut !== 'ouverte') throw new ErreurService('conflit', 'On n’emporte qu’une séance ouverte.', REFUS_BAIL.nonOuverte);
    const modules = modulesDesRegles(moteur.regles(db, acteur, seance));
    if (!memesModules(modules, demande.modules)) throw new ErreurService('conflit', 'Cette page n’est plus celle du site : rechargez-la avant d’emporter.', 'page_perimee');
    const construit = construirePaquet(db, moteur, acteur, universId, cle, connus);
    if ('aHacher' in construit) return construit;
    if (construit.paquet.empreinte !== demande.empreinte) throw new ErreurService('conflit', 'La séance a changé depuis qu’elle a été téléchargée.', 'paquet_perime');
    const { n } = db.prepare('SELECT COUNT(*) AS n FROM seance_baux WHERE seance_id = ?').get(seance.id) as { n: number };
    const plume = `b${n + 1}`;
    db.prepare(`INSERT INTO seance_baux (seance_id, plume, compte_id, appareil, empreinte_paquet, modules, versions, depuis_rang, pris_le)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(seance.id, plume, acteur.compteId, demande.appareil, demande.empreinte, JSON.stringify(modules),
      JSON.stringify(versionsDe(db, acteur, seance)), construit.paquet.journal.dernier_rang, heure(moteur));
    return { bail: vueDe(bailDePlume(db, seance.id, plume)!) };
  }).immediate(), racine);
  return bail;
}

/** Ends a lease where the journal stands: what comes later under its pen follows the journal only if nothing was written since. */
export function finirBail(db: Db, bail: LigneBail, statut: 'rendu' | 'rompu', le: string): void {
  db.prepare("UPDATE seance_baux SET statut = ?, fin_rang = ?, rendu_le = ? WHERE id = ? AND statut = 'actif'")
    .run(statut, journalDeSeance(db, bail.seance_id)?.dernier_rang ?? 0, le, bail.id);
}

/** What goes with `DELETE …/bail`: the pen it aims at, whether the lease is broken, and the door it came through. */
export interface FinDemandee { bail?: string | undefined; rompre?: boolean; jeton?: boolean }

/**
 * Gives a lease back, or breaks it (`DELETE …/bail`), for a GM outside player mode. Without `bail` it aims at the lease that
 * holds the session, else at the last one. A lease already ended is answered as it is: the same demand sent twice changes
 * nothing, and one that names its pen never ends the lease of another device. No lease at all: `introuvable`.
 */
export function rendreBail(db: Db, moteur: Moteur, acteur: Acteur, universId: number, cle: string, d: FinDemandee = {}): Bail {
  return db.transaction(() => {
    exigerPreparation(db, acteur, universId);
    const seance = ligneSeance(db, universId, cle);
    if (d.rompre === true && d.jeton === true) throw new ErreurService('refuse', 'Un bail se rompt depuis le site.', REFUS_BAIL.rompreAuSite);
    const bail = d.bail !== undefined ? bailDePlume(db, seance.id, d.bail)
      : db.prepare("SELECT * FROM seance_baux WHERE seance_id = ? ORDER BY statut = 'actif' DESC, id DESC LIMIT 1").get(seance.id) as LigneBail | undefined;
    if (!bail) throw introuvable();
    finirBail(db, bail, d.rompre === true ? 'rompu' : 'rendu', heure(moteur));
    return vueDe(bailDePlume(db, seance.id, bail.plume)!);
  }).immediate();
}

/** What a sheet became since the session copied it (§ 11.1): the same, changed, or no longer readable. */
export const FRAICHEURS = ['meme', 'change', 'illisible'] as const;
/**
 * The answer of `GET …/fraicheur`: the lease that holds the session if there is one, and, for each participant that has a sheet
 * its tool can read again, whether refreshing it would change something. An improvised participant is left out.
 */
export const schemaFraicheur = z.strictObject({
  bail: schemaPlume.nullable(),
  participants: z.array(z.strictObject({ cle: schemaCleParticipant, nom: z.string().min(1).max(200), fraicheur: z.enum(FRAICHEURS) })),
});
export type Fraicheur = z.infer<typeof schemaFraicheur>;

/**
 * Whether the sheets the session copied have changed on the site (`GET …/fraicheur`), for a GM outside player mode. What is
 * compared is what the session holds here: under a lease no sheet is read again, so it is what the device carries. It
 * writes nothing; `table/socle:rafraichir` takes the changes, once the lease is given back.
 */
export function lireFraicheur(db: Db, moteur: Moteur, acteur: Acteur, universId: number, cle: string, contributions?: readonly ContributionSeance[]): Fraicheur {
  exigerPreparation(db, acteur, universId);
  const seance = ligneSeance(db, universId, cle);
  const lue = lireSeance(db, seance);
  const regles = moteur.regles(db, acteur, seance);
  const outils = contributions ?? contributionsActives(db, universId).map((o) => o.seance);
  const relues = new Set(outils.flatMap((o) => (o.rafraichir ? o.genresParticipant.map((g) => g.genre) : [])));
  const fil = documentDe(lue.etats, 'fil')?.etat as EtatFil | undefined;
  return {
    bail: bailActif(db, seance.id)?.bail ?? null,
    participants: Object.entries(fil?.participants ?? {}).flatMap(([p, { nom, genre, source, retire }]): Fraicheur['participants'] => {
      if (source === null || retire || !relues.has(genre)) return [];
      try {
        const ecarts = apportRafraichir(db, acteur, seance, lue, [{ sorte: `${MODULE_SOCLE}:rafraichir`, forme: 1, donnees: { participants: [p] } }], regles, outils);
        return [{ cle: p, nom, fraicheur: ecarts?.length ? 'change' : 'meme' }];
      } catch (e) {
        if (e instanceof ErreurService && e.detail === 'fiche_illisible') return [{ cle: p, nom, fraicheur: 'illisible' }];
        throw e;
      }
    }),
  };
}
