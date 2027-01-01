import { z } from 'zod';

import type { Outil, Resultat } from '../../../services/assistant/types.js';
import { lireCatalogueGestion, masquerElement, retirerElement } from '../../../services/catalogues.js';
import { ErreurService } from '../../../services/erreurs.js';
import { OUTIL_SEANCE, profilsDeFiche } from '../../../services/swn/catalogue-seance.js';
import type { ElementAPoser } from '../../../services/swn/portes-seance.js';
import type { ContexteOutil } from '../../declaration.js';
import { NATURE_VAISSEAUX_COMBAT, schemaFicheCombat } from './types-combat.js';
import { NATURE_PROFILS, schemaJsonProfil } from './types-profil.js';

/**
 * The tools of the two catalogues of `swn/seance` (session model § 6.1, § 6.6, § 7.8), for the assistant and for the MCP door:
 * list, read, write, hide, withdraw, delete and give back to the original a combat profile or the combat sheet of a ship. They prepare; none of them plays.
 * They compose the services and hold no SQL (AD-27). Account, universe and role are closed over, never a parameter, and so
 * is the level: a tool writes the universe, the elements of the game system come by the import.
 */

/** The writing tools: a token that only reads does not list them. */
export const OUTILS_SEANCE_SWN_ECRITURE = [
  'swn_profil_poser', 'swn_profil_masquer', 'swn_profil_retirer', 'swn_profil_supprimer', 'swn_profil_original',
  'swn_vaisseau_combat_poser', 'swn_vaisseau_combat_masquer', 'swn_vaisseau_combat_retirer', 'swn_vaisseau_combat_supprimer', 'swn_vaisseau_combat_original',
] as const;
/** The reading ones. */
export const OUTILS_SEANCE_SWN_LECTURE = [
  'swn_profil_lister', 'swn_profil_lire', 'swn_profil_forme', 'swn_vaisseau_combat_lister', 'swn_vaisseau_combat_lire',
] as const;

const INTROUVABLE: Resultat = { ok: false, erreur: 'Introuvable.', code: 'introuvable' };

/** A refusal as the agent reads it: the interface's words, the code and the field it can act on; never an event. */
function echec(e: unknown): Resultat {
  if (!(e instanceof ErreurService)) throw e;
  if (e.code === 'introuvable') return INTROUVABLE;
  return { ok: false, erreur: e.message, code: e.detail ?? e.code, ...(e.champ ? { champ: e.champ } : {}) };
}

const PORTES: Outil['portes'] = ['assistant', 'mcp'];

/** The services that reach the designs are loaded at the call: a static import closes a cycle (see `index.ts`). */
const services = () => import('../../../services/swn/portes-seance.js');
const suppression = () => import('../../../services/swn/suppression-catalogue.js');

/**
 * A tool whose arguments are checked first and whose refusals come back in words. `publie` is the schema the agent is shown
 * when it says more than the one that checks: the import then refuses in its own words, with the field and the reason.
 */
function outil<S extends z.ZodObject>(
  nom: string, description: string, schema: S, faire: (a: z.infer<S>) => object | Promise<object>, publie: z.ZodObject = schema,
): Outil {
  return {
    nom, description, schema: publie, portes: PORTES,
    async executer(args): Promise<Resultat> {
      const p = schema.safeParse(args ?? {});
      if (!p.success) {
        const i = p.error.issues[0]!;
        const champ = [...i.path, ...(i.code === 'unrecognized_keys' ? [i.keys[0]!] : [])].map(String).join('.');
        return { ok: false, erreur: 'Paramètres invalides.', code: 'invalide', ...(champ ? { champ } : {}) };
      }
      try { return { ok: true, donnees: await faire(p.data) }; } catch (e) { return echec(e); }
    },
  };
}

const cle = z.string().min(1).max(64);
const texte = (max: number) => z.string().max(max).nullable().optional();
const LISTE = z.strictObject({
  fiche: z.string().min(1).optional().describe('clé, ancienne clé ou id d\'une fiche de lore'),
  curseur: z.string().min(1).optional(),
});
/** An element to write: its envelope, and `donnees`, the thing itself, whose shape the import checks. */
const POSE = z.strictObject({
  cle, nom: z.string().min(1).max(200), donnees: z.record(z.string(), z.unknown()), version_lue: z.int().min(1).optional(),
  resume: texte(2_000), description: texte(20_000), source: texte(200), nom_en: texte(200),
});
/** An element to take out of the universe's catalogue. */
const OTER = z.strictObject({ cle, version_lue: z.int().min(1), confirme: z.boolean().optional() });
const EFFACER = 'Rien ne permet de revenir en arrière. `version_lue` : la version lue. Refusé (`element_utilise`) tant qu\'une séance à jouer ou un autre profil s\'en sert : le refus les nomme ; dites-le au MJ, et ne renvoyez avec `confirme: true` que sur son accord.';

