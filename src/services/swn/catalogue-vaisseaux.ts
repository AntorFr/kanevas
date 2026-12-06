import { z } from 'zod';
import type { Db } from '../../db/db.js';
import type { CibleCatalogue, DeclarationCatalogue, LigneCatalogue, StockageCatalogue } from '../../outils/declaration.js';
import { EFFETS, PARAMETRES_EFFET, SENS_ECHANGE, estEffet, type ParametreEffet } from '../../outils/swn/regles/effets.js';
import { estCapacite } from '../../outils/swn/regles/capacites.js';
import { texteMasse } from '../../outils/swn/regles/masse.js';
import { ErreurService, introuvable } from '../erreurs.js';

// The catalogue of the ship designer (V-1, V-10): the seven natures, one declared list of columns per nature, from which the
// zod schemas AND the statements of the adapter are built — written once, never seven copies. The only SQL on `swn_catalogue_*`.

type Champ =
  | { nom: string; type: 'entier'; min: number; max?: number; defaut?: number; facultatif?: true }
  | { nom: string; type: 'texte-libre'; max: number; facultatif: true }
  | { nom: string; type: 'masse' }
  | { nom: string; type: 'reel'; min: number; max: number; facultatif: true }
  | { nom: string; type: 'code'; facultatif: true }
  | { nom: string; type: 'liste4'; facultatif: true }
  | { nom: string; type: 'verifie'; min: number; max: number; phrase: string; facultatif: true }
  | { nom: string; type: 'libre'; valide: (v: unknown) => boolean; phrase: string; json?: true; facultatif: true }
  | { nom: string; type: 'oui-non' }
  | { nom: string; type: 'texte' }
  | { nom: string; type: 'choix' };
const entier = (nom: string, min = 0, max?: number, defaut?: number): Champ =>
  ({ nom, type: 'entier', min, ...(max === undefined ? {} : { max }), ...(defaut === undefined ? {} : { defaut }) });
/** F-1: an optional integer (`NULL` = not stated, omitted from the row's data). */
const facultatif = (nom: string, min: number, max: number): Champ => ({ nom, type: 'entier', min, max, facultatif: true });
/** F-1: an optional free text of 1 to `max` characters, stored trimmed and never read as Markdown. */
const texteLibre = (nom: string, max: number): Champ => ({ nom, type: 'texte-libre', max, facultatif: true });
/** X-1: an optional half-multiple (stored as a number). */
const reel = (nom: string, min: number, max: number): Champ => ({ nom, type: 'reel', min, max, facultatif: true });
/** X-1: an optional text (effect code, direction) checked against a closed list by the import; the CHECK of the column repeats it. */
const code = (nom: string): Champ => ({ nom, type: 'code', facultatif: true });
/** X-1: four optional numbers, one per hull class, checked by the import and stored as JSON text. */
const liste4 = (nom: string): Champ => ({ nom, type: 'liste4', facultatif: true });
/** Y-1: an optional integer whose malformed values the import refuses with its own sentence (E-20), in `verifier`; stored as an integer. */
const verifie = (nom: string, min: number, max: number, phrase: string): Champ => ({ nom, type: 'verifie', min, max, phrase, facultatif: true });
/** Z-1: an optional field of any JSON shape whose malformed values the import refuses with the sentence of E-20 (`valide` false); `json` stores it as text. */
const libre = (nom: string, valide: (v: unknown) => boolean, phrase: string, json?: true): Champ =>
  ({ nom, type: 'libre', valide, phrase, ...(json ? { json } : {}), facultatif: true });
const masse = (): Champ => ({ nom: 'masse', type: 'masse' });
const ouiNon = (nom: string): Champ => ({ nom, type: 'oui-non' });

/** H-4: the « effect » line of the book, on every element but an example: 1 to 200 characters, shown and never evaluated. */
const EFFET_JEU: Champ = texteLibre('effet_jeu', 200);

