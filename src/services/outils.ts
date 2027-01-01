import type { Db } from '../db/db.js';
import { env } from '../config/env.js';
import { applicable, schemaValeur, type CarteOutil, type DeclarationCarte, type DeclarationModule, type DeclarationOutil,
  type GroupeMenuOutil, type Reglages, type ValeurReglage } from '../outils/declaration.js';
import { modulesActifs } from '../outils/registre.js';
import { CLE_SOCLE_SEANCE, refusActivationSeance } from '../outils/table/activation.js';
import { resumeCatalogue, type ResumeCatalogue } from './catalogues.js';
import { exigerMJ, roleDe, vueMJ } from './droits.js';
import { ErreurService, introuvable, refuse } from './erreurs.js';
import { surSourceModifiee } from './crochets-outils.js';
import type { Acteur } from './types.js';
import { creerEspaceSysteme } from './systemes.js';

export type CibleOutils = { niveau: 'systeme' | 'univers'; id: number };
export type Origine = 'defaut' | 'systeme' | 'univers';
export interface ValeurResolue { valeur: ValeurReglage; origine: Origine }
export interface ResolutionReglages {
  reglages: Record<string, ValeurResolue>;
  versionReglages: { systeme: number; univers: number };
}
export interface ResolutionOutil extends ResolutionReglages {
  active: boolean;
  visibilite: { mj: boolean; joueur: boolean };
  communs: ResolutionReglages;
}
export interface LigneOutil {
  active: number | null;
  visibilite_mj: number | null;
  visibilite_joueur: number | null;
  reglages: string;
  version_reglages: number;
  version_catalogue: string | null;
}
const invalide = (champ: string, message = 'Valeur de réglage invalide.', detail?: string) =>
  new ErreurService('invalide', message, detail, champ);
const acteurDe = (acteur: Acteur | number): Acteur => typeof acteur === 'number' ? { compteId: acteur } : acteur;

export function declarationOutil(cle: string): DeclarationOutil {
  const outil = modulesActifs().flatMap((m) => m.outils).find((o) => o.cle === cle);
  if (!outil) throw introuvable();
  return outil;
}
function declaration(cle: string): { module: DeclarationModule; outil?: DeclarationOutil; reglages: Reglages } {
  const module = modulesActifs().find((m) => m.nom === cle || m.outils.some((o) => o.cle === cle));
  if (!module) throw introuvable();
  const outil = module.outils.find((o) => o.cle === cle);
  return { module, outil, reglages: outil?.reglages ?? module.reglagesCommuns };
}
function systeme(db: Db, systemeId: number): { id: number; nom: string; responsable_id: number | null } {
  const s = db.prepare('SELECT id, nom, responsable_id FROM systemes_jeu WHERE id = ?').get(systemeId) as
    { id: number; nom: string; responsable_id: number | null } | undefined;
  if (!s) throw introuvable();
  return s;
}
/**
 * The game system a target resolves with: `null` for a universe without one (AD-sans-systeme-1). The space of a system has
 * no `systeme_id` either and is never a target: it is `introuvable`, like an unknown universe.
 */
export function systemeDeCible(db: Db, cible: CibleOutils) {
  if (cible.niveau === 'systeme') return systeme(db, cible.id);
  const u = db.prepare('SELECT * FROM univers WHERE id = ?').get(cible.id) as
    { systeme_id: number | null; espace_systeme_id?: number | null } | undefined;
  if (!u || u.espace_systeme_id != null) throw introuvable();
  return u.systeme_id === null ? null : systeme(db, u.systeme_id);
}
export function exigerApplicable(db: Db, cible: CibleOutils, cle: string) {
  const d = declaration(cle);
  const s = systemeDeCible(db, cible);
  const nom = s?.nom ?? null;
  if (d.outil ? !applicable(d.outil, nom) : !d.module.outils.some((o) => applicable(o, nom))) throw introuvable();
  return { ...d, systeme: s };
}
const estMJRattache = (db: Db, compteId: number, systemeId: number) => !!db.prepare(
  `SELECT 1 FROM membres m JOIN univers u ON u.id = m.univers_id
   WHERE u.systeme_id = ? AND m.compte_id = ? AND m.role = 'mj' LIMIT 1`,
).get(systemeId, compteId);

