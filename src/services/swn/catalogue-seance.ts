import { z } from 'zod';

import type { Db } from '../../db/db.js';
import { jsonCanonique } from '../../outils/catalogue-json.js';
import type { CibleCatalogue, DeclarationCatalogue, LigneCatalogue, StockageCatalogue } from '../../outils/declaration.js';
import type { ContextePnj } from '../../outils/swn/seance/pnj.js';
import { armeDuCatalogue, equipementCite, migrerProfil, verifierProfil, type ArmeLue } from '../../outils/swn/seance/profil.js';
import { NATURE_PROFILS, schemaProfil, type Profil } from '../../outils/swn/seance/types-profil.js';
import { resoudreElements, type ContexteImport, type ElementResolu } from '../catalogues.js';
import { resoudreFiche } from '../cles.js';
import { espaceDe, lectureSysteme, peutVoirFiche, roleDe, vueMJ } from '../droits.js';
import { ErreurService, introuvable } from '../erreurs.js';
import { declarationOutil, exigerOutil, lireLigneOutil } from '../outils.js';
import type { Acteur } from '../types.js';
import { stockagePersonnages } from './catalogue-personnages.js';

/**
 * The catalogue of the session tool `swn/seance` (session model § 6.1): the combat profiles of the NPCs, nature `profils`,
 * and the assembly of the two natures of the tool (the ships bring theirs, `composerCatalogue`). The only SQL on
 * `swn_catalogue_profils` (AD-2); `services/catalogues.ts` resolves the two levels.
 *
 * A profile names three things that are not its own: another profile, an element of the equipment catalogue of
 * `swn/personnages`, and sheets of the lore. The first two are refused when they do not exist. A sheet that does not exist
 * never breaks anything: the link is ignored and the import says so.
 */

/** The tool this catalogue belongs to, and the one whose equipment the profiles name. */
export const OUTIL_SEANCE = 'swn/seance';
const OUTIL_PERSONNAGES = 'swn/personnages';
const EQUIPEMENT = 'equipement';

const TABLE = 'swn_catalogue_profils';
const TEXTES = ['nom_en', 'description', 'source', 'resume'] as const;

/** An element of the nature: the envelope of every catalogue element, and the profile itself in `donnees`, required. */
export const schemaElementProfil = z.strictObject({
  nom: z.string().trim().min(1).max(200),
  nom_en: z.string().max(200).optional(),
  description: z.string().max(20_000).optional(),
  source: z.string().max(200).optional(),
  resume: z.string().max(2_000).optional(),
  donnees: schemaProfil,
});

const proprietaire = (c: CibleCatalogue) => 'systemeId' in c
  ? { niveau: 'systeme' as const, colonne: 'systeme_id', id: c.systemeId }
  : { niveau: 'univers' as const, colonne: 'univers_id', id: c.universId };
const exigerNature = (nature: string): void => { if (nature !== NATURE_PROFILS) throw introuvable(); };

type Ligne = {
  cle: string; nom: string; nom_en: string | null; description: string | null; source: string | null; resume: string | null;
  donnees: string; masque: number; version: number;
};
function ligne(r: Ligne): LigneCatalogue {
  const donnees: Record<string, unknown> = { nom: r.nom };
  for (const c of TEXTES) if (r[c] !== null) donnees[c] = r[c];
  donnees.donnees = JSON.parse(r.donnees);
  return { nature: NATURE_PROFILS, cle: r.cle, nom: r.nom, donnees, masque: Boolean(r.masque), version: r.version };
}
function lire(db: Db, cible: CibleCatalogue, cle: string): LigneCatalogue | null {
  const o = proprietaire(cible);
  const r = db.prepare(`SELECT * FROM ${TABLE} WHERE proprietaire = ? AND ${o.colonne} = ? AND cle = ?`).get(o.niveau, o.id, cle) as Ligne | undefined;
  return r ? ligne(r) : null;
}

/** The storage of one nature. `supprimer` takes one row of a universe out: who may, and whether it may go, is `suppression-catalogue.ts`. */
export type StockageNature = Omit<StockageCatalogue, 'retraits' | 'poserRetrait'> & { supprimer(db: Db, universId: number, cle: string): void };

/** One nature of this tool: how it is declared, stored and checked. The withdrawals are the tool's, not the nature's. */
export interface NatureSeance {
  nature: DeclarationCatalogue['natures'][number];
  stockage: StockageNature;
  verifier?(donnees: Record<string, unknown>, ctx: ContexteImport): { champ: string; raison: string } | null;
}

