// The form of a profile and of a combat sheet, read from their schemas (session model § 6.2, § 6.6): which field each piece
// of data takes, the value a new one starts from, what is wrong in it, and the French words of it all. The schemas are the
// ones the server checks (`types-profil.ts`, `types-combat.ts`): nothing of their shape is written again here, only named.
import { z } from 'zod';

import { schemaFicheCombat } from '../../../../../../src/outils/swn/seance/types-combat';
import { schemaJsonProfil } from '../../../../../../src/outils/swn/seance/types-profil';

/** The part of a JSON Schema a form reads. */
export interface Noeud {
  type?: string;
  const?: unknown;
  default?: unknown;
  enum?: (string | number)[];
  properties?: Record<string, Noeud>;
  required?: string[];
  items?: Noeud;
  oneOf?: Noeud[];
  anyOf?: Noeud[];
  maxLength?: number;
  minimum?: number;
  maximum?: number;
  minItems?: number;
  maxItems?: number;
}
export type Donnees = Record<string, unknown>;

export interface ChampDe { nom: string; noeud: Noeud; requis: boolean }
export type Nature =
  | { sorte: 'texte'; long: boolean; max?: number }
  | { sorte: 'nombre'; min?: number; max?: number; defaut?: number }
  | { sorte: 'case'; defaut: boolean }
  | { sorte: 'choix'; valeurs: (string | number)[]; defaut?: string | number }
  | { sorte: 'constante'; valeur: unknown }
  | { sorte: 'objet'; champs: ChampDe[] }
  | { sorte: 'liste'; de: Noeud; min: number; max?: number }
  /** Several shapes told apart by `t`; a shape may answer to several values of it. */
  | { sorte: 'variantes'; variantes: { t: string; noeud: Noeud }[] }
  /** Dice, alone or multiplied by something counted. */
  | { sorte: 'formule'; par: string[] }
  /** A number, or dice. */
  | { sorte: 'nombre-ou-des' }
  /** A number, or `null`, which says something. */
  | { sorte: 'nombre-ou-nul'; min?: number; max?: number };

/** A bound that only says « a safe integer » is not a bound for a reader. */
const borne = (n: number | undefined): number | undefined => (n === undefined || Math.abs(n) >= Number.MAX_SAFE_INTEGER ? undefined : n);
const nombre = (n: Noeud) => ({ min: borne(n.minimum), max: borne(n.maximum) });
const etiquettesDe = (n: Noeud): string[] => { const t = n.properties?.t; return (t?.const !== undefined ? [t.const] : t?.enum ?? []).map(String); };

/** What a field is. A shape no form draws is a fault of this file: it throws, and the test that walks the schemas says so. */
export function natureDe(noeud: Noeud): Nature {
  if (noeud.const !== undefined) return { sorte: 'constante', valeur: noeud.const };
  const formes = noeud.oneOf ?? noeud.anyOf;
  if (formes) {
    if (formes.every((n) => etiquettesDe(n).length > 0)) {
      return { sorte: 'variantes', variantes: formes.flatMap((n) => etiquettesDe(n).map((t) => ({ t, noeud: { ...n, properties: { ...n.properties, t: { const: t } } } }))) };
    }
    const objet = formes.find((n) => n.properties?.des);
    if (objet) return { sorte: 'formule', par: (objet.properties!.par!.enum ?? []).map(String) };
    const entier = formes.find((n) => n.type === 'integer');
    if (entier && formes.some((n) => n.type === 'null')) return { sorte: 'nombre-ou-nul', ...nombre(entier) };
    if (entier && formes.some((n) => n.type === 'string')) return { sorte: 'nombre-ou-des' };
  } else if (noeud.enum) return { sorte: 'choix', valeurs: noeud.enum, defaut: noeud.default as string | number | undefined };
  else if (noeud.type === 'string') return { sorte: 'texte', long: (noeud.maxLength ?? 0) >= 300, max: noeud.maxLength };
  else if (noeud.type === 'integer' || noeud.type === 'number') return { sorte: 'nombre', ...nombre(noeud), defaut: noeud.default as number | undefined };
  else if (noeud.type === 'boolean') return { sorte: 'case', defaut: noeud.default === true };
  else if (noeud.type === 'array' && noeud.items) return { sorte: 'liste', de: noeud.items, min: noeud.minItems ?? 0, max: noeud.maxItems };
  else if (noeud.type === 'object' && noeud.properties) {
    return { sorte: 'objet', champs: Object.entries(noeud.properties).map(([nom, n]) => ({ nom, noeud: n, requis: noeud.required?.includes(nom) ?? false })) };
  }
  throw new Error(`no form for this shape: ${JSON.stringify(noeud).slice(0, 200)}`);
}