/** How a nature is said to an agent, and how one of its elements is read. */
interface Sujet {
  nature: typeof NATURE_PROFILS | typeof NATURE_VAISSEAUX_COMBAT;
  prefixe: 'swn_profil' | 'swn_vaisseau_combat';
  un: string; des: string;
  /** The shape of `donnees`: what is said of it, and its schema when it is light enough to be published with the tool. */
  forme: string; donnees?: z.ZodType;
  lire(cle: string): Promise<object>;
  /** The elements linked to a sheet: the one that IS it, then those that belong to it. */
  deFiche(fiche: string): Promise<{ fiche: Ligne | null; rattaches: readonly Ligne[] }>;
}
interface Ligne { cle: string; nom: string; resume: string | null; origine?: string; masque?: boolean; version?: number }
const ligne = ({ cle: c, nom, resume, origine, masque, version }: Ligne) => ({ cle: c, nom, resume, origine, masque, version });

/** The tools of one nature. */
function outilsDe({ db, acteur, universId }: ContexteOutil, s: Sujet): { lectures: Outil[]; ecritures: Outil[] } {
  const lectures = [
    outil(`${s.prefixe}_lister`,
      `Liste les ${s.des} de l'univers, ceux de son système de jeu compris : \`cle\`, \`nom\`, \`resume\`, \`version\`, \`masque\`, \`origine\` (\`systeme\`, \`univers\`, \`remplace\` : l'univers a réécrit celui du système, \`retire\` : l'univers n'en veut pas). 50 par page, \`curseur\` pour la suivante (\`null\` à la dernière). Avec \`fiche\` : seulement ceux liés à cette fiche de lore, \`lien\` disant lequel EST cette fiche (\`fiche\`) et lesquels s'y rattachent (\`appartient\`).`,
      LISTE, async ({ fiche, curseur }) => {
        if (fiche !== undefined) {
          const l = await s.deFiche(fiche);
          return {
            elements: [...(l.fiche ? [{ ...ligne(l.fiche), lien: 'fiche' }] : []), ...l.rattaches.map((e) => ({ ...ligne(e), lien: 'appartient' }))],
            curseur: null,
          };
        }
        const page = lireCatalogueGestion(db, acteur, universId, OUTIL_SEANCE, { nature: s.nature, ...(curseur === undefined ? {} : { curseur }) });
        return { elements: page.elements.map(ligne), curseur: page.suivant };
      }),
  ];
  const ecritures = [
    outil(`${s.prefixe}_poser`,
      `Crée ou réécrit ${s.un} de l'univers, par sa \`cle\` (minuscules, chiffres, tirets). \`donnees\` est écrit EN ENTIER : pour retoucher, lisez-le d'abord et renvoyez-le complet. ${s.forme} \`version_lue\` : la version lue, obligatoire dès que la clé existe, même au système de jeu (l'univers a alors le sien à la place). \`resume\`, \`description\`, \`source\`, \`nom_en\` : absents, ils ne changent pas ; \`null\` les efface. Un refus nomme le champ en faute et n'écrit rien. \`signalements\` dit ce qui a été remarqué sans être refusé (un lien vers une fiche inconnue).`,
      POSE, async ({ version_lue, ...element }) => {
        const pose = (await services()).poserElement(db, acteur, universId, s.nature, element satisfies ElementAPoser, version_lue);
        return { ...pose, element: await s.lire(element.cle) };
      }, s.donnees ? POSE.extend({ donnees: s.donnees }) : POSE),
    outil(`${s.prefixe}_masquer`,
      `Cache aux joueurs ${s.un} écrit pour l'univers, ou le montre de nouveau (\`masque: false\`). Rien n'est supprimé, et vous le lisez toujours. \`version_lue\` : la version lue.`,
      z.strictObject({ cle, masque: z.boolean(), version_lue: z.int().min(1) }),
      (a) => { const e = masquerElement(db, acteur, universId, OUTIL_SEANCE, s.nature, a.cle, { masque: a.masque, version: a.version_lue }); return { cle: e.cle, nom: e.nom, masque: e.masque, version: e.version }; }),
    outil(`${s.prefixe}_retirer`,
      `Retire de l'univers ${s.un} qui vient de son système de jeu, ou le reprend (\`retire: false\`). Le système n'est pas touché. Un élément écrit pour l'univers ne se retire pas : il se masque, ou s'efface par \`${s.prefixe}_supprimer\` ou \`${s.prefixe}_original\`.`,
      z.strictObject({ cle, retire: z.boolean().optional() }),
      ({ cle: c, retire = true }) => {
        try { retirerElement(db, acteur, universId, OUTIL_SEANCE, s.nature, c, { retire }); } catch (e) {
          // The words of the screen are about a replaced element; the same refusal meets one the universe wrote itself.
          if (!(e instanceof ErreurService) || e.detail !== 'element_remplace') throw e;
          throw new ErreurService(e.code, 'Cet élément est écrit pour l\'univers : il ne se retire pas, il se masque ou s\'efface. Seul un élément du système se retire.', e.detail, e.champ);
        }
        return { cle: c, retire };
      }),
    outil(`${s.prefixe}_supprimer`,
      `Supprime pour de bon ${s.un} écrit pour l'univers (\`origine\` : \`univers\`). ${EFFACER}`,
      OTER, async (a) => { (await suppression()).supprimerElement(db, acteur, universId, s.nature, a.cle, { version: a.version_lue, confirme: a.confirme }); return { cle: a.cle, supprime: true }; }),
    outil(`${s.prefixe}_original`,
      `Efface la version que l'univers a de ${s.un} du système de jeu (\`origine\` : \`remplace\`) : l'original reprend sa place, visible, même s'il avait été masqué ou retiré. ${EFFACER}`,
      OTER, async (a) => { (await suppression()).revenirOriginal(db, acteur, universId, s.nature, a.cle, { version: a.version_lue, confirme: a.confirme }); return { cle: a.cle, original: true }; }),
  ];
  return { lectures, ecritures };
}

