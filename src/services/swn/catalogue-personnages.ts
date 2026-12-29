import { z } from 'zod';
import type { Db } from '../../db/db.js';
import type { Acteur } from '../types.js';
import type { BlocFiche, CibleCatalogue, DeclarationAide, DeclarationCatalogue, LigneCatalogue, StockageCatalogue } from '../../outils/declaration.js';
import { NATURES, type Nature } from '../../outils/swn/personnages/types.js';
import { ErreurService, introuvable } from '../erreurs.js';

// The catalogue of the character tool (AD-personnages-6, AD-personnages-socle-2): eight natures written as those of the ship
// designer (`catalogue-vaisseaux.ts`), through the same adapter contract, on the tables `swn_catalogue_<nature>` of migration 0069.
// Every nature has the same columns; the effect codes of an entry live in its `donnees` JSON, read by the pure module.
// The only SQL on those eight tables and on `swn_personnages_retraits` (AD-2); `services/catalogues.ts` resolves the two levels.

export const NATURES_PERSONNAGE = NATURES;
export type NatureCataloguePersonnage = Nature;

const TEXTES = ['nom_en', 'description', 'source', 'resume'] as const;

const schemaDe = () => z.strictObject({
  nom: z.string().trim().min(1).max(200),
  nom_en: z.string().max(200).optional(),
  description: z.string().max(20_000).optional(),
  source: z.string().max(200).optional(),
  resume: z.string().max(2_000).optional(),
  donnees: z.record(z.string(), z.unknown()).default({}),
});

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
const egal = (a: Record<string, unknown>, b: Record<string, unknown>) => JSON.stringify(a) === JSON.stringify(b);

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
  equipement: ['Équipement', 'Équipement'], especes: ['Espèce', 'Espèces'],
};

export const cataloguePersonnages: DeclarationCatalogue = {
  natures: NATURES.map((nom) => ({
    nom, libelle: LIBELLES[nom][0], libellePluriel: LIBELLES[nom][1], schema: schemaDe(),
    resume: (d: Record<string, unknown>) => (typeof d.resume === 'string' ? d.resume : String(d.nom ?? '')),
  })),
  stockage: stockagePersonnages,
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
  visibiliteParDefaut: { mj: true, joueur: true }, usages: [], reglages: {},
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