/** Ownership is effective only while attached as GM, or before the first universe is attached. */
export function responsableEffectif(db: Db, systemeId: number): number | null {
  const s = systeme(db, systemeId);
  if (s.responsable_id === null) return null;
  const rattache = db.prepare('SELECT 1 FROM univers WHERE systeme_id = ? LIMIT 1').get(systemeId);
  return !rattache || estMJRattache(db, s.responsable_id, systemeId) ? s.responsable_id : null;
}
export function exigerResponsable(db: Db, compte: number | Acteur, systemeId: number): void {
  const acteur = acteurDe(compte);
  const responsable = responsableEffectif(db, systemeId);
  const mj = estMJRattache(db, acteur.compteId, systemeId);
  if (responsable !== acteur.compteId && !mj) throw introuvable();
  if (acteur.modeJoueur || (responsable !== null && responsable !== acteur.compteId)) throw refuse();
}
export function transfererResponsabilite(db: Db, compte: number | Acteur, systemeId: number, versCompteId: number): void {
  db.transaction(() => {
    exigerResponsable(db, compte, systemeId);
    if (!estMJRattache(db, versCompteId, systemeId)) throw invalide('compte', "Ce compte n'est plus MJ d'un univers de ce système.");
    db.prepare('UPDATE systemes_jeu SET responsable_id = ? WHERE id = ?').run(versCompteId, systemeId);
  })();
}
/** E-15's heading: the same reading and writing rights as its tools tab, without loading tools. */
export function lireResponsable(db: Db, acteur: Acteur, systemeId: number): {
  ecriture: boolean; responsable: { id: number; nom: string; vousEtes: boolean } | null;
} {
  systeme(db, systemeId);
  if (!estMJRattache(db, acteur.compteId, systemeId) || acteur.modeJoueur) throw introuvable();
  const id = responsableEffectif(db, systemeId);
  const compte = id === null ? undefined : db.prepare('SELECT nom_affiche AS username FROM comptes WHERE id = ?').get(id) as { username: string } | undefined;
  return { ecriture: id === null || id === acteur.compteId,
    responsable: id === null || !compte ? null : { id, nom: compte.username, vousEtes: id === acteur.compteId } };
}

/** The transfer offers only other attached GMs; it reveals no universe or membership list. */
export function candidatsResponsable(db: Db, acteur: Acteur, systemeId: number): { id: number; nom: string }[] {
  exigerResponsable(db, acteur, systemeId);
  return db.prepare(`SELECT DISTINCT c.id, c.nom_affiche AS nom FROM comptes c
    JOIN membres m ON m.compte_id = c.id JOIN univers u ON u.id = m.univers_id
    WHERE u.systeme_id = ? AND m.role = 'mj' AND c.id <> ? ORDER BY c.nom_affiche COLLATE NOCASE, c.id`)
    .all(systemeId, acteur.compteId) as { id: number; nom: string }[];
}
/** Seed-only fixture of a system predating ownership; never exposed by a route. */
export function creerSystemeAncienPourBouchon(db: Db, nom: string): { id: number; nom: string } {
  if (env.KANEVAS_STUB !== '1' && env.NODE_ENV !== 'test') throw refuse();
  const info = db.prepare('INSERT INTO systemes_jeu (nom, cree_le) VALUES (?, ?)').run(nom, new Date().toISOString());
  const id = Number(info.lastInsertRowid);
  creerEspaceSysteme(db, id, nom);
  return { id, nom };
}
function exigerEcriture(db: Db, compte: number | Acteur, cible: CibleOutils): void {
  const acteur = acteurDe(compte);
  if (cible.niveau === 'systeme') exigerResponsable(db, acteur, cible.id);
  else {
    if (roleDe(db, cible.id, acteur.compteId) !== 'mj') throw introuvable();
    exigerMJ(db, cible.id, acteur.compteId);
    if (acteur.modeJoueur) throw refuse();
  }
}
const table = (cible: CibleOutils) => cible.niveau === 'systeme'
  ? { nom: 'outils_systeme', id: 'systeme_id' } : { nom: 'outils_univers', id: 'univers_id' };