/** Element fields, shared by engines, fittings, defences, weapons and modifications. */
const ELEMENT: Champ[] = [
  entier('cout'), entier('puissance'), masse(), entier('pv'), entier('ca'),
  ouiNon('x_cout'), ouiNon('x_puissance'), ouiNon('x_masse'), entier('limite'),
];
export const NATURES_VAISSEAU = ['coques', 'moteurs', 'amenagements', 'defenses', 'armes', 'modifications', 'exemples'] as const;
export type NatureCatalogueVaisseau = (typeof NATURES_VAISSEAU)[number];
/** The natures a design line may name (an example's `choix`). */
export const NATURES_DE_LIGNE = ['moteurs', 'amenagements', 'defenses', 'armes', 'modifications'] as const;

/** Optional fields shared by engines, fittings and defences (F-1). */
const PLAGE_CLASSES: Champ[] = [facultatif('classe_min', 1, 4), facultatif('classe_max', 1, 4), texteLibre('condition', 200)];

const CHAMPS: Record<NatureCatalogueVaisseau, Champ[]> = {
  coques: [entier('classe', 1, 4), entier('cout'), entier('pv'), entier('ca'), entier('puissance'), masse(),
    entier('emports'), entier('facteur_cout', 1), entier('facteur_puissance', 1), entier('facteur_masse', 1),
    facultatif('vitesse', 0, 99), facultatif('armure', 0, 99), facultatif('equipage_min', 0, 100_000), facultatif('equipage_max', 0, 100_000),
    entier('moteur_spike', 0, 1, 1), EFFET_JEU], // H-2: 0 for a station
  moteurs: [entier('niveau', 1, 6), ...ELEMENT, ...PLAGE_CLASSES, EFFET_JEU],
  amenagements: [...ELEMENT, ...PLAGE_CLASSES, code('effet'), liste4('rend_puissance'), liste4('rend_masse'), facultatif('soute', 0, 1_000_000),
    liste4('soute_par_classe'), verifie('reduction_cout_pct', 1, 100, 'nombre entier de 1 à 100 attendu'),
    libre('reduction_base', (v) => v === 'coque' || v === 'amenagement', '« coque » ou « amenagement » attendu'),
    libre('limite_par', (v) => v === 'armes', '« armes » attendu'), // H-3
    libre('capacite', estCapacite, 'capacité inconnue'), EFFET_JEU], // H-4
  defenses: [...ELEMENT, ...PLAGE_CLASSES, verifie('bonus_vitesse', -9, 9, 'nombre entier de −9 à 9 attendu'), EFFET_JEU],
  armes: [entier('emport'), entier('munitions'), entier('cout_munition'), entier('classe_min', 1, 4, 1), ...ELEMENT,
    texteLibre('degats', 40), facultatif('perforation', 0, 99), texteLibre('qualites', 120), facultatif('niveau_tech', 0, 9), EFFET_JEU],
  modifications: [...ELEMENT, facultatif('cout_pct', 1, 1000), code('effet'), facultatif('valeur', -9, 20), facultatif('points_max', 1, 99),
    code('sens'), facultatif('echange_puissance', 1, 99), reel('echange_masse', 0.5, 99),
    verifie('reparation_min', 1, 20, 'nombre entier de 1 à 20 attendu'),
    libre('effet_pct', () => true, ''), // range by effect, in `verifierEffet`
    libre('echange_arrondi', (v) => v === 'installation', '« installation » attendu'), EFFET_JEU,
    entier('composants', 0, 99, 0), entier('composants_par_classe', 0, 1, 0)], // H-9: pretech components, absent reads 0
  exemples: [{ nom: 'coque', type: 'texte' }, { nom: 'choix', type: 'choix' }, facultatif('equipage', 0, 100_000),
    entier('mod_int_con', -10, 10, 0)], // H-10 (5): the design's Int + Con modifier, absent reads 0
};

/** H-9: `integre` of a line, the one rule: a modification line only, an integer from 0 to its `quantite` (`integre_invalide`). */
export const integreValide = (l: { nature?: unknown; quantite?: unknown; integre?: unknown }): boolean =>
  l.integre === undefined || (l.nature === 'modifications' && typeof l.integre === 'number' && Number.isInteger(l.integre)
    && typeof l.quantite === 'number' && l.integre >= 0 && l.integre <= l.quantite);

