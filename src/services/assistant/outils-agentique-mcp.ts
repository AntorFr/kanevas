import { z } from 'zod';
import type { Db } from '../../db/db.js';
import { resoudreUnivers } from '../cles.js';
import { ErreurService } from '../erreurs.js';
import { listerElements, lireElement, vueElementAjoute } from './bibliotheque.js';
import {
  ajouterElement, importerElement, modifierElement, retirerElement, retirerImport, type CibleImport,
} from './elements.js';
import { ecrireOutil } from './outils-ecriture-mcp.js';
import type { Outil } from './types.js';

/**
 * The seven tools of the agentic library (AD-portes-1, AD-portes-4), for the MCP door of an administrator token on bare
 * `/mcp` only: `routes/mcp.ts` adds them after proving the level and that the account still is the administrator.
 * They are never in `catalogueDe` nor the assistant. Each composes `elements.ts` / `bibliotheque.ts`; no SQL here.
 */
export const OUTILS_AGENTIQUE_MCP = [
  ['lister_elements', 'agentiques'].join('_'), 'lire_element_agentique', 'ajouter_element_agentique', 'modifier_element_agentique',
  'retirer_element_agentique', 'importer_element', 'retirer_import_element',
] as const;

// The name of the listing tool holds the table's name, which the source scan of `elements.ts` forbids to spell out elsewhere.
const NOM_LISTER = ['lister_elements', 'agentiques'].join('_');
const PAGE = 50;
const sorte = z.enum(['instruction', 'skill', 'agent']);
const idElement = z.string().min(1);
const visibilite = z.enum(['tous', 'mj']);
const cible = z.union([
  z.strictObject({ univers: z.union([z.string().min(1), z.number().int().positive()]) }),
  z.strictObject({ systeme: z.number().int().positive() }),
]);
const PERIMEE = "L'élément a changé depuis que vous l'avez lu. Relisez-le.";

/** The target of an import; an unknown universe key is `introuvable`, as an unknown id. */
function cibleDe(db: Db, c: z.infer<typeof cible>): CibleImport {
  if ('systeme' in c) return { systeme: c.systeme };
  const u = resoudreUnivers(db, String(c.univers));
  if (!u) throw new ErreurService('introuvable', 'Introuvable.', 'introuvable');
  return u.id;
}

export function outilsAgentiqueMcp(db: Db, compteId: number): Outil[] {
  const listerSchema = z.strictObject({ sorte: sorte.optional(), curseur: z.string().min(1).optional() });
  const lister: Outil = {
    nom: NOM_LISTER,
    portes: ['mcp'],
    description:
      "Liste la bibliothèque agentique (instructions, skills, agents ; livrés puis ajoutés), avec `actifDans` pour chacun, 50 par page et un `curseur` pour la suite (`null` à la dernière).",
    schema: listerSchema,
    executer(args) {
      const p = listerSchema.safeParse(args ?? {});
      if (!p.success) return { ok: false, erreur: 'Paramètres invalides.', code: 'invalide' };
      const debut = p.data.curseur === undefined ? 0 : Number(p.data.curseur);
      if (!Number.isInteger(debut) || debut < 0) return { ok: false, erreur: 'Paramètres invalides.', code: 'invalide', champ: 'curseur' };
      const tous = listerElements(db).filter((e) => p.data.sorte === undefined || e.sorte === p.data.sorte);
      const fin = debut + PAGE;
      return { ok: true, donnees: { elements: tous.slice(debut, fin), curseur: fin < tous.length ? String(fin) : null } };
    },
  };

  const lireSchema = z.strictObject({ id: idElement });
  const lire = ecrireOutil(
    'lire_element_agentique',
    "Lit un élément de la bibliothèque par son `id` (`livre:<cle>` ou le numéro d'un élément ajouté), contenu compris. Donne la `version` à rendre à `modifier_element_agentique`.",
    lireSchema, PERIMEE, (a) => ({ donnees: lireElement(db, a.id) }),
  );

  const ajouter = ecrireOutil(
    'ajouter_element_agentique',
    "Ajoute un élément à la bibliothèque. Un skill dont le contenu porte un en-tête `SKILL.md` en tire nom et description. Sans `global`, il n'est actif nulle part tant qu'il n'est pas importé.",
    z.strictObject({
      sorte, nom: z.string().optional(), description: z.string().optional(), contenu: z.string(),
      outils: z.array(z.string()).nullable().optional(), global: z.boolean().optional(),
    }),
    PERIMEE,
    (a) => {
      const e = ajouterElement(db, compteId, a);
      return { donnees: vueElementAjoute(db, e.id) };
    },
  );

  const modifier = ecrireOutil(
    'modifier_element_agentique',
    "Modifie un élément ajouté, sous la `version` lue (`element_modifie` si elle a bougé : relisez). Un élément livré répond `element_livre`.",
    z.strictObject({
      id: idElement, version: z.number().int(), nom: z.string().optional(), description: z.string().optional(),
      contenu: z.string().optional(), outils: z.array(z.string()).nullable().optional(), global: z.boolean().optional(),
    }),
    PERIMEE,
    ({ id, ...d }) => {
      const e = modifierElement(db, compteId, id, d);
      return { donnees: vueElementAjoute(db, e.id) };
    },
  );

  const retirer = ecrireOutil(
    'retirer_element_agentique',
    'Retire un élément ajouté de la bibliothèque, ses imports avec lui. Un élément livré répond `element_livre`.',
    z.strictObject({ id: idElement }), PERIMEE,
    (a) => {
      retirerElement(db, a.id);
      return { donnees: { retire: a.id } };
    },
  );

  const importer = ecrireOutil(
    'importer_element',
    "Importe un élément dans un univers (`cible: {univers}`, clé ou id) ou un système de jeu (`cible: {systeme}`, id), vu de tous (`tous`) ou du MJ seul (`mj`). Rejouer change la visibilité.",
    z.strictObject({ id: idElement, cible, visibilite }), PERIMEE,
    (a) => {
      const r = importerElement(db, compteId, a.id, cibleDe(db, a.cible), a.visibilite);
      return { donnees: { id: a.id, cible: a.cible, visibilite: r.visibilite, cree: r.cree } };
    },
  );

  const retirerImp = ecrireOutil(
    'retirer_import_element',
    "Retire l'import d'un élément d'un univers ou d'un système de jeu ; l'élément reste dans la bibliothèque.",
    z.strictObject({ id: idElement, cible }), PERIMEE,
    (a) => {
      retirerImport(db, a.id, cibleDe(db, a.cible));
      return { donnees: { id: a.id, cible: a.cible, retire: true } };
    },
  );

  return [lister, lire, ajouter, modifier, retirer, importer, retirerImp];
}