export const stockageProfils: NatureSeance['stockage'] = {
  lister(db, cible, nature, page) {
    if (nature !== undefined) exigerNature(nature);
    const o = proprietaire(cible);
    let rows = (db.prepare(`SELECT * FROM ${TABLE} WHERE proprietaire = ? AND ${o.colonne} = ? ORDER BY nom, cle`).all(o.niveau, o.id) as Ligne[]).map(ligne);
    if (page?.curseur) {
      const i = rows.findIndex((r) => r.cle === page.curseur);
      rows = i < 0 ? [] : rows.slice(i + 1);
    }
    return page?.limite === undefined ? rows : rows.slice(0, page.limite);
  },
  lirePar(db, cible, nature, cle) {
    exigerNature(nature);
    return lire(db, cible, cle);
  },
  ecrire(db, cible, nature, { cle, donnees, versionCatalogue }) {
    exigerNature(nature);
    const o = proprietaire(cible);
    const avant = lire(db, cible, cle);
    if (avant && jsonCanonique(avant.donnees) === jsonCanonique(donnees)) return 'inchange';
    const textes = TEXTES.map((c) => (donnees[c] as string | undefined) ?? null);
    const json = JSON.stringify(donnees.donnees);
    if (avant) {
      db.prepare(`UPDATE ${TABLE} SET nom = ?, ${TEXTES.map((c) => `${c} = ?`).join(', ')}, donnees = ?, version_catalogue = ?, version = version + 1
        WHERE proprietaire = ? AND ${o.colonne} = ? AND cle = ?`).run(donnees.nom, ...textes, json, versionCatalogue, o.niveau, o.id, cle);
      return 'modifie';
    }
    db.prepare(`INSERT INTO ${TABLE} (proprietaire, systeme_id, univers_id, cle, nom, ${TEXTES.join(', ')}, donnees, version_catalogue)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
      .run(o.niveau, 'systemeId' in cible ? cible.systemeId : null, 'universId' in cible ? cible.universId : null, cle, donnees.nom, ...textes, json, versionCatalogue);
    return 'cree';
  },
  poserMasque(db, universId, nature, cle, masque, versionLue) {
    exigerNature(nature);
    const { changes } = db.prepare(`UPDATE ${TABLE} SET masque = ?, version = version + 1
      WHERE proprietaire = 'univers' AND univers_id = ? AND cle = ? AND version = ?`).run(Number(masque), universId, cle, versionLue);
    const apres = lire(db, { universId }, cle);
    if (!apres) throw introuvable();
    if (!changes) throw new ErreurService('conflit', "Cet élément a changé depuis que vous l'avez ouvert.", 'donnee_modifiee');
    return apres;
  },
  compter(db, cible) {
    const o = proprietaire(cible);
    const { n } = db.prepare(`SELECT COUNT(*) AS n FROM ${TABLE} WHERE proprietaire = ? AND ${o.colonne} = ?`).get(o.niveau, o.id) as { n: number };
    return [{ nature: NATURE_PROFILS, nombre: n }];
  },
  effacer(db, cible) {
    const o = proprietaire(cible);
    db.prepare(`DELETE FROM ${TABLE} WHERE proprietaire = ? AND ${o.colonne} = ?`).run(o.niveau, o.id);
  },
  supprimer(db, universId, cle) {
    db.prepare(`DELETE FROM ${TABLE} WHERE proprietaire = 'univers' AND univers_id = ? AND cle = ?`).run(universId, cle);
  },
};

// ---- the sheets a profile is linked to ----

/** Where the sheets a profile names are looked for: in the universe then in its system, or in the system alone for its own profiles. */
interface OuChercher { universId?: number; systemeId: number; compteId: number }

/** A sheet, with the universe it is in: that of the profile, or the space of the game system. */
interface FicheSituee { id: number; universId: number }
const situer = (db: Db, id: number): FicheSituee => ({ id, universId: (db.prepare('SELECT univers_id FROM fiches WHERE id = ?').get(id) as { univers_id: number }).univers_id });

/** The sheet a profile names by its key, a former key included; `null` when there is none. An id is not a key. */
function ficheNommee(db: Db, ou: OuChercher, cle: string): FicheSituee | null {
  if (/^\d+$/.test(cle)) return null;
  const universId = ou.universId ?? espaceDe(db, ou.systemeId);
  const r = universId === null ? null : resoudreFiche(db, universId, cle, ou.universId === undefined ? undefined : ou.compteId);
  return r ? situer(db, r.id) : null;
}
const ouChercher = (cible: CibleCatalogue, systemeId: number, compteId: number): OuChercher => ({ ...('universId' in cible ? { universId: cible.universId } : {}), systemeId, compteId });
/** Where the links of an element already in the catalogue are looked for: those of the system never name a sheet of the universe. */
const ouDe = (e: ElementResolu, cible: CibleCatalogue, systemeId: number, compteId: number): OuChercher =>
  e.origine === 'systeme' ? { systemeId, compteId } : ouChercher(cible, systemeId, compteId);

const profilDe = (donnees: Record<string, unknown>): Profil | null => migrerProfil(donnees.donnees);

// ---- the check at import ----

/** The game system of an import: every tool of this module needs one (`avec-systeme`), so there is always one here. */
function systemeDe({ systemeId }: ContexteImport): number {
  if (systemeId === null) throw introuvable();
  return systemeId;
}

/**
 * An element of the equipment catalogue of the character tool, as the level of the import sees it: `null` when it has none,
 * `undefined` when that catalogue holds nothing at all, so that nothing can be said.
 */
function equipementVu(ctx: ContexteImport, cle: string): LigneCatalogue | null | undefined {
  const { db, cible } = ctx;
  const systemeId = systemeDe(ctx);
  const vu = stockagePersonnages.lirePar(db, cible, EQUIPEMENT, cle);
  if (vu) return vu;
  if ('universId' in cible) {
    const duSysteme = stockagePersonnages.lirePar(db, { systemeId }, EQUIPEMENT, cle);
    if (duSysteme && !stockagePersonnages.retraits(db, cible.universId).some((r) => r.nature === EQUIPEMENT && r.cle === cle)) return duSysteme;
  }
  const nombre = (c: CibleCatalogue) => stockagePersonnages.compter(db, c).find((l) => l.nature === EQUIPEMENT)!.nombre;
  return nombre(cible) + ('universId' in cible ? nombre({ systemeId }) : 0) > 0 ? null : undefined;
}

/** The checks of a profile at its import (§ 6.2, last paragraph): its own, its weapons and loot, then its links to the lore. */
export function verifierElementProfil(donnees: Record<string, unknown>, ctx: ContexteImport): { champ: string; raison: string } | null {
  const p = donnees.donnees as Profil;
  const lu = (d: Record<string, unknown> | null) => (d ? profilDe(d) : null);
  const faute = verifierProfil(ctx.cle, p, { profil: (cle) => lu(ctx.donnees(NATURE_PROFILS, cle)) });
  if (faute) return { champ: `donnees.${faute.champ}`, raison: faute.raison };
  for (const { champ, cle } of equipementCite(p)) {
    const e = equipementVu(ctx, cle);
    if (e === null) return { champ: `donnees.${champ}`, raison: `élément inconnu : ${EQUIPEMENT}/${cle}` };
    if (e === undefined) ctx.signaler(`donnees.${champ}`, `non vérifié, le catalogue d'équipement est vide : ${cle}`);
  }
  const ici = ouChercher(ctx.cible, systemeDe(ctx), ctx.acteur.compteId);
  if (p.fiche !== undefined) {
    // One profile at most per sheet (§ 6.1): held here, on the sheet the key names today, not on the text of the key.
    const identite = (cle: string, ou: OuChercher) => ficheNommee(ctx.db, ou, cle)?.id ?? `?${cle}`;
    const moi = identite(p.fiche, ici);
    const autre = ctx.avant(NATURE_PROFILS, (d) => { const f = (d.donnees as Profil).fiche; return f !== undefined && identite(f, ici) === moi; })[0]
      ?? ctx.ailleurs(NATURE_PROFILS).find((e) => { const f = e.cle === ctx.cle ? undefined : profilDe(e.donnees)?.fiche; return f !== undefined && identite(f, ouDe(e, ctx.cible, systemeDe(ctx), ctx.acteur.compteId)) === moi; })?.cle;
    if (autre !== undefined) return { champ: 'donnees.fiche', raison: `cette fiche a déjà un profil : ${autre}` };
    if (typeof moi === 'string') ctx.signaler('donnees.fiche', `fiche inconnue, lien ignoré : ${p.fiche}`);
  }
  for (const [i, cle] of (p.appartient ?? []).entries()) {
    if (!ficheNommee(ctx.db, ici, cle)) ctx.signaler(`donnees.appartient.${i}`, `fiche inconnue, lien ignoré : ${cle}`);
  }
  return null;
}

/** What a universe withdraws from this catalogue, whatever the nature: the four calls of the one service that writes them. */
export interface RetraitsSeance {
  lister(db: Db, universId: number): { nature: string; cle: string }[];
  poser(db: Db, universId: number, nature: string, cle: string, retire: boolean): void;
  compter(db: Db, universId: number): number;
  effacer(db: Db, universId: number): void;
}

/** The nature `profils`. */
export const natureProfils: NatureSeance = {
  nature: {
    nom: NATURE_PROFILS, libelle: 'Profil de combat', libellePluriel: 'Profils de combat', schema: schemaElementProfil,
    resume: (d) => (typeof d.resume === 'string' && d.resume !== '' ? d.resume : String(d.nom ?? '')),
  },
  stockage: stockageProfils,
  verifier: verifierElementProfil,
};

/**
 * The catalogue of a tool made of several natures, each with its own table (§ 6.1, § 6.6): every call goes to the nature it
 * names. The withdrawals of all of them are in one table, which another service holds and hands over.
 */
export function composerCatalogue(natures: readonly NatureSeance[], retraits: RetraitsSeance): DeclarationCatalogue {
  const de = (nom: string): NatureSeance => {
    const n = natures.find((x) => x.nature.nom === nom);
    if (!n) throw introuvable();
    return n;
  };
  return {
    natures: natures.map((n) => n.nature),
    stockage: {
      lister: (db, cible, nature, page) => {
        if (nature !== undefined) return de(nature).stockage.lister(db, cible, nature, page);
        const rows = natures.flatMap((n) => n.stockage.lister(db, cible));
        const debut = page?.curseur ? rows.findIndex((r) => r.cle === page.curseur) + 1 || rows.length : 0;
        return rows.slice(debut, page?.limite === undefined ? undefined : debut + page.limite);
      },
      lirePar: (db, cible, nature, cle) => de(nature).stockage.lirePar(db, cible, nature, cle),
      ecrire: (db, cible, nature, element) => de(nature).stockage.ecrire(db, cible, nature, element),
      poserMasque: (db, universId, nature, cle, masque, version) => de(nature).stockage.poserMasque(db, universId, nature, cle, masque, version),
      retraits: (db, universId) => retraits.lister(db, universId),
      poserRetrait(db, universId, nature, cle, retire) {
        de(nature);
        retraits.poser(db, universId, nature, cle, retire);
      },
      compter(db, cible) {
        const lignes = natures.flatMap((n) => n.stockage.compter(db, cible));
        return 'universId' in cible ? [...lignes, { nature: 'retraits', nombre: retraits.compter(db, cible.universId) }] : lignes;
      },
      effacer(db, cible) {
        for (const n of natures) n.stockage.effacer(db, cible);
        if ('universId' in cible) retraits.effacer(db, cible.universId);
      },
    },
    // `services/catalogues.ts` hands more than the contract declares: a nature here reads another tool and the sheets.
    verifier: (nature, donnees, ctx) => de(nature).verifier?.(donnees, ctx as ContexteImport) ?? null,
  };
}

// ---- reading ----

/** A profile as a reader of a sheet sees it: a player reads its name and its summary, never a figure. */
export interface ProfilRattache {
  cle: string; nom: string; resume: string;
  origine?: ElementResolu['origine']; masque?: boolean; version?: number; donnees?: Profil;
}
/** What a sheet shows of the profiles (§ 6.1): the one that IS this character, and those that belong to it. */
export interface ProfilsDeFiche { fiche: ProfilRattache | null; rattaches: ProfilRattache[] }

/**
 * The profiles linked to a sheet (§ 6.1), as its reader may read them. A profile linked to ANY sheet they cannot read is
 * left out whole, and nothing says how many were: neither a count nor a placeholder. A link that names no sheet is ignored.
 */
export function profilsDeFiche(db: Db, acteur: Acteur, universId: number, reference: string): ProfilsDeFiche {
  exigerOutil(db, acteur, universId, OUTIL_SEANCE);
  const role = roleDe(db, universId, acteur.compteId)!;
  const mj = vueMJ(role, acteur);
  const { systeme_id: systemeId } = db.prepare('SELECT systeme_id FROM univers WHERE id = ?').get(universId) as { systeme_id: number };
  const duSysteme = lectureSysteme(db, acteur.compteId, systemeId);
  const lisible = (f: FicheSituee): boolean => f.universId === universId ? peutVoirFiche(db, role, f.id, acteur)
    : duSysteme !== null && f.universId === duSysteme.espaceId && peutVoirFiche(db, duSysteme.role, f.id, acteur);
  const demandee = resoudreFiche(db, universId, reference, acteur.compteId);
  if (!demandee || !lisible(situer(db, demandee.id))) throw introuvable();

  const out: ProfilsDeFiche = { fiche: null, rattaches: [] };
  for (const e of resoudreElements(db, universId, OUTIL_SEANCE, NATURE_PROFILS, { inclureMasques: mj })) {
    const p = profilDe(e.donnees);
    if (!p) continue;
    const ou = ouDe(e, { universId }, systemeId, acteur.compteId);
    const fiche = p.fiche === undefined ? null : ficheNommee(db, ou, p.fiche);
    const appartient = (p.appartient ?? []).flatMap((cle) => ficheNommee(db, ou, cle) ?? []);
    const est = fiche?.id === demandee.id;
    if (!est && !appartient.some((f) => f.id === demandee.id)) continue;
    if (![...(fiche ? [fiche] : []), ...appartient].every(lisible)) continue;
    const vu: ProfilRattache = {
      cle: e.cle, nom: e.nom, resume: natureProfils.nature.resume(e.donnees),
      ...(mj ? { origine: e.origine, masque: e.masque, version: e.version, donnees: p } : {}),
    };
    if (est && !out.fiche) out.fiche = vu;
    else out.rattaches.push(vu);
  }
  out.rattaches.sort((a, b) => (a.nom < b.nom ? -1 : a.nom > b.nom ? 1 : a.cle < b.cle ? -1 : 1));
  return out;
}

/** The profiles of a universe as a session takes them away (§ 11.2): as the catalogue stores them, with what their weapons are. */
export interface PartProfils extends ContextePnj { catalogue: string | null; profils: Record<string, { nom: string; version: number; donnees: Profil }>; armes?: Record<string, ArmeLue> }

/** The version of the catalogue a universe reads: its own, else that of its game system. */
export const versionProfils = (db: Db, universId: number, systemeId: number): string | null =>
  lireLigneOutil(db, { niveau: 'univers', id: universId }, OUTIL_SEANCE)?.version_catalogue
  ?? lireLigneOutil(db, { niveau: 'systeme', id: systemeId }, OUTIL_SEANCE)?.version_catalogue ?? null;

/**
 * This tool's share of the package for the NPCs: every profile the universe has, hidden from the players or not, and the
 * weapons. For the GM: the caller holds the rights. Without an equipment catalogue there are no `armes`.
 */
export function partProfils(db: Db, universId: number, systemeId: number): PartProfils {
  const profils: PartProfils['profils'] = {};
  for (const e of resoudreElements(db, universId, OUTIL_SEANCE, NATURE_PROFILS)) {
    const donnees = profilDe(e.donnees);
    if (donnees) profils[e.cle] = { nom: e.nom, version: e.version, donnees };
  }
  const cites = new Set(Object.values(profils).flatMap((p) => equipementCite(p.donnees).map((x) => x.cle)));
  const equipement = equipementDeLUnivers(db, universId);
  const armes = Object.fromEntries(equipement.flatMap((e) => {
    const d = e.donnees.donnees as Record<string, unknown>;
    return cites.has(e.cle) || String(d.categorie ?? '').startsWith('arme') ? [[e.cle, armeDuCatalogue(e.nom, d)] as const] : [];
  }));
  return { catalogue: versionProfils(db, universId, systemeId), profils, ...(equipement.length === 0 ? {} : { armes }) };
}
/** The equipment of the character tool, through the reading of the catalogues; empty when that tool is not registered. */
function equipementDeLUnivers(db: Db, universId: number): ElementResolu[] {
  try { declarationOutil(OUTIL_PERSONNAGES); } catch (e) {
    if (e instanceof ErreurService && e.code === 'introuvable') return [];
    throw e;
  }
  return resoudreElements(db, universId, OUTIL_PERSONNAGES, EQUIPEMENT);
}