/** H-10 (3): an effect aims at elements of the design when it declares the natures it may aim at. */
const visePar = (effet: unknown): boolean => estEffet(effet) && EFFETS[effet].cible !== undefined;
const cleSchema = z.string().min(1).max(64);
const ligneChoix = z.strictObject({
  nature: z.enum(NATURES_DE_LIGNE), cle: cleSchema, quantite: z.number().int().min(1).max(99),
  magasins: z.number().int().min(1).max(9).optional(),
  integre: z.unknown().optional(), // H-9: checked in `verifier` (`integre_invalide`, `champ: 'integre'`)
  cibles: z.array(z.strictObject({ nature: z.enum(NATURES_DE_LIGNE), cle: cleSchema, quantite: z.number().int().min(1).max(99) })).min(1).max(99).optional(),
}).refine((l) => l.magasins === undefined || l.nature === 'armes', { message: 'magasins : armes seulement' });
function schemaDe(nature: NatureCatalogueVaisseau): z.ZodObject {
  const forme: Record<string, z.ZodType> = { nom: z.string().min(1).max(200) };
  for (const c of CHAMPS[nature]) {
    if (c.type === 'code') { forme[c.nom] = z.string().optional(); continue; }
    if (c.type === 'liste4' || c.type === 'verifie' || c.type === 'libre') { forme[c.nom] = z.unknown().optional(); continue; }
    if (c.type === 'reel') { forme[c.nom] = z.number().min(c.min).max(c.max).multipleOf(0.5).optional(); continue; }
    if (c.type === 'texte-libre') { forme[c.nom] = z.string().trim().min(1).max(c.max).optional(); continue; }
    forme[c.nom] = c.type === 'masse' ? z.number().min(0).max(1_000_000).multipleOf(0.5)
      : c.type === 'entier' ? (() => {
      const n = z.number().int().min(c.min);
      const bornee = c.max === undefined ? n : n.max(c.max);
      return c.facultatif ? bornee.optional() : c.defaut === undefined ? bornee : bornee.default(c.defaut);
    })()
      : c.type === 'oui-non' ? z.boolean()
      : c.type === 'texte' ? cleSchema
      : z.array(ligneChoix).max(100);
  }
  // Y-1: a modification may state the field to be refused with the reason of its own (checked in `verifier`).
  // `valeur` and `limite`: range by effect, in `verifierEffet`; `vise` is tolerated and never stored (H-8).
  if (nature === 'modifications') {
    forme.reduction_cout_pct = z.unknown().optional(); forme.valeur = z.unknown().optional();
    forme.limite = z.unknown().optional(); forme.vise = z.unknown().optional();
  }
  return z.strictObject(forme);
}

const table = (nature: string): string => {
  if (!(NATURES_VAISSEAU as readonly string[]).includes(nature)) throw introuvable();
  return `swn_catalogue_${nature}`;
};
const proprietaire = (c: CibleCatalogue) => 'systemeId' in c
  ? { niveau: 'systeme', colonne: 'systeme_id', id: c.systemeId }
  : { niveau: 'univers', colonne: 'univers_id', id: c.universId };

type Ligne = Record<string, unknown> & { cle: string; nom: string; masque: number; version: number };
function ligne(nature: NatureCatalogueVaisseau, r: Ligne): LigneCatalogue {
  const donnees: Record<string, unknown> = { nom: r.nom };
  for (const c of CHAMPS[nature]) {
    const v = r[c.nom];
    if ('facultatif' in c && c.facultatif && v === null) continue;
    donnees[c.nom] = c.type === 'oui-non' ? Boolean(v) : c.type === 'choix' || c.type === 'liste4' || (c.type === 'libre' && c.json) ? JSON.parse(v as string) : v;
  }
  return { nature, cle: r.cle, nom: r.nom, donnees, masque: Boolean(r.masque), version: r.version };
}
const colonnes = (nature: NatureCatalogueVaisseau) => CHAMPS[nature].map((c) => c.nom);
/** Columns of 0055: a 0 not yet stored is left out of the write, so a row is written the same on a schema that predates them. */
const DE_0054 = new Set(['composants', 'composants_par_classe', 'mod_int_con']);
const aStocker = (c: Champ, v: unknown) => c.type === 'oui-non' ? Number(v) : c.type === 'choix' || ((c.type === 'liste4' || (c.type === 'libre' && c.json)) && v !== null) ? JSON.stringify(v) : v;

