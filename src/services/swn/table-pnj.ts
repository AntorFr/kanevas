import type { Db } from '../../db/db.js';
import { jsonCanonique } from '../../outils/catalogue-json.js';
import type { ContributionSeance, DonneesOutil } from '../../outils/declaration.js';
import {
  champsReportables, cheminRepere, durableIntact, estNomme, FORME_DURABLE_PNJ, MODULE_PNJ, naissancePnj, pnj, schemaDurablePnj,
  type AmorcePnj, type DurablePnj, type EtatPnj,
} from '../../outils/swn/seance/pnj.js';
import { profilDeResolu, pvParDV } from '../../outils/swn/seance/profil.js';
import { NATURE_PROFILS } from '../../outils/swn/seance/types-profil.js';
import type { ChoixReport, LigneReport, ParticipantAReporter, ResultatReport } from '../../outils/table/seance/contrat.js';
import { lireChemin, type Ecart } from '../../outils/table/seance/ecarts.js';
import { appliquerCatalogue, resoudreElements } from '../catalogues.js';
import { roleDe, vueMJ } from '../droits.js';
import { ErreurService, introuvable, invalide, refuse } from '../erreurs.js';
import { exigerOutil } from '../outils.js';
import type { Acteur } from '../types.js';
import { OUTIL_SEANCE, partProfils, versionProfils, type PartProfils } from './catalogue-seance.js';

/**
 * What ties the NPCs of a session to what lasts (session model § 4.2, § 4.5, § 6.5): the start of an NPC, the ones held ready,
 * its report. The only SQL on `swn_pnj_etats`, the durable state of a NAMED NPC, by the key of its profile: a squad and an
 * improvised NPC have none. Nothing here is called by a command of play: the durable state moves at the report alone.
 */

/** Everything here is the GM's: a profile holds figures the table never sees. */
function exigerMeneur(db: Db, acteur: Acteur, universId: number): number {
  exigerOutil(db, acteur, universId, OUTIL_SEANCE);
  if (!vueMJ(roleDe(db, universId, acteur.compteId)!, acteur)) throw refuse();
  return (db.prepare('SELECT systeme_id FROM univers WHERE id = ?').get(universId) as { systeme_id: number }).systeme_id;
}

// ---- the durable state ----

type LigneEtat = { cle: string; forme: number; etat: string; version: number };
/** Reads a durable state at today's shape. One that cannot be read is said, never taken for « unharmed »: it would be overwritten. */
function lireLigneEtat(l: LigneEtat): DurablePnj {
  const lu = l.forme === FORME_DURABLE_PNJ ? schemaDurablePnj.safeParse(JSON.parse(l.etat)) : null;
  if (!lu?.success) throw new ErreurService('invalide', `L'état gardé du PNJ « ${l.cle} » n'est pas lisible.`, 'etat_durable_illisible');
  return lu.data;
}
function lireDurable(db: Db, universId: number, cle: string): DurablePnj | null {
  const l = db.prepare('SELECT cle, forme, etat, version FROM swn_pnj_etats WHERE univers_id = ? AND cle = ?').get(universId, cle) as LigneEtat | undefined;
  return l ? lireLigneEtat(l) : null;
}
function poserDurable(db: Db, universId: number, cle: string, etat: DurablePnj): void {
  db.prepare(`INSERT INTO swn_pnj_etats (univers_id, cle, forme, etat, modifie_le) VALUES (?, ?, ?, ?, ?)
    ON CONFLICT (univers_id, cle) DO UPDATE SET forme = excluded.forme, etat = excluded.etat, modifie_le = excluded.modifie_le, version = version + 1`)
    .run(universId, cle, FORME_DURABLE_PNJ, JSON.stringify(schemaDurablePnj.parse(etat)), new Date().toISOString());
}

/** What this tool keeps besides its catalogue, for the summary of a deletion and for the deletion itself (D-1). */
export const donneesPnj: DonneesOutil = {
  compter: (db, portee) => (portee.niveau !== 'univers' ? [] : [{
    cle: 'etats-pnj', singulier: 'état gardé de PNJ', pluriel: 'états gardés de PNJ',
    nombre: (db.prepare('SELECT COUNT(*) AS n FROM swn_pnj_etats WHERE univers_id = ?').get(portee.universId) as { n: number }).n,
  }]),
  effacer: (db, portee) => { if (portee.niveau === 'univers') db.prepare('DELETE FROM swn_pnj_etats WHERE univers_id = ?').run(portee.universId); },
};

// ---- the start ----

/** The start of one NPC from its profile and what was kept of it; `null` when the universe has no such profile. */
function amorceDe(db: Db, universId: number, part: PartProfils, cle: string): AmorcePnj | null {
  if (!Object.hasOwn(part.profils, cle)) return null;
  const nu = naissancePnj({ profil: cle }, part);
  if (!('etat' in nu)) throw new ErreurService('invalide', nu.raison, 'profil_illisible');
  const durable = estNomme(nu.etat) ? lireDurable(db, universId, cle) : null;
  return { profil: cle, ...(durable ? { durable } : {}) };
}

