// THE EXAMPLE SESSION, the share of the core (session model § 13; plan § 3). INVENTED from end to end: a small science-fiction
// evening, « La balise muette », that belongs to no campaign. Screens, engines and the app are built and tested against it.
//
// WHY TWO FILES. The module `table` names no notion of a game system and imports nothing of one (AD-seance-1, held by
// `../source.test.ts` down to this folder). So this file holds what the CORE owns: the header, the scenarios, the scenes
// and their setting, the elements of the twelve genres of the core, an animated display, the files, the gestures of the
// thread, and the function that composes a session out of gestures. What a game system brings (the states of the
// characters, the fights, the race, their elements) is written in `src/outils/swn/seance/exemples/seance-exemple.ts`, which
// composes THE COMPLETE EXAMPLE and exports it as `SEANCE_EXEMPLE`. The complete package is also filed here as plain JSON
// (`paquet.json`), for a reader that cannot import TypeScript.
//
// WHAT IS REAL AND WHAT IS NOT.
// - Every document passes the zod of the contracts (`../paquet.ts`, `../entree.ts`, `../types-fil.ts`, `../elements.ts`…).
// - The states are COMPUTED here from the journal, by `plierExemple`: a small private fold written for this file, which knows the
//   three kinds of delta, undo, redo and « replaces », and NOT the resets (`remettre`). It is not the fold of the core
//   (`plier.ts`); when the two disagree, the core is right and this file is wrong.
// - The entries are what a module COULD have decided for each gesture. They are not the oracle of any `decider`.
// - Prints are invented: the print of the package and the prints of the files are not hashes of anything.
// - Names that look drawn (`pid`, `ref`, aliases, tokens) come from `nomTireExemple`; in play they come from the counted chance.
import type { CommandeEnvoyee } from '../contrat.js';
import type { Ecart } from '../ecarts.js';
import type { Annulable, Dit, Durable, Entree, Jet, Mesure, Ordre, PartLue, PartPublique, VueParticipant } from '../entree.js';
import { PLUME_SERVEUR } from '../entree.js';
import type { FichierArtefact, Manifeste } from '../manifeste.js';
import type { Bail, ElementPaquet, EnteteSeance, EtatPaquet, Manque, Paquet, Remontee, RemonteeReponse, ScenarioSeance, VersionModule } from '../paquet.js';
import { VERSION_FORMAT } from '../paquet.js';
import type { LigneJournal } from '../portes.js';
import type { EtatFil, LectureSon, ParticipantFil, VueTable } from '../types-fil.js';

// ───────────────────────────────────────────────────────────── names that look drawn

/** A name that LOOKS drawn (8 characters), the same for the same number. Never used in play: the counted chance draws the real ones. */
export function nomTireExemple(n: number): string {
  return (((n + 1) * 3360651291) % 2821109907456).toString(36).padStart(8, '0');
}

/** An invented print of 64 hexadecimal characters: the number, repeated. It is the hash of nothing. */
export const sha256Exemple = (n: number): string => n.toString(16).padStart(4, '0').repeat(16);

/** An hour of the evening of the example, `s` seconds after it began (under four hours). */
export function heureExemple(s: number): string {
  const deux = (n: number): string => String(n).padStart(2, '0');
  return `2027-03-06T${deux(20 + Math.floor(s / 3600))}:${deux(Math.floor(s / 60) % 60)}:${deux(s % 60)}.000Z`;
}

// ───────────────────────────────────────────────────────────── the session and who plays

/** The id of the universe of the example. */
export const UNIVERS_EXEMPLE = 7;
/** The key of the session of the example. */
export const CLE_SEANCE_EXEMPLE = 'balise-muette-1';
/** The account that leads the example (a GM). */
export const COMPTE_MJ_EXEMPLE = 3;
/** The pen of the lease under which the device plays the end of the example. */
export const PLUME_BAIL_EXEMPLE = 'b3';
/** The name of the device that takes the example away. */
export const APPAREIL_EXEMPLE = 'Tablette de la table';
/** The invented print of the package of the example. NOT computed: the function that prints a package belongs to the core. */
export const EMPREINTE_PAQUET_EXEMPLE = '5eac0de5eac0de5eac0de5eac0de5eac';
/** The salt of the session, drawn at the opening (`/sel` of the thread). */
export const SEL_EXEMPLE = nomTireExemple(1);

/** The header of the session. */
export const ENTETE_EXEMPLE: EnteteSeance = {
  cle: CLE_SEANCE_EXEMPLE, titre: 'La balise muette', serie: 'Les confins', statut: 'ouverte', ouverture: 'participants', version: 4,
};

/** The two scenarios the session plays: the main one, and a side one whose elements carry the prefix `dette`. */
export const SCENARIOS_EXEMPLE: ScenarioSeance[] = [
  { position: 0, fiche: 'la-balise-muette', prefixe: '' },
  { position: 1, fiche: 'une-dette-a-solder', prefixe: 'dette' },
];

/** The keys of the three scenes. */
export const SCENES = { quai: 'quai', relais: 'relais', sillage: 'sillage' } as const;

/**
 * Who is in the session when it opens, as the thread files them: four characters and their ship. The kind of each is a
 * word a tool declared; the core reads it as a text. Their states are the game system's and are not in this file.
 */
export const PARTICIPANTS_EXEMPLE: Record<string, ParticipantFil> = {
  'pj.ilse-varn': { nom: 'Ilse Varn', genre: 'swn/pj', pid: nomTireExemple(11), portee: 'seance', episode: null, source: { outil: 'swn/personnages', cle: 'ilse-varn', id: 41 }, retire: false, sorti: null },
  'pj.dorian-hale': { nom: 'Dorian Hale', genre: 'swn/pj', pid: nomTireExemple(12), portee: 'seance', episode: null, source: { outil: 'swn/personnages', cle: 'dorian-hale', id: 42 }, retire: false, sorti: null },
  'pj.mina-ostrow': { nom: 'Mina Ostrow', genre: 'swn/pj', pid: nomTireExemple(13), portee: 'seance', episode: null, source: { outil: 'swn/personnages', cle: 'mina-ostrow', id: 43 }, retire: false, sorti: null },
  'pj.teo-brandt': { nom: 'Teo Brandt', genre: 'swn/pj', pid: nomTireExemple(14), portee: 'seance', episode: null, source: { outil: 'swn/personnages', cle: 'teo-brandt', id: 44 }, retire: false, sorti: null },
  'vaisseau.le-colibri': { nom: 'Le Colibri', genre: 'swn/vaisseau', pid: nomTireExemple(15), portee: 'seance', episode: null, source: { outil: 'swn/vaisseaux', cle: 'le-colibri', id: 12 }, retire: false, sorti: null },
};

/** The public id of a participant of the opening. */
export const pidExemple = (cle: string): string => {
  const p = PARTICIPANTS_EXEMPLE[cle];
  if (!p) throw new Error(`example: no participant « ${cle} »`);
  return p.pid;
};

// ───────────────────────────────────────────────────────────── the files of the library

/** A file of the media library as the example needs it: its name, its invented print, its media token, its type and size. */
export interface FichierExemple {
  nom: string;
  sha256: string;
  /** The token a view names it by (the short print of the salt and of the key, invented here). */
  jeton: string;
  type: string;
  extension: string;
  taille: number;
}

/** Makes a file of the example from a number: the print and the token follow from it. */
export const fichierExemple = (n: number, nom: string, type: string, extension: string, taille: number): FichierExemple =>
  ({ nom, sha256: sha256Exemple(n), jeton: `j${nomTireExemple(500 + n)}`, type, extension, taille });

/** The files the core share cites, by the key of the file in the media library: images, sounds, and the archive of the display. */
export const FICHIERS_SOCLE_EXEMPLE: Record<string, FichierExemple> = {
  'plan-du-quai': fichierExemple(1, 'Plan du quai 9', 'image/webp', 'webp', 184320),
  'salle-des-machines': fichierExemple(2, 'La salle des machines', 'image/webp', 'webp', 231424),
  'relais-kestrel': fichierExemple(3, 'Le relais Kestrel', 'image/webp', 'webp', 302080),
  'champ-d-epaves': fichierExemple(4, 'Le champ d’épaves', 'image/webp', 'webp', 356352),
  'portrait-osric-tallow': fichierExemple(5, 'Osric Tallow', 'image/webp', 'webp', 48128),
  'ronde-au-loin': fichierExemple(6, 'La ronde, au loin', 'image/webp', 'webp', 20480),
  'theme-des-confins': fichierExemple(7, 'Thème des confins', 'audio/ogg', 'ogg', 2457600),
  'ambiance-du-quai': fichierExemple(8, 'Ambiance du quai', 'audio/ogg', 'ogg', 1843200),
  'machines-du-relais': fichierExemple(9, 'Machines du relais', 'audio/ogg', 'ogg', 1638400),
  tension: fichierExemple(10, 'Tension', 'audio/ogg', 'ogg', 2252800),
  alarme: fichierExemple(11, 'Alarme', 'audio/ogg', 'ogg', 122880),
  moteurs: fichierExemple(12, 'Moteurs', 'audio/ogg', 'ogg', 1433600),
  'tableau-de-course': fichierExemple(13, 'Tableau de course (archive)', 'application/zip', 'zip', 61440),
};

// ───────────────────────────────────────────────────────────── the scenes

/** A sound of a scene as the example writes it: the key of its file, how it plays, its gain. */
const son = (cle: string, lecture: LectureSon, boucle: boolean, gain_db: number) => ({ cle, lecture, boucle, gain_db });