export const NOEUD_PROFIL = schemaJsonProfil as Noeud;
export const NOEUD_COMBAT = z.toJSONSchema(schemaFicheCombat) as Noeud;
/** The four lists of a profile that merge by key with those of its base, and the node of one line of each. */
export const LISTES_PROFIL = ['actions', 'ressources', 'declencheurs', 'traits'] as const;
export type ListeProfil = (typeof LISTES_PROFIL)[number];
export const noeudDeLigne = (champ: ListeProfil | 'butin'): Noeud => NOEUD_PROFIL.properties![champ]!.items!;
const SAISIE = NOEUD_COMBAT.properties!.coque!.oneOf!.find((n) => n.properties!.source!.const === 'saisie')!;
/** The node of a field of a hull typed in by hand. A weapon to dodge is an installation's, never a ship's: a ship does not offer it. */
export function noeudDeCoque(champ: string): Noeud {
  const noeud = SAISIE.properties![champ]!;
  if (champ !== 'armes') return noeud;
  const { esquive: _esquive, ...properties } = noeud.items!.properties!;
  return { ...noeud, items: { ...noeud.items!, properties } };
}

/** The value a new field starts from: what cannot be left out, and nothing a reader has not said. */
export function valeurInitiale(noeud: Noeud): unknown {
  const n = natureDe(noeud);
  switch (n.sorte) {
    case 'constante': return n.valeur;
    case 'choix': return n.valeurs[0];
    case 'liste': return Array.from({ length: n.min }, () => valeurInitiale(n.de));
    case 'objet': return Object.fromEntries(n.champs.filter((c) => c.requis).flatMap((c) => { const v = valeurInitiale(c.noeud); return v === undefined ? [] : [[c.nom, v]]; }));
    case 'variantes': return valeurInitiale(n.variantes[0]!.noeud);
    default: return undefined;
  }
}

/** The object with one field set, or taken out when the value is `undefined`: an optional field left empty is absent, never empty. */
export function avecChamp<T extends object>(objet: T, nom: string, valeur: unknown): T {
  if (valeur !== undefined) return { ...objet, [nom]: valeur };
  const { [nom]: _ote, ...reste } = objet as Donnees;
  return reste as T;
}

/** The same value under another `t`: what both shapes carry stays, what the new one does not know goes. */
export function changerDeForme(variantes: Extract<Nature, { sorte: 'variantes' }>, valeur: Donnees, t: string): Donnees {
  const noeud = variantes.variantes.find((v) => v.t === t)!.noeud;
  const champs = noeud.properties!;
  const gardes = Object.fromEntries(Object.entries(valeur).filter(([k]) => k !== 't' && Object.hasOwn(champs, k)));
  return { ...(valeurInitiale(noeud) as Donnees), ...gardes, t };
}

// ───────────────────────────────────────────────────────────── what is wrong

