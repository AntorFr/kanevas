import { z } from 'zod';
import type { Db } from '../../db/db.js';
import type { Acteur } from '../types.js';
import type { BlocFiche, CibleCatalogue, DeclarationAide, DeclarationCatalogue, LigneCatalogue, StockageCatalogue } from '../../outils/declaration.js';
import { jsonCanonique } from '../../outils/catalogue-json.js';
import { CLE_PROGRESSION } from '../../outils/swn/personnages/indexation.js';
import { NATURES, REPORTS_AU_DELA_DE_18, type Nature, type Progression } from '../../outils/swn/personnages/types.js';
import { ErreurService, introuvable } from '../erreurs.js';

// The catalogue of the character tool (AD-personnages-6, 17, AD-personnages-socle-2): nine natures written as those of the ship
// designer (`catalogue-vaisseaux.ts`), through the same adapter contract, on the tables `swn_catalogue_<nature>` of migrations 0069 and 0071.
// Every nature has the same columns; the effect codes of an entry live in its `donnees` JSON, read by the pure module; only `progression` has a schema of its own.
// The only SQL on those nine tables and on `swn_personnages_retraits` (AD-2); `services/catalogues.ts` resolves the two levels.

export const NATURES_PERSONNAGE = NATURES;
export type NatureCataloguePersonnage = Nature;

const TEXTES = ['nom_en', 'description', 'source', 'resume'] as const;

const schemaTextes = z.strictObject({
  nom: z.string().trim().min(1).max(200),
  nom_en: z.string().max(200).optional(),
  description: z.string().max(20_000).optional(),
  source: z.string().max(200).optional(),
  resume: z.string().max(2_000).optional(),
});
const MAX_NIVEAU = 20;
const cout = z.int().min(1);
const niveauPerso = z.int().min(1).max(MAX_NIVEAU);
/** The shape of the level progression; what follows from one row to the next is `verifierProgression`'s (AD-personnages-progression-1). */
const schemaProgression = z.strictObject({
  table_xp: z.array(z.strictObject({ niveau: z.int(), xp: z.int() })).min(1).max(MAX_NIVEAU),
  xp_par_niveau_suivant: z.int().min(1),
  cout_competence: z.array(z.strictObject({ vers_niveau: z.int(), cout, niveau_perso_min: niveauPerso })).min(1).max(20),
  cout_attribut_table: z.array(z.strictObject({ amelioration: z.int(), cout, niveau_perso_min: niveauPerso })).min(1).max(20),
  niveaux_talents: z.array(z.int()).max(MAX_NIVEAU - 1),
});
const schemaDe = (nature: Nature) => schemaTextes.extend({
  donnees: nature === 'progression' ? schemaProgression : z.record(z.string(), z.unknown()).default({}),
});

/** What a schema cannot judge: rows that follow each other without a gap, experience that rises, talents in order. The first field at fault, in this order. */
function verifierProgression(cle: string, p: Progression): { champ: string; raison: string } | null {
  if (cle !== CLE_PROGRESSION) return { champ: 'cle', raison: `la clé attendue est « ${CLE_PROGRESSION} »` };
  const suivis = (rangs: number[], debut: number) => rangs.every((n, i) => n === debut + i);
  const montent = (l: number[]) => l.every((n, i) => i === 0 || n > l[i - 1]!);
  if (!suivis(p.table_xp.map((l) => l.niveau), 1)) return { champ: 'donnees.table_xp', raison: 'les niveaux se suivent à partir de 1, sans trou' };
  const xp = p.table_xp.map((l) => l.xp);
  if (xp[0] !== 0 || !montent(xp)) return { champ: 'donnees.table_xp', raison: "l'expérience part de 0 et monte à chaque niveau" };
  if (!suivis(p.cout_competence.map((l) => l.vers_niveau), 0)) {
    return { champ: 'donnees.cout_competence', raison: 'les niveaux de compétence se suivent à partir de 0, sans trou' };
  }
  if (!suivis(p.cout_attribut_table.map((l) => l.amelioration), 1)) {
    return { champ: 'donnees.cout_attribut_table', raison: 'les améliorations se suivent à partir de 1, sans trou' };
  }
  if (!montent(p.niveaux_talents) || p.niveaux_talents.some((n) => n < 2 || n > MAX_NIVEAU)) {
    return { champ: 'donnees.niveaux_talents', raison: `des niveaux de 2 à ${MAX_NIVEAU}, dans l'ordre, sans doublon` };
  }
  return null;
}

/** « niveaux 1 à 10 · talents aux niveaux 2, 4, 6 et 9 »: the row of the progression in E-20 (AD-personnages-progression-4). */
export function resumeProgression(p: Progression): string {
  const n = p.table_xp.length, t = p.niveaux_talents;
  const talents = t.length === 0 ? 'aucun talent' : t.length === 1 ? `talent au niveau ${t[0]}`
    : `talents aux niveaux ${t.slice(0, -1).join(', ')} et ${t.at(-1)}`;
  return `${n === 1 ? 'niveau 1' : `niveaux 1 à ${n}`} · ${talents}`;
}

