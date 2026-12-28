import { z } from 'zod';

import type { Db } from '../../db/db.js';
import { jsonCanonique } from '../../outils/catalogue-json.js';
import type { CibleCatalogue, DeclarationCatalogue, LigneCatalogue } from '../../outils/declaration.js';
import { migrerFicheCombat, verifierFicheCombat } from '../../outils/swn/seance/combat-vaisseau.js';
import { NATURE_VAISSEAUX_COMBAT, schemaFicheCombat, type ClasseVaisseau, type FicheCombat } from '../../outils/swn/seance/types-combat.js';
import { resoudreFiche } from '../cles.js';
import { ErreurService, introuvable } from '../erreurs.js';
import type { StockageNature } from './catalogue-seance.js';

// The combat sheets of the ships (session model § 6.6): the nature `vaisseaux_combat` of the catalogue of `swn/seance`, written
// as the natures of the character tool are (`catalogue-personnages.ts`), through the same adapter contract, on its table of
// migration 0070. The only SQL on that table (AD-2). The withdrawals are NOT here: their table serves the two natures of the
// tool, so its declaration joins the two storages and holds them.
// This file is imported by the declaration of the tool: it never imports the designs (their service reaches the sheets, a cycle).
// Reading a sheet with its figures is `lecture-combat.ts`.

const TABLE = 'swn_catalogue_vaisseaux_combat';
const TEXTES = ['nom_en', 'description', 'source', 'resume'] as const;

/** An element of the nature: the envelope of every catalogue element, and the sheet itself in `donnees`, required. */
export const schemaElementCombat = z.strictObject({
  nom: z.string().trim().min(1).max(200),
  nom_en: z.string().max(200).optional(),
  description: z.string().max(20_000).optional(),
  source: z.string().max(200).optional(),
  resume: z.string().max(2_000).optional(),
  donnees: schemaFicheCombat,
});

const proprietaire = (c: CibleCatalogue) => 'systemeId' in c
  ? { niveau: 'systeme' as const, colonne: 'systeme_id', id: c.systemeId }
  : { niveau: 'univers' as const, colonne: 'univers_id', id: c.universId };
const exigerNature = (nature: string): void => { if (nature !== NATURE_VAISSEAUX_COMBAT) throw introuvable(); };

type Ligne = {
  cle: string; nom: string; nom_en: string | null; description: string | null; source: string | null; resume: string | null;
  donnees: string; masque: number; version: number;
};
function ligne(r: Ligne): LigneCatalogue {
  const donnees: Record<string, unknown> = { nom: r.nom };
  for (const c of TEXTES) if (r[c] !== null) donnees[c] = r[c];
  donnees.donnees = JSON.parse(r.donnees);
  return { nature: NATURE_VAISSEAUX_COMBAT, cle: r.cle, nom: r.nom, donnees, masque: Boolean(r.masque), version: r.version };
}
function toutes(db: Db, cible: CibleCatalogue): Ligne[] {
  const o = proprietaire(cible);
  return db.prepare(`SELECT * FROM ${TABLE} WHERE proprietaire = ? AND ${o.colonne} = ? ORDER BY nom, cle`).all(o.niveau, o.id) as Ligne[];
}
function lire(db: Db, cible: CibleCatalogue, cle: string): LigneCatalogue | null {
  const o = proprietaire(cible);
  const r = db.prepare(`SELECT * FROM ${TABLE} WHERE proprietaire = ? AND ${o.colonne} = ? AND cle = ?`).get(o.niveau, o.id, cle) as Ligne | undefined;
  return r ? ligne(r) : null;
}

const refus = (message: string, detail: string, champ: string) => new ErreurService('invalide', message, detail, champ);

/** The other sheet of the SAME level bound to the same lore sheet, whatever key names it (a renamed sheet keeps its former one). */
function dejaLiee(db: Db, cible: CibleCatalogue, cle: string, fiche: string): string | null {
  const identite = (reference: string): string => {
    const r = 'universId' in cible ? resoudreFiche(db, cible.universId, reference) : null;
    return r ? `id:${r.id}` : `cle:${reference}`;
  };
  const voulue = identite(fiche);
  const autre = toutes(db, cible).find((r) => {
    const liee = r.cle === cle ? undefined : migrerFicheCombat(JSON.parse(r.donnees))?.fiche;
    return liee !== undefined && identite(liee) === voulue;
  });
  return autre?.nom ?? null;
}