/** Raw level values for the settings interface; permissions remain the caller service's guard. */
export function lireLigneOutil(db: Db, cible: CibleOutils, cle: string): LigneOutil | undefined {
  const t = table(cible);
  return db.prepare(`SELECT active, visibilite_mj, visibilite_joueur, reglages, version_reglages, version_catalogue
    FROM ${t.nom} WHERE ${t.id} = ? AND outil = ?`).get(cible.id, cle) as LigneOutil | undefined;
}
function resoudreReglages(reglages: Reglages, s?: LigneOutil, u?: LigneOutil): ResolutionReglages {
  const systeme = JSON.parse(s?.reglages ?? '{}') as Record<string, ValeurReglage>;
  const univers = JSON.parse(u?.reglages ?? '{}') as Record<string, ValeurReglage>;
  return {
    reglages: Object.fromEntries(Object.entries(reglages).map(([nom, r]) => {
      const valeurUnivers = Object.hasOwn(univers, nom) ? univers[nom] : undefined;
      const valeurSysteme = r.niveau !== 'univers' && Object.hasOwn(systeme, nom) ? systeme[nom] : undefined;
      const v: ValeurResolue = valeurUnivers != null ? { valeur: valeurUnivers, origine: 'univers' }
        : valeurSysteme != null ? { valeur: valeurSysteme, origine: 'systeme' }
        : { valeur: r.defaut, origine: 'defaut' };
      return [nom, v];
    })),
    versionReglages: { systeme: s?.version_reglages ?? 0, univers: u?.version_reglages ?? 0 },
  };
}
function resolution(db: Db, cible: CibleOutils, cle: string): ResolutionOutil {
  const d = exigerApplicable(db, cible, cle);
  if (!d.outil) throw introuvable();
  const sid = d.systeme?.id;
  const ligneSysteme = (c: string) => sid === undefined ? undefined : lireLigneOutil(db, { niveau: 'systeme', id: sid }, c);
  const s = ligneSysteme(cle);
  const u = cible.niveau === 'univers' ? lireLigneOutil(db, cible, cle) : undefined;
  const sc = ligneSysteme(d.module.nom);
  const uc = cible.niveau === 'univers' ? lireLigneOutil(db, cible, d.module.nom) : undefined;
  return {
    active: Boolean(u?.active ?? s?.active ?? false),
    visibilite: { mj: Boolean(u?.visibilite_mj ?? s?.visibilite_mj ?? d.outil.visibiliteParDefaut.mj),
      joueur: Boolean(u?.visibilite_joueur ?? s?.visibilite_joueur ?? d.outil.visibiliteParDefaut.joueur) },
    ...resoudreReglages(d.reglages, s, u), communs: resoudreReglages(d.module.reglagesCommuns, sc, uc),
  };
}
export const resoudreOutil = (db: Db, universId: number, cle: string): ResolutionOutil =>
  resolution(db, { niveau: 'univers', id: universId }, cle);
export const resoudreOutilSysteme = (db: Db, systemeId: number, cle: string): ResolutionOutil =>
  resolution(db, { niveau: 'systeme', id: systemeId }, cle);

