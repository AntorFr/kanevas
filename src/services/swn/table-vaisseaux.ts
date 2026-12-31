import type { Db } from '../../db/db.js';
import type { ChoixReport, LigneReport, ParticipantAReporter, ResultatReport } from '../../outils/table/seance/contrat.js';
import type { Ecart } from '../../outils/table/seance/ecarts.js';
import { appliquerFiche, estDeLaFiche, ficheDeVaisseau, lignesFiche, type FicheAReporter } from '../../outils/swn/seance/report-vaisseau.js';
import type { AjustementsCombat, CombatResolu, FicheCombat } from '../../outils/swn/seance/types-combat.js';
import {
  DURABLE_INTACT, FORME_DURABLE, MODULE_VAISSEAU, appliquerReport, direDurable, lignesReport, schemaDurableVaisseau, vaisseau,
  type AmorceVaisseau, type DurableVaisseau, type EtatVaisseau, type SourceVaisseau,
} from '../../outils/swn/seance/vaisseau.js';
import { resoudreFiche } from '../cles.js';
import { exigerMJ } from '../droits.js';
import { ErreurService, introuvable, refuse } from '../erreurs.js';
import type { Acteur } from '../types.js';

// The ships as the session of play reads and writes them (session model § 4.2, § 4.5, § 9.2): the adaptors of the genre
// `swn/vaisseau` that the contribution of `swn/seance` calls, and the only SQL on two tables (AD-2):
// `swn_vaisseaux_etat`, what a ship keeps from one session to the next, written by the REPORT and never by a command of play;
// `swn_seance_retraits`, the elements of the tool's catalogue a universe withdraws, whatever their nature.
// This file resolves no combat sheet: whoever reads and writes them (`lireCombats`, `FichesCombat`) is handed in. It is thus free of the designs, and the
// declaration of the tool may import it. All of it is the GM's: a ship starts and is reported with its whole sheet.

/** What this file needs of a combat sheet read with its figures; `combat` is `null` when its hull has none. */
export interface CombatLu { cle: string; nom: string; version: number; combat: CombatResolu | null }
/** Reads combat sheets with their figures, with the rights of the actor: those named, or all of them. `lireCombats` is one. */
export type LireCombats = (db: Db, acteur: Acteur, universId: number, cles?: readonly string[]) => { combats: readonly CombatLu[] };

/** A combat sheet with what is written on it, for the report. */
export interface CombatEcrit extends CombatLu { donnees: FicheCombat; sans_ajustements?: CombatResolu }
/** The combat sheets as the report needs them: read, written over the version read, or made. `ecriture-combat.ts` is it. */
export interface FichesCombat {
  lire(db: Db, acteur: Acteur, universId: number, cles: readonly string[]): { combats: readonly CombatEcrit[] };
  ecrire(db: Db, acteur: Acteur, universId: number, lue: { cle: string; nom: string; version: number }, donnees: FicheCombat): CombatEcrit;
  creer(db: Db, acteur: Acteur, universId: number, nom: string, donnees: FicheCombat): CombatEcrit;
}
let branchees: FichesCombat | undefined;
/** Hands over the combat sheets, once the application is up (a cycle, see above): the routes of the tool do it. */
export function brancherFichesCombat(fiches: FichesCombat): void { branchees = fiches; }
function fichesBranchees(): FichesCombat {
  if (!branchees) throw new Error('The combat sheets are not laid: call brancherFichesCombat first.');
  return branchees;
}

function garde(db: Db, acteur: Acteur, universId: number): void {
  exigerMJ(db, universId, acteur.compteId);
  if (acteur.modeJoueur) throw refuse();
}

// ---- The durable state.

/** A durable state read: its version, or `null` for an intact ship that has no row. */
export interface EtatDurable { etat: DurableVaisseau; version: number | null }

function lireLigne(db: Db, universId: number, ficheId: number): EtatDurable {
  const r = db.prepare('SELECT forme, etat, version FROM swn_vaisseaux_etat WHERE fiche_id = ? AND univers_id = ?')
    .get(ficheId, universId) as { forme: number; etat: string; version: number } | undefined;
  if (!r) return { etat: DURABLE_INTACT, version: null };
  const lu = r.forme === FORME_DURABLE ? schemaDurableVaisseau.safeParse(JSON.parse(r.etat)) : null;
  // Written by a newer version: neither read as intact nor written over.
  if (!lu?.success) throw new ErreurService('conflit', 'L\'état durable de ce vaisseau est d\'une forme que cette version ne lit pas.', 'etat_illisible');
  return { etat: lu.data, version: r.version };
}