/** The storage of the nature, without the withdrawals (`retraits`, `poserRetrait`), which the declaration of the tool adds. */
export const stockageVaisseauxCombat: StockageNature = {
  lister(db, cible, nature, page) {
    if (nature !== undefined) exigerNature(nature);
    let rows = toutes(db, cible).map(ligne);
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
  /**
   * Two rules need the level or the other rows, which the check of an element is not given: a hull taken from a design belongs
   * to a universe, and a lore sheet has one combat sheet at most. They are held HERE, so that no path writes around them; a
   * refusal stops the whole import.
   */
  ecrire(db, cible, nature, { cle, donnees, versionCatalogue }) {
    exigerNature(nature);
    const o = proprietaire(cible);
    const fiche = schemaFicheCombat.parse(donnees.donnees);
    const faute = verifierFicheCombat(fiche, o.niveau);
    if (faute) throw refus(`${String(donnees.nom)} : ${faute.raison}.`, 'fiche_combat_invalide', faute.champ);
    const autre = fiche.fiche === undefined ? null : dejaLiee(db, cible, cle, fiche.fiche);
    if (autre !== null) throw refus(`Cette fiche a déjà une fiche de combat : ${autre}.`, 'fiche_deja_liee', 'fiche');
    const avant = lire(db, cible, cle);
    if (avant && jsonCanonique(avant.donnees) === jsonCanonique(donnees)) return 'inchange';
    const textes = TEXTES.map((c) => (donnees[c] as string | undefined) ?? null);
    const json = JSON.stringify(fiche);
    if (avant) {
      db.prepare(`UPDATE ${TABLE} SET nom = ?, ${TEXTES.map((c) => `${c} = ?`).join(', ')}, donnees = ?,
        version_catalogue = ?, version = version + 1 WHERE proprietaire = ? AND ${o.colonne} = ? AND cle = ?`)
        .run(donnees.nom, ...textes, json, versionCatalogue, o.niveau, o.id, cle);
      return 'modifie';
    }
    db.prepare(`INSERT INTO ${TABLE} (proprietaire, ${o.colonne}, cle, nom, ${TEXTES.join(', ')}, donnees, version_catalogue)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(o.niveau, o.id, cle, donnees.nom, ...textes, json, versionCatalogue);
    return 'cree';
  },
  poserMasque(db, universId, nature, cle, masque, versionLue) {
    exigerNature(nature);
    const changes = db.prepare(`UPDATE ${TABLE} SET masque = ?, version = version + 1
      WHERE proprietaire = 'univers' AND univers_id = ? AND cle = ? AND version = ?`).run(Number(masque), universId, cle, versionLue).changes;
    const lue = lire(db, { universId }, cle);
    if (!lue) throw introuvable();
    if (!changes) throw new ErreurService('conflit', "Cet élément a changé depuis que vous l'avez ouvert.", 'donnee_modifiee');
    return lue;
  },
  compter(db, cible) {
    const o = proprietaire(cible);
    const { n } = db.prepare(`SELECT COUNT(*) AS n FROM ${TABLE} WHERE proprietaire = ? AND ${o.colonne} = ?`).get(o.niveau, o.id) as { n: number };
    return [{ nature: NATURE_VAISSEAUX_COMBAT, nombre: n }];
  },
  effacer(db, cible) {
    const o = proprietaire(cible);
    db.prepare(`DELETE FROM ${TABLE} WHERE proprietaire = ? AND ${o.colonne} = ?`).run(o.niveau, o.id);
  },
  supprimer(db, universId, cle) {
    db.prepare(`DELETE FROM ${TABLE} WHERE proprietaire = 'univers' AND univers_id = ? AND cle = ?`).run(universId, cle);
  },
};

const LIBELLES_CLASSE: Record<ClasseVaisseau, string> = { chasseur: 'Chasseur', fregate: 'Frégate', croiseur: 'Croiseur', capital: 'Vaisseau capital' };

/** The line of a list when the element gives none: where the hull comes from, who flies it. */
function resumer(f: FicheCombat): string {
  const coque = f.coque.source === 'conception' ? 'Coque de sa conception' : `${LIBELLES_CLASSE[f.coque.classe]}, ${f.coque.pv} PV`;
  return `${coque} ; ${f.equipage.genre === 'joueurs' ? 'équipage de joueurs' : `équipage ${f.equipage.niveau ?? 'de PNJ'}`}`;
}

/** The nature `vaisseaux_combat`, for the catalogue of the tool. */
export const natureVaisseauxCombat: DeclarationCatalogue['natures'][number] = {
  nom: NATURE_VAISSEAUX_COMBAT, libelle: 'Fiche de combat', libellePluriel: 'Fiches de combat', schema: schemaElementCombat,
  resume: (d) => {
    if (typeof d.resume === 'string') return d.resume;
    const f = migrerFicheCombat(d.donnees);
    return f ? resumer(f) : String(d.nom ?? '');
  },
};

/** The check of ONE element beyond its schema, for the catalogue of the tool; the field is given from the root of the element. */
export function verifierElementCombat(donnees: Record<string, unknown>): { champ: string; raison: string } | null {
  const faute = verifierFicheCombat(donnees.donnees as FicheCombat);
  return faute && { champ: `donnees.${faute.champ}`, raison: faute.raison };
}
