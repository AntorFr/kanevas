import { z } from 'zod';
import type { Db } from '../../db/db.js';
import { espaceDe, estMJDuSysteme, exigerRole } from '../droits.js';
import { empreinte as empreinteDe } from '../empreintes.js';
import { ErreurService, introuvable } from '../erreurs.js';
import { lireFicheApi } from '../lecture-api.js';
import { fichiersMaxMo } from '../reglages.js';
import {
  deposerSon,
  ErreurSonExistant,
  ErreurSonModifie,
  ErreurSonUtilise,
  importerSon,
  lireCategoriesSons,
  lireSon,
  lireSonGlobal,
  listerSons,
  modifierBibliotheque,
  modifierSon,
  remplacerFichier,
  remplacerFichierGlobal,
  retirerDeBibliotheque,
  sonsGlobaux,
  TYPES_SON,
  utilisationsDeSon,
  type DepotSon,
  type Espace,
  type ModificationBibliotheque,
  type ModificationSon,
  type SonVue,
} from '../sons.js';
import { placerSonsParReference } from '../sons-api.js';
import { systemeRattache } from '../systemes.js';
import type { Role } from '../types.js';
import { octetsDeFichier } from './fichier-distant.js';
import type { Evenement, Outil, Porte, Resultat } from './types.js';

/**
 * The sound tools (AD-sons-mcp-1, AD-sons-8): the same actions as the screens, through the same service functions. Account,
 * universe and role are closed over — never a parameter, and the system is never one. A refusal is `{ok:false, erreur, code}`
 * in the interface's words and carries no event; only a successful write returns one (AD-76). No SQL here (AD-27).
 */

/** The write tools of the sounds, listed for the `lecture_seule` refusal of a `lecture` token (`routes/mcp.ts`). */
export const OUTILS_SONS_ECRITURE = [
  'deposer_son', 'remplacer_fichier_son', 'importer_son', 'modifier_son', 'retirer_son', 'placer_son',
] as const;

/** The same six on the system's library, for a GM of the attached system whose token has a row there (AD-159). */
export const OUTILS_SONS_SYSTEME = OUTILS_SONS_ECRITURE.map((n) => `systeme_${n}`) as readonly string[];

export const PERIMEE_SON = 'Le son a changé depuis que vous l’avez lu. Relisez-le.';
const PERIMEE_SECTION_SONS = 'La section a changé depuis que vous l’avez lue. Relisez-la.';
const PAR_PAGE = 20;

const cleSon = z.string().min(1);
const empreinteChamp = z.string().regex(/^[0-9a-f]{32}$/);
const portee = z.enum(['univers', 'globale']);
const fichier = {
  adresse: z.string().min(1).optional(),
  base64: z.string().min(1).optional(),
};

const commun = z.strictObject({
  description: z.string().optional(),
  source: z.string().optional(),
  auteur: z.string().optional(),
  licence: z.string().optional(),
  adresse: z.string().optional(),
  referenceOrigine: z.string().nullable().optional(),
  boucleSansCouture: z.boolean().optional(),
  ecoute: z.boolean().optional(),
  prive: z.boolean().optional(),
  etiquettes: z.record(z.string(), z.array(z.string())).optional(),
});
const bibliotheque = z.strictObject({
  visibilite: z.enum(['joueurs', 'mj']).optional(),
  etiquettesPropres: z.array(z.string()).optional(),
  notes: z.string().optional(),
});
const entree = z.strictObject({
  son: cleSon.optional(),
  manquant: z.strictObject({ nom: z.string(), description: z.string().optional(), ou: z.string().optional() }).optional(),
  libelle: z.string().optional(),
  lecture: z.enum(['fond', 'musique', 'bruitage']).nullable().optional(),
  gainDb: z.number().optional(),
  boucle: z.boolean().optional(),
  consigne: z.string().optional(),
});

type Echec = Extract<Resultat, { ok: false }>;