/** Writes a durable state over the version that was read (`null`: there was none); refuses when it has moved since. */
function ecrireLigne(db: Db, universId: number, ficheId: number, etat: DurableVaisseau, versionLue: number | null, maintenant: Date): number {
  const json = JSON.stringify(schemaDurableVaisseau.parse(etat));
  const le = maintenant.toISOString();
  const { changes } = versionLue === null
    ? db.prepare('INSERT INTO swn_vaisseaux_etat (fiche_id, univers_id, forme, etat, modifie_le) VALUES (?, ?, ?, ?, ?) ON CONFLICT DO NOTHING')
      .run(ficheId, universId, FORME_DURABLE, json, le)
    : db.prepare('UPDATE swn_vaisseaux_etat SET forme = ?, etat = ?, version = version + 1, modifie_le = ? WHERE fiche_id = ? AND univers_id = ? AND version = ?')
      .run(FORME_DURABLE, json, le, ficheId, universId, versionLue);
  if (changes === 0) throw new ErreurService('conflit', 'L\'état de ce vaisseau a changé depuis que vous l\'avez ouvert.', 'etat_modifie');
  return (versionLue ?? 0) + 1;
}

const ficheDe = (db: Db, universId: number, reference: string): { id: number; cle: string } => {
  const f = resoudreFiche(db, universId, reference);
  if (!f) throw introuvable();
  return f;
};

/** The durable state of the ship a lore sheet describes; intact when nothing was ever written. */
export function lireEtatVaisseau(db: Db, acteur: Acteur, universId: number, fiche: string): EtatDurable {
  garde(db, acteur, universId);
  return lireLigne(db, universId, ficheDe(db, universId, fiche).id);
}
/** Lays the durable state of a ship outside a session, over the version read. */
export function poserEtatVaisseau(
  db: Db, acteur: Acteur, universId: number, fiche: string, etat: DurableVaisseau, versionLue: number | null, maintenant: Date = new Date(),
): EtatDurable {
  garde(db, acteur, universId);
  const { id } = ficheDe(db, universId, fiche);
  return { etat, version: ecrireLigne(db, universId, id, etat, versionLue, maintenant) };
}

/** How many ships of a universe keep a durable state, and their removal: for the data of the tool (`donnees`). */
export const compterEtatsVaisseaux = (db: Db, universId: number): number =>
  (db.prepare('SELECT COUNT(*) AS n FROM swn_vaisseaux_etat WHERE univers_id = ?').get(universId) as { n: number }).n;
/** Forgets the durable state of every ship of a universe: they are intact again. */
export function effacerEtatsVaisseaux(db: Db, universId: number): void {
  db.prepare('DELETE FROM swn_vaisseaux_etat WHERE univers_id = ?').run(universId);
}

// ---- The start (§ 4.2).

function amorceDe(db: Db, universId: number, lu: CombatLu & { combat: CombatResolu }, ajustements: AjustementsCombat | undefined): AmorceVaisseau {
  const fiche = lu.combat.fiche === undefined ? null : resoudreFiche(db, universId, lu.combat.fiche);
  const durable = fiche ? lireLigne(db, universId, fiche.id) : null;
  return {
    nom: lu.nom, combat: lu.combat,
    source: { outil: 'swn/seance', cle: lu.cle, fiche: fiche?.cle ?? null, id: fiche?.id ?? null, version: lu.version, version_etat: durable?.version ?? null },
    etat: durable?.etat ?? null,
    ...(ajustements === undefined ? {} : { ajustements }),
  };
}

/** The start of one ship, by the key of its combat sheet (`source`), its durable state joined. */
export function amorcerVaisseau(db: Db, acteur: Acteur, universId: number, cle: string, lire: LireCombats, ajustements?: AjustementsCombat): AmorceVaisseau {
  garde(db, acteur, universId);
  const lu = lire(db, acteur, universId, [cle]).combats.find((c) => c.cle === cle);
  if (!lu) throw introuvable();
  if (lu.combat === null) throw new ErreurService('invalide', `Le vaisseau « ${lu.nom} » n'a pas de chiffres : sa conception est introuvable ou inutilisable.`, 'combat_sans_chiffres', 'source');
  return amorceDe(db, universId, { ...lu, combat: lu.combat }, ajustements);
}