function lire(db: Db, cible: CibleCatalogue, nature: NatureCatalogueVaisseau, cle: string): LigneCatalogue | null {
  const o = proprietaire(cible);
  const r = db.prepare(`SELECT * FROM ${table(nature)} WHERE proprietaire = ? AND ${o.colonne} = ? AND cle = ?`)
    .get(o.niveau, o.id, cle) as Ligne | undefined;
  return r ? ligne(nature, r) : null;
}
const naturesDe = (nature?: string): NatureCatalogueVaisseau[] => {
  if (nature === undefined) return [...NATURES_VAISSEAU];
  table(nature);
  return [nature as NatureCatalogueVaisseau];
};
const egal = (a: Record<string, unknown>, b: Record<string, unknown>) =>
  Object.keys(a).length === Object.keys(b).length && Object.entries(a).every(([k, v]) => JSON.stringify(v) === JSON.stringify(b[k]));

export const stockageVaisseaux: StockageCatalogue = {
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
    return lire(db, cible, nature as NatureCatalogueVaisseau, cle);
  },
  ecrire(db, cible, nature, { cle, donnees, versionCatalogue }) {
    table(nature);
    const n = nature as NatureCatalogueVaisseau;
    const o = proprietaire(cible);
    if (n === 'modifications') { donnees = { ...donnees }; delete donnees.vise; } // H-8: `vise` is ignored, never stored
    const avant = lire(db, cible, n, cle);
    const complet = { ...donnees };
    for (const c of CHAMPS[n]) if (c.type === 'entier' && c.defaut !== undefined) complet[c.nom] ??= c.defaut;
    if (avant && avant.nom === donnees.nom && egal(avant.donnees, complet)) return 'inchange';
    const champs = CHAMPS[n];
    const valeurs = [donnees.nom, ...champs.map((c) => aStocker(c, donnees[c.nom] ?? (c.type === 'entier' ? c.defaut : undefined) ?? null))];
    if (avant) {
      const gardees = champs.map((c, i) => ({ c: c.nom, v: valeurs[i + 1] }))
        .filter((x) => !(DE_0054.has(x.c) && x.v === 0 && !avant.donnees[x.c]));
      db.prepare(`UPDATE ${table(n)} SET nom = ?, ${gardees.map((x) => `${x.c} = ?`).join(', ')},
        version_catalogue = ?, version = version + 1 WHERE proprietaire = ? AND ${o.colonne} = ? AND cle = ?`)
        .run(donnees.nom, ...gardees.map((x) => x.v), versionCatalogue, o.niveau, o.id, cle);
      return 'modifie';
    }
    // A column not stated stays out of the INSERT (NULL by default): a row is written the same on a schema that predates the column.
    const dites = champs.map((c, i) => ({ c: c.nom, v: valeurs[i + 1] })).filter((x) => x.v !== null && !(DE_0054.has(x.c) && x.v === 0));
    db.prepare(`INSERT INTO ${table(n)} (proprietaire, systeme_id, univers_id, cle, nom, ${dites.map((x) => x.c).join(', ')}, version_catalogue)
      VALUES (?, ?, ?, ?, ?, ${dites.map(() => '?').join(', ')}, ?)`)
      .run(o.niveau, 'systemeId' in cible ? cible.systemeId : null, 'universId' in cible ? cible.universId : null,
        cle, donnees.nom, ...dites.map((x) => x.v), versionCatalogue);
    return 'cree';
  },
  poserMasque(db, universId, nature, cle, masque, versionLue) {
    table(nature);
    const changes = db.prepare(`UPDATE ${table(nature)} SET masque = ?, version = version + 1
      WHERE proprietaire = 'univers' AND univers_id = ? AND cle = ? AND version = ?`)
      .run(Number(masque), universId, cle, versionLue).changes;
    if (!changes) {
      if (!lire(db, { universId }, nature as NatureCatalogueVaisseau, cle)) throw introuvable();
      throw new ErreurService('conflit', "Cet élément a changé depuis que vous l'avez ouvert.", 'donnee_modifiee');
    }
    return lire(db, { universId }, nature as NatureCatalogueVaisseau, cle)!;
  },
  retraits(db, universId) {
    return db.prepare('SELECT nature, cle FROM swn_catalogue_retraits WHERE univers_id = ?')
      .all(universId) as { nature: string; cle: string }[];
  },
  poserRetrait(db, universId, nature, cle, retire) {
    table(nature);
    if (retire) {
      db.prepare('INSERT INTO swn_catalogue_retraits (univers_id, nature, cle) VALUES (?, ?, ?) ON CONFLICT DO NOTHING')
        .run(universId, nature, cle);
    } else db.prepare('DELETE FROM swn_catalogue_retraits WHERE univers_id = ? AND nature = ? AND cle = ?')
      .run(universId, nature, cle);
  },
  compter(db, cible) {
    const o = proprietaire(cible);
    const lignes: { nature: string; nombre: number }[] = NATURES_VAISSEAU.map((nature) => ({ nature, nombre: (db.prepare(
      `SELECT COUNT(*) AS n FROM ${table(nature)} WHERE proprietaire = ? AND ${o.colonne} = ?`).get(o.niveau, o.id) as { n: number }).n }));
    if ('universId' in cible) {
      lignes.push({ nature: 'retraits', nombre: (db.prepare('SELECT COUNT(*) AS n FROM swn_catalogue_retraits WHERE univers_id = ?')
        .get(cible.universId) as { n: number }).n });
    }
    return lignes;
  },
  effacer(db, cible) {
    const o = proprietaire(cible);
    for (const nature of NATURES_VAISSEAU) db.prepare(`DELETE FROM ${table(nature)} WHERE proprietaire = ? AND ${o.colonne} = ?`).run(o.niveau, o.id);
    if ('universId' in cible) db.prepare('DELETE FROM swn_catalogue_retraits WHERE univers_id = ?').run(cible.universId);
  },
};