/**
 * The three scenes, each a section of the main scenario. `html` is the text AS RENDERED for the GM; the exact markup of the
 * buttons of a cited roll and of an action belongs to the renderer of the core and is only sketched here.
 */
export const SCENES_EXEMPLE = [
  {
    cle: SCENES.quai, position: 0, titre: 'Le quai 9', section: 'le-quai-9',
    html: '<p>Le quai 9 sent le métal froid. Trois conteneurs barrent l’accès aux entrepôts, et la balise du relais Kestrel ne répond plus depuis deux jours.</p>'
      + '<p>La grille des entrepôts est fermée : <button type="button" data-jet="reparation" data-seuil="8">Réparation 8</button> pour la crocheter, '
      + 'ou <button type="button" data-jet="persuasion" data-seuil="9">Persuasion 9</button> auprès du chef de quai.</p>'
      + '<p><button type="button" data-action="declencher-l-alarme">Déclencher l’alarme</button></p>',
    sons: [son('theme-des-confins', 'musique', true, -6), son('ambiance-du-quai', 'fond', true, -10), son('alarme', 'bruitage', false, 0)],
    fichiers: ['plan-du-quai', 'salle-des-machines', 'portrait-osric-tallow', 'ronde-au-loin'],
  },
  {
    cle: SCENES.relais, position: 1, titre: 'Le relais Kestrel', section: 'le-relais-kestrel',
    html: '<p>Le relais tourne au ralenti. Des gardes tiennent la passerelle, et l’air se raréfie dans les coursives basses.</p>'
      + '<p>Celle qui les commande, Rhea Maddox, ne négocie pas : elle attend un vaisseau.</p>',
    sons: [son('tension', 'musique', true, -4), son('machines-du-relais', 'fond', true, -12), son('alarme', 'bruitage', false, 0)],
    fichiers: ['relais-kestrel'],
  },
  {
    cle: SCENES.sillage, position: 2, titre: 'Le sillage', section: 'le-sillage',
    html: '<p>La Mante décroche du relais et plonge vers le champ d’épaves. Le Colibri n’a qu’une chance de la rattraper avant le point de saut.</p>',
    sons: [son('tension', 'musique', true, -4), son('moteurs', 'fond', true, -8)],
    fichiers: ['champ-d-epaves'],
  },
] as const;

// ───────────────────────────────────────────────────────────── the elements of the core

let position = 0;
/** One element of the example, in shape 1, at the next place of its list. */
const element = (cle: string, genre: string, section: string | null, donnees: Record<string, unknown>): ElementPaquet =>
  ({ cle, genre, section, position: position++, forme: 1, version: 1, donnees });

/**
 * The elements of preparation of the twelve genres of the core, each at least once. Those of the side scenario carry its
 * prefix (`dette.…`), as the play state names them. `section` is the key of the section of the scenario that carries the
 * element, the one its scene cites.
 */
export const ELEMENTS_SOCLE_EXEMPLE: ElementPaquet[] = [
  // The setting of each scene: one action marked `mise_en_place`, applied when the scene is launched.
  element('mise-en-place-quai', 'action', 'le-quai-9', {
    libelle: 'Mise en place du quai', mise_en_place: true,
    effets: [
      { effet: 'montrer', vue: { genre: 'image', image: 'plan-du-quai', titre: 'Le quai 9' } },
      { effet: 'calque', calque: 'mefiance', pose: { genre: 'compteur', sur: 'mefiance' } },
      { effet: 'son', lecture: 'musique', son: 'theme-des-confins', gain_db: -6 },
      { effet: 'son', lecture: 'fond', son: 'ambiance-du-quai', gain_db: -10 },
      { effet: 'compteur', sur: 'mefiance', valeur: 0 },
    ],
  }),
  element('mise-en-place-relais', 'action', 'le-relais-kestrel', {
    libelle: 'Mise en place du relais', mise_en_place: true,
    effets: [
      { effet: 'montrer', vue: { genre: 'image', image: 'relais-kestrel' } },
      { effet: 'calque', calque: 'ronde', pose: null },
      { effet: 'calque', calque: 'air', pose: { genre: 'compteur', sur: 'air' } },
      { effet: 'son', lecture: 'musique', son: 'tension', gain_db: -4 },
      { effet: 'son', lecture: 'fond', son: 'ambiance-du-quai', actif: false },
      { effet: 'son', lecture: 'fond', son: 'machines-du-relais', gain_db: -12 },
      { effet: 'compteur', sur: 'air', valeur: 6, participant: 'pj.ilse-varn' },
      { effet: 'compteur', sur: 'air', valeur: 6, participant: 'pj.dorian-hale' },
      { effet: 'compteur', sur: 'air', valeur: 6, participant: 'pj.mina-ostrow' },
      { effet: 'compteur', sur: 'air', valeur: 6, participant: 'pj.teo-brandt' },
    ],
  }),
  element('mise-en-place-sillage', 'action', 'le-sillage', {
    libelle: 'Mise en place du sillage', mise_en_place: true,
    effets: [
      { effet: 'montrer', vue: { genre: 'image', image: 'champ-d-epaves' } },
      { effet: 'calque', calque: 'alerte', pose: null },
      { effet: 'calque', calque: 'air', pose: null },
      { effet: 'son', lecture: 'fond', son: 'machines-du-relais', actif: false },
      { effet: 'son', lecture: 'fond', son: 'moteurs', gain_db: -8 },
    ],
  }),
  // A button of action of the first scene: three effects at once, one of them a one-shot sound.
  element('declencher-l-alarme', 'action', 'le-quai-9', {
    libelle: 'Déclencher l’alarme',
    effets: [
      { effet: 'calque', calque: 'alerte', pose: { genre: 'alerte', teinte: 'rouge', clignote: true } },
      { effet: 'compteur', sur: 'mefiance', delta: 2 },
      { effet: 'son', lecture: 'bruitage', son: 'alarme' },
    ],
  }),
  element('arrivee-au-quai', 'moment', 'le-quai-9', {
    titre: 'L’arrivée', presentation: 'hotes', lire: 'Le sas s’ouvre sur un quai presque vide. Un homme en combinaison grise vous attend, une tablette sous le bras.',
    image: 'plan-du-quai', sons: ['ambiance-du-quai'],
  }),
  element('les-entrepots', 'moment', 'le-quai-9', { titre: 'Les entrepôts', presentation: 'obstacles', lire: 'Derrière la grille, des rangées de caisses scellées.' }),
  element('chef-de-quai', 'hote', 'le-quai-9', {
    fiche: 'osric-tallow', moment: 'arrivee-au-quai', fonction: 'Chef de quai',
    approches: [
      { cle: 'convaincre', libelle: 'Le convaincre d’ouvrir', jet: { cle: 'persuasion', seuil: 9, libelle: 'Persuasion' }, reussi: { lire: 'Il soupire et tend son badge.', trouvaille: 'badge-d-acces' }, rate: { lire: 'Il referme sa tablette.', effets: [{ sur: 'mefiance', delta: 1 }] } },
      { cle: 'payer', libelle: 'Payer la taxe de quai', precision: 'Cent crédits, sans reçu.', reussi: { trouvaille: 'badge-d-acces' } },
    ],
    savoir: [{ titre: 'La balise', texte: 'Elle s’est tue il y a deux jours, juste après l’arrivée d’un cargo sans immatriculation.' }],
    revele: [{ quoi: 'Le cargo est toujours amarré au relais.', comment: 'Si on lui parle de la balise sans le menacer.', jet: { cle: 'persuasion', seuil: 7 } }],
    jouer: ['Il parle peu et regarde souvent vers les caméras.'],
    mene: [{ quoi: 'Il indique la coursive du relais.', vers: 'vers-le-relais' }],
    interpreter: { voix: 'Basse, lente.', maniere: 'Ne finit jamais ses phrases.', phrases: ['« Le relais ? Personne n’y monte sans… enfin. »'], pousse: 'Qu’on le paie.', tait: 'Qui lui a demandé de fermer la grille.' },
    demandes: [{ question: 'Qui commande le relais ?', reponse: 'Une certaine Maddox, depuis trois semaines.' }],
    suspect: { sur: 'mefiance', delta: 1 },
  }),
  element('grille-des-entrepots', 'obstacle', 'le-quai-9', {
    titre: 'La grille des entrepôts', moment: 'les-entrepots', lire: 'Une grille à barreaux, verrou magnétique.', image: 'plan-du-quai',
    approches: [
      { cle: 'crocheter', libelle: 'Crocheter le verrou', jet: { cle: 'reparation', seuil: 8, libelle: 'Réparation', variantes: [{ si: { trouvailles: 1, parmi: ['journal-du-relais'] }, seuil: 6 }] }, reussi: { lire: 'Le verrou cède sans bruit.' }, rate: { lire: 'Une diode rouge s’allume.', effets: [{ sur: 'mefiance', delta: 1 }], alerte: true } },
      { cle: 'badge', libelle: 'Passer le badge', ouverte_par: ['badge-d-acces'], reussi: { lire: 'La grille coulisse.' } },
      { cle: 'forcer', libelle: 'Forcer la grille', a_jalon: ['ronde-loin'], rate: { note: 'Le bruit rapproche la ronde.' } },
    ],
    ensuite: [{ cle: 'fouiller', libelle: 'Fouiller les caisses', reussi: { trouvaille: 'journal-du-relais' } }],
    savoir: [{ titre: 'Les caisses', texte: 'Du matériel de transmission, démonté.' }],
  }),
  element('ronde', 'suivi', null, { titre: 'La ronde des gardes', jauge: 'mefiance', alerte: 'La ronde est là', scenes: [SCENES.quai, SCENES.relais] }),
  element('ronde-loin', 'jalon', null, { suivi: 'ronde', nom: 'Au loin', image: 'ronde-au-loin', titre: 'La ronde est loin', faire: 'Laisser les joueurs agir librement.' }),
  element('ronde-proche', 'jalon', null, { suivi: 'ronde', nom: 'Proche', lire: 'Des pas résonnent dans la coursive.' }),
  element('ronde-ici', 'jalon', null, { suivi: 'ronde', nom: 'Ici', lire: 'Deux gardes débouchent sur le quai.', sons: ['alarme'], par_participant: { sur: 'air', delta: -1 } }),
  element('badge-d-acces', 'trouvaille', 'le-quai-9', { nom: 'Badge d’accès', nom_cache: 'Une carte grise', sert: 'Ouvre la grille des entrepôts et le sas du relais.' }),
  element('journal-du-relais', 'trouvaille', 'le-quai-9', { nom: 'Journal du relais', sert: 'Donne les horaires de la ronde : crocheter devient plus facile.' }),
  element('mefiance', 'compteur', null, {
    nom: 'Méfiance du quai', presentation: 'jauge', max: 6, etendue: 'seance', pour: 'tous', aux_joueurs: true,
    seuils: [{ a: 3, texte: 'On vous observe.' }, { a: 6, texte: 'Le quai est bouclé.' }],
  }),
  element('air', 'compteur', 'le-relais-kestrel', {
    nom: 'Réserve d’air', presentation: 'compteur', max: 6, etendue: 'scene', pour: 'participant', aux_joueurs: true,
    jet: { faces: 6, dit: 'Sur 1, la réserve baisse d’un cran.' },
  }),
  element('vers-le-relais', 'issue', 'le-quai-9', { titre: 'Monter au relais', texte: 'Par la coursive de service, une fois la grille passée.', vers_scene: SCENES.relais }),
  element('plan-du-quai', 'image', 'le-quai-9', { fichier: 'plan-du-quai', titre: 'Plan du quai 9', surprise: false }),
  element('salle-des-machines', 'image', 'le-quai-9', { fichier: 'salle-des-machines', titre: 'La salle des machines', surprise: true }),
  element('son-alarme', 'son', 'le-quai-9', { son: 'alarme', favori: true }),
  element('rappel-mina', 'rappel', 'le-quai-9', { participant: 'pj.mina-ostrow', titre: 'Elle connaît Tallow', texte: 'Mina a déjà traité avec le chef de quai : il lui doit un service.', moment: 'arrivee-au-quai' }),
  // The side scenario, prefix `dette`.
  element('dette.creancier', 'hote', null, { fiche: 'garrick-pell', fonction: 'Créancier', jouer: ['Il attend au bar du quai et ne se presse pas.'] }),
  element('dette.echeance', 'compteur', null, { nom: 'Échéance', presentation: 'case', max: 3, etendue: 'seance', pour: 'tous', aux_joueurs: false }),
];