export function accessible(db: Db, acteur: Acteur, universId: number, cle: string): boolean {
  const role = roleDe(db, universId, acteur.compteId);
  if (!role) return false;
  try {
    const r = resoudreOutil(db, universId, cle);
    return r.active && (vueMJ(role, acteur) ? r.visibilite.mj : r.visibilite.joueur);
  } catch (e) {
    if (e instanceof ErreurService && e.code === 'introuvable') return false;
    throw e;
  }
}
export function exigerOutil(db: Db, acteur: Acteur, universId: number, cle: string): ResolutionOutil {
  if (!accessible(db, acteur, universId, cle)) throw introuvable();
  return resoudreOutil(db, universId, cle);
}
export function peutUsage(db: Db, acteur: Acteur, universId: number, cle: string, usage: string): boolean {
  if (!accessible(db, acteur, universId, cle)) return false;
  const u = declarationOutil(cle).usages.find((u) => u.nom === usage);
  const role = roleDe(db, universId, acteur.compteId);
  return !!u && !!role && (!u.mjSeul || vueMJ(role, acteur));
}
export function exigerUsage(db: Db, acteur: Acteur, universId: number, cle: string, usage: string): void {
  exigerOutil(db, acteur, universId, cle);
  if (!peutUsage(db, acteur, universId, cle, usage)) throw refuse();
}
/** The map contract's common reader also enforces the item-level visibility rule. */
export function listerCartesOutil(db: Db, acteur: Acteur, universId: number, cle: string): CarteOutil[] {
  exigerOutil(db, acteur, universId, cle);
  const outil = declarationOutil(cle);
  if (outil.type !== 'carte') throw introuvable();
  const role = roleDe(db, universId, acteur.compteId)!;
  return outil.cartes(db, acteur, universId).filter((c) => vueMJ(role, acteur) || c.visible);
}
export interface CarteListee {
  module: string; outil: string; id: number; titre: string; visible: boolean; version?: number;
  largeur?: number; hauteur?: number; adresse?: string;
}
/** Every map of every active module for E-10 (G-8): tools `accessible` to the actor only, a player gets the visible maps. */
export function listerCartesOutils(db: Db, acteur: Acteur, universId: number): CarteListee[] {
  const role = roleDe(db, universId, acteur.compteId);
  if (!role) throw introuvable();
  const mj = vueMJ(role, acteur);
  return modulesActifs().flatMap((m) => m.outils.map((o) => ({ m, o })))
    .filter(({ o }) => o.type === 'carte' && accessible(db, acteur, universId, o.cle))
    .flatMap(({ m, o }) => (o as DeclarationCarte).cartes(db, acteur, universId)
      .filter((c) => mj || c.visible)
      .map((c) => ({ module: m.nom, outil: o.cle.slice(m.nom.length + 1), id: c.id, titre: c.titre, visible: c.visible, version: c.version,
        ...(c.largeur !== undefined ? { largeur: c.largeur } : {}), ...(c.hauteur !== undefined ? { hauteur: c.hauteur } : {}),
        ...(c.adresse !== undefined ? { adresse: c.adresse } : {}) })));
}
export interface FormeCreable { module: string; outil: string; libelle: string }
/** The « Nouvelle carte » forms (T-6): tools `accessible` that declare `creation`, for a GM outside Player mode. */
export function formesCreablesOutils(db: Db, acteur: Acteur, universId: number): FormeCreable[] {
  const role = roleDe(db, universId, acteur.compteId);
  if (!role || !vueMJ(role, acteur)) return [];
  return modulesActifs().flatMap((m) => m.outils.map((o) => ({ m, o })))
    .filter(({ o }) => o.type === 'carte' && (o as DeclarationCarte).creation && accessible(db, acteur, universId, o.cle))
    .map(({ m, o }) => ({ module: m.nom, outil: o.cle.slice(m.nom.length + 1), libelle: (o as DeclarationCarte).creation!.libelle }));
}
function assurerLigne(db: Db, cible: CibleOutils, cle: string): void {
  const t = table(cible);
  const { outil } = declaration(cle);
  const vis = outil?.visibiliteParDefaut ?? { mj: true, joueur: true };
  db.prepare(`INSERT INTO ${t.nom} (${t.id}, outil, active, visibilite_mj, visibilite_joueur)
    VALUES (?, ?, ?, ?, ?) ON CONFLICT (${t.id}, outil) DO NOTHING`).run(cible.id, cle,
    cible.niveau === 'univers' ? null : 0, cible.niveau === 'univers' ? null : Number(vis.mj),
    cible.niveau === 'univers' ? null : Number(vis.joueur));
}
export function poserActivation(db: Db, compte: number | Acteur, cible: CibleOutils, cle: string, active: boolean | null): void {
  db.transaction(() => {
    exigerEcriture(db, compte, cible);
    const { outil, module, systeme } = exigerApplicable(db, cible, cle);
    if (!outil) throw introuvable();
    const nomSysteme = systeme?.nom ?? null;
    if (typeof active !== 'boolean' && !(active === null && cible.niveau === 'univers')) throw invalide('active');
    assurerLigne(db, cible, cle);
    const t = table(cible);
    db.prepare(`UPDATE ${t.nom} SET active = ? WHERE ${t.id} = ? AND outil = ?`).run(active === null ? null : Number(active), cible.id, cle);
    if (resolution(db, cible, cle).active) {
      for (const dep of outil.dependances) {
        const dependance = declarationOutil(dep);
        if (!applicable(dependance, nomSysteme) || !resolution(db, cible, dep).active) throw new ErreurService('conflit',
          `${outil.libelle} demande ${dependance.libelle} : activez-le d'abord.`, 'dependance');
      }
    } else {
      for (const dependant of module.outils.filter((o) => applicable(o, nomSysteme) && o.dependances.includes(cle))) {
        if (resolution(db, cible, dependant.cle).active) throw new ErreurService('conflit',
          `${dependant.libelle} demande ${outil.libelle} : désactivez-le d'abord.`, 'dependant');
      }
    }
    // AD-seance-1: the core of the session and the tools that bring it rules are not linked by `dependances`.
    if (outil.seance || cle === CLE_SOCLE_SEANCE) {
      const juger = (ou: CibleOutils, univers?: string): void => {
        const refus = refusActivationSeance({
          outil, active: resolution(db, ou, cle).active,
          actifs: modulesActifs().flatMap((m) => m.outils)
            .filter((o) => o.cle !== cle && applicable(o, nomSysteme) && resolution(db, ou, o.cle).active),
          seanceOuverte: (modules) => seanceOuverteSans(db, ou, cle, modules),
        });
        if (refus) throw new ErreurService('conflit', univers === undefined ? refus.message : `Univers « ${univers} » : ${refus.message}`, refus.detail);
      };
      juger(cible);
      // The rule holds universe by universe: a write at the system level is also judged in every universe that inherits it.
      if (cible.niveau === 'systeme') for (const u of universQuiHeritent(db, cible.id, cle)) juger({ niveau: 'univers', id: u.id }, u.nom);
    }
  })();
}
/** The universes of a game system that have no activation of their own for this tool: they follow the system's (AD-seance-1). */
function universQuiHeritent(db: Db, systemeId: number, cle: string): { id: number; nom: string }[] {
  return db.prepare(`SELECT u.id, u.nom FROM univers u WHERE u.systeme_id = ? AND NOT EXISTS (
      SELECT 1 FROM outils_univers o WHERE o.univers_id = u.id AND o.outil = ? AND o.active IS NOT NULL
    ) ORDER BY u.id`).all(systemeId, cle) as { id: number; nom: string }[];
}
/** An open session that holds a space of one of these modules, in a universe where the tool is no longer active (AD-seance-1). */
function seanceOuverteSans(db: Db, cible: CibleOutils, cle: string, modules: readonly string[]): { titre: string } | null {
  if (modules.length === 0) return null;
  const ou = cible.niveau === 'univers' ? 's.univers_id = ?' : 's.univers_id IN (SELECT id FROM univers WHERE systeme_id = ?)';
  const seances = db.prepare(
    `SELECT s.univers_id, s.titre FROM seance_seances s WHERE ${ou} AND s.statut = 'ouverte' AND EXISTS (
       SELECT 1 FROM seance_etats e WHERE e.seance_id = s.id AND e.module IN (${modules.map(() => '?').join(', ')})
     ) ORDER BY s.id`,
  ).all(cible.id, ...modules) as { univers_id: number; titre: string }[];
  return seances.find((s) => !resolution(db, { niveau: 'univers', id: s.univers_id }, cle).active) ?? null;
}
export function poserVisibilite(db: Db, compte: number | Acteur, cible: CibleOutils, cle: string,
  valeurs: { mj?: boolean | null; joueur?: boolean | null }): void {
  db.transaction(() => {
    exigerEcriture(db, compte, cible);
    if (!exigerApplicable(db, cible, cle).outil) throw introuvable();
    if (!valeurs || typeof valeurs !== 'object' || Array.isArray(valeurs)) throw invalide('visibilite');
    for (const [nom, valeur] of Object.entries(valeurs)) {
      if (!['mj', 'joueur'].includes(nom) || (typeof valeur !== 'boolean' && !(valeur === null && cible.niveau === 'univers'))) {
        throw invalide(nom);
      }
    }
    assurerLigne(db, cible, cle);
    const t = table(cible);
    for (const nom of ['mj', 'joueur'] as const) {
      if (Object.hasOwn(valeurs, nom)) {
        const valeur = valeurs[nom];
        db.prepare(`UPDATE ${t.nom} SET visibilite_${nom} = ? WHERE ${t.id} = ? AND outil = ?`)
          .run(valeur === null ? null : Number(valeur), cible.id, cle);
      }
    }
  })();
}
export function poserReglages(db: Db, compte: number | Acteur, cible: CibleOutils, cle: string,
  entree: { version: number; valeurs: Record<string, ValeurReglage | null>; confirme?: boolean }): void {
  db.transaction(() => {
    exigerEcriture(db, compte, cible);
    const { reglages } = exigerApplicable(db, cible, cle);
    if (!entree || !Number.isInteger(entree.version) || entree.version < 0) throw invalide('version');
    if (!entree.valeurs || typeof entree.valeurs !== 'object' || Array.isArray(entree.valeurs)) throw invalide('valeurs');
    for (const [nom, valeur] of Object.entries(entree.valeurs)) {
      const r = Object.hasOwn(reglages, nom) ? reglages[nom] : undefined;
      if (!r || (r.niveau === 'univers' && cible.niveau === 'systeme')) throw invalide(nom);
      if (!(valeur === null && cible.niveau === 'univers') && !schemaValeur(r.forme).safeParse(valeur).success) {
        // E-20: the ship designer's four settings name a refused bound, integer or choice in its own words.
        throw cle === 'swn/vaisseaux' ? invalide(nom, 'Valeur hors limites.') : invalide(nom);
      }
      if (r.protege && entree.confirme !== true) throw invalide(nom, 'Confirmation requise.', 'confirmation_requise');
    }
    const ligne = lireLigneOutil(db, cible, cle);
    if ((ligne?.version_reglages ?? 0) !== entree.version) {
      throw new ErreurService('conflit', "Ce réglage a changé depuis que vous l'avez ouvert.", 'version');
    }
    let valeurs = JSON.parse(ligne?.reglages ?? '{}') as Record<string, ValeurReglage>;
    for (const [nom, valeur] of Object.entries(entree.valeurs)) {
      if (valeur === null) delete valeurs[nom];
      else valeurs = { ...valeurs, [nom]: valeur };
    }
    assurerLigne(db, cible, cle);
    const t = table(cible);
    db.prepare(`UPDATE ${t.nom} SET reglages = ?, version_reglages = version_reglages + 1
      WHERE ${t.id} = ? AND outil = ?`).run(JSON.stringify(valeurs), cible.id, cle);
    // A system-level write files nothing: it would write for GMs who did nothing (S-5).
    if (cible.niveau === 'univers') surSourceModifiee.appeler(db, acteurDe(compte).compteId, cible.id, cle);
  })();
}