/** Every tool of `swn/seance`, for a GM alone: what these catalogues hold is never the players'. */
export function outilsSeanceSwn(ctx: ContexteOutil): Outil[] {
  if (ctx.role !== 'mj') return [];
  const { db, acteur, universId } = ctx;
  const profils = outilsDe(ctx, {
    nature: NATURE_PROFILS, prefixe: 'swn_profil', un: 'un profil de combat de PNJ ou de monstre', des: 'profils de combat des PNJ et des monstres',
    // Its whole schema weighs some 28 KB, sent with every list of tools: it is read on demand, and the import checks it anyway.
    forme: 'Sa forme est donnée par `swn_profil_forme`.',
    lire: async (c) => (await services()).lireProfil(db, acteur, universId, c),
    deFiche: async (f) => profilsDeFiche(db, acteur, universId, f),
  });
  const combats = outilsDe(ctx, {
    nature: NATURE_VAISSEAUX_COMBAT, prefixe: 'swn_vaisseau_combat', un: 'une fiche de combat de vaisseau', des: 'fiches de combat des vaisseaux',
    donnees: schemaFicheCombat,
    forme: '`coque` : soit `conception` (la clé de la fiche de lore qui porte la conception ; ses chiffres sont calculés, ne les écrivez pas ; `ajustements`, s\'il y en a, est ce que le report d\'une séance a changé pour ce seul vaisseau : renvoyez-le tel quel, sauf demande du MJ), soit `saisie` avec ses chiffres. `equipage` : `joueurs` sans aucun chiffre, ou `pnj` réglé dans son ensemble.',
    lire: async (c) => (await import('../../../services/swn/lecture-combat.js')).lireCombat(db, acteur, universId, c),
    deFiche: async (f) => (await services()).combatsDeFiche(db, acteur, universId, f),
  });
  const lectures = [
    ...profils.lectures,
    outil('swn_profil_lire',
      'Lit un profil de combat par sa `cle` : `donnees` tel qu\'il est écrit (à renvoyer complet pour le retoucher), `version`, et `resolu`, le même avec ce qu\'il hérite de sa `base` et les dés de ses armes. `resolu.manques` nomme les armes et les profils introuvables ; `faute` dit pourquoi un profil ne se déplie plus.',
      z.strictObject({ cle }), async (a) => (await services()).lireProfil(db, acteur, universId, a.cle)),
    outil('swn_profil_forme', 'Donne le schéma JSON de `donnees` d\'un profil de combat. À lire avant d\'en écrire un.', z.strictObject({}), () => ({ schema: schemaJsonProfil })),
    ...combats.lectures,
    outil('swn_vaisseau_combat_lire',
      'Lit la fiche de combat d\'un vaisseau par sa `cle` : `donnees` telle qu\'elle est écrite, `version`, et `combat`, ses chiffres au complet, calculés à l\'instant depuis la conception quand elle en a une. `combat` est `null` quand la coque n\'a pas de chiffres : `manques` dit pourquoi.',
      z.strictObject({ cle }), async (a) => (await import('../../../services/swn/lecture-combat.js')).lireCombat(db, acteur, universId, a.cle)),
  ];
  // On the MCP door, the writes exist only where the token writes (AD-mcp-2).
  return ctx.porte === 'mcp' && ctx.niveau !== 'ecriture' ? lectures : [...lectures, ...profils.ecritures, ...combats.ecritures];
}