// ───────────────────────────────────────────────────────────── the animated display

/** The manifest of the display of the example: a race board. `classement` may follow a datum of an episode; `note_mj` never reaches the table. */
export const MANIFESTE_EXEMPLE: Manifeste = {
  v: 1, nom: 'Tableau de course', description: 'Le classement d’une course, tour par tour.', entree: 'index.html',
  reglages: { type: 'object', additionalProperties: false, properties: { titre: { type: 'string', maxLength: 80 } } },
  etat: {
    type: 'object', additionalProperties: false,
    properties: {
      classement: { type: 'array', items: { type: 'object', additionalProperties: false, properties: { nom: { type: 'string' }, points: { type: 'integer' } }, required: ['nom', 'points'] } },
      tour: { type: 'integer', minimum: 0 },
      note_mj: { type: 'string' },
    },
    required: ['classement', 'tour'],
  },
  etat_depart: { classement: [], tour: 0, note_mj: '' },
  reserve_mj: ['note_mj'],
  branchables: ['classement'],
  distance: false,
};

/** The key of the display. */
export const ARTEFACT_EXEMPLE = 'tableau-de-course';

/** The files of the archive of the display. */
export const CONTENU_ARTEFACT_EXEMPLE: FichierArtefact[] = [
  { chemin: 'manifeste.json', sha256: sha256Exemple(101), taille: 742, type: 'application/json' },
  { chemin: 'index.html', sha256: sha256Exemple(102), taille: 1830, type: 'text/html' },
  { chemin: 'tableau.js', sha256: sha256Exemple(103), taille: 9216, type: 'text/javascript' },
  { chemin: 'style/tableau.css', sha256: sha256Exemple(104), taille: 2048, type: 'text/css' },
];

/** What would keep from playing: the second scene cites a sound the library does not hold. */
export const MANQUES_EXEMPLE: Manque[] = [{ quoi: 'son', cle: 'sirene-du-relais', ou: 'scène « Le relais Kestrel »' }];

// ───────────────────────────────────────────────────────────── writing deltas

/** The space of the thread. */
export const FIL = 'fil';

/** A delta `valeur`: puts `apres` at the path; with no `apres`, removes the key. An empty path is the whole document. */
export function val(espace: string, chemin: string, ...apres: [] | [unknown]): Ecart {
  return apres.length === 0 ? { espace, chemin, g: 'valeur' } : { espace, chemin, g: 'valeur', apres: apres[0] };
}
/** A delta `nombre`: adds `delta`, then bounds it when bounds are given. */
export function nb(espace: string, chemin: string, delta: number, bornes?: [number | null | { chemin: string }, number | null | { chemin: string }]): Ecart {
  return bornes ? { espace, chemin, g: 'nombre', delta, bornes } : { espace, chemin, g: 'nombre', delta };
}
/** A delta `ensemble`: adds `plus`, removes `moins`. */
export function ens(espace: string, chemin: string, plus: unknown[], moins: unknown[] = []): Ecart {
  return { espace, chemin, g: 'ensemble', ...(plus.length > 0 ? { plus } : {}), ...(moins.length > 0 ? { moins } : {}) };
}

// ───────────────────────────────────────────────────────────── the script

/**
 * One entry as the script of the example writes it: what a module decides (`EntreeDecidee`), plus what the composer needs
 * to lay the envelope and what the journal shows.
 *
 * - `phrase`: the sentence of the GM's journal, as the `dire` of the module could word it; `noms`: the participants it cites.
 * - `pour`: the participant acted for (`acteur.pour`). `espace`: the space the command aims at, as it is SENT.
 * - `episode`, `repere`: `ou.episode` and `ou.repere`. The evening and the scene are laid by the composer.
 * - `etiquette`: a name for this entry inside the script. `cible`, `remplace`, `cause` name another entry BY ITS LABEL;
 *   the composer puts the entry id instead (in `donnees.cible` too, for an undo and a redo).
 * - `public`: the two public parts; the composer gives them their `ref`. Absent: the GM alone reads the entry. An undo
 *   takes the public part of its target by itself.
 * - `naissances`: the state documents this entry creates (a delta `valeur` on the whole document), with their owner.
 */
export interface EntreeExemple {
  sorte: string;
  donnees: Record<string, unknown>;
  phrase: string;
  noms?: Record<string, string>;
  forme?: number;
  regles?: number;
  ecarts?: Ecart[];
  dit?: Dit;
  jets?: Jet[];
  cles?: string[];
  vues?: Record<string, VueParticipant>;
  mesures?: Mesure[];
  durables?: Durable[];
  ordres?: Ordre[];
  annulable?: Annulable;
  public?: { table: PartLue | null; soi?: Record<string, PartLue> };
  pour?: string;
  espace?: string;
  episode?: string;
  repere?: string;
  etiquette?: string;
  cible?: string;
  remplace?: string;
  cause?: string;
  naissances?: Record<string, { module: string; forme: number }>;
}

/** One gesture of the script: its first entry is the mother, the following ones are its daughters. One gesture is one transaction. */
export type GesteExemple = EntreeExemple[];

const NOMS = Object.fromEntries(Object.entries(PARTICIPANTS_EXEMPLE).map(([cle, p]) => [cle, p.nom]));
/** The names of these participants of the opening, by key: what a line of the journal carries beside its sentence. */
export const nomsExemple = (...cles: string[]): Record<string, string> => Object.fromEntries(cles.map((cle) => [cle, NOMS[cle] ?? cle]));

/** The thread as the opening lays it: nothing shown, nothing asked, and who is there. */
export const FIL_DEPART_EXEMPLE: EtatFil = {
  sel: SEL_EXEMPLE, scene: null, scenes_lancees: [], soirees: {}, participants: PARTICIPANTS_EXEMPLE, episodes: {},
  ecran: { vue: { genre: 'rien' }, calques: {}, garde: null, vus: {} },
  son: { musique: null, fonds: {} },
  suivis: {}, compteurs: {}, marques: {}, trouvailles: {}, notes: {}, artefacts: {}, jets_attente: {},
};

/**
 * The gesture that opens the session: ONE entry, never undone, whose deltas carry the start of the thread and the start of
 * each participant, as its entity module made it. `departs` gives, by participant key, that start and its owner.
 */