/** A ready start for every ship that has its figures (§ 4.2). One that cannot start does not keep the others from being taken away. */
export function reserveVaisseaux(db: Db, acteur: Acteur, universId: number, lire: LireCombats): { genre: string; source: string; nom: string; amorce: AmorceVaisseau }[] {
  garde(db, acteur, universId);
  return lire(db, acteur, universId).combats.flatMap((lu) => {
    if (lu.combat === null) return [];
    try {
      return [{ genre: MODULE_VAISSEAU, source: lu.cle, nom: lu.nom, amorce: amorceDe(db, universId, { ...lu, combat: lu.combat }, undefined) }];
    } catch (e) {
      if (e instanceof ErreurService && e.detail === 'etat_illisible') return [];
      throw e;
    }
  });
}

// ---- The report (§ 4.5).

function etatDe(p: ParticipantAReporter): EtatVaisseau {
  const lu = vaisseau.valider(p.etat, undefined);
  if ('erreur' in lu) throw new ErreurService('invalide', 'L\'état de ce vaisseau dans la séance ne se lit pas.', 'etat_invalide', lu.erreur.chemin);
  return lu.etat;
}

/** The lore sheet that carries the durable state, by its id: renamed since the start it is still that one; deleted, there is none. */
function ficheDuReport(db: Db, universId: number, e: EtatVaisseau): number | null {
  const id = e.source?.id;
  return id == null ? null : resoudreFiche(db, universId, String(id))?.id ?? null;
}

/** The combat sheet this ship came from, `null` for an improvised one, and for a sheet that is gone or has no figure any more. */
function ficheCombat(db: Db, acteur: Acteur, universId: number, e: EtatVaisseau, fiches: FichesCombat): { lu: CombatEcrit; f: FicheAReporter } | null {
  if (e.source === null) return null;
  const lu = fiches.lire(db, acteur, universId, [e.source.cle]).combats.find((c) => c.cle === e.source!.cle);
  if (!lu || lu.combat === null) return null;
  return { lu, f: { donnees: lu.donnees, combat: lu.combat, ...(lu.sans_ajustements === undefined ? {} : { sansAjustements: lu.sans_ajustements }) } };
}
/** Whether the report writes this action itself: the combat sheet of a ship that has none. The others are the GM's to do. */
const jouable = (e: EtatVaisseau, d: ParticipantAReporter['durables'][number]): boolean => d.action.type === 'creer_fiche' && d.statut === 'a_faire' && e.source === null;

/**
 * What the report shows of a ship: its figures and its weapons against its combat sheet, its wounds against its durable state, then
 * the actions still to do. Nothing of it that would be written is chosen in advance (`attend`): the GM ticks each one.
 */
export function proposerReportVaisseau(db: Db, acteur: Acteur, universId: number, p: ParticipantAReporter, fiches: FichesCombat = fichesBranchees()): LigneReport[] {
  garde(db, acteur, universId);
  const e = etatDe(p);
  const fiche = ficheDuReport(db, universId, e);
  const combat = ficheCombat(db, acteur, universId, e, fiches);
  return [
    ...(combat === null ? [] : lignesFiche(e, combat.f)),
    ...(fiche === null ? [] : lignesReport(e, lireLigne(db, universId, fiche).etat)
      .map((l): LigneReport => (l.proposition === 'ecrire' || l.proposition === 'conflit' ? { ...l, attend: true } : l))),
    ...p.durables.filter((d) => d.statut === 'a_faire' || d.statut === 'a_defaire').map((d): LigneReport => ({
      sorte: 'durable', entree: d.entree, n: d.n, libelle: direDurable(e, d.action, d.statut === 'a_defaire'), statut: d.statut, action: d.action,
      ...(jouable(e, d) ? { jouable: true, attend: true } : { jouable: false }),
    })),
  ];
}

/**
 * Writes the choices of the GM, on the combat sheet and on the durable state, and gives back the deltas that move the markers. The
 * comparison is made anew on what the sheets are worth NOW. The caller files the entry in the same transaction; alone, this one is
 * whole or nothing.
 */