const table = (nature: string): string => {
  if (!(NATURES as readonly string[]).includes(nature)) throw introuvable();
  return `swn_catalogue_${nature}`;
};
const proprietaire = (c: CibleCatalogue) => 'systemeId' in c
  ? { niveau: 'systeme', colonne: 'systeme_id', id: c.systemeId }
  : { niveau: 'univers', colonne: 'univers_id', id: c.universId };

type Ligne = {
  cle: string; nom: string; nom_en: string | null; description: string | null; source: string | null; resume: string | null;
  donnees: string; masque: number; version: number;
};
function ligne(nature: string, r: Ligne): LigneCatalogue {
  const donnees: Record<string, unknown> = { nom: r.nom };
  for (const c of TEXTES) if (r[c] !== null) donnees[c] = r[c];
  donnees.donnees = JSON.parse(r.donnees);
  return { nature, cle: r.cle, nom: r.nom, donnees, masque: Boolean(r.masque), version: r.version };
}
const naturesDe = (nature?: string): string[] => {
  if (nature === undefined) return [...NATURES];
  table(nature);
  return [nature];
};
/** Equal whatever the order of the keys: the file and the row write them in their own, and the import compares them the same way. */
const egal = (a: Record<string, unknown>, b: Record<string, unknown>) => jsonCanonique(a) === jsonCanonique(b);

function lire(db: Db, cible: CibleCatalogue, nature: string, cle: string): LigneCatalogue | null {
  const o = proprietaire(cible);
  const r = db.prepare(`SELECT * FROM ${table(nature)} WHERE proprietaire = ? AND ${o.colonne} = ? AND cle = ?`)
    .get(o.niveau, o.id, cle) as Ligne | undefined;
  return r ? ligne(nature, r) : null;
}