export function gesteOuvrir(departs: Record<string, { module: string; forme: number; etat: unknown }>): GesteExemple {
  const cles = Object.keys(departs);
  return [{
    sorte: 'table/socle:ouvrir', donnees: {}, annulable: 'jamais',
    ecarts: [val(FIL, '', FIL_DEPART_EXEMPLE), ...cles.map((cle) => val(`entite:${cle}`, '', departs[cle]!.etat))],
    naissances: { [FIL]: { module: 'table/fil', forme: 1 }, ...Object.fromEntries(cles.map((cle) => [`entite:${cle}`, { module: departs[cle]!.module, forme: departs[cle]!.forme }])) },
    cles: [SEL_EXEMPLE, ...Object.values(PARTICIPANTS_EXEMPLE).map((p) => p.pid)],
    dit: { modele: 'socle.ouvrir', donnees: { participants: Object.keys(PARTICIPANTS_EXEMPLE).length } },
    phrase: 'La séance est ouverte : cinq participants.',
  }];
}

/**
 * The gesture that opens a PREPARED episode: the entry `episode_creer`, which lists the episode in the thread and lays its
 * starting state, then one daughter `participant_ajouter` per participant born with it.
 *
 * `alias` is written AS THE CORE DRAWS IT: one name for each participant born with the episode, in the order of `nes`, then one
 * for each participant already in the session that the episode takes in (`deja` of `naitre`), whatever the table sees of them.
 */
export function gesteEpisodeCreer(d: {
  cle: string; module: string; forme: number; element: string; titre: string; scene: string; etat: unknown;
  alias?: Record<string, string>;
  nes?: { cle: string; participant: ParticipantFil; module: string; forme: number; amorce: unknown; etat: unknown }[];
}): GesteExemple {
  const alias = d.alias ?? {};
  const attendus = (d.nes ?? []).map((ne) => ne.cle);
  if (attendus.some((cle, i) => Object.keys(alias)[i] !== cle)) throw new Error(`example: the episode « ${d.cle} » names first, and in order, those born with it`);
  return [
    {
      sorte: 'table/socle:episode_creer', donnees: { cle: d.cle, module: d.module, element: d.element }, episode: d.cle,
      ecarts: [
        val(FIL, `/episodes/${d.cle}`, { module: d.module, titre: d.titre, scene: d.scene, statut: 'en_cours', element: d.element, alias }),
        val(`episode:${d.cle}`, '', d.etat),
      ],
      naissances: { [`episode:${d.cle}`]: { module: d.module, forme: d.forme } },
      ...(Object.keys(alias).length > 0 ? { cles: Object.values(alias) } : {}),
      dit: { modele: 'socle.episode_creer', donnees: { titre: d.titre } },
      phrase: `Épisode ouvert : ${d.titre}.`,
    },
    ...(d.nes ?? []).map((ne): EntreeExemple => ({
      sorte: 'table/socle:participant_ajouter', episode: d.cle,
      donnees: {
        cle: ne.cle, genre: ne.participant.genre, nom: ne.participant.nom, portee: ne.participant.portee,
        ...(ne.participant.portee === 'episode' ? { episode: d.cle } : {}), source: ne.participant.source, amorce: ne.amorce,
      },
      ecarts: [val(FIL, `/participants/${ne.cle}`, ne.participant), val(`entite:${ne.cle}`, '', ne.etat)],
      naissances: { [`entite:${ne.cle}`]: { module: ne.module, forme: ne.forme } },
      cles: [ne.participant.pid],
      dit: { modele: 'socle.participant_ajouter', donnees: { qui: ne.cle } },
      noms: { [ne.cle]: ne.participant.nom },
      phrase: `${ne.participant.nom} entre en jeu.`,
    })),
  ];
}

const des2d6 = (a: number, b: number) => [{ faces: 6, valeur: a, garde: true }, { faces: 6, valeur: b, garde: true }];
const ECRAN_QUAI = { vue: { genre: 'image', image: 'plan-du-quai', titre: 'Le quai 9' }, calques: { mefiance: { genre: 'compteur', sur: 'mefiance' }, ronde: { genre: 'suivi', suivi: 'ronde' } } };
const CALQUES_SILLAGE = { mefiance: { genre: 'compteur', sur: 'mefiance' } };
const NOTE_1 = `n-${nomTireExemple(203)}`;
const NOTE_2 = `n-${nomTireExemple(204)}`;
const NOTE_3 = `n-${nomTireExemple(205)}`;
const JET_MINA = nomTireExemple(202);

/**
 * The gestures of the core, by moment of the evening. The complete example plays them in this order, with the gestures of
 * the game system in between: `soiree`, `quai`, `quaiFin`, `relais`, `air`, `sillage`, `tableau`, `fin`; then, under the
 * lease, `suiteEcran` and `suiteNote`.
 */