// ---- Reads for the common API (C-5) -------------------------------------------------------

export interface EntreeOutil { cle: string; libelle: string; icone: string; phrase: string; groupe: GroupeMenuOutil; chemin: string }
/** The sidebar's entries: tools enabled and visible to the actor, nothing about the hidden ones. */
export function entreesOutils(db: Db, acteur: Acteur, universId: number): EntreeOutil[] {
  const role = roleDe(db, universId, acteur.compteId);
  if (!role) throw introuvable();
  systemeDeCible(db, { niveau: 'univers', id: universId }); // the space of a system has no tool: `introuvable`
  return modulesActifs().flatMap((m) => m.outils)
    .filter((o) => accessible(db, acteur, universId, o.cle))
    .map((o) => ({ cle: o.cle, libelle: o.ecran.libelle, icone: o.ecran.icone, phrase: o.ecran.phrase, groupe: o.ecran.groupe, chemin: `/univers/${universId}/outils/${o.cle}` }));
}

const vueReglages = (reglages: Reglages) => Object.entries(reglages).map(([nom, r]) => ({ nom, ...r }));

export interface DescriptionOutil {
  cle: string; libelle: string; type: string; description: string; dependances: string[];
  usages: { nom: string; mjSeul: boolean }[]; reglages: ReturnType<typeof vueReglages>;
  valeurs: Record<string, ValeurResolue>; communs: Record<string, ValeurResolue>;
}
/** What an actor who can use the tool learns about it; `introuvable` otherwise. */
export function decrireOutil(db: Db, acteur: Acteur, universId: number, cle: string): DescriptionOutil {
  const r = exigerOutil(db, acteur, universId, cle);
  const o = declarationOutil(cle);
  return { cle: o.cle, libelle: o.libelle, type: o.type, description: o.description, dependances: o.dependances,
    usages: o.usages, reglages: vueReglages(o.reglages), valeurs: r.reglages, communs: r.communs.reglages };
}