/** A refusal as the agent reads it: the interface's words, the code and the field it can act on. */
function echec(e: unknown): Echec {
  if (!(e instanceof ErreurService)) throw e;
  if (e instanceof ErreurSonModifie) return { ok: false, erreur: PERIMEE_SON, code: 'son_modifie' };
  if (e.detail === 'section_modifiee' || e.detail === 'empreinte_perimee') {
    return { ok: false, erreur: PERIMEE_SECTION_SONS, code: 'section_modifiee' };
  }
  if (e instanceof ErreurSonExistant) return { ok: false, erreur: `Ce son existe déjà : ${e.cle}.`, code: 'son_existant' };
  if (e instanceof ErreurSonUtilise) {
    const lieux = e.sections.map((s) => `${s.sectionId} (${s.ficheTitre} — ${s.sectionTitre})`).join(', ');
    return {
      ok: false,
      erreur: `Ce son est placé dans des sections : ${lieux || 'aucune que vous lisez'}. Redemandez avec « sections_montrees » pour le retirer malgré tout.`,
      code: 'son_utilise',
    };
  }
  if (e.code === 'introuvable') return { ok: false, erreur: 'Introuvable.', code: 'introuvable' };
  return { ok: false, erreur: e.message, code: e.detail ?? e.code, ...(e.champ ? { champ: e.champ } : {}) };
}

const invalides = (p: z.ZodSafeParseError<unknown>): Echec => {
  const i = p.error.issues[0] as { path: PropertyKey[]; keys?: string[] } | undefined;
  const champ = String(i?.path[0] ?? i?.keys?.[0] ?? '');
  return { ok: false, erreur: 'Paramètres invalides.', code: 'invalide', ...(champ ? { champ } : {}) };
};

const resume = (s: SonVue) => ({
  cle: s.cle, nom: s.nom, type: s.type, description: s.description, etiquettes: s.etiquettes, duree: s.duree,
  origine: s.origine, mjSeul: s.mjSeul, propre: s.propre,
});

const empreinteCommune = (s: { cle: string; version: number }): string => empreinteDe({ son: s.cle, version: s.version });

const portes: Outil['portes'] = ['assistant', 'mcp'];

/** A tool whose arguments are validated first and whose refusals come back in the interface's words; `garde` is the right, read at each call. */
const fabrique = (garde: () => void) =>
  (nom: string, description: string, schema: z.ZodObject, run: (a: never) => Resultat | Promise<Resultat>): Outil => ({
    nom,
    description,
    schema,
    portes,
    async executer(args) {
      const p = schema.safeParse(args ?? {});
      if (!p.success) return invalides(p);
      try {
        garde();
        return await run(p.data as never);
      } catch (e) {
        return echec(e);
      }
    },
  });

const evenement = (libelle: string, cible: Evenement['cible']): Evenement => ({ type: 'son_ecrit', libelle, cible });
const evenementSon = (verbe: string, s: { cle: string; nom: string }): Evenement =>
  evenement(`Son « ${s.nom} » ${verbe}`, { type: 'son', cle: s.cle });

/** The `version` a write rests on, from the fingerprint the agent read: a stale one is `son_modifie`. */
const versionDe = (son: { cle: string; version: number }, emp: string): number => {
  if (empreinteCommune(son) !== emp) throw new ErreurSonModifie(son as SonVue);
  return son.version;
};

/** The global library as a caller may read it: a GM, and a private sound only through the library `bibliothequeId`. */
function globaleVisibleDe(db: Db, compteId: number, bibliothequeId: number, role: Role, cle: string) {
  if (role !== 'mj') throw introuvable();
  const son = lireSonGlobal(db, compteId, cle);
  if (son.prive && !son.dejaDans.some((d) => d.id === bibliothequeId)) throw introuvable();
  return son;
}