export const GESTES_SOCLE_EXEMPLE = {
  soiree: [
    [{ sorte: 'table/socle:soiree_ouvrir', donnees: {}, ecarts: [val(FIL, '/soirees/1', { ouverte_le: heureExemple(60), fermee_le: null })], dit: { modele: 'socle.soiree_ouvrir', donnees: { soiree: 1 } }, phrase: 'Première soirée.' }],
  ],
  quai: [
    [{
      sorte: 'table/fil:lancer', donnees: { scene: SCENES.quai, mise_en_place: 'tout' }, annulable: 'dernier',
      ecarts: [
        val(FIL, '/scene', SCENES.quai), ens(FIL, '/scenes_lancees', [SCENES.quai]), val(FIL, '/ecran/garde', null),
        val(FIL, '/ecran/vue', ECRAN_QUAI.vue), val(FIL, '/ecran/calques/mefiance', ECRAN_QUAI.calques.mefiance),
        val(FIL, '/son/musique', { son: 'theme-des-confins', gain_db: -6 }), val(FIL, '/son/fonds/ambiance-du-quai', { gain_db: -10 }),
        val(FIL, '/compteurs/mefiance', { valeur: 0, par: {} }),
      ],
      dit: { modele: 'fil.lancer', donnees: { scene: SCENES.quai } }, phrase: 'Scène lancée : Le quai 9.',
    }],
    [{ sorte: 'table/fil:jalon', donnees: { suivi: 'ronde', jalon: 'ronde-loin' }, ecarts: [val(FIL, '/suivis/ronde', { jalon: 'ronde-loin' })], dit: { modele: 'fil.jalon', donnees: { suivi: 'ronde', jalon: 'ronde-loin' } }, phrase: 'La ronde des gardes : Au loin.' }],
    [{ sorte: 'table/fil:calque', donnees: { calque: 'ronde', pose: ECRAN_QUAI.calques.ronde }, ecarts: [val(FIL, '/ecran/calques/ronde', ECRAN_QUAI.calques.ronde)], dit: { modele: 'fil.calque', donnees: { calque: 'ronde', pose: true } }, phrase: 'La ronde des gardes est montrée aux joueurs.' }],
    [{
      sorte: 'table/fil:jet_cite', donnees: { jet: { cle: 'reparation', seuil: 8, libelle: 'Réparation' }, sujet: 'pj.teo-brandt', lance: 'app' },
      jets: [{ cle: 'reparation', formule: '2d6+1', des: des2d6(4, 5), bonus: 1, total: 10, source: 'app', sujet: 'pj.teo-brandt', seuil: 8 }],
      cles: [nomTireExemple(201)], vues: { 'pj.teo-brandt': 'portrait' },
      public: { table: { modele: 'fil.jet', donnees: { libelle: 'Réparation', jet: { des: des2d6(4, 5), total: 10, source: 'app', sujet: pidExemple('pj.teo-brandt') } } } },
      dit: { modele: 'fil.jet_cite', donnees: { qui: 'pj.teo-brandt', libelle: 'Réparation', total: 10, seuil: 8 } },
      noms: nomsExemple('pj.teo-brandt'), phrase: 'Teo Brandt, Réparation : 10 (seuil 8).',
    }],
    [{ sorte: 'table/fil:marque', donnees: { element: 'grille-des-entrepots', approche: 'crocheter', marque: 'reussi' }, annulable: 'dernier', ecarts: [val(FIL, '/marques/grille-des-entrepots', { crocheter: 'reussi' })], dit: { modele: 'fil.marque', donnees: { element: 'grille-des-entrepots', approche: 'crocheter', marque: 'reussi' } }, phrase: 'La grille des entrepôts, « Crocheter le verrou » : réussi.' }],
    [{
      sorte: 'table/fil:trouvaille', donnees: { trouvaille: 'journal-du-relais', par: 'pj.teo-brandt' }, ecarts: [val(FIL, '/trouvailles/journal-du-relais', { par: 'pj.teo-brandt' })],
      public: { table: { modele: 'fil.trouvaille', donnees: { nom: 'Journal du relais', par: pidExemple('pj.teo-brandt') } } },
      dit: { modele: 'fil.trouvaille', donnees: { trouvaille: 'journal-du-relais', par: 'pj.teo-brandt' } }, noms: nomsExemple('pj.teo-brandt'), phrase: 'Teo Brandt trouve : Journal du relais.',
    }],
    [{ sorte: 'table/fil:compteur', donnees: { sur: 'mefiance', delta: 1 }, ecarts: [nb(FIL, '/compteurs/mefiance/valeur', 1, [0, 6])], dit: { modele: 'fil.compteur', donnees: { sur: 'mefiance', delta: 1 } }, phrase: 'Méfiance du quai : +1.' }],
    [{
      sorte: 'table/fil:jet_cite', etiquette: 'jet-mina', donnees: { jet: { cle: 'persuasion', seuil: 9, libelle: 'Persuasion' }, sujet: 'pj.mina-ostrow', lance: 'table' },
      ecarts: [val(FIL, `/jets_attente/${JET_MINA}`, { jet: { cle: 'persuasion', seuil: 9, libelle: 'Persuasion' }, sujet: 'pj.mina-ostrow', lance: 'table' })],
      jets: [{ cle: 'persuasion', des: null, total: null, source: 'table', sujet: 'pj.mina-ostrow', seuil: 9 }],
      cles: [JET_MINA], vues: { 'pj.mina-ostrow': 'portrait' },
      dit: { modele: 'fil.jet_attendu', donnees: { qui: 'pj.mina-ostrow', libelle: 'Persuasion', seuil: 9 } },
      noms: nomsExemple('pj.mina-ostrow'), phrase: 'Mina Ostrow lance Persuasion à la table (seuil 9) : total attendu.',
    }],
    [{
      sorte: 'table/fil:jet_completer', cause: 'jet-mina', donnees: { jet: JET_MINA, total: 11 },
      ecarts: [val(FIL, `/jets_attente/${JET_MINA}`)],
      jets: [{ cle: 'persuasion', des: null, total: 11, source: 'table', sujet: 'pj.mina-ostrow', seuil: 9 }],
      public: { table: { modele: 'fil.jet', donnees: { libelle: 'Persuasion', jet: { des: null, total: 11, source: 'table', sujet: pidExemple('pj.mina-ostrow') } } } },
      dit: { modele: 'fil.jet_complete', donnees: { qui: 'pj.mina-ostrow', libelle: 'Persuasion', total: 11, seuil: 9 } },
      noms: nomsExemple('pj.mina-ostrow'), phrase: 'Mina Ostrow, Persuasion : 11 à la table (seuil 9).',
    }],
    [{
      sorte: 'table/fil:trouvaille', donnees: { trouvaille: 'badge-d-acces', par: null }, ecarts: [val(FIL, '/trouvailles/badge-d-acces', { par: null })],
      dit: { modele: 'fil.trouvaille', donnees: { trouvaille: 'badge-d-acces', par: null } }, phrase: 'Trouvé : Badge d’accès.',
    }],
    [{
      sorte: 'table/fil:noter', donnees: { texte: 'Tallow a tendu le badge sans discuter : il a peur de Maddox.' }, cles: [NOTE_1.slice(2)],
      ecarts: [val(FIL, `/notes/${NOTE_1}`, { texte: 'Tallow a tendu le badge sans discuter : il a peur de Maddox.', scene: SCENES.quai, soiree: 1 })],
      dit: { modele: 'fil.noter', donnees: { note: NOTE_1 } }, phrase: 'Note : « Tallow a tendu le badge sans discuter : il a peur de Maddox. »',
    }],
    [{
      sorte: 'table/fil:jet_libre', donnees: { formule: '1d20', sujet: 'pj.dorian-hale' },
      jets: [{ cle: 'libre', formule: '1d20', des: [{ faces: 20, valeur: 14, garde: true }], bonus: 0, total: 14, source: 'app', sujet: 'pj.dorian-hale' }],
      vues: { 'pj.dorian-hale': 'portrait' },
      public: { table: { modele: 'fil.jet', donnees: { libelle: '1d20', jet: { des: [{ faces: 20, valeur: 14, garde: true }], total: 14, source: 'app', sujet: pidExemple('pj.dorian-hale') } } } },
      dit: { modele: 'fil.jet_libre', donnees: { qui: 'pj.dorian-hale', formule: '1d20', total: 14 } }, noms: nomsExemple('pj.dorian-hale'), phrase: 'Dorian Hale lance 1d20 : 14.',
    }],
    [{
      sorte: 'table/fil:montrer', donnees: { vue: { genre: 'portrait', fiche: 'osric-tallow' } },
      ecarts: [val(FIL, '/ecran/garde', ECRAN_QUAI), val(FIL, '/ecran/vue', { genre: 'portrait', fiche: 'osric-tallow' })],
      dit: { modele: 'fil.montrer', donnees: { genre: 'portrait', fiche: 'osric-tallow' } }, phrase: 'Portrait montré : Osric Tallow.',
    }],
    [{
      sorte: 'table/fil:remettre_ecran', donnees: {},
      ecarts: [val(FIL, '/ecran/vue', ECRAN_QUAI.vue), val(FIL, '/ecran/calques', ECRAN_QUAI.calques), val(FIL, '/ecran/garde', null)],
      dit: { modele: 'fil.remettre_ecran', donnees: {} }, phrase: 'L’écran d’avant est remis.',
    }],
    [{
      sorte: 'table/fil:compteur', etiquette: 'mefiance-de-trop', donnees: { sur: 'mefiance', delta: 1 }, ecarts: [nb(FIL, '/compteurs/mefiance/valeur', 1, [0, 6])],
      public: { table: { modele: 'fil.compteur', donnees: { nom: 'Méfiance du quai', delta: 1 } } },
      dit: { modele: 'fil.compteur', donnees: { sur: 'mefiance', delta: 1 } }, phrase: 'Méfiance du quai : +1.',
    }],
    [{ sorte: 'table/socle:annuler', cible: 'mefiance-de-trop', donnees: {}, annulable: 'jamais', dit: { modele: 'socle.annuler', donnees: {} }, phrase: 'Annulé : « Méfiance du quai : +1. »' }],
  ],
  quaiFin: [
    [{
      sorte: 'table/fil:montrer', donnees: { vue: { genre: 'image', image: 'salle-des-machines' } },
      ecarts: [val(FIL, '/ecran/vue', { genre: 'image', image: 'salle-des-machines' }), val(FIL, '/ecran/vus/salle-des-machines', true), val(FIL, '/ecran/garde', null)],
      dit: { modele: 'fil.montrer', donnees: { genre: 'image', image: 'salle-des-machines' } }, phrase: 'Image montrée : La salle des machines.',
    }],
    [{
      sorte: 'table/fil:agir', donnees: { action: 'declencher-l-alarme' },
      ecarts: [val(FIL, '/ecran/calques/alerte', { genre: 'alerte', teinte: 'rouge', clignote: true }), nb(FIL, '/compteurs/mefiance/valeur', 2, [0, 6])],
      ordres: [{ genre: 'son', donnees: { son: 'alarme' } }],
      dit: { modele: 'fil.agir', donnees: { action: 'declencher-l-alarme' } }, phrase: 'Action : Déclencher l’alarme.',
    }],
    [{ sorte: 'table/fil:jalon', donnees: { suivi: 'ronde', jalon: 'ronde-ici' }, ecarts: [val(FIL, '/suivis/ronde', { jalon: 'ronde-ici' })], dit: { modele: 'fil.jalon', donnees: { suivi: 'ronde', jalon: 'ronde-ici' } }, phrase: 'La ronde des gardes : Ici.' }],
  ],
  relais: [
    [{
      sorte: 'table/fil:lancer', donnees: { scene: SCENES.relais, mise_en_place: 'tout' }, annulable: 'dernier',
      ecarts: [
        val(FIL, '/scene', SCENES.relais), ens(FIL, '/scenes_lancees', [SCENES.relais]), val(FIL, '/ecran/garde', null),
        val(FIL, '/ecran/vue', { genre: 'image', image: 'relais-kestrel' }), val(FIL, '/ecran/calques/ronde'),
        val(FIL, '/ecran/calques/air', { genre: 'compteur', sur: 'air' }),
        val(FIL, '/son/musique', { son: 'tension', gain_db: -4 }), val(FIL, '/son/fonds/ambiance-du-quai'), val(FIL, '/son/fonds/machines-du-relais', { gain_db: -12 }),
        val(FIL, '/compteurs/air', { valeur: 0, par: { 'pj.ilse-varn': 6, 'pj.dorian-hale': 6, 'pj.mina-ostrow': 6, 'pj.teo-brandt': 6 } }),
      ],
      dit: { modele: 'fil.lancer', donnees: { scene: SCENES.relais } }, phrase: 'Scène lancée : Le relais Kestrel.',
    }],
  ],
  air: [
    [{
      sorte: 'table/fil:compteur', donnees: { sur: 'air', delta: -1, participant: 'pj.dorian-hale' }, ecarts: [nb(FIL, '/compteurs/air/par/pj.dorian-hale', -1, [0, 6])],
      public: { table: { modele: 'fil.compteur', donnees: { nom: 'Réserve d’air', delta: -1, qui: pidExemple('pj.dorian-hale') } } },
      dit: { modele: 'fil.compteur', donnees: { sur: 'air', delta: -1, qui: 'pj.dorian-hale' } }, noms: nomsExemple('pj.dorian-hale'), phrase: 'Réserve d’air de Dorian Hale : −1.',
    }],
  ],
  sillage: [
    [{
      sorte: 'table/fil:lancer', donnees: { scene: SCENES.sillage, mise_en_place: 'tout' }, annulable: 'dernier',
      ecarts: [
        val(FIL, '/scene', SCENES.sillage), ens(FIL, '/scenes_lancees', [SCENES.sillage]), val(FIL, '/ecran/garde', null),
        val(FIL, '/ecran/vue', { genre: 'image', image: 'champ-d-epaves' }), val(FIL, '/ecran/calques/alerte'), val(FIL, '/ecran/calques/air'),
        val(FIL, '/son/fonds/machines-du-relais'), val(FIL, '/son/fonds/moteurs', { gain_db: -8 }),
      ],
      dit: { modele: 'fil.lancer', donnees: { scene: SCENES.sillage } }, phrase: 'Scène lancée : Le sillage.',
    }],
  ],
  tableau: [
    [{
      sorte: 'table/fil:artefact', donnees: { artefact: ARTEFACT_EXEMPLE, branches: { classement: { episode: 'course-des-epaves', donnee: 'classement' } } },
      ecarts: [val(FIL, `/artefacts/${ARTEFACT_EXEMPLE}`, { etat: { classement: [], tour: 0, note_mj: '' }, branches: { classement: { episode: 'course-des-epaves', donnee: 'classement' } } })],
      dit: { modele: 'fil.artefact_brancher', donnees: { artefact: ARTEFACT_EXEMPLE, champ: 'classement' } }, phrase: 'Tableau de course : le classement suit la course.',
    }],
    [{
      sorte: 'table/fil:montrer', donnees: { vue: { genre: 'artefact', artefact: ARTEFACT_EXEMPLE, reglages: { titre: 'Course des épaves' } } },
      ecarts: [
        val(FIL, '/ecran/garde', { vue: { genre: 'image', image: 'champ-d-epaves' }, calques: CALQUES_SILLAGE }),
        val(FIL, '/ecran/vue', { genre: 'artefact', artefact: ARTEFACT_EXEMPLE, reglages: { titre: 'Course des épaves' } }),
      ],
      dit: { modele: 'fil.montrer', donnees: { genre: 'artefact', artefact: ARTEFACT_EXEMPLE } }, phrase: 'Affichage montré : Tableau de course.',
    }],
  ],
  fin: [
    [{
      sorte: 'table/fil:artefact', donnees: { artefact: ARTEFACT_EXEMPLE, etat: { tour: 1, note_mj: 'La Mante triche au deuxième tour.' } },
      ecarts: [val(FIL, `/artefacts/${ARTEFACT_EXEMPLE}/etat/tour`, 1), val(FIL, `/artefacts/${ARTEFACT_EXEMPLE}/etat/note_mj`, 'La Mante triche au deuxième tour.')],
      dit: { modele: 'fil.artefact', donnees: { artefact: ARTEFACT_EXEMPLE } }, phrase: 'Tableau de course : tour 1.',
    }],
    [{ sorte: 'table/fil:sons_couper', donnees: { lectures: ['musique'] }, ecarts: [val(FIL, '/son/musique', null)], dit: { modele: 'fil.sons_couper', donnees: { lectures: ['musique'] } }, phrase: 'Musique coupée.' }],
    [{ sorte: 'table/fil:son', donnees: { lecture: 'bruitage', son: 'alarme', gain_db: -3 }, ordres: [{ genre: 'son', donnees: { son: 'alarme', gain_db: -3 } }], dit: { modele: 'fil.son', donnees: { son: 'alarme', lecture: 'bruitage' } }, phrase: 'Bruitage : Alarme.' }],
    [{
      sorte: 'table/fil:noter', etiquette: 'note-2', donnees: { texte: 'Le Butor a coupé par la carcasse du cargo.' }, cles: [NOTE_2.slice(2)],
      ecarts: [val(FIL, `/notes/${NOTE_2}`, { texte: 'Le Butor a coupé par la carcasse du cargo.', scene: SCENES.sillage, soiree: 1 })],
      dit: { modele: 'fil.noter', donnees: { note: NOTE_2 } }, phrase: 'Note : « Le Butor a coupé par la carcasse du cargo. »',
    }],
    [{ sorte: 'table/socle:annuler', etiquette: 'annule-note-2', cible: 'note-2', donnees: {}, annulable: 'jamais', dit: { modele: 'socle.annuler', donnees: {} }, phrase: 'Annulé : la note.' }],
    [{ sorte: 'table/socle:retablir', cible: 'annule-note-2', donnees: {}, annulable: 'jamais', dit: { modele: 'socle.retablir', donnees: {} }, phrase: 'Rétabli : la note.' }],
    [{
      sorte: 'table/socle:corriger', donnees: { espace: FIL, chemin: '/compteurs/mefiance/valeur', valeur: 2 },
      ecarts: [{ espace: FIL, chemin: '/compteurs/mefiance/valeur', g: 'valeur', avant: 3, apres: 2 }],
      dit: { modele: 'socle.corriger', donnees: { chemin: '/compteurs/mefiance/valeur', valeur: 2 } }, phrase: 'Corrigé à la main : Méfiance du quai = 2.',
    }],
  ],
  suiteEcran: [
    [{
      sorte: 'table/fil:remettre_ecran', donnees: {},
      ecarts: [val(FIL, '/ecran/vue', { genre: 'image', image: 'champ-d-epaves' }), val(FIL, '/ecran/calques', CALQUES_SILLAGE), val(FIL, '/ecran/garde', null)],
      dit: { modele: 'fil.remettre_ecran', donnees: {} }, phrase: 'L’écran d’avant est remis.',
    }],
    [{ sorte: 'table/fil:compteur', donnees: { sur: 'mefiance', delta: -1 }, ecarts: [nb(FIL, '/compteurs/mefiance/valeur', -1, [0, 6])], dit: { modele: 'fil.compteur', donnees: { sur: 'mefiance', delta: -1 } }, phrase: 'Méfiance du quai : −1.' }],
  ],
  suiteNote: [
    [{
      sorte: 'table/fil:noter', donnees: { texte: 'Fin de la première étape : reprendre à la carcasse du cargo.' }, cles: [NOTE_3.slice(2)],
      ecarts: [val(FIL, `/notes/${NOTE_3}`, { texte: 'Fin de la première étape : reprendre à la carcasse du cargo.', scene: SCENES.sillage, soiree: 1 })],
      dit: { modele: 'fil.noter', donnees: { note: NOTE_3 } }, phrase: 'Note : « Fin de la première étape : reprendre à la carcasse du cargo. »',
    }],
  ],
} satisfies Record<string, GesteExemple[]>;