export const stockagePersonnages: StockageCatalogue = {
  lister(db, cible, nature, page) {
    const o = proprietaire(cible);
    let rows = naturesDe(nature).flatMap((n) =>
      (db.prepare(`SELECT * FROM ${table(n)} WHERE proprietaire = ? AND ${o.colonne} = ?`).all(o.niveau, o.id) as Ligne[])
        .map((r) => ligne(n, r)));
    rows.sort((a, b) => a.nom < b.nom ? -1 : a.nom > b.nom ? 1 : a.cle < b.cle ? -1 : a.cle > b.cle ? 1 : a.nature.localeCompare(b.nature));
    if (page?.curseur) {
      const i = rows.findIndex((r) => r.cle === page.curseur);
      rows = i < 0 ? [] : rows.slice(i + 1);
    }
    return page?.limite === undefined ? rows : rows.slice(0, page.limite);
  },
  lirePar(db, cible, nature, cle) {
    table(nature);
    return lire(db, cible, nature, cle);
  },
  ecrire(db, cible, nature, { cle, donnees, versionCatalogue }) {
    const t = table(nature);
    const o = proprietaire(cible);
    const avant = lire(db, cible, nature, cle);
    const complet = { donnees: {}, ...donnees };
    if (avant && egal(avant.donnees, complet)) return 'inchange';
    const textes = TEXTES.map((c) => (donnees[c] as string | undefined) ?? null);
    const json = JSON.stringify(donnees.donnees ?? {});
    if (avant) {
      db.prepare(`UPDATE ${t} SET nom = ?, ${TEXTES.map((c) => `${c} = ?`).join(', ')}, donnees = ?,
        version_catalogue = ?, version = version + 1 WHERE proprietaire = ? AND ${o.colonne} = ? AND cle = ?`)
        .run(donnees.nom, ...textes, json, versionCatalogue, o.niveau, o.id, cle);
      return 'modifie';
    }
    db.prepare(`INSERT INTO ${t} (proprietaire, systeme_id, univers_id, cle, nom, ${TEXTES.join(', ')}, donnees, version_catalogue)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
      .run(o.niveau, 'systemeId' in cible ? cible.systemeId : null, 'universId' in cible ? cible.universId : null,
        cle, donnees.nom, ...textes, json, versionCatalogue);
    return 'cree';
  },
  poserMasque(db, universId, nature, cle, masque, versionLue) {
    const t = table(nature);
    const changes = db.prepare(`UPDATE ${t} SET masque = ?, version = version + 1
      WHERE proprietaire = 'univers' AND univers_id = ? AND cle = ? AND version = ?`)
      .run(Number(masque), universId, cle, versionLue).changes;
    if (!changes) {
      if (!lire(db, { universId }, nature, cle)) throw introuvable();
      throw new ErreurService('conflit', "Cet élément a changé depuis que vous l'avez ouvert.", 'donnee_modifiee');
    }
    return lire(db, { universId }, nature, cle)!;
  },
  retraits(db, universId) {
    return db.prepare('SELECT nature, cle FROM swn_personnages_retraits WHERE univers_id = ?')
      .all(universId) as { nature: string; cle: string }[];
  },
  poserRetrait(db, universId, nature, cle, retire) {
    table(nature);
    if (retire) {
      db.prepare('INSERT INTO swn_personnages_retraits (univers_id, nature, cle) VALUES (?, ?, ?) ON CONFLICT DO NOTHING')
        .run(universId, nature, cle);
    } else db.prepare('DELETE FROM swn_personnages_retraits WHERE univers_id = ? AND nature = ? AND cle = ?').run(universId, nature, cle);
  },
  compter(db, cible) {
    const o = proprietaire(cible);
    const lignes: { nature: string; nombre: number }[] = NATURES.map((nature) => ({ nature, nombre: (db.prepare(
      `SELECT COUNT(*) AS n FROM ${table(nature)} WHERE proprietaire = ? AND ${o.colonne} = ?`).get(o.niveau, o.id) as { n: number }).n }));
    if ('universId' in cible) {
      lignes.push({ nature: 'retraits', nombre: (db.prepare('SELECT COUNT(*) AS n FROM swn_personnages_retraits WHERE univers_id = ?')
        .get(cible.universId) as { n: number }).n });
    }
    return lignes;
  },
  effacer(db, cible) {
    const o = proprietaire(cible);
    for (const nature of NATURES) db.prepare(`DELETE FROM ${table(nature)} WHERE proprietaire = ? AND ${o.colonne} = ?`).run(o.niveau, o.id);
    if ('universId' in cible) db.prepare('DELETE FROM swn_personnages_retraits WHERE univers_id = ?').run(cible.universId);
  },
};

const LIBELLES: Record<Nature, [string, string]> = {
  competences: ['Compétence', 'Compétences'], origines: ['Origine', 'Origines'], classes: ['Classe', 'Classes'],
  talents: ['Talent', 'Talents'], disciplines: ['Discipline', 'Disciplines'], techniques: ['Technique', 'Techniques'],
  equipement: ['Équipement', 'Équipement'], especes: ['Espèce', 'Espèces'], progression: ['Progression', 'Progression'],
};

export const cataloguePersonnages: DeclarationCatalogue = {
  natures: NATURES.map((nom) => ({
    nom, libelle: LIBELLES[nom][0], libellePluriel: LIBELLES[nom][1], schema: schemaDe(nom),
    resume: (d: Record<string, unknown>) => (nom === 'progression' ? resumeProgression(d.donnees as Progression) : typeof d.resume === 'string' ? d.resume : String(d.nom ?? '')),
  })),
  stockage: stockagePersonnages,
  verifier: (nature, donnees, ctx) => (nature === 'progression' ? verifierProgression(ctx.cle, donnees.donnees as Progression) : null),
};

/**
 * The tool's declaration (AD-personnages-socle-9), registered in the module `swn`. Its `importation` names the batch nature (AD-personnages-import-2).
 */
/**
 * The departure hooks (AD-personnages-gerer-4) are the service's functions, bound when `personnages.ts` loads: this file is
 * imported by the registry and cannot import the service without pulling the sheet services into a cycle.
 */
interface CrochetsPersonnages {
  delierCompte(db: Db, universId: number, compteId: number): void; delierFiche(db: Db, universId: number, ficheId: number): void;
  blocDeFiche(db: Db, acteur: Acteur, universId: number, ficheId: number): BlocFiche | null;
}
let crochets: CrochetsPersonnages | undefined;
export function brancherCrochetsPersonnages(c: CrochetsPersonnages): void { crochets = c; }

export const declarationPersonnages: DeclarationAide = {
  cle: 'swn/personnages', libelle: 'Personnages', description: 'La fiche de personnage, calculée depuis son histoire et le catalogue du système.',
  type: 'aide', portee: 'avec-systeme', dependances: [],
  visibiliteParDefaut: { mj: true, joueur: true }, usages: [],
  // The house rule (AD-personnages-creer-4): written by the generic route, its values are the words E-20 prints.
  reglages: {
    report_au_dela_de_18: {
      libelle: "Bonus d'attribut au-delà de 18", niveau: 'systeme+univers',
      forme: { type: 'choix', valeurs: [...REPORTS_AU_DELA_DE_18] }, defaut: REPORTS_AU_DELA_DE_18[0],
    },
  },
  catalogue: cataloguePersonnages,
  membreRetire: (db, universId, compteId) => crochets?.delierCompte(db, universId, compteId),
  ficheSupprimee: (db, universId, ficheId) => crochets?.delierFiche(db, universId, ficheId),
  blocsFiche: (db, acteur, universId, ficheId) => crochets?.blocDeFiche(db, acteur, universId, ficheId) ?? null,
  importation: {
    natures: [{ nom: 'personnages', libelle: 'personnage', libellePluriel: 'personnages' }],
    // Lazy: the import reaches the sheet services, which import the registry (a cycle).
    appliquer: async (db, acteur, universId, _cible, corps) =>
      (await import('./import-personnages.js')).importerPersonnages(db, acteur, universId, corps),
  },
  ecran: { libelle: 'Personnages', icone: 'Users', phrase: 'Les personnages joueurs et leur fiche calculée', groupe: 'univers' },
};