/** The faults of a value, by path (`actions.0.degats`), in French. The server judges again. */
export function fautesDe(schema: z.ZodType, donnees: unknown): Map<string, string> {
  const fautes = new Map<string, string>();
  const lu = schema.safeParse(donnees);
  if (!lu.success) for (const i of lu.error.issues) for (const [chemin, texte] of direIssue(i)) if (!fautes.has(chemin)) fautes.set(chemin, texte);
  return fautes;
}
function direIssue(i: z.core.$ZodIssue): [string, string][] {
  const chemin = i.path.map(String).join('.');
  switch (i.code) {
    case 'invalid_type': return [[chemin, 'à remplir']];
    case 'too_small': return [[chemin, i.origin === 'array' ? `${i.minimum} ${Number(i.minimum) > 1 ? 'lignes' : 'ligne'} au moins` : i.origin === 'string' ? 'à remplir' : i.inclusive === false ? `plus de ${i.minimum}` : `${i.minimum} au moins`]];
    case 'too_big': return [[chemin, i.origin === 'array' ? `${i.maximum} lignes au plus` : i.origin === 'string' ? `${i.maximum} caractères au plus` : `${i.maximum} au plus`]];
    case 'invalid_format': return [[chemin, 'des dés attendus, comme 2d6 ou 1d8+2']];
    case 'unrecognized_keys': return i.keys.map((k) => [chemin === '' ? k : `${chemin}.${k}`, 'champ inconnu']);
    case 'invalid_union': {
      const nom = String(i.path.at(-1));
      if (nom === 'degats' || nom === 'formule') return [[chemin, 'des dés attendus, comme 2d6 ou 1d8+2']];
      if (nom === 'nombre') return [[chemin, 'un nombre de 1 à 30, ou des dés']];
      // The shape is the one `t` names: only its own faults speak.
      const dites = (i.errors ?? []).filter((e) => !e.some((x) => x.path[0] === 't')).flat().flatMap(direIssue);
      return dites.length === 0 ? [[chemin, 'à remplir']] : dites.map(([sous, texte]) => [sous === '' ? chemin : `${chemin}.${sous}`, texte]);
    }
    case 'custom': return [[chemin, i.message === 'duplicate key' ? 'deux fois la même fiche' : 'des dégâts ou un effet, au moins l’un des deux']];
    default: return [[chemin, 'valeur refusée']];
  }
}

// ───────────────────────────────────────────────────────────── the words

