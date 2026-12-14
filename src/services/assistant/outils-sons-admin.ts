import { z } from 'zod';
import type { Db } from '../../db/db.js';
import { ErreurService } from '../erreurs.js';
import {
  ajouterCategorie,
  ajouterValeur,
  compteCategorie,
  compteValeur,
  ErreurCompteChange,
  listerPurge,
  MAX_IDS_PURGE,
  purger,
  renommerCategorie,
  renommerValeur,
  retirerCategorie,
  retirerValeur,
} from '../sons-admin.js';
import type { Evenement, Outil, Resultat } from './types.js';

/**
 * The administrator's sound tools of the MCP door (AD-sons-6, AD-sons-mcp-1): the generic tags and the purge, through the
 * same service functions as `routes/instance-sons.ts`. Offered by the catalogue to the level `administrateur` only and
 * never to the assistant. The door has decided the level; account and nothing else is closed over. No SQL here (AD-27).
 */

/** The three names, listed beside `OUTILS_ECRITURE_MCP` for the refusals of `routes/mcp.ts`. */
export const OUTILS_SONS_ADMIN = ['modifier_tags_sons', 'lister_sons_a_purger', 'purger_sons'] as const;

const idPositif = z.number().int().positive();

type Echec = Extract<Resultat, { ok: false }>;

function echec(e: unknown): Echec {
  if (e instanceof ErreurCompteChange) {
    return { ok: false, erreur: e.message, code: 'compte_change', champ: 'compte' };
  }
  if (!(e instanceof ErreurService)) throw e;
  if (e.code === 'introuvable') return { ok: false, erreur: 'Introuvable.', code: 'introuvable' };
  return { ok: false, erreur: e.message, code: e.detail ?? e.code, ...(e.champ ? { champ: e.champ } : {}) };
}

const invalide = (champ?: string, erreur = 'Paramètres invalides.'): Echec =>
  ({ ok: false, erreur, code: 'invalide', ...(champ ? { champ } : {}) });

const evenement = (libelle: string): Evenement => ({ type: 'son_ecrit', libelle, cible: { type: 'son' } });

export function outilsSonsAdmin(db: Db, compteId: number): Outil[] {
  const schemaTags = z.strictObject({
    action: z.enum(['compter', 'ajouter', 'renommer', 'retirer']),
    categorieId: idPositif.optional(),
    valeurId: idPositif.optional(),
    nom: z.string().optional(),
    compte: z.number().int().min(0).optional(),
  });
  const tags: Outil = {
    nom: 'modifier_tags_sons',
    description:
      'Administre les étiquettes génériques des sons (catégories et valeurs), par identifiant. `action` : `compter` (rend le compte de sons concernés par `categorieId` ou `valeurId` — à faire avant un renommage ou un retrait) ; `ajouter` (`nom`, avec `categorieId` pour une valeur, sans pour une catégorie) ; `renommer` (`categorieId` ou `valeurId`, `nom`) ; `retirer` (`categorieId` ou `valeurId`, et `compte` : le nombre de `sons` rendu par `compter` — refusé `compte_change` s’il a bougé). Retirer ne supprime aucun son, seulement son étiquette.',
    schema: schemaTags,
    portes: ['mcp'],
    executer(args) {
      const p = schemaTags.safeParse(args ?? {});
      if (!p.success) return invalide(String(p.error.issues[0]?.path[0] ?? ''));
      const a = p.data as { action: string; categorieId?: number; valeurId?: number; nom?: string; compte?: number };
      const { categorieId: cat, valeurId: val } = a;
      try {
        if (a.action === 'ajouter') {
          if (val !== undefined) return invalide('valeurId');
          if (a.nom === undefined) return invalide('nom');
          if (a.compte !== undefined) return invalide('compte');
          const r = cat === undefined ? ajouterCategorie(db, compteId, a.nom) : ajouterValeur(db, compteId, cat, a.nom);
          return { ok: true, donnees: r, evenement: evenement(`Étiquette « ${r.nom} » ajoutée`) };
        }
        // The three other actions name exactly one target.
        if ((cat === undefined) === (val === undefined)) return invalide(cat === undefined ? 'categorieId' : 'valeurId');
        if (a.action === 'compter') {
          if (a.nom !== undefined) return invalide('nom');
          if (a.compte !== undefined) return invalide('compte');
          return { ok: true, donnees: cat !== undefined ? compteCategorie(db, cat) : compteValeur(db, val!) };
        }
        if (a.action === 'renommer') {
          if (a.nom === undefined) return invalide('nom');
          if (a.compte !== undefined) return invalide('compte');
          const r = cat !== undefined ? renommerCategorie(db, compteId, cat, a.nom) : renommerValeur(db, compteId, val!, a.nom);
          return { ok: true, donnees: r, evenement: evenement(`Étiquette renommée « ${r.nom} »`) };
        }
        if (a.compte === undefined) return invalide('compte', 'Le compte affiché est requis.');
        if (a.nom !== undefined) return invalide('nom');
        if (cat !== undefined) retirerCategorie(db, compteId, cat, a.compte);
        else retirerValeur(db, compteId, val!, a.compte);
        return { ok: true, donnees: { retire: true }, evenement: evenement('Étiquette retirée') };
      } catch (e) {
        return echec(e);
      }
    },
  };

  const lister: Outil = {
    nom: 'lister_sons_a_purger',
    description:
      'Liste les sons orphelins (qu’aucune bibliothèque ne tient) puis les fichiers inutilisés, 100 par page, avec un `curseur` (`apres` : le dernier identifiant lu) pour la suivante (`null` à la dernière). Chaque ligne a un `id` (`son:N` ou `octets:N`) à citer dans `purger_sons`.',
    schema: z.strictObject({ curseur: z.string().min(1).optional() }),
    portes: ['mcp'],
    executer(args) {
      const p = z.strictObject({ curseur: z.string().min(1).optional() }).safeParse(args ?? {});
      if (!p.success) return invalide('curseur');
      try {
        const page = listerPurge(db, p.data.curseur ?? null);
        return { ok: true, donnees: { lignes: page.lignes, curseur: page.suivant } };
      } catch (e) {
        return echec(e);
      }
    },
  };

  const purge: Outil = {
    nom: 'purger_sons',
    description:
      `Efface les sons orphelins et les fichiers inutilisés que \`ids\` nomme (1 à ${MAX_IDS_PURGE} identifiants de \`lister_sons_a_purger\`, \`son:N\` ou \`octets:N\`). Jamais « tout » : une liste vide, un joker ou une clé est refusé \`invalide\` et rien n’est effacé. Rend \`effaces\`, \`absents\` (plus orphelins) et \`echecs\`.`,
    schema: z.strictObject({ ids: z.array(z.string()).min(1).max(MAX_IDS_PURGE) }),
    portes: ['mcp'],
    executer(args) {
      const p = z.strictObject({ ids: z.array(z.string()).min(1).max(MAX_IDS_PURGE) }).safeParse(args ?? {});
      if (!p.success) return invalide('ids');
      try {
        const r = purger(db, compteId, { ids: p.data.ids });
        return { ok: true, donnees: r, evenement: evenement(`${r.effaces.length} élément(s) purgé(s)`) };
      } catch (e) {
        return echec(e);
      }
    },
  };

  return [tags, lister, purge];
}