/**
 * The start of an NPC of the catalogue (§ 4.2 `amorcer`): `source` is the key of its profile. The start names the profile; the
 * module resolves it against the share of the package, the same online and without a connection.
 */
export function amorcerPnj(db: Db, acteur: Acteur, universId: number, source: string): AmorcePnj {
  const amorce = amorceDe(db, universId, partProfils(db, universId, exigerMeneur(db, acteur, universId)), source);
  if (!amorce) throw introuvable();
  return amorce;
}

/** Those who may walk in without notice (§ 4.2, « La réserve »): the named NPCs something was kept of, and that still have a profile. */
export function reservePnj(db: Db, acteur: Acteur, universId: number): ReturnType<ContributionSeance['reserve']> {
  const part = partProfils(db, universId, exigerMeneur(db, acteur, universId));
  const cles = db.prepare('SELECT cle FROM swn_pnj_etats WHERE univers_id = ? ORDER BY cle').all(universId) as { cle: string }[];
  return cles.flatMap(({ cle }) => {
    const amorce = amorceDe(db, universId, part, cle);
    return amorce?.durable ? [{ genre: MODULE_PNJ, source: cle, nom: part.profils[cle]!.nom, amorce }] : [];
  });
}

/** This tool's share of the package for the NPCs (§ 11.2): the context `pnj.ts` reads, as it is. */
export function descendrePnj(db: Db, acteur: Acteur, universId: number): PartProfils {
  return partProfils(db, universId, exigerMeneur(db, acteur, universId));
}

// ---- the report ----

const memes = (a: unknown, b: unknown): boolean => jsonCanonique({ v: a }) === jsonCanonique({ v: b });
function etatDe(p: ParticipantAReporter): EtatPnj {
  const lu = pnj.valider(p.etat, {});
  if ('erreur' in lu) throw invalide(`L'état de ce PNJ n'est pas lisible : ${lu.erreur.raison}`);
  return lu.etat;
}
const CHEMIN_RESSOURCE = /^\/ressources\/([^/]+)\/reste$/;
/** What the durable state holds of a reportable field. */
const lireChamp = (d: DurablePnj, chemin: string): unknown => {
  const ressource = CHEMIN_RESSOURCE.exec(chemin)?.[1];
  return ressource !== undefined ? d.ressources[ressource] ?? null : chemin === '/objets' ? d.objets : d.pv;
};
const poserChamp = (d: DurablePnj, chemin: string, v: unknown): DurablePnj => {
  const ressource = CHEMIN_RESSOURCE.exec(chemin)?.[1];
  if (ressource !== undefined) return { ...d, ressources: { ...d.ressources, [ressource]: v as number } };
  return chemin === '/objets' ? { ...d, objets: v as DurablePnj['objets'] } : { ...d, pv: v as number };
};
type LigneChamp = Extract<LigneReport, { sorte: 'champ' }>;

/** The lines of the reportable fields (§ 4.5, the table of four rows); none for an NPC that has no durable state. */
function lignesChamps(e: EtatPnj, durable: DurablePnj): LigneChamp[] {
  if (!estNomme(e)) return [];
  return champsReportables(e).map((chemin) => {
    const seance = lireChemin(e, chemin);
    const ressource = CHEMIN_RESSOURCE.exec(chemin)?.[1];
    const fiche = lireChamp(durable, chemin) ?? seance;
    const repere = (e.reperes[chemin] ?? { seance: fiche, fiche }) as { seance: unknown; fiche: unknown };
    const [bouge, aBouge] = [!memes(seance, repere.seance), !memes(fiche, repere.fiche)];
    const max = ressource === undefined ? e.derive.pv_max : e.ressources[ressource]!.max;
    return {
      sorte: 'champ', chemin, libelle: ressource === undefined ? (chemin === '/objets' ? 'Objets' : 'PV') : e.profil.ressources[ressource]?.nom ?? ressource,
      repere, seance, fiche, proposition: bouge ? (aBouge ? 'conflit' : 'ecrire') : aBouge ? 'garder' : 'rien',
      ...(typeof seance === 'number' && typeof repere.seance === 'number' && typeof fiche === 'number'
        ? { difference: Math.min(max, Math.max(0, fiche + seance - repere.seance)) } : {}),
    } satisfies LigneChamp;
  });
}