const LIBELLES: Record<NatureCatalogueVaisseau, [string, string]> = {
  coques: ['Coque', 'Coques'], moteurs: ['Moteur', 'Moteurs'], amenagements: ['Aménagement', 'Aménagements'],
  defenses: ['Défense', 'Défenses'], armes: ['Arme', 'Armes'], modifications: ['Modification', 'Modifications'],
  exemples: ['Exemple', 'Exemples'],
};
const n = (v: unknown) => String(v).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
function resume(nature: NatureCatalogueVaisseau, d: Record<string, unknown>): string {
  if (nature === 'exemples') return `${d.coque} · ${(d.choix as unknown[]).length} lignes`;
  return `${nature === 'coques' ? `classe ${d.classe} · ` : ''}coût ${n(d.cout)} · puissance ${d.puissance} · masse ${texteMasse(d.masse as number)}`;
}

type Refus = { champ: string; raison: string } | null;
const SOUTE_PAR_CLASSE = 'quatre nombres entiers de 0 à 1 000 000 attendus (classes 1 à 4)';
const entierDans = (v: unknown, min: number, max: number): boolean => typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max;
/** Y-1: the fields whose malformed value carries a sentence of E-20 (a `null` included), the first one that is stated and wrong. */
function verifierFormes(nature: NatureCatalogueVaisseau, d: Record<string, unknown>): Refus {
  for (const c of CHAMPS[nature]) {
    if (c.type === 'verifie' && d[c.nom] !== undefined && !entierDans(d[c.nom], c.min, c.max)) return { champ: c.nom, raison: c.phrase };
    if (c.type === 'libre' && d[c.nom] !== undefined && !c.valide(d[c.nom])) return { champ: c.nom, raison: c.phrase };
  }
  const s = d.soute_par_classe;
  if (nature === 'amenagements' && s !== undefined
    && !(Array.isArray(s) && s.length === 4 && s.every((x) => entierDans(x, 0, 1_000_000)))) return { champ: 'soute_par_classe', raison: SOUTE_PAR_CLASSE };
  return null;
}
const REDUCTION_RESERVEE: Refus = { champ: 'reduction_cout_pct', raison: 'réduction du coût réservée au moteur système' };
/** Y-1: the rules between the new fields and the effect. */
function verifierCroises(nature: NatureCatalogueVaisseau, d: Record<string, unknown>): Refus {
  if (nature === 'modifications') {
    if (d.reduction_cout_pct !== undefined) return REDUCTION_RESERVEE;
    if (d.reparation_min !== undefined && d.effet === 'reparation_min') return { champ: 'reparation_min', raison: "déjà dit par l'effet" };
  }
  if (nature === 'amenagements' && d.reduction_cout_pct !== undefined && d.effet !== 'moteur_systeme') return REDUCTION_RESERVEE;
  if (nature === 'amenagements' && d.reduction_base !== undefined && d.reduction_cout_pct === undefined) {
    return { champ: 'reduction_base', raison: 'base réservée à la réduction du coût' };
  }
  return null;
}
const quatre = (v: unknown, masse: boolean): boolean => Array.isArray(v) && v.length === 4
  && v.every((x) => typeof x === 'number' && x >= 0 && x <= 1_000_000 && (masse ? x % 0.5 === 0 : Number.isInteger(x)));