// ───────────────────────────────────────────────────────────── two views of the players' screen

/**
 * What the players' screen receives at two moments of the first scene, as `vueTable` could build it: before anything is
 * shown, and on the quay (an image, a counter and a tracker over it). Media are tokens; a counter shows no maximum.
 */
export const VUES_SOCLE_EXEMPLE: Record<'attente' | 'quai', VueTable> = {
  attente: { v: 1, vue: { genre: 'rien' }, calques: {}, annuaire: {}, efface: [], calme: false },
  quai: {
    v: 1,
    vue: { genre: 'image', media: FICHIERS_SOCLE_EXEMPLE['plan-du-quai']!.jeton, titre: 'Le quai 9' },
    calques: {
      mefiance: { genre: 'compteur', nom: 'Méfiance du quai', presentation: 'jauge', valeur: 1 },
      ronde: { genre: 'suivi', nom: 'Au loin', media: FICHIERS_SOCLE_EXEMPLE['ronde-au-loin']!.jeton },
    },
    annuaire: {}, efface: [], calme: false,
  },
};

// ───────────────────────────────────────────────────────────── composing a session

/** One row of a journal of the example: its rank, the entry, its public part, and what the journal shows of it. */
interface Ligne {
  rang: number;
  geste: number;
  entree: Entree;
  public: PartPublique | null;
  phrase: string;
  noms: Record<string, string>;
  /** The space the command aimed at, kept to give the command back as it was sent. */
  espace?: string;
  naissances: Record<string, { module: string; forme: number }>;
}

/** Where the composer stands between two journals: the next rank, the evening, the scene, the labels already met. */
interface Curseur {
  rang: number;
  secondes: number;
  soiree: number;
  scene: string | null;
  geste: number;
  etiquettes: Map<string, { id: string; ref: string | null }>;
}

/** Lays the envelope of every entry of these gestures, under one pen: id, hour, actor, where, mother, public part. */
function ecrire(gestes: readonly GesteExemple[], plume: string, porte: 'ecran' | 'app', c: Curseur): Ligne[] {
  const lignes: Ligne[] = [];
  let n = 0;
  for (const geste of gestes) {
    c.geste += 1;
    c.secondes += 47;
    let mere: string | null = null;
    for (const e of geste) {
      n += 1;
      c.rang += 1;
      const id = `${plume}.${n}`;
      if (e.sorte === 'table/socle:soiree_ouvrir') c.soiree += 1;
      const etiquette = (nom: string) => {
        const trouvee = c.etiquettes.get(nom);
        if (!trouvee) throw new Error(`example: no entry labelled « ${nom} » before ${id}`);
        return trouvee;
      };
      const cible = e.cible === undefined ? null : etiquette(e.cible);
      const cause = e.cause === undefined ? mere : etiquette(e.cause).id;
      const ref = nomTireExemple(1000 + c.rang);
      // What no longer holds for the readers: what is undone, the undo that is undone, the entry this one replaces.
      const remplacee = e.remplace === undefined ? null : etiquette(e.remplace);
      // What follows from a replaced entry goes with it: its daughters no longer hold either.
      const reprises = [cible?.ref, remplacee?.ref, ...(remplacee ? lignes.filter((l) => l.entree.cause === remplacee.id).map((l) => l.public?.ref) : [])]
        .filter((x): x is string => typeof x === 'string');
      const annule = reprises.length === 0 ? {} : { annule: reprises };
      const publique: PartPublique | null = e.public
        ? { v: 1, ref, table: e.public.table, ...(e.public.soi ? { soi: e.public.soi } : {}), ...annule }
        : reprises.length === 0 ? null : { v: 1, ref, annule: reprises };
      const entree: Entree = {
        v: 1, id, le: heureExemple(c.secondes), sorte: e.sorte, forme: e.forme ?? 1, regles: e.regles ?? 1,
        acteur: { compte: COMPTE_MJ_EXEMPLE, role: 'mj', ...(e.pour ? { pour: e.pour } : {}), porte },
        ou: {
          ...(c.soiree > 0 ? { soiree: c.soiree } : {}), ...(c.scene ? { scene: c.scene } : {}),
          ...(e.episode ? { episode: e.episode } : {}), ...(e.repere ? { repere: e.repere } : {}),
        },
        donnees: cible && (e.sorte === 'table/socle:annuler' || e.sorte === 'table/socle:retablir') ? { ...e.donnees, cible: cible.id } : e.donnees,
        ...(e.jets ? { jets: e.jets } : {}), ...(e.cles ? { cles: e.cles } : {}),
        ecarts: e.ecarts ?? [],
        ...(e.dit ? { dit: e.dit } : {}), ...(e.vues ? { vues: e.vues } : {}), ...(e.mesures ? { mesures: e.mesures } : {}),
        ...(e.durables ? { durables: e.durables } : {}), ...(e.ordres ? { ordres: e.ordres } : {}),
        ...(cause ? { cause } : {}), ...(e.remplace ? { remplace: etiquette(e.remplace).id } : {}), ...(cible ? { cible: cible.id } : {}),
        annulable: e.annulable ?? 'toujours',
      };
      if (e.etiquette) c.etiquettes.set(e.etiquette, { id, ref: publique ? ref : null });
      lignes.push({ rang: c.rang, geste: c.geste, entree, public: publique, phrase: e.phrase, noms: e.noms ?? {}, ...(e.espace ? { espace: e.espace } : {}), naissances: e.naissances ?? {} });
      if (e.sorte === 'table/fil:lancer') c.scene = String(e.donnees.scene);
      mere ??= id;
    }
  }
  return lignes;
}