export function outilsSons(
  db: Db,
  compteId: number,
  universId: number,
  options: { porte: Porte; niveau: 'lecture' | 'ecriture'; role?: Role },
): Outil[] {
  const acteur = { compteId };
  const role: Role = options.role ?? exigerRole(db, universId, compteId);
  const outil = fabrique(() => {});

  /** The global library as this caller may read it: a GM, and a private sound only through this universe's library. */
  const globaleVisible = (cle: string) => globaleVisibleDe(db, compteId, universId, role, cle);

  const lectures: Outil[] = [
    outil(
      'chercher_sons',
      'Cherche des sons : par défaut dans la bibliothèque de l’univers (les sons de son système y sont marqués `origine: "systeme"`), avec `portee: "globale"` dans la bibliothèque globale (MJ). Filtres : `mots`, `type` (musique, fond, bruitage), `tags` ({catégorie: [valeurs]}), `ecoute` (MJ). 20 par page, `curseur` pour la suivante (`null` à la dernière). Un son se cite par sa `cle`.',
      z.strictObject({
        mots: z.string().optional(),
        type: z.enum(TYPES_SON).optional(),
        tags: z.record(z.string(), z.array(z.string())).optional(),
        ecoute: z.boolean().optional(),
        portee: portee.optional(),
        curseur: z.string().optional(),
      }),
      (a: { mots?: string; type?: (typeof TYPES_SON)[number]; tags?: Record<string, string[]>; ecoute?: boolean; portee?: 'univers' | 'globale'; curseur?: string }) => {
        if (a.portee === 'globale') {
          if (role !== 'mj') return { ok: true, donnees: { sons: [], curseur: null } };
          const page = sonsGlobaux(
            db,
            compteId,
            {
              ...(a.mots === undefined ? {} : { texte: a.mots }),
              ...(a.type === undefined ? {} : { type: a.type }),
              ...(a.tags === undefined ? {} : { etiquettes: a.tags }),
            },
            { apres: a.curseur, limite: PAR_PAGE },
          );
          const sons = page.sons.filter((s) => !s.prive || s.dejaDans.some((d) => d.id === universId));
          return { ok: true, donnees: { sons: sons.map((s) => ({ ...s, dejaIci: s.dejaDans.some((d) => d.id === universId) })), curseur: page.suivant } };
        }
        const toutes = listerSons(db, acteur, universId, {
          ...(a.mots === undefined ? {} : { texte: a.mots }),
          ...(a.type === undefined ? {} : { type: a.type }),
          ...(a.tags === undefined ? {} : { etiquettes: a.tags }),
          ...(a.ecoute === undefined ? {} : { ecoute: a.ecoute }),
        });
        let debut = 0;
        if (a.curseur !== undefined && a.curseur !== '') {
          const i = toutes.findIndex((s) => s.cle === a.curseur);
          if (i < 0) throw new ErreurService('invalide', 'Curseur de page invalide.', undefined, 'curseur');
          debut = i + 1;
        }
        const page = toutes.slice(debut, debut + PAR_PAGE);
        return {
          ok: true,
          donnees: { sons: page.map(resume), curseur: toutes.length > debut + PAR_PAGE ? page[page.length - 1]!.cle : null },
        };
      },
    ),
    outil(
      'lire_son',
      'Lit un son par sa `cle` : les deux parties (commune et bibliothèque), les mesures, son `empreinte` (à rendre à `modifier_son` et `remplacer_fichier_son`) et « Utilisé dans » (`curseur` : numéro de page). `portee: "globale"` le lit dans la bibliothèque globale (MJ).',
      z.strictObject({ son: cleSon, portee: portee.optional(), curseur: z.string().regex(/^\d+$/).optional() }),
      (a: { son: string; portee?: 'univers' | 'globale'; curseur?: string }) => {
        if (a.portee === 'globale') {
          const s = globaleVisible(a.son);
          return { ok: true, donnees: { ...s, empreinte: empreinteCommune(s) } };
        }
        const s = lireSon(db, acteur, universId, a.son);
        const u = utilisationsDeSon(db, acteur, universId, a.son, a.curseur === undefined ? 1 : Number(a.curseur));
        return {
          ok: true,
          donnees: {
            ...s, empreinte: empreinteCommune(s), utilisations: u.utilisations,
            curseur: u.suivante ? String(u.page + 1) : null,
          },
        };
      },
    ),
    outil(
      'lister_tags_sons',
      'Liste les catégories d’étiquettes des sons et leurs valeurs, avec le nombre de sons de la bibliothèque que vous lisez pour chacune.',
      z.strictObject({}),
      () => {
        const lus = listerSons(db, acteur, universId);
        return {
          ok: true,
          donnees: {
            categories: lireCategoriesSons(db).map((c) => ({
              nom: c.nom,
              valeurs: c.valeurs.map((v) => ({ nom: v, sons: lus.filter((s) => s.etiquettes[c.nom]?.includes(v)).length })),
            })),
          },
        };
      },
    ),
  ];
  if (role !== 'mj' || options.niveau !== 'ecriture') return lectures;

  return [...lectures, ...ecrituresSons(db, compteId, { espace: universId, bibliothequeId: universId, systeme: false, role, garde: () => {} })];
}