const LIBELLE_DURABLE: Record<string, (a: Record<string, unknown>, e: EtatPnj) => string> = {
  rejoint: (_a, e) => `${e.nom} rejoint l'équipage`,
  mort: (a, e) => (a.membre === undefined ? `${e.nom} est mort` : `${e.nom} : un membre est mort`),
  creer_fiche: (a) => `Ranger « ${String(a.nom)} » au catalogue des profils`,
};
/** Only a new profile can be made here; who joins and who died is the GM's to write on the sheets. */
const jouable = (d: ParticipantAReporter['durables'][number], e: EtatPnj): boolean => d.action.type === 'creer_fiche' && e.source === null && d.statut === 'a_faire';

/** What the report proposes for one NPC (§ 4.5): its fields against what was kept, then its durable actions. */
export function proposerReportPnj(db: Db, acteur: Acteur, universId: number, p: ParticipantAReporter): LigneReport[] {
  exigerMeneur(db, acteur, universId);
  const e = etatDe(p);
  return [
    ...(p.source === null ? [] : lignesChamps(e, lireDurable(db, universId, p.source) ?? durableIntact(e.profil))),
    ...p.durables.map((d): LigneReport => ({
      sorte: 'durable', entree: d.entree, n: d.n, statut: d.statut, action: d.action, jouable: jouable(d, e),
      libelle: (LIBELLE_DURABLE[String(d.action.type)]?.(d.action, e) ?? String(d.action.type)).slice(0, 200),
    })),
  ];
}

/**
 * Makes an improvised NPC a profile of the universe (§ 4.6), through the ordinary door of the catalogue: the profile it came
 * in with and the figures the GM set since. A weapon given in play is not a weapon of the catalogue: it stays behind. A key
 * already taken is refused, never written over.
 */
function creerProfil(db: Db, acteur: Acteur, universId: number, systemeId: number, e: EtatPnj, cle: string, nom: string): { profil: string } {
  if (resoudreElements(db, universId, OUTIL_SEANCE, NATURE_PROFILS).some((x) => x.cle === cle)) {
    throw new ErreurService('conflit', `Un profil porte déjà la clé « ${cle} ».`, 'profil_existe', 'cle');
  }
  const profil = { ...e.profil, ...e.reglages } as EtatPnj['profil'];
  const donnees = profilDeResolu({ ...profil, pv_fixe: e.derive.pv_max === pvParDV(profil.dv) ? null : e.derive.pv_max });
  const r = appliquerCatalogue(db, acteur, { niveau: 'univers', id: universId }, OUTIL_SEANCE, { catalogue: OUTIL_SEANCE, version: versionProfils(db, universId, systemeId) ?? 'seance', [NATURE_PROFILS]: [{ cle, nom, donnees }] });
  if (r.refus[0]) throw new ErreurService('invalide', `Ce profil n'entre pas au catalogue (${r.refus[0].champ} : ${r.refus[0].raison}).`, 'profil_refuse', r.refus[0].champ);
  return { profil: cle };
}

/**
 * Writes the GM's choices (§ 4.5): the durable state, the two markers of each field chosen, what became of each durable
 * action. The caller holds the transaction and files the entry in it. A field nobody chose does not move.
 */
export function reporterPnj(db: Db, acteur: Acteur, universId: number, p: ParticipantAReporter, choix: readonly ChoixReport[]): ResultatReport {
  const systemeId = exigerMeneur(db, acteur, universId);
  return db.transaction((): ResultatReport => {
    const e = etatDe(p);
    const avant = p.source === null ? null : lireDurable(db, universId, p.source) ?? durableIntact(e.profil);
    const champs = new Map((avant ? lignesChamps(e, avant) : []).map((l) => [l.chemin, l]));
    const ecarts: Ecart[] = [];
    const durables: ResultatReport['durables'] = [];
    let etat = avant;
    for (const c of choix) {
      if (c.sorte === 'champ') {
        const l = champs.get(c.chemin);
        const voulu = l && (c.choix === 'difference' ? l.difference : l[c.choix]);
        if (!l || !etat || voulu === undefined) throw new ErreurService('invalide', 'Ce choix ne correspond à aucune ligne du report.', 'choix_inconnu', 'choix');
        etat = poserChamp(etat, c.chemin, voulu);
        ecarts.push({ espace: p.espace, chemin: cheminRepere(c.chemin), g: 'valeur', apres: { seance: l.seance, fiche: voulu } });
        continue;
      }
      const d = p.durables.find((x) => x.entree === c.entree && x.n === c.n);
      if (!d) throw new ErreurService('invalide', 'Ce choix ne correspond à aucune ligne du report.', 'choix_inconnu', 'choix');
      const resultat = c.statut === 'fait' && jouable(d, e) ? creerProfil(db, acteur, universId, systemeId, e, String(d.action.cle), String(d.action.nom)) : null;
      durables.push({ entree: d.entree, n: d.n, statut: c.statut, resultat });
    }
    if (etat && p.source !== null && !memes(etat, avant)) poserDurable(db, universId, p.source, etat);
    return { ecarts, durables };
  })();
}