/** Why each entry of a journal no longer counts, by id; an entry that counts is absent. Undo, redo and « replaces » only. */
function neComptentPlus(lignes: readonly Ligne[]): Map<string, 'annulee' | 'remplacee'> {
  const annulations = new Map<string, string>();
  for (const { entree } of lignes) {
    if (entree.sorte === 'table/socle:annuler' && entree.cible) annulations.set(entree.id, entree.cible);
    // Redoing takes the undo back: the undo itself no longer counts, and its target counts again.
    if (entree.sorte === 'table/socle:retablir' && entree.cible) annulations.delete(entree.cible);
  }
  const motifs = new Map<string, 'annulee' | 'remplacee'>();
  const annulees = new Set(annulations.values());
  for (const { entree } of lignes) {
    if (annulees.has(entree.id) || (entree.cause !== undefined && motifs.get(entree.cause) === 'annulee')) motifs.set(entree.id, 'annulee');
    if (entree.sorte === 'table/socle:annuler' && !annulations.has(entree.id)) motifs.set(entree.id, 'annulee');
  }
  for (const { entree } of lignes) if (entree.remplace !== undefined && !motifs.has(entree.id)) motifs.set(entree.remplace, 'remplacee');
  // A daughter goes with the mother another entry took the place of.
  for (const { entree } of lignes) if (entree.cause !== undefined && motifs.get(entree.cause) === 'remplacee' && !motifs.has(entree.id)) motifs.set(entree.id, 'remplacee');
  return motifs;
}

const copie = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;
type Objet = Record<string, unknown>;
const estObjet = (v: unknown): v is Objet => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Reads the value at a JSON pointer of a document (keys of the example hold neither `/` nor `~`). */
function lire(doc: unknown, chemin: string): unknown {
  let ici: unknown = doc;
  for (const segment of chemin.split('/').slice(1)) ici = estObjet(ici) ? ici[segment] : undefined;
  return ici;
}

/** Puts a value at a JSON pointer of a document, or removes the key; returns the document (a new one for the empty path). */
function poser(doc: unknown, chemin: string, valeur: unknown, retirer: boolean): unknown {
  if (chemin === '') return retirer ? null : copie(valeur);
  const segments = chemin.split('/').slice(1);
  const racine: Objet = estObjet(doc) ? doc : {};
  let ici = racine;
  for (const segment of segments.slice(0, -1)) {
    if (!estObjet(ici[segment])) ici[segment] = {};
    ici = ici[segment] as Objet;
  }
  const dernier = segments[segments.length - 1]!;
  if (retirer) delete ici[dernier];
  else ici[dernier] = copie(valeur);
  return racine;
}

/** Applies ONE delta to a document, in the manner of the fold (session model § 3.3), for the needs of the example only. */
function appliquer(doc: unknown, e: Ecart): unknown {
  if (e.g === 'valeur') return poser(doc, e.chemin, e.apres, !Object.hasOwn(e, 'apres'));
  if (e.g === 'nombre') {
    const avant = lire(doc, e.chemin);
    if (typeof avant !== 'number') throw new Error(`example: no number at ${e.espace}${e.chemin}`);
    const borne = (b: number | null | { chemin: string } | undefined): number | null => {
      if (b === null || b === undefined) return null;
      if (typeof b === 'number') return b;
      const lue = lire(doc, b.chemin);
      if (typeof lue !== 'number') throw new Error(`example: no bound at ${e.espace}${b.chemin}`);
      return lue;
    };
    const [bas, haut] = [borne(e.bornes?.[0]), borne(e.bornes?.[1])];
    let apres = avant + e.delta;
    if (bas !== null && apres < bas) apres = bas;
    if (haut !== null && apres > haut) apres = haut;
    return poser(doc, e.chemin, apres, false);
  }
  const meme = (a: unknown, b: unknown): boolean => (estObjet(a) && estObjet(b) ? a.cle === b.cle : a === b);
  const avant = lire(doc, e.chemin);
  let membres: unknown[] = Array.isArray(avant) ? [...avant] : [];
  membres = membres.filter((m) => !(e.moins ?? []).some((x) => meme(m, x)));
  for (const x of e.plus ?? []) if (!membres.some((m) => meme(m, x))) membres.push(x);
  return poser(doc, e.chemin, membres, false);
}

/**
 * THE FOLD OF THE EXAMPLE: the state documents a journal gives, by space, in the shape of the package. A document is born
 * of a delta `valeur` on its whole (its start: filed in `pli`, at the rank of that entry, and in `depart`); its state is
 * that start plus the deltas THAT COUNT of the later entries; its version grows by one at each later gesture that touches
 * it, an undo and a redo of such a gesture included.
 */
function plierExemple(lignes: readonly Ligne[]): Record<string, EtatPaquet> {
  const motifs = neComptentPlus(lignes);
  const parId = new Map(lignes.map((l) => [l.entree.id, l]));
  const etats: Record<string, EtatPaquet> = {};
  const touches = new Map<string, Set<number>>();
  const toucher = (espace: string, geste: number) => {
    if (!touches.has(espace)) touches.set(espace, new Set());
    touches.get(espace)!.add(geste);
  };
  for (const l of lignes) {
    for (const e of l.entree.ecarts) {
      const ne = l.naissances[e.espace];
      if (ne && e.g === 'valeur' && e.chemin === '') {
        etats[e.espace] = { module: ne.module, forme: ne.forme, version: 1, etat: copie(e.apres), pli: copie(e.apres), pli_rang: l.rang, depart: copie(e.apres), alerte: null };
        continue;
      }
      if (!etats[e.espace]) throw new Error(`example: ${l.entree.id} writes « ${e.espace} », which no entry created`);
      toucher(e.espace, l.geste);
    }
    // An entry that replaces another makes the spaces the replaced one and its daughters wrote fold again: their version moves too.
    if (l.entree.remplace !== undefined) {
      for (const x of lignes) {
        if (x.entree.id === l.entree.remplace || (x.rang < l.rang && x.entree.cause === l.entree.remplace)) for (const e of x.entree.ecarts) toucher(e.espace, l.geste);
      }
    }
    // An undo and a redo change what counts in the spaces their target wrote: their version moves too.
    if (l.entree.sorte === 'table/socle:annuler' || l.entree.sorte === 'table/socle:retablir') {
      let visee = parId.get(l.entree.cible ?? '');
      if (visee?.entree.sorte === 'table/socle:annuler') visee = parId.get(visee.entree.cible ?? '');
      for (const e of visee?.entree.ecarts ?? []) toucher(e.espace, l.geste);
    }
  }
  // The state of each document: its start, then the deltas that count at the end of the journal, in order.
  for (const [espace, doc] of Object.entries(etats)) {
    let etat = copie(doc.pli);
    for (const l of lignes) {
      if (l.rang <= doc.pli_rang || motifs.has(l.entree.id)) continue;
      for (const e of l.entree.ecarts) if (e.espace === espace) etat = appliquer(etat, e);
    }
    doc.etat = etat;
    doc.version = 1 + (touches.get(espace)?.size ?? 0);
  }
  return etats;
}

/** The commands of these rows AS THEY WERE SENT: one batch per gesture, the mother of each gesture only. */
function commandesEnvoyees(lignes: readonly Ligne[]): CommandeEnvoyee[][] {
  const lots: CommandeEnvoyee[][] = [];
  let geste = -1;
  for (const l of lignes) {
    if (l.geste === geste) continue;
    geste = l.geste;
    const e = l.entree;
    const cause = e.cause;
    lots.push([{
      sorte: e.sorte, forme: e.forme, donnees: e.donnees,
      ...(l.espace ? { espace: l.espace } : {}), ...(e.remplace ? { remplace: e.remplace } : {}), ...(cause ? { cause } : {}),
      ...(e.acteur.pour ? { pour: e.acteur.pour } : {}),
    }]);
  }
  return lots;
}