interface NiveauVu {
  active: boolean | null;
  visibilite: { mj: boolean | null; joueur: boolean | null };
  valeurs: Record<string, ValeurReglage>;
  versionReglages: number;
}
const niveauVu = (l: LigneOutil | undefined, defaut: { active: boolean; mj: boolean; joueur: boolean } | null): NiveauVu => {
  const b = (v: number | null | undefined, d: boolean | null) => v === null || v === undefined ? d : Boolean(v);
  return {
    active: b(l?.active, defaut?.active ?? null),
    visibilite: { mj: b(l?.visibilite_mj, defaut?.mj ?? null), joueur: b(l?.visibilite_joueur, defaut?.joueur ?? null) },
    valeurs: JSON.parse(l?.reglages ?? '{}') as Record<string, ValeurReglage>,
    versionReglages: l?.version_reglages ?? 0,
  };
};
export interface VueOutils {
  ecriture: boolean;
  responsable?: { id: number; nom: string; vousEtes: boolean } | null;
  outils: {
    cle: string; module: string; libelle: string; description: string; type: string; dependances: string[];
    usages: { nom: string; mjSeul: boolean }[]; reglages: ReturnType<typeof vueReglages>;
    systeme: NiveauVu | null; univers: NiveauVu | null;
    catalogue?: ResumeCatalogue;
    effectif: { active: boolean; visibilite: { mj: boolean; joueur: boolean }; reglages: Record<string, ValeurResolue> };
  }[];
  communs: { module: string; libelle: string; reglages: ReturnType<typeof vueReglages>;
    systeme: NiveauVu | null; univers: NiveauVu | null; effectif: Record<string, ValeurResolue> }[];
}
/**
 * E-20: every applicable tool, even disabled, both levels side by side; `systeme` is `null` in a universe without a game
 * system. GM of the universe / of an attached universe only.
 */