/** X-1: the rules between the fields of a modification or a fitting — the effect, its parameters (required with it, refused without it), `limite` 1. */
function verifierEffet(nature: 'modifications' | 'amenagements', d: Record<string, unknown>): Refus {
  const effet = d.effet;
  if (nature === 'modifications' && !entierDans(d.limite, 0, Infinity)) {
    return { champ: 'limite', raison: effet === 'surcharge_cumulable' ? 'nombre entier de 1 ou plus attendu.' : 'nombre entier de 0 ou plus attendu' };
  }
  const parametres = nature === 'modifications' ? PARAMETRES_EFFET.filter((p) => !p.startsWith('rend_')) : PARAMETRES_EFFET.filter((p) => p.startsWith('rend_'));
  if (effet === undefined) {
    const p = parametres.find((x) => d[x] !== undefined);
    return p ? { champ: p, raison: "paramètre sans effet" } : null;
  }
  if (!estEffet(effet) || EFFETS[effet].nature !== nature) return { champ: 'effet', raison: `effet inconnu : ${String(effet)}` };
  const decl = EFFETS[effet];
  for (const p of parametres) {
    const requis = (decl.parametres as readonly ParametreEffet[]).includes(p);
    const propre = requis || (decl.facultatifs as readonly ParametreEffet[] | undefined)?.includes(p) === true;
    if (!propre && d[p] !== undefined) return { champ: p, raison: 'paramètre réservé à son effet' };
    if (requis && d[p] === undefined) return { champ: p, raison: "paramètre requis par l'effet" };
  }
  // H-8: `vise` is tolerated and ignored (W-7's two refusals are withdrawn): the target is the design's choice.
  if (d.effet_pct !== undefined && !entierDans(d.effet_pct, 1, 1000)) return { champ: 'effet_pct', raison: 'nombre entier de 1 à 1 000 attendu' };
  if (effet === 'blindage_renforce') {
    if (!entierDans(d.valeur, 0, 9)) return { champ: 'valeur', raison: 'nombre entier de 0 à 9 attendu.' };
    // AD-blindage-1: the cost (1 Power, 1 Mass) belongs to the effect, the line carries none.
    for (const c of ['puissance', 'masse']) {
      if (d[c] !== undefined && d[c] !== 0) return { champ: c, raison: 'paramètre réservé à son effet' };
    }
  } else {
    const v = d.valeur;
    if (v !== undefined && !entierDans(v, -9, 20)) return { champ: 'valeur', raison: 'nombre entier de −9 à 20 attendu' };
    if (typeof v === 'number') {
      if (effet === 'reparation_min' ? v < 1 || v > 20 : v === 0 || v < -9 || v > 9) {
        return { champ: 'valeur', raison: effet === 'reparation_min' ? 'de 1 à 20 attendu' : 'de -9 à 9, hors 0, attendu' };
      }
    }
  }
  if (d.sens !== undefined && !(SENS_ECHANGE as readonly string[]).includes(d.sens as string)) {
    return { champ: 'sens', raison: `valeur attendue : ${SENS_ECHANGE.join(', ')}` };
  }
  if (d.rend_puissance !== undefined && !quatre(d.rend_puissance, false)) return { champ: 'rend_puissance', raison: 'quatre entiers positifs attendus' };
  if (d.rend_masse !== undefined && !quatre(d.rend_masse, true)) return { champ: 'rend_masse', raison: 'quatre masses (multiples de 0,5) attendues' };
  const arrondi = effet === 'echange' && d.echange_arrondi !== undefined;
  if (decl.limiteUne && !arrondi && d.limite !== 1) return { champ: 'limite', raison: 'limite 1 attendue' };
  if (effet === 'surcharge_cumulable' && !entierDans(d.limite, 1, Infinity)) return { champ: 'limite', raison: 'nombre entier de 1 ou plus attendu.' };
  return null;
}