/** The rows of a journal as the GM reads them: whether each counts (else why), the names it cites, its sentence. */
function lignesLues(lignes: readonly Ligne[], toutes: readonly Ligne[]): LigneJournal[] {
  const motifs = neComptentPlus(toutes);
  return lignes.map((l) => ({
    rang: l.rang, entree: l.entree, compte: !motifs.has(l.entree.id), pourquoi: motifs.get(l.entree.id) ?? null, refus: null, noms: l.noms, phrase: l.phrase,
  }));
}

/** What a game system brings to the example: its elements, its modules, its files, its views, and the WHOLE order of the evening. */
export interface ApportExemple {
  /** The elements of the genres the tool brings, after those of the core. */
  elements: ElementPaquet[];
  /** The session modules of the tool, with their rules and shape versions. */
  modules: VersionModule[];
  /** The ready starts of those who may walk in without notice. */
  reserve: Paquet['reserve'];
  /** The share of each tool in the package, by tool key. */
  contributions: Record<string, unknown>;
  /** More files of the media library (portraits), by key. */
  fichiers: Record<string, FichierExemple>;
  /** Whose picture is which of these files: a participant, or a lore sheet. */
  portraits: Record<string, string>;
  /** The gestures of the evening played online (pen of the server), in order: those of the core and those of the tool. */
  deroule: GesteExemple[];
  /** The gestures played afterwards on the device, under the lease. */
  suite: GesteExemple[];
  /** The players' screen at named moments; `fin` is the screen at the end of the package, `suite` after what the device played. */
  vues: Record<string, VueTable> & { fin: VueTable; suite: VueTable };
}

/** One gesture played on the device: its rows as the local base files them, and the state documents it touched, afterwards. */
export interface GesteSuiteExemple {
  lignes: { rang: number; n: number; id: string; entree: Entree; public: PartPublique | null }[];
  etats: Record<string, EtatPaquet>;
}

/**
 * The example session, whole.
 *
 * - `paquet`: the package as the server gives it when the session is taken away (`schemaPaquet`); its journal is the
 *   evening played online, its states are the fold of that journal.
 * - `lignes`: that journal as the GM reads it (`schemaLigneJournal`); `commandes`: its gestures as the screens SENT them,
 *   one batch per gesture (`schemaCommandeEnvoyee`).
 * - `bail`: the lease the device took (`schemaBail`).
 * - `vues`: the players' screen at named moments (`schemaVueTable`); `jetons`: the print of the file behind each media token.
 * - `fichiers`: the files of the media library the example cites, by key.
 * - `suite`: what the device plays under the lease: gesture by gesture; all its rows as read; its commands; EVERY state
 *   document afterwards; the players' screen is `vues.suite`; and the upload that brings it back with its answer
 *   (`schemaRemontee`, `schemaRemonteeReponse`).
 */
export interface SeanceExemple {
  univers: number;
  paquet: Paquet;
  lignes: LigneJournal[];
  commandes: CommandeEnvoyee[][];
  bail: Bail;
  vues: Record<string, VueTable> & { fin: VueTable; suite: VueTable };
  jetons: Record<string, string>;
  fichiers: Record<string, FichierExemple>;
  suite: {
    gestes: GesteSuiteExemple[];
    lignes: LigneJournal[];
    commandes: CommandeEnvoyee[][];
    etats: Record<string, EtatPaquet>;
    remontee: Remontee;
    remontee_reponse: RemonteeReponse;
  };
}

/** The two modules of the core, as a package names them. */
export const MODULES_SOCLE_EXEMPLE: VersionModule[] = [{ cle: 'table/socle', regles: 1, forme: 1 }, { cle: 'table/fil', regles: 1, forme: 1 }];

/** Composes the example session from the share of the core (this file) and the share of a game system. */
export function composerSeanceExemple(apport: ApportExemple): SeanceExemple {
  const fichiers = { ...FICHIERS_SOCLE_EXEMPLE, ...apport.fichiers };
  const media = (cle: string): string => {
    const f = fichiers[cle];
    if (!f) throw new Error(`example: no file « ${cle} »`);
    return f.sha256;
  };
  const curseur: Curseur = { rang: 0, secondes: 0, soiree: 0, scene: null, geste: 0, etiquettes: new Map() };
  const enLigne = ecrire(apport.deroule, PLUME_SERVEUR, 'ecran', curseur);
  const etats = plierExemple(enLigne);
  const fil = etats[FIL]?.etat as EtatFil;
  const dernierRang = curseur.rang;

  const paquet: Paquet = {
    version_format: VERSION_FORMAT,
    version_kanevas: '0.70.0',
    empreinte: EMPREINTE_PAQUET_EXEMPLE,
    seance: ENTETE_EXEMPLE,
    scenarios: SCENARIOS_EXEMPLE,
    scenes: SCENES_EXEMPLE.map((s) => ({
      cle: s.cle, position: s.position, titre: s.titre, section: s.section, html: s.html,
      sons: s.sons.map((x) => ({ ...x, media: media(x.cle) })),
      fichiers: s.fichiers.map((cle) => ({ cle, media: media(cle), nom: fichiers[cle]!.nom })),
    })),
    elements: [...ELEMENTS_SOCLE_EXEMPLE, ...apport.elements],
    participants: Object.entries(fil.participants).map(([cle, p]) => ({ cle, pid: p.pid, genre: p.genre, nom: p.nom })),
    reserve: apport.reserve,
    modules: [...MODULES_SOCLE_EXEMPLE, ...apport.modules],
    etats,
    journal: { dernier_rang: dernierRang, entrees: enLigne.map((l) => ({ rang: l.rang, entree: l.entree, public: l.public })) },
    contributions: apport.contributions,
    artefacts: [{ cle: ARTEFACT_EXEMPLE, media: media(ARTEFACT_EXEMPLE), manifeste: MANIFESTE_EXEMPLE, contenu: CONTENU_ARTEFACT_EXEMPLE }],
    // Every picture by its key, the portraits no scene lists included; a sound is named by its scene, an archive by its display.
    fichiers: Object.entries(fichiers).filter(([, f]) => f.type.startsWith('image/')).map(([cle, f]) => ({ cle, media: f.sha256, nom: f.nom })),
    portraits: { 'osric-tallow': 'portrait-osric-tallow', ...apport.portraits },
    medias: Object.values(fichiers).map((f) => ({
      sha256: f.sha256, taille: f.taille, type: f.type, extension: f.extension,
      adresse: `/api/v1/univers/${UNIVERS_EXEMPLE}/outils/table/seance/seances/${CLE_SEANCE_EXEMPLE}/medias/${f.sha256}`,
    })),
    manques: MANQUES_EXEMPLE,
  };

  // What the device plays next, under its lease: its own pen, its own count, the ranks that follow.
  const avant = curseur.geste;
  const prisLe = heureExemple(curseur.secondes + 1800);
  curseur.secondes += 3600;
  const surAppareil = ecrire(apport.suite, PLUME_BAIL_EXEMPLE, 'app', curseur);
  const tout = [...enLigne, ...surAppareil];
  const gestes: GesteSuiteExemple[] = [];
  for (let g = avant + 1; g <= curseur.geste; g += 1) {
    const duGeste = surAppareil.filter((l) => l.geste === g);
    const apres = plierExemple(tout.filter((l) => l.geste <= g));
    const espaces = new Set(duGeste.flatMap((l) => l.entree.ecarts.map((e) => e.espace)));
    gestes.push({
      lignes: duGeste.map((l) => ({ rang: l.rang, n: Number(l.entree.id.split('.')[1]), id: l.entree.id, entree: l.entree, public: l.public })),
      etats: Object.fromEntries([...espaces].map((espace) => [espace, apres[espace]!])),
    });
  }
  const etatsApres = plierExemple(tout);

  return {
    univers: UNIVERS_EXEMPLE,
    paquet,
    lignes: lignesLues(enLigne, enLigne),
    commandes: commandesEnvoyees(enLigne),
    bail: { bail: PLUME_BAIL_EXEMPLE, appareil: APPAREIL_EXEMPLE, statut: 'actif', depuis_rang: dernierRang, dernier_n: 0, pris_le: prisLe, rendu_le: null },
    vues: apport.vues,
    jetons: Object.fromEntries(Object.values(fichiers).map((f) => [f.jeton, f.sha256])),
    fichiers,
    suite: {
      gestes,
      lignes: lignesLues(surAppareil, tout),
      commandes: commandesEnvoyees(surAppareil),
      etats: etatsApres,
      remontee: {
        version_format: VERSION_FORMAT, bail: PLUME_BAIL_EXEMPLE, empreinte_paquet: EMPREINTE_PAQUET_EXEMPLE, depuis_n: 0,
        entrees: surAppareil.map((l) => ({ n: Number(l.entree.id.split('.')[1]), entree: JSON.stringify(l.entree), public: l.public ? JSON.stringify(l.public) : null })),
        etats: Object.fromEntries(Object.entries(etatsApres).map(([espace, doc]) => [espace, JSON.stringify(doc)])),
        fin: true,
      },
      remontee_reponse: { bail: PLUME_BAIL_EXEMPLE, rangees_en: 'seance', recues: surAppareil.length, inchangees: 0, non_pliees: 0, dernier_n: surAppareil.length, avertissements: [] },
    },
  };
}
