// The form of an element, read from its schema (session model § 7.3): which kind of field each piece of data takes, the value
// a new one starts from, what is wrong in it, and the French words of it all. The schemas of the core are the ones the
// server checks (`src/outils/table/seance/elements.ts`): nothing of their shape is written again here, only named. A genre a
// tool brings has no schema on the page: its form is deduced from the data it already holds, and the server judges it.
import { z } from 'zod';

import { EFFETS_SOCLE, genresElementSocle } from '../../../../../../src/outils/table/seance/elements';
import type { ElementPaquet } from '../../../../../../src/outils/table/seance/paquet';
import type { PreparationJouee } from '../donnees/port';
import { OUTILS_SEANCE, type GenreElementPage } from '../modules';

/** The part of a JSON Schema a form reads. */
export interface Noeud {
  type?: string;
  const?: unknown;
  enum?: string[];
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

export type Nature =
  | { sorte: 'texte'; long: boolean; max?: number }
  | { sorte: 'nombre'; min?: number; max?: number }
  | { sorte: 'case' }
  | { sorte: 'choix'; valeurs: string[] }
  | { sorte: 'constante'; valeur: unknown }
  | { sorte: 'objet'; champs: { nom: string; noeud: Noeud; requis: boolean }[] }
  | { sorte: 'liste'; de: Noeud; max?: number }
  | { sorte: 'variantes'; variantes: { cle: string; noeud: Noeud }[]; selon: string | null }
  | { sorte: 'nul'; de: Noeud }
  | { sorte: 'brut' };

const estObjet = (v: unknown): v is Donnees => typeof v === 'object' && v !== null && !Array.isArray(v);
/** A bound that only says « a safe integer » is not a bound for a reader. */
const borne = (n: number | undefined): number | undefined => (n === undefined || Math.abs(n) >= Number.MAX_SAFE_INTEGER ? undefined : n);

/** What a field is. A shape a form does not draw (free data) is `brut`: edited as JSON. */
export function natureDe(noeud: Noeud): Nature {
  if (noeud.const !== undefined) return { sorte: 'constante', valeur: noeud.const };
  const unions = noeud.oneOf ?? noeud.anyOf;
  if (unions) {
    const pleins = unions.filter((n) => n.type !== 'null');
    if (pleins.length < unions.length) return { sorte: 'nul', de: pleins.length === 1 ? pleins[0]! : { oneOf: pleins } };
    if (pleins.length === 1) return natureDe(pleins[0]!);
    if (!pleins.every((n) => n.properties)) return { sorte: 'brut' };
    const selon = Object.keys(pleins[0]!.properties!).find((k) => pleins.every((n) => n.properties![k]?.const !== undefined)) ?? null;
    return { sorte: 'variantes', selon, variantes: pleins.map((n) => ({ cle: selon ? String(n.properties![selon]!.const) : Object.keys(n.properties!).join('+'), noeud: n })) };
  }
  if (noeud.enum) return { sorte: 'choix', valeurs: noeud.enum };
  switch (noeud.type) {
    case 'string': return { sorte: 'texte', long: (noeud.maxLength ?? 0) >= 500, max: noeud.maxLength };
    case 'integer': case 'number': return { sorte: 'nombre', min: borne(noeud.minimum), max: borne(noeud.maximum) };
    case 'boolean': return { sorte: 'case' };
    case 'array': return noeud.items && Object.keys(noeud.items).length > 0 ? { sorte: 'liste', de: noeud.items, max: noeud.maxItems } : { sorte: 'brut' };
    case 'object': return noeud.properties
      ? { sorte: 'objet', champs: Object.entries(noeud.properties).map(([nom, n]) => ({ nom, noeud: n, requis: noeud.required?.includes(nom) ?? false })) }
      : { sorte: 'brut' };
    default: return { sorte: 'brut' };
  }
}

/** The variant a value is of; `-1` when it is none (an effect a tool brings). */
export function varianteDe(n: Extract<Nature, { sorte: 'variantes' }>, valeur: unknown): number {
  if (!estObjet(valeur)) return -1;
  if (n.selon !== null) return n.variantes.findIndex((v) => v.cle === String(valeur[n.selon!]));
  return n.variantes.findIndex((v) => (v.noeud.required ?? []).every((k) => k in valeur));
}

/** The value a new field starts from: what the schema requires, empty. */
export function valeurInitiale(noeud: Noeud): unknown {
  const n = natureDe(noeud);
  switch (n.sorte) {
    case 'constante': return n.valeur;
    case 'texte': return '';
    case 'nombre': return n.min !== undefined && n.min > 0 ? n.min : 0;
    case 'case': return false;
    case 'choix': return n.valeurs[0];
    case 'liste': return Array.from({ length: noeud.minItems ?? 0 }, () => valeurInitiale(n.de));
    case 'objet': return Object.fromEntries(n.champs.filter((c) => c.requis).map((c) => [c.nom, valeurInitiale(c.noeud)]));
    case 'variantes': return valeurInitiale(n.variantes[0]!.noeud);
    case 'nul': return null;
    case 'brut': return {};
  }
}

/** The object with one field set, or taken out when the value is `undefined`: an optional field left empty is absent, never empty. */
export function avecChamp(objet: Donnees, nom: string, valeur: unknown): Donnees {
  if (valeur !== undefined) return { ...objet, [nom]: valeur };
  const { [nom]: _ote, ...reste } = objet;
  return reste;
}

// ───────────────────────────────────────────────────────────── the genres

const SOCLE = new Map(genresElementSocle.map((g) => [g.genre as string, g]));
const NOEUDS = new Map<string, Noeud>();

/** The genres of the core, in the order of the model. */
export const GENRES_PROPOSES: readonly { genre: string; libelle: string }[] = genresElementSocle.map((g) => ({ genre: g.genre, libelle: g.libelle }));
/** The genres the tools of the page bring, each with its form. Read when asked: a tool registers its own (`../modules`). */
export const genresApportes = (): GenreElementPage[] => OUTILS_SEANCE.flatMap((o) => o.genresElement ?? []);
export const estDuSocle = (genre: string): boolean => SOCLE.has(genre);
/** The name of a genre: the core's, the tool's, or the last word of the key of a genre nobody on the page knows. */
export function libelleGenre(genre: string): string {
  const mot = genre.split('/').at(-1)!.replaceAll('-', ' ');
  return SOCLE.get(genre)?.libelle ?? genresApportes().find((g) => g.genre === genre)?.libelle ?? mot.charAt(0).toUpperCase() + mot.slice(1);
}
/** The shape a new element of this genre is written in. */
export const formeDe = (genre: string): number => SOCLE.get(genre)?.forme ?? genresApportes().find((g) => g.genre === genre)?.forme ?? 1;

/** The schema of the form: the core's own, or the one deduced from the data. */
export function noeudDuGenre(genre: string, donnees: Donnees): Noeud {
  const g = SOCLE.get(genre);
  if (!g) return noeudDeduit(donnees);
  if (!NOEUDS.has(genre)) NOEUDS.set(genre, z.toJSONSchema(g.schema) as Noeud);
  return NOEUDS.get(genre)!;
}

/** A schema that describes this very value: every field present is one, a list takes the fields of all its lines. */
export function noeudDeduit(valeur: unknown): Noeud {
  if (typeof valeur === 'string') return { type: 'string', maxLength: valeur.length > 80 ? 8000 : 200 };
  if (typeof valeur === 'number') return { type: 'number' };
  if (typeof valeur === 'boolean') return { type: 'boolean' };
  if (Array.isArray(valeur)) return { type: 'array', items: valeur.length === 0 ? {} : valeur.map(noeudDeduit).reduce(fondre) };
  if (!estObjet(valeur)) return {};
  return { type: 'object', properties: Object.fromEntries(Object.entries(valeur).map(([k, v]) => [k, noeudDeduit(v)])), required: Object.keys(valeur) };
}
function fondre(a: Noeud, b: Noeud): Noeud {
  if (a.type !== b.type) return {};
  if (a.type === 'string') return { ...a, maxLength: Math.max(a.maxLength ?? 0, b.maxLength ?? 0) };
  if (a.type === 'array') return Object.keys(a.items ?? {}).length === 0 ? b : Object.keys(b.items ?? {}).length === 0 ? a : { ...a, items: fondre(a.items!, b.items!) };
  if (!a.properties || !b.properties) return a;
  const noms = [...new Set([...Object.keys(a.properties), ...Object.keys(b.properties)])];
  return {
    type: 'object', required: (a.required ?? []).filter((k) => b.required?.includes(k)),
    properties: Object.fromEntries(noms.map((k) => [k, a.properties![k] && b.properties![k] ? fondre(a.properties![k], b.properties![k]) : (a.properties![k] ?? b.properties![k])!])),
  };
}

/** What names an element for a reader: its title, its name, its label, what it cites (by its name when `p` knows it), else its key. */
export function nomDElement(e: Pick<ElementPaquet, 'cle' | 'donnees'>, p?: Pick<PreparationJouee, 'scenes' | 'fiches'>): string {
  const texte = (champ: string): string | undefined => { const v = e.donnees[champ]; return typeof v === 'string' && v !== '' ? v : undefined; };
  for (const champ of ['nom', 'titre', 'libelle', 'fonction']) { const v = texte(champ); if (v !== undefined) return v; }
  const [son, fiche] = [texte('son'), texte('fiche')];
  if (son !== undefined) return p?.scenes.flatMap((s) => s.sons).find((x) => x.cle === son)?.nom ?? son;
  if (fiche !== undefined) return (p?.fiches && Object.hasOwn(p.fiches, fiche) ? p.fiches[fiche]!.nom : undefined) ?? fiche;
  return e.cle;
}

// ───────────────────────────────────────────────────────────── what is wrong

/** What is wrong in the data of an element of the core, by path (`approches.0.libelle`). Empty: it can be sent. A genre of a tool is judged by the server alone. */
export function fautesDe(genre: string, donnees: Donnees): Map<string, string> {
  const fautes = new Map<string, string>();
  const g = SOCLE.get(genre);
  if (!g) return fautes;
  const lu = g.schema.safeParse(donnees);
  if (lu.success) return fautes;
  for (const i of lu.error.issues) {
    // An effect a tool brings: the page does not know its schema, the server does.
    if (genre === 'action' && i.path[0] === 'effets' && typeof i.path[1] === 'number') {
      const effet = (donnees.effets as { effet?: unknown }[] | undefined)?.[i.path[1]]?.effet;
      if (typeof effet === 'string' && !(EFFETS_SOCLE as readonly string[]).includes(effet)) continue;
    }
    const chemin = i.path.map(String).join('.');
    if (!fautes.has(chemin)) fautes.set(chemin, direFaute(i));
  }
  return fautes;
}
function direFaute(i: z.core.$ZodIssue): string {
  switch (i.code) {
    case 'invalid_type': return 'à remplir';
    case 'too_small': return i.origin === 'array' ? 'au moins une ligne' : i.origin === 'string' ? 'à remplir' : `${i.minimum} au moins`;
    case 'too_big': return i.origin === 'array' ? `${i.maximum} lignes au plus` : i.origin === 'string' ? `${i.maximum} caractères au plus` : `${i.maximum} au plus`;
    case 'invalid_format': return 'cette clé n’a pas la bonne forme';
    case 'unrecognized_keys': return `champ inconnu : ${i.keys.join(', ')}`;
    case 'custom': return 'donnez ce qui s’ajoute ou la valeur à poser, l’un des deux seulement';
    default: return 'valeur refusée';
  }
}

// ───────────────────────────────────────────────────────────── the words

const LIBELLES: Readonly<Record<string, string>> = {
  titre: 'Titre', presentation: 'Présentation', lire: 'À lire', image: 'Image', sons: 'Sons', affichages: 'À montrer', fiche: 'Fiche (clé)', moment: 'Moment',
  fonction: 'Rôle dans la scène', approches: 'Façons de faire', cle: 'Clé', libelle: 'Libellé', precision: 'Précision', jet: 'Jet', seuil: 'Seuil',
  sys: 'Réglages du système', variantes: 'Seuils selon les trouvailles', si: 'Condition', trouvailles: 'Nombre de trouvailles en main', parmi: 'Parmi',
  ouverte_par: 'Sans jet avec', a_jalon: 'Seulement aux jalons', reussi: 'Si c’est réussi', trouvaille: 'Trouvaille gagnée', rate: 'Si c’est raté',
  effets: 'Effets', sur: 'Compteur', delta: 'Ajouter (négatif : retirer)', note: 'Note pour le MJ', alerte: 'Donner l’alerte', savoir: 'Ce qu’on peut savoir', texte: 'Texte',
  revele: 'Ce qu’il révèle', quoi: 'Quoi', comment: 'Comment', jouer: 'Comment le jouer', mene: 'Où il mène', vers: 'Vers (scène ou élément)', interpreter: 'Interprétation',
  voix: 'Voix', maniere: 'Manière', phrases: 'Phrases', pousse: 'Ce qui le pousse', tait: 'Ce qu’il tait', demandes: 'Si on lui demande', question: 'Question', reponse: 'Réponse',
  suspect: 'S’il se méfie', ensuite: 'Ensuite', remplir: 'Compteur à remplir', max: 'Maximum', jauge: 'Compteur en jauge', scenes: 'Scènes où il sert', suivi: 'Suivi', nom: 'Nom',
  faire: 'Ce que fait le MJ', par_participant: 'Pour chaque participant', nom_cache: 'Nom avant de savoir', sert: 'À quoi elle sert', etendue: 'Remis à zéro', pour: 'Compté',
  aux_joueurs: 'Montré aux joueurs', seuils: 'Seuils', a: 'À partir de', faces: 'Faces du dé', dit: 'Ce que dit le dé', sauf: 'Exceptions', participant: 'Participant', mot: 'Mot affiché',
  vers_scene: 'Vers la scène', fichier: 'Fichier (clé)', surprise: 'Surprise : ne rien montrer avant', attente: 'Image de l’écran d’attente', son: 'Son', favori: 'Sous la main', effet: 'Effet', vue: 'À l’écran',
  genre: 'Montrer', sous_titre: 'Sous-titre', carte: 'Carte', episode: 'Épisode', artefact: 'Affichage animé', reglages: 'Réglages', calque: 'Nom du calque', pose: 'Calque',
  teinte: 'Teinte', clignote: 'Clignote', lecture: 'Lecture', actif: 'Geste', gain_db: 'Niveau (dB)', lectures: 'Ce qui se coupe', etat: 'État', branches: 'Branchements',
  donnee: 'Donnée', compteur: 'Compteur', valeur: 'Mettre à', jalon: 'Jalon', mise_en_place: 'Mise en place de la scène, posée à son ouverture',
};
/** A word that reads otherwise under its parent. */
const LIBELLES_SOUS: Readonly<Record<string, string>> = {
  'jet.cle': 'Jet', 'suivi.alerte': 'Mot de l’alerte', 'jalon.titre': 'Titre à l’écran',
};
/** The French name of a field, said under its parent when that changes it. A field of a tool, without one, is named by its own word. */
export const libelleDe = (nom: string, parent = ''): string => LIBELLES_SOUS[`${parent}.${nom}`] ?? LIBELLES[nom] ?? nom.charAt(0).toUpperCase() + nom.slice(1).replaceAll('_', ' ');
export const aUnLibelle = (nom: string): boolean => Object.hasOwn(LIBELLES, nom);

const VALEURS: Readonly<Record<string, string>> = {
  'presentation.texte': 'Du texte', 'presentation.obstacles': 'Des obstacles', 'presentation.hotes': 'Des rencontres', 'presentation.issues': 'Des issues',
  'presentation.jauge': 'Jauge', 'presentation.compteur': 'Compteur', 'presentation.case': 'Cases à cocher',
  'etendue.seance': 'Jamais, il dure la séance', 'etendue.scene': 'À chaque scène', 'etendue.jalon': 'À chaque jalon', 'etendue.jour': 'Chaque jour',
  'pour.tous': 'Pour toute la table', 'pour.participant': 'Pour chaque participant', 'teinte.rouge': 'Rouge',
  'lecture.fond': 'Fond', 'lecture.musique': 'Musique', 'lecture.bruitage': 'Bruitage', 'lectures.musique': 'La musique', 'lectures.fond': 'Les fonds',
  'effet.montrer': 'Montrer à l’écran', 'effet.calque': 'Poser ou retirer un calque', 'effet.son': 'Son', 'effet.sons_couper': 'Couper les sons', 'effet.artefact': 'Changer un affichage animé',
  'effet.compteur': 'Compteur', 'effet.jalon': 'Passer à un jalon',
  'genre.rien': 'Rien (écran d’attente)', 'genre.image': 'Une image', 'genre.portrait': 'Un portrait', 'genre.titre': 'Un titre', 'genre.compteur': 'Un compteur', 'genre.carte': 'Une carte',
  'genre.episode': 'Un épisode', 'genre.artefact': 'Un affichage animé', 'genre.suivi': 'Un suivi', 'genre.alerte': 'Une alerte', 'genre.annonce': 'Une annonce',
  '.episode+donnee': 'Une donnée d’un épisode', '.compteur': 'Un compteur',
};
/** The French name of a value among several. */
export const libelleValeur = (champ: string | null, valeur: string): string => VALEURS[`${champ ?? ''}.${valeur}`] ?? valeur;
export const aUneValeurDite = (champ: string | null, valeur: string): boolean => Object.hasOwn(VALEURS, `${champ ?? ''}.${valeur}`);

/** A yes or no that is a choice between two gestures, not a box: absent is the first, `false` the second. */
export const GESTES: Readonly<Record<string, readonly [string, string]>> = { actif: ['Lancer', 'Arrêter'] };

const AJOUTS: Readonly<Record<string, string>> = {
  approches: 'une façon de faire', ensuite: 'une façon de faire', effets: 'un effet', sons: 'un son', affichages: 'un affichage', savoir: 'un savoir', revele: 'une révélation',
  jouer: 'un conseil', mene: 'une destination', phrases: 'une phrase', demandes: 'une question', variantes: 'un seuil', parmi: 'une trouvaille', ouverte_par: 'une trouvaille',
  a_jalon: 'un jalon', scenes: 'une scène', seuils: 'un seuil', sauf: 'une exception', lectures: 'une lecture',
};
export const libelleAjout = (nom: string): string => AJOUTS[nom] ?? 'une ligne';

// ───────────────────────────────────────────────────────────── what may be cited

export interface Citable { cle: string; nom: string }
export type NatureCitee = 'jet' | 'compteur' | 'moment' | 'suivi' | 'jalon' | 'trouvaille' | 'son' | 'fichier' | 'scene' | 'lieu' | 'participant' | 'artefact' | 'affichage' | 'episode';

const CITE: Readonly<Record<string, NatureCitee>> = {
  sur: 'compteur', jauge: 'compteur', compteur: 'compteur', moment: 'moment', suivi: 'suivi', jalon: 'jalon', a_jalon: 'jalon', trouvaille: 'trouvaille', parmi: 'trouvaille',
  ouverte_par: 'trouvaille', son: 'son', sons: 'son', image: 'fichier', fichier: 'fichier', scenes: 'scene', vers_scene: 'scene', vers: 'lieu', participant: 'participant',
  artefact: 'artefact', affichages: 'affichage', episode: 'episode',
};
export const natureCitee = (champ: string, parent = ''): NatureCitee | undefined => (champ === 'cle' && parent === 'jet' ? 'jet' : CITE[champ]);
/**
 * What the page knows whole is chosen in a list, by its name. A sound, a picture, a sheet may be named before the session knows
 * it: it is proposed, and typed all the same.
 */
const PROPOSES: ReadonlySet<NatureCitee> = new Set(['son', 'fichier']);
export const seChoisit = (nature: NatureCitee): boolean => !PROPOSES.has(nature);

/**
 * What the fields of an element may name, to be proposed and never imposed: a key can be written before what it names.
 * `voisins` are the elements of the list that carries it, by the keys that list knows.
 */
export function citables(p: PreparationJouee, voisins: readonly Pick<ElementPaquet, 'cle' | 'genre' | 'donnees'>[], jets: Citable[] = []): Record<NatureCitee, Citable[]> {
  const parGenre = (...genres: string[]): Citable[] => voisins.filter((e) => genres.includes(e.genre)).map((e) => ({ cle: e.cle, nom: nomDElement(e, p) }));
  const uniques = (liste: Citable[]): Citable[] => [...new Map(liste.map((c) => [c.cle, c])).values()];
  const scenes = p.scenes.map((s) => ({ cle: s.cle, nom: s.titre }));
  const artefacts = p.artefacts.map((a) => ({ cle: a.cle, nom: typeof a.manifeste.nom === 'string' ? a.manifeste.nom : a.cle }));
  return {
    jet: jets, compteur: parGenre('compteur'), moment: parGenre('moment'), suivi: parGenre('suivi'), jalon: parGenre('jalon'), trouvaille: parGenre('trouvaille'),
    son: uniques(p.scenes.flatMap((s) => s.sons.map((x) => ({ cle: x.cle, nom: x.nom ?? x.cle })))),
    fichier: uniques(p.scenes.flatMap((s) => s.fichiers.map((x) => ({ cle: x.cle, nom: x.nom })))),
    scene: scenes, lieu: [...scenes, ...voisins.map((e) => ({ cle: e.cle, nom: nomDElement(e, p) }))],
    participant: p.participants.map((x) => ({ cle: x.cle, nom: x.nom })),
    artefact: artefacts, affichage: [...parGenre('image', 'action'), ...artefacts],
    episode: voisins.filter((e) => !estDuSocle(e.genre)).map((e) => ({ cle: e.cle, nom: nomDElement(e) })),
  };
}