export function lireOutils(db: Db, acteur: Acteur, cible: CibleOutils): VueOutils {
  let ecriture: boolean;
  let responsable: VueOutils['responsable'];
  let systemeId: number | null;
  if (cible.niveau === 'univers') {
    if (roleDe(db, cible.id, acteur.compteId) !== 'mj' || acteur.modeJoueur) throw introuvable();
    ecriture = true;
    systemeId = systemeDeCible(db, cible)?.id ?? null;
  } else {
    ({ ecriture, responsable } = lireResponsable(db, acteur, cible.id));
    systemeId = cible.id;
  }
  const vide: VueOutils = { ecriture, outils: [], communs: [] };
  if (responsable !== undefined) vide.responsable = responsable;
  const nomSysteme = systemeId === null ? null : systeme(db, systemeId).nom;
  const sys = (cle: string) => systemeId === null ? undefined : lireLigneOutil(db, { niveau: 'systeme', id: systemeId }, cle);
  const uni = (cle: string) => cible.niveau === 'univers' ? lireLigneOutil(db, cible, cle) : undefined;
  for (const m of modulesActifs()) {
    const outils = m.outils.filter((o) => applicable(o, nomSysteme));
    if (outils.length === 0) continue;
    for (const o of outils) {
      const r = resolution(db, cible, o.cle);
      vide.outils.push({
        cle: o.cle, module: m.nom, libelle: o.libelle, description: o.description, type: o.type,
        dependances: o.dependances, usages: o.usages, reglages: vueReglages(o.reglages),
        systeme: systemeId === null ? null : niveauVu(sys(o.cle), { active: false, ...o.visibiliteParDefaut }),
        univers: cible.niveau === 'univers' ? niveauVu(uni(o.cle), null) : null,
        ...(o.catalogue ? { catalogue: resumeCatalogue(db, cible, o.cle) } : {}),
        effectif: { active: r.active, visibilite: r.visibilite, reglages: r.reglages },
      });
    }
    const rc = resoudreReglages(m.reglagesCommuns, sys(m.nom), uni(m.nom));
    vide.communs.push({ module: m.nom, libelle: m.libelle, reglages: vueReglages(m.reglagesCommuns),
      systeme: systemeId === null ? null : niveauVu(sys(m.nom), null), univers: cible.niveau === 'univers' ? niveauVu(uni(m.nom), null) : null,
      effectif: rc.reglages });
  }
  return vide;
}

/** Catalogue metadata uses the same missing-row defaults as tool resolution. */
export function poserVersionCatalogue(db: Db, compte: number | Acteur, cible: CibleOutils,
  cle: string, version: string): void {
  db.transaction(() => {
    exigerEcriture(db, compte, cible);
    if (!exigerApplicable(db, cible, cle).outil?.catalogue) throw introuvable();
    if (typeof version !== 'string' || version.length < 1 || version.length > 40) throw invalide('version');
    assurerLigne(db, cible, cle);
    const t = table(cible);
    db.prepare(`UPDATE ${t.nom} SET version_catalogue = ? WHERE ${t.id} = ? AND outil = ?`)
      .run(version, cible.id, cle);
  })();
}