export const catalogueVaisseaux: DeclarationCatalogue = {
  natures: NATURES_VAISSEAU.map((nom) => ({
    nom, libelle: LIBELLES[nom][0], libellePluriel: LIBELLES[nom][1], schema: schemaDe(nom),
    resume: (d: Record<string, unknown>) => resume(nom, d),
  })),
  stockage: stockageVaisseaux,
  /** AD-blindage-1: the line of a `blindage_renforce` states no cost, absent reads 0 (the other lines keep their required fields). */
  preparer(nature, champs) {
    if (nature !== 'modifications' || champs.effet !== 'blindage_renforce') return champs;
    return { puissance: 0, masse: 0, ...champs };
  },
  /** H-8: `vise` of a modification is tolerated and never stored, so the replay compares without it. */
  conserve(nature, donnees) {
    if (nature !== 'modifications' || donnees.vise === undefined) return donnees;
    const { vise: _vise, ...reste } = donnees;
    return reste;
  },
  /** V-10: a hull and every line of an example must resolve at the level of the import, else the example is refused. */
  verifier(nature, donnees, { existe, donnees: lireDonnees }) {
    const forme = verifierFormes(nature as NatureCatalogueVaisseau, donnees) ?? verifierCroises(nature as NatureCatalogueVaisseau, donnees);
    if (forme) return forme;
    const bornes = (min: string, max: string, champ: string) => {
      const a = donnees[min], b = donnees[max];
      return typeof a === 'number' && typeof b === 'number' && a > b ? { champ, raison: `${min} au plus égal à ${max}` } : null;
    };
    if (nature === 'coques') return bornes('equipage_min', 'equipage_max', 'equipage_max');
    if (nature === 'moteurs' || nature === 'defenses') return bornes('classe_min', 'classe_max', 'classe_max');
    if (nature === 'amenagements') return bornes('classe_min', 'classe_max', 'classe_max') ?? verifierEffet(nature, donnees);
    if (nature === 'modifications' || nature === 'amenagements') return verifierEffet(nature, donnees);
    if (nature !== 'exemples') return null;
    if (!existe('coques', donnees.coque as string)) {
      return { champ: 'coque', raison: `élément inconnu : coques/${donnees.coque as string}` };
    }
    for (const l of donnees.choix as { nature: string; cle: string; quantite: number; integre?: unknown; cibles?: { nature: string; cle: string }[] }[]) {
      if (!existe(l.nature, l.cle)) return { champ: 'choix', raison: `élément inconnu : ${l.nature}/${l.cle}` };
      if (l.integre !== undefined && !integreValide(l)) return { champ: 'integre', raison: 'integre_invalide : de 0 à la quantité d\'une modification' };
      // H-cibles-1 (1): `cibles` only on a line whose element aims at something (X-4's refusal, for the new field).
      if (l.cibles !== undefined && !visePar(lireDonnees(l.nature, l.cle)?.effet)) {
        return { champ: 'cibles', raison: 'cibles_invalide : élément sans effet visant' };
      }
    }
    return null;
  },
};