/** What a set of write tools is closed over: the library it writes (a universe's, or the attached system's) and the right it re-reads. */
interface ConfigEcritures {
  espace: Espace;
  /** The universe, or the system's hidden space, that holds the library. */
  bibliothequeId: number;
  systeme: boolean;
  role: Role;
  garde: () => void;
}

function ecrituresSons(db: Db, compteId: number, cfg: ConfigEcritures): Outil[] {
  const acteur = { compteId };
  const outil = fabrique(cfg.garde);
  const nom = (n: string): string => (cfg.systeme ? `systeme_${n}` : n);
  const maxMo = () => fichiersMaxMo(db);
  const flux = (octets: Buffer): AsyncIterable<Buffer> => (async function* () { yield octets; })();

  return [
    outil(
      nom('deposer_son'),
      'Dépose un son dans la bibliothèque de l’univers. Le fichier est `adresse` (http/https, récupérée par le serveur, adresses publiques seulement) ou `base64`, jamais un chemin. `type` : musique, fond ou bruitage. `commun` (description, source, auteur, licence, adresse, referenceOrigine, boucleSansCouture, ecoute, prive, etiquettes {catégorie: [valeurs]}) et `bibliotheque` (visibilite, etiquettesPropres, notes) facultatifs. Un son identique déjà visible : `son_existant` avec sa clé. Réservé au MJ.',
      z.strictObject({
        cle: z.string().min(1).optional(),
        nom: z.string(),
        type: z.enum(TYPES_SON),
        ...fichier,
        commun: commun.optional(),
        bibliotheque: bibliotheque.optional(),
      }),
      async (a: { cle?: string; nom: string; type: DepotSon['type']; adresse?: string; base64?: string; commun?: z.infer<typeof commun>; bibliotheque?: z.infer<typeof bibliotheque> }) => {
        const octets = await octetsDeFichier({ adresse: a.adresse, base64: a.base64 }, maxMo());
        const c = a.commun ?? {};
        const b = a.bibliotheque ?? {};
        const cree = await deposerSon(db, acteur, cfg.espace, flux(octets), a.nom, {
          type: a.type, visibilite: b.visibilite, description: c.description, source: c.source, auteur: c.auteur,
          licence: c.licence, adresse: c.adresse, referenceOrigine: c.referenceOrigine, boucleSansCouture: c.boucleSansCouture,
          ...(a.cle === undefined ? {} : { cle: a.cle }),
        });
        let son = cree;
        const reste: Partial<ModificationSon> = {};
        if (c.ecoute !== undefined) reste.ecoute = c.ecoute;
        if (c.prive !== undefined) reste.prive = c.prive;
        if (c.etiquettes !== undefined) reste.etiquettes = c.etiquettes;
        if (Object.keys(reste).length > 0) son = modifierSon(db, acteur, cfg.espace, cree.cle, { ...reste, version: cree.version });
        if (b.etiquettesPropres !== undefined || b.notes !== undefined) {
          son = modifierBibliotheque(db, acteur, cfg.espace, son.cle, {
            ...(b.etiquettesPropres === undefined ? {} : { etiquettesPropres: b.etiquettesPropres }),
            ...(b.notes === undefined ? {} : { notes: b.notes }),
          });
        }
        return { ok: true, donnees: { son, empreinte: empreinteCommune(son) }, evenement: evenementSon('déposé', son) };
      },
    ),
    outil(
      nom('remplacer_fichier_son'),
      'Remplace le fichier d’un son (`son` : sa clé) par `adresse` (http/https, public) ou `base64`. `empreinte` est celle de `lire_son` : si le son a changé depuis, rien n’est écrit (`son_modifie`). `globale: true` remplace un son de la bibliothèque globale qu’aucune bibliothèque que vous voyez ne tient. Le nom, la clé et les étiquettes restent ; « Écouté » revient à faux.',
      z.strictObject({ son: cleSon, ...fichier, ...(cfg.systeme ? {} : { globale: z.boolean().optional() }), empreinte: empreinteChamp }),
      async (a: { son: string; adresse?: string; base64?: string; globale?: boolean; empreinte: string }) => {
        const octets = await octetsDeFichier({ adresse: a.adresse, base64: a.base64 }, maxMo());
        if (a.globale === true) {
          const courant = globaleVisibleDe(db, compteId, cfg.bibliothequeId, cfg.role, a.son);
          const r = await remplacerFichierGlobal(db, acteur, courant.cle, versionDe(courant, a.empreinte), flux(octets));
          return { ok: true, donnees: { son: r.son, empreinte: empreinteCommune(r.son), inchangee: r.inchange }, evenement: evenementSon('remplacé', r.son) };
        }
        const courant = lireSon(db, acteur, cfg.espace, a.son);
        const r = await remplacerFichier(db, acteur, cfg.espace, courant.cle, versionDe(courant, a.empreinte), flux(octets));
        return { ok: true, donnees: { son: r.son, empreinte: empreinteCommune(r.son), inchangee: r.resultat === 'inchange' }, evenement: evenementSon('remplacé', r.son) };
      },
    ),
    outil(
      nom('importer_son'),
      'Importe dans la bibliothèque de l’univers un son vu dans la bibliothèque globale (`son` : sa clé ; `visibilite` : « mj » par défaut). Aucun octet copié. Déjà tenu : `inchangee: true`, rien d’écrit.',
      z.strictObject({ son: cleSon, visibilite: z.enum(['joueurs', 'mj']).optional() }),
      (a: { son: string; visibilite?: 'joueurs' | 'mj' }) => {
        const r = importerSon(db, acteur, cfg.espace, a.son, { visibilite: a.visibilite });
        return {
          ok: true,
          donnees: { son: r.son, empreinte: empreinteCommune(r.son), inchangee: r.inchange },
          ...(r.inchange ? {} : { evenement: evenementSon('importé', r.son) }),
        };
      },
    ),
    outil(
      nom('modifier_son'),
      'Modifie un son (`son` : sa clé) : `commun` (nom, type, description, source, auteur, licence, adresse, referenceOrigine, boucleSansCouture, ecoute, prive, etiquettes) et/ou `bibliotheque` (visibilite, etiquettesPropres qui remplacent, notes), `cle` pour la changer (l’ancienne résout encore). `empreinte` est celle de la partie commune (`lire_son`) : périmée, rien n’est écrit (`son_modifie`). La partie `bibliotheque` d’un son du système est refusée (`bibliotheque_systeme`) et rien n’est écrit.',
      z.strictObject({
        son: cleSon,
        empreinte: empreinteChamp,
        cle: z.string().min(1).optional(),
        commun: commun.extend({ nom: z.string().optional(), type: z.enum(TYPES_SON).optional() }).optional(),
        bibliotheque: bibliotheque.optional(),
      }),
      (a: { son: string; empreinte: string; cle?: string; commun?: ModificationSon & Record<string, unknown>; bibliotheque?: ModificationBibliotheque }) => {
        if (a.commun === undefined && a.bibliotheque === undefined && a.cle === undefined) {
          throw new ErreurService('invalide', 'Rien à modifier.');
        }
        const son = db.transaction(() => {
          const courant = lireSon(db, acteur, cfg.espace, a.son);
          const version = versionDe(courant, a.empreinte);
          // A library part for a sound the universe does not own is refused whole, before anything is written.
          if (a.bibliotheque !== undefined && !courant.propre) modifierBibliotheque(db, acteur, cfg.espace, courant.cle, a.bibliotheque);
          let cle = courant.cle;
          if (a.commun !== undefined || a.cle !== undefined) {
            cle = modifierSon(db, acteur, cfg.espace, courant.cle, { ...(a.commun ?? {}), ...(a.cle === undefined ? {} : { cle: a.cle }), version }).cle;
          }
          if (a.bibliotheque !== undefined) modifierBibliotheque(db, acteur, cfg.espace, cle, a.bibliotheque);
          return lireSon(db, acteur, cfg.espace, cle);
        })();
        return { ok: true, donnees: { son, empreinte: empreinteCommune(son) }, evenement: evenementSon('modifié', son) };
      },
    ),
    outil(
      nom('retirer_son'),
      'Retire un son de la bibliothèque de l’univers (`son` : sa clé). Un son placé dans des sections est refusé (`son_utilise`, les sections lues sont nommées) : renvoyez alors la demande avec `sections_montrees`, les identifiants de ces sections, pour le retirer et vider ses places.',
      z.strictObject({ son: cleSon, sections_montrees: z.array(z.number().int().positive()).optional() }),
      (a: { son: string; sections_montrees?: number[] }) => {
        const courant = lireSon(db, acteur, cfg.espace, a.son);
        retirerDeBibliotheque(db, acteur, cfg.espace, courant.cle, a.sections_montrees ?? []);
        return { ok: true, donnees: { cle: courant.cle, retire: true }, evenement: evenementSon('retiré', courant) };
      },
    ),
    outil(
      nom('placer_son'),
      'Pose les sons d’une section (`fiche` : clé ou id ; `sectionId`) : `sons` est la liste ENTIÈRE et ordonnée de la section (chaque entrée : `son` clé, ou `manquant` {nom, description?, ou?}, plus `libelle`, `lecture` fond/musique/bruitage, `gainDb`, `boucle`, `consigne`) ; elle remplace l’ancienne, donc rejouer la même liste ne change rien (`inchangee: true`). Un son vu dans la bibliothèque globale est importé au passage ; une clé inconnue refuse tout. `empreinte` de la section, facultative : si elle a changé, rien n’est écrit.',
      z.strictObject({
        fiche: z.union([z.string().min(1), z.number().int().positive()]),
        sectionId: z.number().int().positive(),
        sons: z.array(entree).max(50),
        empreinte: empreinteChamp.optional(),
      }),
      (a: { fiche: string | number; sectionId: number; sons: z.infer<typeof entree>[]; empreinte?: string }) => {
        const f = lireFicheApi(db, acteur, cfg.bibliothequeId, String(a.fiche));
        const section = f.sections.find((s) => s.id === a.sectionId);
        if (!section) throw introuvable();
        if (a.empreinte !== undefined && a.empreinte !== section.empreinte) {
          return { ok: false, erreur: PERIMEE_SECTION_SONS, code: 'section_modifiee' };
        }
        const r = placerSonsParReference(db, acteur, cfg.espace, String(f.id), String(a.sectionId), a.sons as never);
        return {
          ok: true,
          donnees: { sons: r.sons, inchangee: !r.change },
          evenement: evenement(`Sons de la section « ${section.titre} » de « ${f.entete.titre} » placés`, { type: 'fiche', ficheId: f.id, sectionId: a.sectionId }),
        };
      },
    ),
  ];
}

/**
 * The six writers of the system's library (AD-sons-8, AD-159): the system attached to the universe, library part included,
 * is closed over like the account and the universe — no tool takes a system id. The right (GM of the system, the system
 * still the universe's own) is read again at each call; the token's level is the catalogue's business.
 */
export function outilsSonsSysteme(db: Db, compteId: number, universId: number, systemeId: number, nomSysteme: string): Outil[] {
  const espaceId = espaceDe(db, systemeId);
  if (espaceId === null) return [];
  const garde = (): void => {
    if (!estMJDuSysteme(db, compteId, systemeId) || systemeRattache(db, universId)?.id !== systemeId) throw introuvable();
  };
  return ecrituresSons(db, compteId, { espace: { systeme: systemeId }, bibliothequeId: espaceId, systeme: true, role: 'mj', garde })
    .map((o) => ({ ...o, description: `Bibliothèque du système « ${nomSysteme} » (celui de l’univers). ${o.description}` }));
}