export function reporterVaisseau(
  db: Db, acteur: Acteur, universId: number, p: ParticipantAReporter, choix: readonly ChoixReport[], maintenant: Date = new Date(), fiches: FichesCombat = fichesBranchees(),
): ResultatReport {
  garde(db, acteur, universId);
  const e = etatDe(p);
  const invalide = (champ: string): ErreurService => new ErreurService('invalide', 'Ce choix ne vaut pas pour ce vaisseau.', 'choix_invalide', champ);
  const champs = choix.filter((c) => c.sorte === 'champ');
  const [surFiche, surEtat] = [champs.filter((c) => estDeLaFiche(c.chemin)), champs.filter((c) => !estDeLaFiche(c.chemin))];
  const actions = choix.filter((c) => c.sorte === 'durable').map((c) => {
    const d = p.durables.find((x) => x.entree === c.entree && x.n === c.n);
    // Undone is only for what was done and whose entry no longer counts; done and set aside, for what is still to do.
    if (!d || (c.statut === 'defait' ? d.statut !== 'a_defaire' : d.statut !== 'a_faire')) throw invalide(`${c.entree}/${c.n}`);
    return { c, creer: c.statut === 'fait' && jouable(e, d) };
  });
  return db.transaction((): ResultatReport => {
    const ecarts: Ecart[] = [];
    if (surFiche.length > 0) {
      const lue = ficheCombat(db, acteur, universId, e, fiches);
      if (lue === null) throw invalide(surFiche[0]!.chemin);
      const r = appliquerFiche(e, p.espace, lue.f, surFiche);
      if ('invalide' in r) throw invalide(r.invalide);
      if (r.donnees !== null) fiches.ecrire(db, acteur, universId, lue.lu, r.donnees);
      ecarts.push(...r.ecarts);
    }
    if (surEtat.length > 0) {
      const fiche = ficheDuReport(db, universId, e);
      if (fiche === null) throw invalide(surEtat[0]!.chemin);
      const avant = lireLigne(db, universId, fiche);
      const r = appliquerReport(e, p.espace, avant.etat, surEtat);
      if ('invalide' in r) throw invalide(r.invalide);
      ecarts.push(...r.ecarts);
      if (JSON.stringify(r.durable) !== JSON.stringify(avant.etat)) {
        const version = ecrireLigne(db, universId, fiche, r.durable, avant.version, maintenant);
        // The session follows its own write; a state someone else wrote since stays a change to take.
        if (e.source!.version_etat === avant.version) ecarts.push({ espace: p.espace, chemin: '/source/version_etat', g: 'valeur', apres: version });
      }
    }
    // Asked twice in the session, an improvised ship still makes one sheet.
    let creee: CombatEcrit | undefined;
    if (actions.some((a) => a.creer)) {
      creee = fiches.creer(db, acteur, universId, e.nom, ficheDeVaisseau(e));
      const lore = creee.combat?.fiche === undefined ? null : resoudreFiche(db, universId, creee.combat.fiche);
      const source: SourceVaisseau = { outil: 'swn/seance', cle: creee.cle, fiche: lore?.cle ?? null, id: lore?.id ?? null, version: creee.version, version_etat: null };
      ecarts.push({ espace: p.espace, chemin: '/source', g: 'valeur', apres: source });
    }
    return { ecarts, durables: actions.map(({ c, creer }) => ({ entree: c.entree, n: c.n, statut: c.statut, resultat: creer ? { combat: creee!.cle } : null })) };
  })();
}

// ---- The withdrawals of the tool's catalogue: one table for its natures, so one hand for it. No right here: the core of the
// catalogues checks before it calls the storage. The nature is guarded by the storage of each nature.

/** The elements a universe withdraws, of every nature of the tool. */
export const retraitsSeance = (db: Db, universId: number): { nature: string; cle: string }[] =>
  db.prepare('SELECT nature, cle FROM swn_seance_retraits WHERE univers_id = ? ORDER BY nature, cle').all(universId) as { nature: string; cle: string }[];
/** Withdraws an element, or gives it back. Twice the same is the same. */
export function poserRetraitSeance(db: Db, universId: number, nature: string, cle: string, retire: boolean): void {
  if (retire) db.prepare('INSERT INTO swn_seance_retraits (univers_id, nature, cle) VALUES (?, ?, ?) ON CONFLICT DO NOTHING').run(universId, nature, cle);
  else db.prepare('DELETE FROM swn_seance_retraits WHERE univers_id = ? AND nature = ? AND cle = ?').run(universId, nature, cle);
}
/** How many withdrawals a universe holds, as the storage of a catalogue counts them. */
export const compterRetraitsSeance = (db: Db, universId: number): number =>
  (db.prepare('SELECT COUNT(*) AS n FROM swn_seance_retraits WHERE univers_id = ?').get(universId) as { n: number }).n;
/** Gives back everything a universe withdrew. */
export function effacerRetraitsSeance(db: Db, universId: number): void {
  db.prepare('DELETE FROM swn_seance_retraits WHERE univers_id = ?').run(universId);
}