const LIBELLES: Readonly<Record<string, string>> = {
  espece: 'Espèce', base: 'Hérite de', portrait: 'Portrait (clé du fichier)', dv: 'Dés de vie', pv_fixe: 'PV fixes', ca: 'CA', attaque: 'Attaque', bonus_degats: 'Bonus aux dégâts',
  deplacement_m: 'Déplacement (m)', moral: 'Moral', competence: 'Compétence', sauvegarde: 'Sauvegarde', sauvegardes: 'Sauvegardes différentes selon le type', physique: 'Physique', evasion: 'Évasion', mentale: 'Mentale',
  escouade: 'Se joue en escouade', defaut: 'Nombre habituel', max: 'Maximum', ressources: 'Ressources', actions: 'Actions', declencheurs: 'Déclencheurs', traits: 'Traits', tactique: 'Tactique', butin: 'Butin',
  note: 'Note', cle: 'Clé', nom: 'Nom', texte: 'Texte', t: 'Genre', moment: 'Moment', actif: 'Disponible dès le début', arme: 'Arme', degats: 'Dégâts', avec_bonus: 'Ajoute le bonus aux dégâts',
  toucher: 'Toucher propre à cette action', fois: 'Fois par round', portee_m: 'Portée (m)', zone: 'Zone', forme: 'Forme', taille_m: 'Taille (m)', type: 'Type', reussie: 'Si elle réussit',
  serie: 'Actions faites à la suite', cible: 'Cible', par: 'Un jet par', couts: 'Coûts', ressource: 'Ressource', montant: 'Montant', engagement: 'Revient', limite: 'Limite', usages: 'Usages',
  recharge: 'Recharge', faces: 'Dé', seuil: 'À partir de', effets: 'Effets', formule: 'Dés', qui: 'Qui', dit: 'Ce qui se passe', duree: 'Durée', rounds: 'Rounds', fin: 'Jusqu’à',
  modificateurs: 'Modificateurs', sur: 'Sur', valeur: 'Valeur', profil: 'Profil', nombre: 'Combien', delta: 'Ajouter (négatif : retirer)', genre: 'Genre', depart: 'Niveau au début',
  absorbe: 'Prend les dégâts avant les PV', quand: 'Quand', fraction: 'Fraction (0,5 : la moitié)', n: 'Round', une_fois: 'Une seule fois', active: 'Rend disponibles', retire: 'Rend indisponibles',
  change: 'Change ses chiffres', objet: 'Objet du catalogue', qte: 'Quantité', credits: 'Crédits',
  classe: 'Classe', pv: 'PV', armure: 'Armure', vitesse: 'Vitesse', armes: 'Armes', systemes: 'Systèmes', perforant: 'Perforant',
  pc: 'Points de commandement', initiative: 'Initiative', bonus: 'Bonus pour toucher', niveau: 'Qualité',
};
/** A word that reads otherwise under its parent. */
const LIBELLES_SOUS: Readonly<Record<string, string>> = {
  'limite.par': 'Par', 'ressources.max': 'Maximum', 'escouade.max': 'Maximum', 'recharge.faces': 'Dé lancé au début du tour', 'traits.texte': 'Ce qu’il fait', 'effets.texte': 'Texte', 'armes.degats': 'Dégâts (comme 2d6)',
  'declencheurs.tactique': 'Ce qu’il fait désormais',
};
/** The French name of a field, said under its parent when that changes it. */
export const libelleDe = (nom: string, parent = ''): string => LIBELLES_SOUS[`${parent}.${nom}`] ?? LIBELLES[nom] ?? nom;
export const aUnLibelle = (nom: string): boolean => Object.hasOwn(LIBELLES, nom);

const VALEURS: Readonly<Record<string, string>> = {
  'espece.humain': 'Humain', 'espece.creature': 'Créature', 'espece.robot': 'Robot', 'espece.autre': 'Autre',
  't.arme': 'Arme du catalogue', 't.naturelle': 'Attaque naturelle', 't.zone': 'Zone', 't.serie': 'Série d’actions', 't.pouvoir': 'Pouvoir',
  't.degats': 'Dégâts', 't.soin': 'Soin', 't.etat': 'État', 't.invocation': 'Renforts', 't.ressource': 'Ressource', 't.texte': 'Texte',
  't.pv_sous': 'Ses PV tombent sous', 't.effectif_sous': 'L’escouade tombe sous', 't.debut_combat': 'Au début du combat', 't.debut_de_tour': 'Au début de son tour', 't.touche': 'Quand il est touché',
  't.allie_a_terre': 'Quand un allié tombe', 't.premiere_perte': 'À la première perte', 't.round': 'À un round donné',
  'moment.action': 'Action', 'moment.reaction': 'Réaction', 'moment.gratuit': 'Gratuit', 'moment.passif': 'Passif',
  'par.membre': 'membre debout', 'par.escouade': 'escouade entière', 'par.round': 'round', 'par.combat': 'combat', 'par.scene': 'scène', 'par.jour': 'jour',
  'par.membre_debout': 'par membre debout', 'par.point_depense': 'par point dépensé', 'par.cible': 'par cible',
  'engagement.maintenu': 'quand l’effet cesse', 'engagement.scene': 'à la fin de la scène', 'engagement.jour': 'le lendemain',
  'type.physique': 'Physique', 'type.evasion': 'Évasion', 'type.mentale': 'Mentale', 'reussie.rien': 'rien', 'reussie.moitie': 'la moitié', 'reussie.effet_reduit': 'effet réduit',
  'forme.rayon': 'Rayon', 'forme.cone': 'Cône', 'forme.ligne': 'Ligne', 'forme.contact': 'Contact',
  'cible.soi': 'Soi-même', 'cible.une': 'Une cible', 'cible.plusieurs': 'Plusieurs cibles', 'cible.zone': 'Une zone', 'cible.allies': 'Ses alliés', 'qui.soi': 'Soi-même', 'qui.cible': 'La cible',
  'fin.debut_tour_cible': 'début du tour de la cible', 'fin.fin_tour_cible': 'fin du tour de la cible', 'fin.fin_tour_source': 'fin de son propre tour', 'fin.combat': 'fin du combat', 'fin.scene': 'fin de la scène',
  'sur.ca': 'CA', 'sur.toucher': 'Toucher', 'sur.degats': 'Dégâts', 'sur.deplacement': 'Déplacement', 'sur.sauvegarde': 'Sauvegarde', 'sur.action': 'Action',
  'genre.effort': 'Effort', 'genre.usages': 'Usages', 'genre.reserve': 'Réserve',
  'recharge.jamais': 'Jamais', 'recharge.round': 'Chaque round', 'recharge.combat': 'Chaque combat', 'recharge.scene': 'Chaque scène', 'recharge.jour': 'Chaque jour',
  'classe.chasseur': 'Chasseur', 'classe.fregate': 'Frégate', 'classe.croiseur': 'Croiseur', 'classe.capital': 'Vaisseau capital',
};
/** The French name of a value among several; a number says itself (`d8` for a die). */
export const libelleValeur = (champ: string, valeur: string | number): string => (champ === 'faces' ? `d${valeur}` : VALEURS[`${champ}.${valeur}`] ?? String(valeur));
export const aUneValeurDite = (champ: string, valeur: string | number): boolean => champ === 'faces' || Object.hasOwn(VALEURS, `${champ}.${valeur}`);

const AJOUTS: Readonly<Record<string, string>> = {
  actions: 'une action', ressources: 'une ressource', declencheurs: 'un déclencheur', traits: 'un trait', butin: 'une ligne de butin', effets: 'un effet', couts: 'un coût', serie: 'une action',
  modificateurs: 'un modificateur', active: 'une action', retire: 'une action', armes: 'une arme', systemes: 'un système',
};
/** « Ajouter … » : what one line of a list is. The traits of a weapon are words. */
export const libelleAjout = (nom: string, parent = ''): string => (parent === 'armes' && nom === 'traits' ? 'un trait' : AJOUTS[nom] ?? 'une ligne');

/** The path of a fault, in the words of the form: « Actions, « Fusil », Dégâts ». */
export function direChemin(chemin: string, donnees: unknown): string {
  const mots: string[] = [];
  let ici: unknown = donnees;
  let parent = '';
  for (const pas of chemin.split('.')) {
    if (/^\d+$/.test(pas)) {
      ici = Array.isArray(ici) ? ici[Number(pas)] : undefined;
      const nom = (ici as { nom?: unknown } | undefined)?.nom;
      mots.push(typeof nom === 'string' && nom !== '' ? `« ${nom} »` : `ligne ${Number(pas) + 1}`);
      continue;
    }
    ici = ici !== null && typeof ici === 'object' ? (ici as Donnees)[pas] : undefined;
    mots.push(libelleDe(pas, parent));
    parent = pas;
  }
  return mots.join(', ');
}

// ───────────────────────────────────────────────────────────── what a field may name

/** What a field names, chosen in a list and never typed: another profile, a weapon, an object, or something of the profile itself. */
export type NatureCitee = 'profil' | 'arme' | 'objet' | 'ressource' | 'action';
const CITE: Readonly<Record<string, NatureCitee>> = {
  base: 'profil', profil: 'profil', arme: 'arme', objet: 'objet', ressource: 'ressource', serie: 'action', active: 'action', retire: 'action',
};
export const natureCitee = (champ: string): NatureCitee | undefined => CITE[champ];
export interface Citable { cle: string; nom: string }
