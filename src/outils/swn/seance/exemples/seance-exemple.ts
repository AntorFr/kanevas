// THE EXAMPLE SESSION, COMPLETE (session model § 13; plan § 3): `SEANCE_EXEMPLE`. INVENTED from end to end: « La balise
// muette », an evening of science fiction that belongs to no campaign. Four characters dock at a silent relay, get through
// a quay, fight on the ground, fight in space and race through a field of wrecks.
//
// This file holds the share of the GAME SYSTEM (states of the characters, of the NPCs and of the ships, the three episodes,
// their elements, the catalogue) and composes it with the share of the core
// (`src/outils/table/seance/exemples/seance-exemple.ts`, which says what is real and what is not, and why there are two
// files). The package it gives passes `schemaPaquet`; it is filed as JSON beside the core share (`paquet.json`).
//
// ┌──────────────────────────────────────────────────────────────────────────────────────────────────────────────────┐
// │ NOTHING IS PROVISIONAL ANY MORE. Each episode module has fixed its share: what this file writes under `swn/sol`, │
// │ `swn/espace` and `swn/course` (state documents, data of commands, sentences, measures, public parts, what an     │
// │ episode shows the table) comes from the module itself, and the three genres of element have their schema.        │
// │ `PROVISOIRE_EXEMPLE` stays, empty, for the test that reads it: a new episode module would be named there first.  │
// │ FIXED, and checked by a test: the profiles (`schemaProfil`), the combat sheets (`schemaFicheCombat`) and the     │
// │ resolved ones (`schemaCombatResolu`); the three rule entities, the ground fight, the space fight, the race,      │
// │ their commands (`FIXES_EXEMPLE`), and the elements they open on (`GENRES_FIXES_EXEMPLE`).                        │
// └──────────────────────────────────────────────────────────────────────────────────────────────────────────────────┘
import type { ElementLu, EntreeDecidee, Hasard, Lecture } from '../../../table/seance/contrat.js';
import { appliquerEcart } from '../../../table/seance/ecarts.js';
import type { ElementPaquet } from '../../../table/seance/paquet.js';
import {
  FICHIERS_SOCLE_EXEMPLE, FIL, GESTES_SOCLE_EXEMPLE, SCENES, VUES_SOCLE_EXEMPLE, composerSeanceExemple, ens, fichierExemple, gesteEpisodeCreer,
  gesteOuvrir, nb, nomTireExemple, nomsExemple, PARTICIPANTS_EXEMPLE, pidExemple, val,
  type EntreeExemple, type FichierExemple, type GesteExemple, type SeanceExemple,
} from '../../../table/seance/exemples/seance-exemple.js';
import type { ParticipantFil, VueTable } from '../../../table/seance/types-fil.js';
import { espace as moduleEspace, MODULE_ESPACE, type ContexteEspace } from '../espace.js';
import { ecartsDeclencheur, pnj as modulePnj, type AmorcePnj, type ContextePnj, type EtatPnj } from '../pnj.js';
import { course as moduleCourse, type VueCourse } from '../course.js';
import type { EtatCourse, LectureCourse } from '../course-regles.js';
import type { ElementCourse } from '../elements-course.js';
import type { CombatResolu, FicheCombat } from '../types-combat.js';
import type { Profil } from '../types-profil.js';
import { vaisseau as moduleVaisseau, type AmorceVaisseau, type CampVaisseau } from '../vaisseau.js';

/**
 * What is provisional in this file: the episode modules, whose state and commands are fixed by the slice that writes each of
 * them, and the genres of element not yet schematised.
 */
export const PROVISOIRE_EXEMPLE = {
  modules: [] as readonly string[],
  genres: [] as readonly string[],
  contributions: ['swn/seance', 'swn/personnages'],
} as const;

/**
 * The modules whose state and commands are FIXED: what this file writes for them comes from the module itself, or a test
 * replays it (`pj.test.ts` checks the states, the start and the two gestures written here; `pnj.ts` and `vaisseau.ts` make the
 * states written here, and their tests play the gestures again; `sol.test.ts` plays the whole ground fight on the core). The entries
 * of the space fight are those `espace.ts` decides, with the dice and the names written here; `course.ts` writes every entry of the
 * race here.
 */
export const FIXES_EXEMPLE = ['swn/pj', 'swn/pnj', 'swn/vaisseau', 'swn/sol', 'swn/espace', 'swn/course'] as const;
/** The genres of element of the tool that have their schema. */
export const GENRES_FIXES_EXEMPLE = ['swn/rencontre', 'swn/engagement', 'swn/course'] as const;

// ───────────────────────────────────────────────────────────── keys

const ILSE = 'pj.ilse-varn';
const DORIAN = 'pj.dorian-hale';
const MINA = 'pj.mina-ostrow';
const TEO = 'pj.teo-brandt';
const COLIBRI = 'vaisseau.le-colibri';
/** The ground fight: its element, its episode. */
const SOL = 'embuscade-au-relais';
const GARDES = `${SOL}.gardes`;
const RHEA = 'pnj.rhea-maddox';
/** The space fight. */
const ACCROCHAGE = 'accrochage';
const MANTE = 'vaisseau.la-mante';
/** The race. */
const COURSE = 'course-des-epaves';

const E_SOL = `episode:${SOL}`;
const E_ACCROCHAGE = `episode:${ACCROCHAGE}`;
const E_COURSE = `episode:${COURSE}`;
const entite = (cle: string): string => `entite:${cle}`;

/** The three participants born in play, as the thread files them. The squad lives one episode; the two named ones stay. */
const NES: Record<string, ParticipantFil> = {
  [GARDES]: { nom: 'Gardes du relais', genre: 'swn/pnj', pid: nomTireExemple(16), portee: 'episode', episode: SOL, source: { outil: 'swn/seance', cle: 'gardes-du-relais', id: null }, retire: false, sorti: null },
  [RHEA]: { nom: 'Rhea Maddox', genre: 'swn/pnj', pid: nomTireExemple(17), portee: 'seance', episode: null, source: { outil: 'swn/seance', cle: 'rhea-maddox', id: null }, retire: false, sorti: null },
  [MANTE]: { nom: 'La Mante', genre: 'swn/vaisseau', pid: nomTireExemple(18), portee: 'seance', episode: null, source: { outil: 'swn/seance', cle: 'la-mante', id: null }, retire: false, sorti: null },
};
/** The alias of the squad in the ground fight: how the table names a participant shown as a shape. */
const ALIAS_GARDES = nomTireExemple(31);
/** The names of the ground fight, as the core draws them: those born with it, then those already in the session. */
const ALIAS_SOL = { [GARDES]: ALIAS_GARDES, [RHEA]: nomTireExemple(32), [ILSE]: nomTireExemple(33), [DORIAN]: nomTireExemple(34), [MINA]: nomTireExemple(35), [TEO]: nomTireExemple(36) };
/** The names of the space fight: the ship born with it, then the ship of the players. */
const ALIAS_ACCROCHAGE = { [MANTE]: nomTireExemple(37), [COLIBRI]: nomTireExemple(38) };
const noms = (...cles: string[]): Record<string, string> => ({ ...nomsExemple(...cles.filter((c) => !NES[c])), ...Object.fromEntries(cles.filter((c) => NES[c]).map((c) => [c, NES[c]!.nom])) });

// ───────────────────────────────────────────────────────────── the catalogue: profiles and combat sheets (FIXED shapes)

/** The two profiles of the example, as the catalogue stores them (`schemaProfil`): a squad, and a named NPC bound to her lore sheet. */
export const PROFILS_EXEMPLE: Record<string, { nom: string; resume: string; donnees: Profil }> = {
  'gardes-du-relais': {
    nom: 'Gardes du relais', resume: 'Miliciens du relais ; escouade, 1 DV',
    donnees: {
      v: 1, espece: 'humain', appartient: ['relais-kestrel'], dv: 1, ca: 13, attaque: 1, bonus_degats: 0, deplacement_m: 10, moral: 8, competence: 1, sauvegarde: 15,
      escouade: { defaut: 4, max: 8 },
      actions: [
        { cle: 'fusil', nom: 'Fusil du relais', t: 'arme', arme: 'fusil-du-relais', portee_m: 100 },
        { cle: 'matraque', nom: 'Matraque', t: 'naturelle', degats: '1d4' },
      ],
      declencheurs: [{ cle: 'debandade', nom: 'Débandade', quand: { t: 'effectif_sous', fraction: 0.5 }, tactique: 'Ils décrochent vers la passerelle.' }],
      tactique: 'Tiennent la passerelle et tirent à couvert.',
      butin: [{ nom: 'Cellules d’énergie', qte: 2 }, { nom: 'Solde du mois', credits: 40 }],
    },
  },
  'rhea-maddox': {
    nom: 'Rhea Maddox', resume: 'Celle qui tient le relais ; 4 DV',
    donnees: {
      v: 1, espece: 'humain', fiche: 'rhea-maddox', appartient: ['relais-kestrel'], portrait: 'portrait-rhea-maddox',
      dv: 4, pv_fixe: 20, ca: 15, attaque: 5, bonus_degats: 1, deplacement_m: 10, moral: 10, competence: 2, sauvegarde: 13,
      ressources: [{ cle: 'ecran', nom: 'Écran de ceinture', genre: 'reserve', max: 6, absorbe: true, recharge: 'combat' }],
      actions: [
        { cle: 'pistolet', nom: 'Pistolet court', t: 'arme', arme: 'pistolet-court', fois: 2, portee_m: 30 },
        { cle: 'ordre', nom: 'Ordre bref', t: 'pouvoir', effets: [{ t: 'texte', dit: 'Une escouade alliée agit aussitôt.' }], cible: 'allies', limite: { usages: 1, par: 'combat' } },
      ],
      declencheurs: [{ cle: 'fuite', nom: 'Fuite vers La Mante', quand: { t: 'pv_sous', fraction: 0.5 }, tactique: 'Elle court au hangar.' }],
      traits: [{ cle: 'sang-froid', nom: 'Sang-froid', texte: 'Ne teste pas le moral tant qu’un garde est debout.' }],
      tactique: 'Reste derrière ses gardes et vise celui qui parle.',
    },
  },
};

/** The three combat sheets of the example, as the catalogue stores them (`schemaFicheCombat`): one computed from a design, two typed in. */
export const FICHES_COMBAT_EXEMPLE: Record<string, { nom: string; donnees: FicheCombat }> = {
  'le-colibri': { nom: 'Le Colibri', donnees: { v: 1, fiche: 'le-colibri', portrait: 'portrait-le-colibri', coque: { source: 'conception', conception: 'le-colibri' }, equipage: { genre: 'joueurs' } } },
  'la-mante': {
    nom: 'La Mante',
    donnees: {
      v: 1, fiche: 'la-mante', appartient: ['relais-kestrel'], portrait: 'portrait-la-mante',
      coque: { source: 'saisie', classe: 'fregate', pv: 25, ca: 14, armure: 5, vitesse: 3, armes: [{ cle: 'lance-a-ions', nom: 'Lance à ions', degats: '3d6', perforant: 10, traits: ['chauffe'] }], systemes: ['brouilleur'] },
      variantes: [{ nom: 'Écrans levés', ca: 16, vitesse: 2 }],
      equipage: { genre: 'pnj', pc: 4, competence: 2, initiative: 1, bonus: { 'lance-a-ions': 5 }, niveau: 'aguerri' },
    },
  },
  'le-butor': {
    nom: 'Le Butor',
    donnees: {
      v: 1,
      coque: { source: 'saisie', classe: 'chasseur', pv: 12, ca: 16, armure: 2, vitesse: 5, armes: [{ cle: 'canon-leger', nom: 'Canon léger', degats: '1d8' }] },
      equipage: { genre: 'pnj', pc: 3, competence: 1 },
    },
  },
};

/** The same three sheets RESOLVED (`schemaCombatResolu`): every figure in full, as the session freezes them. */
export const COMBATS_RESOLUS_EXEMPLE: Record<string, CombatResolu> = {
  'le-colibri': {
    v: 1, origine: 'conception', conception: 'le-colibri', classe: 'fregate', pv: 20, ca: 16, armure: 5, vitesse: 4, rang_moteur: 1,
    armes: [{ id: 'canon-jumele', cle: 'canon-jumele', nom: 'Canon jumelé', degats: '2d6', perforant: 5, traits: [] }],
    systemes: [{ id: 'baie-de-soin', nom: 'Baie de soin' }, { id: 'soute-blindee', nom: 'Soute blindée' }],
    variantes: [], equipage: { genre: 'joueurs' }, fiche: 'le-colibri', portrait: 'portrait-le-colibri',
  },
  'la-mante': {
    v: 1, origine: 'saisie', conception: null, classe: 'fregate', pv: 25, ca: 14, armure: 5, vitesse: 3, rang_moteur: null,
    armes: [{ id: 'lance-a-ions', cle: 'lance-a-ions', nom: 'Lance à ions', degats: '3d6', perforant: 10, traits: ['chauffe'] }],
    systemes: [{ id: 'brouilleur', nom: 'brouilleur' }],
    variantes: [{ nom: 'Écrans levés', ca: 16, vitesse: 2 }],
    equipage: { genre: 'pnj', pc: 4, competence: 2, initiative: 1, bonus: { 'lance-a-ions': 5 }, niveau: 'aguerri' }, fiche: 'la-mante', portrait: 'portrait-la-mante',
  },
  'le-butor': {
    v: 1, origine: 'saisie', conception: null, classe: 'chasseur', pv: 12, ca: 16, armure: 2, vitesse: 5, rang_moteur: null,
    armes: [{ id: 'canon-leger', cle: 'canon-leger', nom: 'Canon léger', degats: '1d8', perforant: 0, traits: [] }],
    systemes: [], variantes: [], equipage: { genre: 'pnj', pc: 3, competence: 1 },
  },
};

// ───────────────────────────────────────────────────────────── the starts of the entities (PROVISIONAL shapes)

/** The start of a character as its adaptor reads it (`schemaAmorcePj`): nothing is unfolded yet. */
const amorcePj = (cle: string, id: number, classe: string, credits: number, equipement: { ligne: number; id: string; qte: number }[]) => ({
  source: { outil: 'swn/personnages', cle, id, version: 12, version_jeu: 31, catalogue: '4.2', reglages: '1' },
  histoire: { classe, niveaux: [], equipement, ligne_suivante: equipement.length + 1 },
  xp: 3, credits, libre: false, jeu: {},
});
/**
 * The state of a character at the opening (`schemaEtatPj`). The figures are laid by hand: the catalogue of the example holds no
 * character entry to compute them from.
 */
const pj = (cle: string, id: number, classe: string, pvMax: number, effortMax: number, credits: number, equipement: { ligne: number; id: string; qte: number }[]) => ({
  ...amorcePj(cle, id, classe, credits, equipement),
  derive: {
    pv_max: pvMax, effort_max: effortMax, tension_max: 11, credits_plancher: -credits, charges: {},
    stock: Object.fromEntries(equipement.map((e) => [String(e.ligne), { plancher: -e.qte }])),
  },
  jeu: { pv_actuels: pvMax, tension: 0, effort_engage: { scene: 0, jour: 0 }, lignes: Object.fromEntries(equipement.map((e) => [String(e.ligne), { etat: 'pret' }])) },
  scene_effort: null,
  stock: Object.fromEntries(equipement.map((e) => [String(e.ligne), { delta: 0 }])), credits_delta: 0, usages: {},
  reperes: {
    '/jeu/pv_actuels': { seance: pvMax, fiche: pvMax }, '/jeu/tension': { seance: 0, fiche: 0 },
    '/jeu/effort_engage/scene': { seance: 0, fiche: 0 }, '/jeu/effort_engage/jour': { seance: 0, fiche: 0 },
    ...Object.fromEntries(equipement.map((e) => [`/jeu/lignes/${e.ligne}/etat`, { seance: 'pret', fiche: 'pret' }])),
  },
});

/** The profiles and the weapons they name, as the package carries them (`ContextePnj`). */
const CONTEXTE_PNJ: ContextePnj = {
  catalogue: '4.2', profils: Object.fromEntries(Object.entries(PROFILS_EXEMPLE).map(([cle, p]) => [cle, { nom: p.nom, version: 2, donnees: p.donnees }])),
  armes: { 'fusil-du-relais': { nom: 'Fusil du relais', degats: '1d10', portee: '100/300' }, 'pistolet-court': { nom: 'Pistolet court', degats: '1d6', portee: '30/100' } },
};
/** The starts of the squad and of its chief, and the states their module makes of them. */
const AMORCE_GARDES: AmorcePnj = { profil: 'gardes-du-relais', nombre: 4, nom: 'Gardes du relais', camp: 'ennemi' };
const AMORCE_RHEA: AmorcePnj = { profil: 'rhea-maddox', camp: 'ennemi', ajustements: { moral: 11 } };
const etatPnj = (amorce: AmorcePnj): EtatPnj => modulePnj.vide(amorce, CONTEXTE_PNJ);

/** The start of a ship: its combat sheet resolved, its lore sheet when it has one, and who the encounter seats at which posts. */
const amorceVaisseau = (combat: string, camp: CampVaisseau, id: number | null, equipiers: Record<string, string[]> = {}): AmorceVaisseau => {
  const resolu = COMBATS_RESOLUS_EXEMPLE[combat]!;
  return {
    nom: FICHES_COMBAT_EXEMPLE[combat]!.nom, camp, combat: resolu,
    source: { outil: 'swn/seance', cle: combat, fiche: resolu.fiche ?? null, id, version: 3, version_etat: null },
    etat: null,
    ajustements: { equipiers: Object.entries(equipiers).map(([participant, postes]) => ({ participant, postes })) },
  };
};
const AMORCE_COLIBRI = amorceVaisseau('le-colibri', 'joueurs', 12, { [ILSE]: ['passerelle'], [DORIAN]: ['artillerie'], [TEO]: ['ingenierie'], [MINA]: ['comms'] });
const AMORCE_MANTE = amorceVaisseau('la-mante', 'ennemi', 13);
/** The state a ship starts with, as its module makes it. */
const etatVaisseau = (amorce: AmorceVaisseau) => moduleVaisseau.vide(amorce, undefined);

/** The starts of the five participants of the opening, by key, with the entity module that owns each. PROVISIONAL shapes. */
const DEPARTS = {
  [ILSE]: { module: 'swn/pj', forme: 1, etat: pj('ilse-varn', 41, 'expert', 14, 0, 220, [{ ligne: 1, id: 'pistolet-court', qte: 1 }, { ligne: 2, id: 'combinaison', qte: 1 }]) },
  [DORIAN]: { module: 'swn/pj', forme: 1, etat: pj('dorian-hale', 42, 'guerrier', 22, 0, 90, [{ ligne: 1, id: 'fusil-d-assaut', qte: 1 }, { ligne: 2, id: 'grenade', qte: 2 }]) },
  [MINA]: { module: 'swn/pj', forme: 1, etat: pj('mina-ostrow', 43, 'psychique', 11, 3, 150, [{ ligne: 1, id: 'trousse-de-soin', qte: 1 }]) },
  [TEO]: { module: 'swn/pj', forme: 1, etat: pj('teo-brandt', 44, 'expert', 12, 0, 310, [{ ligne: 1, id: 'outils', qte: 1 }, { ligne: 2, id: 'pistolet-court', qte: 1 }]) },
  [COLIBRI]: { module: 'swn/vaisseau', forme: 1, etat: etatVaisseau(AMORCE_COLIBRI) },
};

// ───────────────────────────────────────────────────────────── the elements the game system brings (PROVISIONAL shapes)

/** The race of the example, as its genre checks it (`schemaElementCourse`). */
const ELEMENT_COURSE: ElementCourse = {
  titre: 'La course des épaves',
  bareme: [5, 3, 1], zero_pv: { points: 2, pv: 5 },
  concurrents: [
    { cle: 'colibri', nom: 'Le Colibri', source: { participant: COLIBRI }, a_nous: true },
    { cle: 'mante', nom: 'La Mante', source: { combat: 'la-mante' }, bonus_course: 1, profil: 'champion' },
    { cle: 'butor', nom: 'Le Butor', source: { combat: 'le-butor' }, seul: true },
  ],
  etapes: [
    { cle: 'carcasse', titre: 'La carcasse du cargo', court: 'Cargo', scene: SCENES.sillage, lire: 'La coque éventrée d’un cargo barre le passage : la contourner, ou passer dedans.', obstacle: 'la carcasse', drapeaux: {}, routes: [{ cle: 'large', nom: 'Au large', bonus: 0 }, { cle: 'dedans', nom: 'Dedans', bonus: 2, choc: 12 }] },
    { cle: 'nuee', titre: 'La nuée', court: 'Nuée', scene: SCENES.sillage, infos: 'Les débris fins aveuglent les capteurs.', drapeaux: { aveugle: true, caisses: 2 }, routes: [{ cle: 'large', nom: 'Au large', bonus: 0 }] },
  ],
  cartes: [
    { cle: 'poussee', nom: 'Poussée', texte: '+2 au jet de course de cette étape.', effet: { t: 'jet', n: 2 } },
    { cle: 'ecran-de-debris', nom: 'Écran de débris', texte: '+2 de CA jusqu’à la fin de l’étape.', effet: { t: 'ca', n: 2 } },
  ],
};

/**
 * The elements of the three genres the tool brings, after § 7.5 of the session model. PROVISIONAL, but for the race: the two
 * others have no schema yet.
 */
const ELEMENTS: ElementPaquet[] = [
  {
    cle: SOL, genre: 'swn/rencontre', section: 'le-relais-kestrel', position: 100, forme: 1, version: 1,
    donnees: {
      titre: 'Embuscade au relais',
      lignes: [
        { cle: 'gardes', profil: 'gardes-du-relais', nom: 'Gardes du relais', nombre: 4, camp: 'ennemi', vue: 'silhouette', arme: 'fusil' },
        { cle: 'maddox', pnj: 'rhea-maddox', camp: 'ennemi', vue: 'portrait', ajustements: { moral: 11 } },
      ],
    },
  },
  {
    cle: ACCROCHAGE, genre: 'swn/engagement', section: 'le-sillage', position: 101, forme: 1, version: 1,
    donnees: {
      titre: 'Accrochage dans le sillage',
      lignes: [
        {
          cle: 'colibri', source: { participant: COLIBRI }, camp: 'joueurs', vue: 'portrait',
          equipiers: [{ participant: ILSE, postes: ['passerelle', 'capitaine'], capitaine_stellaire: true }, { participant: DORIAN, postes: ['artillerie'] }, { participant: TEO, postes: ['ingenierie'] }, { participant: MINA, postes: ['comms'] }],
        },
        { cle: 'mante', source: { combat: 'la-mante' }, nom: 'La Mante', camp: 'ennemi', vue: 'portrait', pc: 4, competence: 2, bonus: { 'lance-a-ions': 5 }, initiative: 1 },
      ],
    },
  },
  {
    cle: COURSE, genre: 'swn/course', section: 'le-sillage', position: 102, forme: 1, version: 1,
    donnees: ELEMENT_COURSE,
  },
];

// ───────────────────────────────────────────────────────────── the gestures of the game system (PROVISIONAL shapes)

const de = (faces: number, valeur: number) => ({ faces, valeur, garde: true });
// The names drawn by the ground fight: its shots, a state, the settlements. Kept bare: a command finds the entry that drew them.
const [TIR_1, TIR_2, TIR_3, ETAT_1] = [nomTireExemple(301), nomTireExemple(302), nomTireExemple(303), nomTireExemple(304)];
const [REGLE_1, REGLE_2, REGLE_3, REGLE_4] = [nomTireExemple(306), nomTireExemple(307), nomTireExemple(308), nomTireExemple(309)];

/** One entry of an episode: the space it aims at and `ou.episode` follow from the key of the episode. */
const dans = (episode: string, e: EntreeExemple): EntreeExemple => ({ espace: `episode:${episode}`, episode, ...e });

/** A character commits a point of Effort for the scene (entity `swn/pj`). */
const EFFORT_DE_MINA: GesteExemple[] = [[{
  sorte: 'swn/pj:effort', espace: entite(MINA), pour: MINA, donnees: { duree: 'scene', delta: 1 },
  ecarts: [nb(entite(MINA), '/jeu/effort_engage/scene', 1, [0, { chemin: '/derive/effort_max' }]), { espace: entite(MINA), chemin: '/scene_effort', g: 'valeur', avant: null, apres: SCENES.quai }],
  mesures: [{ nom: 'swn.effort_engage', valeur: 1, cible: MINA, ecart: 0 }],
  public: { table: null, soi: { [MINA]: { modele: 'swn.pj.effort', donnees: { duree: 'scene', delta: 1, engage: 1 } } } },
  dit: { modele: 'swn.pj.effort', donnees: { qui: MINA, duree: 'scene', delta: 1, engage: 1 } }, noms: noms(MINA), phrase: 'Mina Ostrow engage 1 point d’Effort pour la scène.',
}]];

const ligneSol = (vue: string, saisie: number, plus: object = {}) => ({ init: null, de: null, rang: null, present: true, vue, saisie, ...plus });
/** The ground fight as `naitre` lays it: in preparation, nobody has rolled. */
const SOL_DEPART = {
  phase: 'preparation', round: 0, pas: 0, courant: null,
  lignes: {
    [ILSE]: ligneSol('portrait', 1), [DORIAN]: ligneSol('portrait', 2), [MINA]: ligneSol('portrait', 3), [TEO]: ligneSol('portrait', 4),
    [GARDES]: ligneSol('silhouette', 5, { arme: 'fusil' }), [RHEA]: ligneSol('portrait', 6),
  },
  renforts: {}, tirs: {}, attentes: {}, etats: {}, nuages: {}, moral: {},
};
/** The initiative of a character: said at the table, or rolled by the app. The table reads it. */
const initiativeSol = (cle: string, nom: string, valeurDe: number, bonus: number, dite: boolean): EntreeExemple => {
  const jet = { des: dite ? null : [de(8, valeurDe)], total: valeurDe + bonus, source: dite ? 'table' as const : 'serveur' as const };
  return dans(SOL, {
    sorte: 'swn/sol:initiative', pour: cle, donnees: { qui: cle, ...(dite ? { de: valeurDe } : { lancer: true }) }, annulable: 'dernier',
    jets: [{ cle: 'initiative', formule: bonus === 0 ? '1d8' : `1d8+${bonus}`, bonus, ...jet, sujet: cle, famille: 'initiative' }],
    ecarts: [val(E_SOL, `/lignes/${cle}/init`, valeurDe + bonus), val(E_SOL, `/lignes/${cle}/de`, valeurDe), val(E_SOL, `/lignes/${cle}/rang`, null)],
    vues: { [cle]: 'portrait' },
    public: { table: { modele: 'swn.sol.initiative', donnees: { qui: pidExemple(cle), total: valeurDe + bonus, jets: [{ famille: 'initiative', ...jet, sujet: pidExemple(cle) }] } } },
    dit: { modele: 'swn.sol.initiative', donnees: { qui: cle, total: valeurDe + bonus } }, noms: noms(cle), phrase: `${nom}, initiative : ${valeurDe + bonus}.`,
  });
};
const PV_ESCOUADE: [number, { chemin: string }] = [0, { chemin: '/derive/pv_max' }];
const regleSol = (cle: string, r: object) => ({ cle, round: 1, sur: null, membre: null, degats: 0, perdu: 0, reaction: null, ...r });
const tirSol = (t: object) => ({ membre: null, naturel: null, round: 1, regle: null, ...t });
const jetSol = (cle: string, sujet: string, faces: number, valeurDe: number, bonus: number, arme: object = {}) => ({
  cle, formule: bonus === 0 ? `1d${faces}` : `1d${faces}+${bonus}`, des: [de(faces, valeurDe)], bonus, total: valeurDe + bonus, source: 'serveur' as const, sujet, famille: 'combat', ...arme,
});
const RELANCE = { pouvoir: 'ecran-reflexe', nom: 'Écran réflexe', de: 6, total: 7, ca: 11, touche: false, degats: 0 };

/**
 * The ground fight, from its creation to its end: order, shots, a defensive reroll (written IN the settlement it answers, which
 * the GM then settles anew in place of the first), a state laid, a rout. `sol.test.ts` plays these gestures on the real module.
 */
const COMBAT_AU_SOL: GesteExemple[] = [
  gesteEpisodeCreer({
    cle: SOL, module: 'swn/sol', forme: 1, element: SOL, titre: 'Embuscade au relais', scene: SCENES.relais, etat: SOL_DEPART, alias: ALIAS_SOL,
    nes: [
      { cle: GARDES, participant: NES[GARDES]!, module: 'swn/pnj', forme: 1, amorce: AMORCE_GARDES, etat: etatPnj(AMORCE_GARDES) },
      { cle: RHEA, participant: NES[RHEA]!, module: 'swn/pnj', forme: 1, amorce: AMORCE_RHEA, etat: etatPnj(AMORCE_RHEA) },
    ],
  }),
  [{
    sorte: 'table/fil:calque', donnees: { calque: 'ordre', pose: { genre: 'episode', episode: SOL } }, ecarts: [val(FIL, '/ecran/calques/ordre', { genre: 'episode', episode: SOL })],
    dit: { modele: 'fil.calque', donnees: { calque: 'ordre', pose: true } }, phrase: 'L’ordre du combat est montré aux joueurs.',
  }],
  [initiativeSol(DORIAN, 'Dorian Hale', 7, 1, true)],
  [initiativeSol(ILSE, 'Ilse Varn', 5, 0, false)],
  [initiativeSol(MINA, 'Mina Ostrow', 2, 1, false)],
  [initiativeSol(TEO, 'Teo Brandt', 2, 0, false)],
  [dans(SOL, {
    sorte: 'swn/sol:debuter', donnees: {}, repere: 'debut', annulable: 'dernier',
    jets: [
      { cle: `initiative.${GARDES}`, formule: '1d8', des: [de(8, 6)], bonus: 0, total: 6, source: 'serveur', sujet: GARDES, famille: 'initiative' },
      { cle: `initiative.${RHEA}`, formule: '1d8', des: [de(8, 4)], bonus: 0, total: 4, source: 'serveur', sujet: RHEA, famille: 'initiative' },
    ],
    ecarts: [
      val(E_SOL, '/phase', 'cours'), val(E_SOL, '/round', 1), val(E_SOL, '/pas', 1), val(E_SOL, '/courant', DORIAN),
      val(E_SOL, `/lignes/${GARDES}/init`, 6), val(E_SOL, `/lignes/${GARDES}/de`, 6), val(E_SOL, `/lignes/${RHEA}/init`, 4), val(E_SOL, `/lignes/${RHEA}/de`, 4),
    ],
    vues: { [GARDES]: 'silhouette', [RHEA]: 'portrait' },
    public: { table: { modele: 'swn.sol.debut', donnees: { round: 1 } } },
    dit: { modele: 'swn.sol.debut', donnees: { a: DORIAN, round: 1 } }, noms: noms(DORIAN), phrase: 'Le combat commence. Round 1. Au tour de Dorian Hale.',
  })],
  [dans(SOL, {
    sorte: 'swn/sol:tir_joueur', etiquette: 'tir-de-dorian', pour: DORIAN, donnees: { arme: 'fusil-d-assaut', toucher: 17, degats: 7 }, cles: [TIR_1],
    jets: [
      { cle: 'toucher', des: null, total: 17, source: 'table', sujet: DORIAN, famille: 'combat', sys: { arme: 'fusil-d-assaut' } },
      { cle: 'degats', des: null, total: 7, source: 'table', sujet: DORIAN, famille: 'combat', sys: { arme: 'fusil-d-assaut' } },
    ],
    ecarts: [val(E_SOL, `/tirs/${TIR_1}`, tirSol({ de: DORIAN, arme: 'fusil-d-assaut', nom: 'Fusil d’assaut', formule: '1d12+1', bonus: 5, toucher: 17, degats: 7 }))],
    vues: { [DORIAN]: 'portrait' },
    public: { table: { modele: 'swn.sol.tir', donnees: { de: pidExemple(DORIAN), jets: [17, 7].map((total) => ({ famille: 'combat', des: null, total, source: 'table', sujet: pidExemple(DORIAN) })) } } },
    dit: { modele: 'swn.sol.tir', donnees: { de: DORIAN, arme: 'Fusil d’assaut', toucher: 17, degats: 7 } }, noms: noms(DORIAN), phrase: 'Dorian Hale tire (Fusil d’assaut) : 17 pour toucher, 7 dégâts.',
  })],
  // The squad has 5 hit points a member: what the shot does beyond is lost.
  [dans(SOL, {
    sorte: 'swn/sol:regler', cause: 'tir-de-dorian', donnees: { tir: TIR_1, sur: { qui: GARDES, membre: 'm1' } }, cles: [REGLE_1],
    ecarts: [
      nb(entite(GARDES), '/membres/m1/pv', -7, PV_ESCOUADE), val(E_SOL, `/tirs/${TIR_1}/regle`, regleSol(REGLE_1, { res: 'applique', sur: GARDES, membre: 'm1', degats: 7, perdu: 5 })),
      val(E_SOL, `/moral/${GARDES}`, { seuil: 1, perte_round: 1, teste: false }),
    ],
    mesures: [{ nom: 'swn.pv_perdus', valeur: 5, sujet: DORIAN, cible: GARDES, ecart: 0 }],
    vues: { [DORIAN]: 'portrait', [GARDES]: 'silhouette' },
    public: { table: { modele: 'swn.sol.touche', donnees: { de: pidExemple(DORIAN), sur: ALIAS_GARDES, a_terre: true } } },
    dit: { modele: 'swn.sol.touche', donnees: { de: DORIAN, sur: GARDES, membre: 'm1', degats: 7, perdu: 5, tombe: true } }, noms: noms(DORIAN, GARDES),
    phrase: 'Dorian Hale touche Gardes du relais n° 1 : 7 dégâts, 5 PV perdus, à terre.',
  })],
  [dans(SOL, { sorte: 'swn/sol:suivant', donnees: { depuis_pas: 1 }, annulable: 'dernier', ecarts: [val(E_SOL, '/courant', GARDES), val(E_SOL, '/pas', 2)], dit: { modele: 'swn.sol.tour', donnees: { a: GARDES } }, noms: noms(GARDES), phrase: 'Au tour de Gardes du relais.' })],
  [dans(SOL, {
    sorte: 'swn/sol:attaquer', etiquette: 'tirs-des-gardes', donnees: { de: GARDES, membres: ['m2', 'm3'], arme: 'fusil' }, cles: [TIR_2, TIR_3],
    jets: [
      jetSol('toucher.1', GARDES, 20, 16, 1, { sys: { membre: 'm2', arme: 'fusil' } }), jetSol('degats.1', GARDES, 10, 6, 0),
      jetSol('toucher.2', GARDES, 20, 4, 1, { sys: { membre: 'm3', arme: 'fusil' } }), jetSol('degats.2', GARDES, 10, 3, 0),
    ],
    ecarts: [
      val(E_SOL, `/tirs/${TIR_2}`, tirSol({ de: GARDES, membre: 'm2', arme: 'fusil', nom: 'Fusil du relais', formule: '1d10', bonus: 1, toucher: 17, naturel: 16, degats: 6 })),
      val(E_SOL, `/tirs/${TIR_3}`, tirSol({ de: GARDES, membre: 'm3', arme: 'fusil', nom: 'Fusil du relais', formule: '1d10', bonus: 1, toucher: 5, naturel: 4, degats: 3 })),
    ],
    vues: { [GARDES]: 'silhouette' },
    dit: { modele: 'swn.sol.attaque', donnees: { de: GARDES, arme: 'Fusil du relais', tirs: 2 } }, noms: noms(GARDES), phrase: 'Gardes du relais, Fusil du relais : 2 tirs à régler.',
  })],
  [dans(SOL, {
    sorte: 'swn/sol:regler', etiquette: 'reglement-sur-mina', cause: 'tirs-des-gardes', donnees: { tir: TIR_2, sur: { qui: MINA } }, cles: [REGLE_2],
    ecarts: [nb(entite(MINA), '/jeu/pv_actuels', -6, [0, { chemin: '/derive/pv_max' }]), val(E_SOL, `/tirs/${TIR_2}/regle`, regleSol(REGLE_2, { res: 'applique', sur: MINA, degats: 6, perdu: 6 }))],
    mesures: [{ nom: 'swn.pv_perdus', valeur: 6, sujet: GARDES, cible: MINA, ecart: 0 }],
    vues: { [MINA]: 'portrait', [GARDES]: 'silhouette' },
    public: {
      table: { modele: 'swn.sol.touche', donnees: { de: ALIAS_GARDES, sur: pidExemple(MINA) } },
      soi: { [MINA]: { modele: 'swn.sol.touche_soi', donnees: { de: ALIAS_GARDES, sur: pidExemple(MINA), perdu: 6, reste: 5 } } },
    },
    dit: { modele: 'swn.sol.touche', donnees: { de: GARDES, de_membre: 'm2', sur: MINA, degats: 6, perdu: 6, tombe: false } }, noms: noms(GARDES, MINA), phrase: 'Gardes du relais n° 2 touche Mina Ostrow : 6 dégâts, 6 PV perdus.',
  })],
  // The answer of the player: a delta of the episode, daughter of the settlement. It gives no hit point back.
  [dans(SOL, {
    sorte: 'swn/sol:reaction', pour: MINA, cause: 'reglement-sur-mina', donnees: { tir: TIR_2, reglement: REGLE_2, reaction: 'ecran-reflexe' },
    jets: [{ ...jetSol('relance', GARDES, 20, 6, 1), seuil: 11 }],
    ecarts: [
      nb(entite(MINA), '/jeu/effort_engage/scene', 1, [0, { chemin: '/derive/effort_max' }]), val(entite(MINA), '/scene_effort', SCENES.relais),
      val(E_SOL, `/tirs/${TIR_2}/regle/reaction`, RELANCE),
    ],
    mesures: [{ nom: 'swn.effort_engage', valeur: 1, cible: MINA, ecart: 0 }],
    vues: { [MINA]: 'portrait', [GARDES]: 'silhouette' },
    public: { table: { modele: 'swn.sol.reaction', donnees: { qui: pidExemple(MINA), evite: true } } },
    dit: { modele: 'swn.sol.reaction', donnees: { qui: MINA, nom: 'Écran réflexe', total: 7, ca: 11, touche: false, degats: 0 } }, noms: noms(MINA),
    phrase: 'Mina Ostrow, Écran réflexe : 7 contre CA 11, manqué. Le tir est à régler de nouveau.',
  })],
  // The GM settles again, with that answer, in place of the first settlement: that one and its daughter no longer count.
  [dans(SOL, {
    sorte: 'swn/sol:regler', cause: 'tirs-des-gardes', remplace: 'reglement-sur-mina', donnees: { tir: TIR_2, sur: { qui: MINA }, reaction: RELANCE }, cles: [REGLE_3],
    ecarts: [
      nb(entite(MINA), '/jeu/effort_engage/scene', 1, [0, { chemin: '/derive/effort_max' }]), val(entite(MINA), '/scene_effort', SCENES.relais),
      val(E_SOL, `/tirs/${TIR_2}/regle`, regleSol(REGLE_3, { res: 'rate', sur: MINA, reaction: RELANCE })),
    ],
    mesures: [{ nom: 'swn.effort_engage', valeur: 1, cible: MINA, ecart: 0 }],
    vues: { [MINA]: 'portrait' },
    public: { table: { modele: 'swn.sol.rate', donnees: { de: ALIAS_GARDES } } },
    dit: { modele: 'swn.sol.rate', donnees: { de: GARDES, de_membre: 'm2', sur: MINA, degats: 0, perdu: 0, tombe: false, reaction: 'Écran réflexe' } }, noms: noms(GARDES, MINA), phrase: 'Gardes du relais n° 2 : manqué (Écran réflexe).',
  })],
  [dans(SOL, {
    sorte: 'swn/sol:regler', cause: 'tirs-des-gardes', donnees: { tir: TIR_3, rate: true }, cles: [REGLE_4], ecarts: [val(E_SOL, `/tirs/${TIR_3}/regle`, regleSol(REGLE_4, { res: 'rate' }))],
    public: { table: { modele: 'swn.sol.rate', donnees: { de: ALIAS_GARDES } } },
    dit: { modele: 'swn.sol.rate', donnees: { de: GARDES, membre: 'm3' } }, noms: noms(GARDES), phrase: 'Gardes du relais n° 3 : manqué.',
  })],
  ...GESTES_SOCLE_EXEMPLE.air,
  [dans(SOL, { sorte: 'swn/sol:suivant', donnees: { depuis_pas: 2 }, annulable: 'dernier', ecarts: [val(E_SOL, '/courant', ILSE), val(E_SOL, '/pas', 3)], dit: { modele: 'swn.sol.tour', donnees: { a: ILSE } }, noms: noms(ILSE), phrase: 'Au tour d’Ilse Varn.' })],
  [dans(SOL, {
    sorte: 'swn/sol:etat_poser', donnees: { sur: RHEA, etat: 'sonne', fin: { round: 2 } }, cles: [ETAT_1],
    ecarts: [val(E_SOL, `/etats/${ETAT_1}`, { etat: 'sonne', nom: 'Sonné', dit: 'Perd sa prochaine action.', fin: { round: 2 }, sur: RHEA, membre: null, de: null, pas: 3, round: 1 })],
    vues: { [RHEA]: 'portrait' },
    dit: { modele: 'swn.sol.etat_pose', donnees: { sur: RHEA, nom: 'Sonné', round: 2 } }, noms: noms(RHEA), phrase: 'Rhea Maddox : Sonné, jusqu’au round 2.',
  })],
  [{
    sorte: 'swn/pnj:pv', etiquette: 'coup-sur-rhea', espace: entite(RHEA), donnees: { membre: 'm1', delta: -17 },
    // The reserve that absorbs goes first; the hit points take the rest.
    ecarts: [nb(entite(RHEA), '/ressources/ecran/reste', -6, [0, { chemin: '/ressources/ecran/max' }]), nb(entite(RHEA), '/membres/m1/pv', -11, [0, { chemin: '/derive/pv_max' }])],
    mesures: [{ nom: 'swn.pv_perdus', valeur: 11, cible: RHEA, ecart: 1 }],
    dit: { modele: 'swn.pnj.pv', donnees: { qui: RHEA, membre: 'm1', perdu: 11, absorbe: 6, tombe: false } }, noms: noms(RHEA), phrase: 'Rhea Maddox : 11 PV perdus, 6 absorbés.',
  }],
  [dans(SOL, {
    sorte: 'swn/sol:declencher', cause: 'coup-sur-rhea', donnees: { qui: RHEA, declencheur: 'fuite' },
    ecarts: ecartsDeclencheur(etatPnj(AMORCE_RHEA), RHEA, 'fuite', { round: 1, episode: SOL }),
    vues: { [RHEA]: 'portrait' },
    dit: { modele: 'swn.sol.declencheur', donnees: { qui: RHEA, nom: 'Fuite vers La Mante', tactique: 'Elle court au hangar.' } }, noms: noms(RHEA), phrase: 'Rhea Maddox : Fuite vers La Mante. Elle court au hangar.',
  })],
  [dans(SOL, {
    sorte: 'swn/sol:test', donnees: { qui: GARDES, genre: 'moral' },
    jets: ([['m2', 5, 5], ['m3', 3, 4], ['m4', 2, 4]] as const).map(([m, a, b]) => ({ cle: `moral.${m}`, formule: '2d6', des: [de(6, a), de(6, b)], bonus: 0, total: a + b, source: 'serveur', sujet: GARDES, famille: 'moral', seuil: 8 })),
    ecarts: [val(E_SOL, `/moral/${GARDES}`, { seuil: 1, perte_round: 1, teste: true })],
    vues: { [GARDES]: 'silhouette' },
    dit: { modele: 'swn.sol.test', donnees: { qui: GARDES, genre: 'moral', seuil: 8, resultats: [{ membre: 'm2', total: 10 }, { membre: 'm3', total: 7 }, { membre: 'm4', total: 6 }] } }, noms: noms(GARDES),
    phrase: 'Gardes du relais, moral : n° 2 : 10, n° 3 : 7, n° 4 : 6 (seuil 8).',
  })],
  [{
    sorte: 'swn/pnj:fuite', espace: entite(GARDES), donnees: { en_fuite: true },
    ecarts: [val(entite(GARDES), '/membres/m2/fuite', true), val(entite(GARDES), '/membres/m3/fuite', true), val(entite(GARDES), '/membres/m4/fuite', true)],
    dit: { modele: 'swn.pnj.fuite', donnees: { qui: GARDES, membres: ['m2', 'm3', 'm4'], en_fuite: true } }, noms: noms(GARDES), phrase: 'Gardes du relais : 3 membres en fuite.',
  }],
  [{ sorte: 'table/socle:episode_clore', episode: SOL, donnees: { cle: SOL }, ecarts: [val(FIL, `/episodes/${SOL}/statut`, 'fini')], dit: { modele: 'socle.episode_clore', donnees: { titre: 'Embuscade au relais' } }, phrase: 'Épisode fini : Embuscade au relais.' }],
  [{ sorte: 'table/fil:calque', donnees: { calque: 'ordre', pose: null }, ecarts: [val(FIL, '/ecran/calques/ordre')], dit: { modele: 'fil.calque', donnees: { calque: 'ordre', pose: false } }, phrase: 'L’ordre du combat n’est plus montré.' }],
  [{
    sorte: 'table/socle:participant_sortir', donnees: { cle: GARDES, motif: 'fuite' }, ecarts: [val(FIL, `/participants/${GARDES}/sorti`, { motif: 'fuite' })],
    dit: { modele: 'socle.participant_sortir', donnees: { qui: GARDES, motif: 'fuite' } }, noms: noms(GARDES), phrase: 'Gardes du relais sortent du jeu : fuite.',
  }],
];

/** The starts of the ships, by the key of their combat sheet: what the tool hands the rules of the space fight. */
const VAISSEAUX_EXEMPLE: Record<string, AmorceVaisseau> = Object.fromEntries(Object.entries(COMBATS_RESOLUS_EXEMPLE).map(([cle, combat], i) => [cle, {
  nom: FICHES_COMBAT_EXEMPLE[cle]!.nom, combat, etat: null, source: { outil: 'swn/seance', cle, fiche: combat.fiche ?? null, id: combat.fiche == null ? null : 12 + i, version: 3, version_etat: null },
}]));

/** One gesture of the space fight: what is sent, the faces of the dice, the names drawn, and the gesture it follows. */
interface GesteEspace { nom: string; donnees: Record<string, unknown>; pour?: string; des?: [face: number, faces: number][]; cles?: string[]; etiquette?: string; cause?: string }
/**
 * The space fight as ITS MODULE decides it, from the element, the dice and the names said here: the entries of the example are
 * those the rules write, and cannot drift from them. The bonuses of the characters are 0: this catalogue has no character entry.
 */
function combatSpatial(gestes: readonly GesteEspace[]): GesteExemple[] {
  const docs = new Map<string, unknown>(Object.entries(DEPARTS).map(([cle, d]) => [entite(cle), d.etat]));
  const participants: Record<string, ParticipantFil> = { ...PARTICIPANTS_EXEMPLE, [MANTE]: NES[MANTE]! };
  const vus = new Set(Object.keys(PARTICIPANTS_EXEMPLE));
  docs.set(FIL, { participants, compteurs: {}, episodes: { [ACCROCHAGE]: { alias: ALIAS_ACCROCHAGE } } });
  const l: Lecture<ContexteEspace> = {
    etat: <T,>(e: string) => docs.get(e) as T | undefined, espaces: (prefixe) => [...docs.keys()].filter((e) => e.startsWith(prefixe)), element: () => undefined,
    participant: (cle) => (vus.has(cle) ? participants[cle] : undefined), systeme: { vaisseaux: VAISSEAUX_EXEMPLE },
  };
  const plier = (ecarts: EntreeDecidee['ecarts']): void => {
    for (const e of ecarts) { const r = appliquerEcart(docs.get(e.espace), e); if ('impossible' in r) throw new Error(`example: ${e.espace} ${e.chemin}: ${r.impossible}`); docs.set(e.espace, r.doc); }
  };
  const chance = (des: [number, number][] = [], cles: string[] = []): Hasard => {
    const [reste, noms_] = [[...des], [...cles]];
    return { reel: () => { const [face, faces] = reste.shift()!; return (face - 0.5) / faces; }, cle: () => noms_.shift()! };
  };

  const ne = moduleEspace.naitre!(l, ELEMENTS.find((e) => e.cle === ACCROCHAGE) as unknown as ElementLu, chance());
  const [mere, ...filles] = gesteEpisodeCreer({
    cle: ACCROCHAGE, module: MODULE_ESPACE, forme: moduleEspace.forme, element: ACCROCHAGE, titre: ne.titre!, scene: SCENES.sillage, etat: ne.etat, alias: ALIAS_ACCROCHAGE,
    nes: ne.participants.map((p) => ({ cle: p.cle, participant: NES[p.cle]!, module: p.module, forme: 1, amorce: p.amorce, etat: etatVaisseau(p.amorce as AmorceVaisseau) })),
  });
  plier(ne.ecarts ?? []);
  docs.set(E_ACCROCHAGE, ne.etat);
  for (const p of ne.participants) { docs.set(entite(p.cle), etatVaisseau(p.amorce as AmorceVaisseau)); vus.add(p.cle); }

  const joues = gestes.map((g): GesteExemple => {
    const acteur = { compte: 1, role: 'mj' as const, porte: 'ecran' as const, ...(g.pour === undefined ? {} : { pour: g.pour }) };
    const d = moduleEspace.decider(l, { sorte: `${MODULE_ESPACE}:${g.nom}`, forme: 1, donnees: g.donnees, acteur, ou: { episode: ACCROCHAGE }, espace: E_ACCROCHAGE }, chance(g.des, g.cles));
    if ('refus' in d) throw new Error(`example: ${g.nom}: ${d.refus.code}`);
    return d.entrees.map((e, i): EntreeExemple => {
      const { ou, public: part, dit, ...reste } = e;
      plier(e.ecarts);
      const texte = JSON.stringify([e.donnees, dit, e.jets, e.mesures]);
      const cites = [...vus].filter((cle) => texte.includes(`"${cle}"`));
      const navires = cites.filter((cle) => cle === COLIBRI || cle === MANTE);
      return dans(ACCROCHAGE, {
        ...reste, dit: dit!, noms: noms(...cites), phrase: moduleEspace.dire(dit!, noms(...cites)), ...(navires.length > 0 ? { vues: Object.fromEntries(navires.map((cle) => [cle, 'portrait' as const])) } : {}),
        ...(g.pour === undefined ? {} : { pour: g.pour }), ...(ou?.repere === undefined ? {} : { repere: ou.repere }), ...(part ? { public: { table: part.table ?? null, ...(part.soi ? { soi: part.soi } : {}) } } : {}),
        ...(i > 0 ? {} : { ...(g.cles ? { cles: g.cles } : {}), ...(g.etiquette === undefined ? {} : { etiquette: g.etiquette }), ...(g.cause === undefined ? {} : { cause: g.cause }) }),
      });
    });
  });
  return [[{ ...mere!, ecarts: [...mere!.ecarts!, ...(ne.ecarts ?? [])] }, ...filles], ...joues];
}
const [JET_1, TIR_4] = [nomTireExemple(305), nomTireExemple(310)];

/** The space fight: the captain supports the guns, an action that waits for its total, a shot told step by step, the turn that passes. */
const COMBAT_SPATIAL: GesteExemple[] = [
  ...combatSpatial([
    { nom: 'debuter', donnees: {}, des: [[8, 8], [3, 8]] },
    { nom: 'soutenir', donnees: { poste: 'artillerie' }, pour: ILSE },
    { nom: 'agir', donnees: { action: 'booster' }, pour: TEO, cles: [JET_1], etiquette: 'booster' },
    { nom: 'total', donnees: { jet: JET_1, total: 10 }, pour: TEO, cause: 'booster' },
    { nom: 'tirer', donnees: { armes: ['canon-jumele'] }, pour: DORIAN, cles: [TIR_4], etiquette: 'tir' },
    { nom: 'tir_total', donnees: { tir: TIR_4, total: 18 }, pour: DORIAN, cause: 'tir' },
    { nom: 'tir_degats', donnees: { tir: TIR_4, total: 4 }, pour: DORIAN, cause: 'tir' },
    { nom: 'regler', donnees: { tir: TIR_4, sur: MANTE }, cause: 'tir' },
    { nom: 'suivant', donnees: { depuis_pas: 1 } },
  ]),
  [{
    sorte: 'swn/vaisseau:pv', espace: entite(COLIBRI), donnees: { delta: -6 },
    ecarts: [nb(entite(COLIBRI), '/coque/pv', -6, [0, { chemin: '/derive/pv_max' }])],
    mesures: [{ nom: 'swn.vaisseau.coque_perdue', valeur: 6, cible: COLIBRI, ecart: 0 }],
    public: {
      table: { modele: 'swn.vaisseau.touche', donnees: { qui: pidExemple(COLIBRI) } },
      soi: Object.fromEntries([ILSE, DORIAN, TEO, MINA].map((cle) => [cle, { modele: 'swn.vaisseau.touche', donnees: { qui: pidExemple(COLIBRI), points: 6, reste: 14, max: 20 } }])),
    },
    dit: { modele: 'swn.vaisseau.pv', donnees: { v: COLIBRI, points: -6, reste: 14, max: 20 } }, noms: noms(COLIBRI), phrase: 'Le Colibri : −6 PV de coque, 14 sur 20 (à la main).',
  }],
  [{ sorte: 'table/socle:episode_clore', episode: ACCROCHAGE, donnees: { cle: ACCROCHAGE }, ecarts: [val(FIL, `/episodes/${ACCROCHAGE}/statut`, 'fini')], dit: { modele: 'socle.episode_clore', donnees: { titre: 'Accrochage dans le sillage' } }, phrase: 'Épisode fini : Accrochage dans le sillage.' }],
];

/**
 * The race, WRITTEN BY ITS MODULE: each gesture below goes through `course.decider`, on the state the ones before left, with
 * the dice and the names said here. It reads its element, the ship of the players as the space fight leaves it (14 hit
 * points of 20) and the resolved sheets; it writes in its own space alone.
 */
const course = (() => {
  const participants: Record<string, ParticipantFil> = { ...PARTICIPANTS_EXEMPLE, ...NES };
  const colibri = etatVaisseau(AMORCE_COLIBRI);
  const etats: Record<string, unknown> = { [FIL]: { scene: SCENES.sillage }, [entite(COLIBRI)]: { ...colibri, coque: { pv: 14 } } };
  const lecture = {
    etat: (espace: string) => etats[espace], espaces: (prefixe: string) => Object.keys(etats).filter((e) => e.startsWith(prefixe)), participant: (cle: string) => participants[cle],
    element: (cle: string) => { const e = ELEMENTS.find((x) => x.cle === cle); return e && { cle, genre: e.genre, forme: e.forme, donnees: e.donnees }; },
    systeme: { vaisseaux: VAISSEAUX_EXEMPLE }, le: '2030-01-09T21:00:00.000Z',
  } as unknown as LectureCourse;
  const ne = moduleCourse.naitre!(lecture, { cle: COURSE, genre: 'swn/course', forme: 1, donnees: ELEMENT_COURSE } as never, undefined as never);
  let etat = ne.etat;
  let nom = 310;
  return {
    depart: ne.etat,
    etat: () => etat,
    vue: () => moduleCourse.vue(etat, lecture) as VueCourse,
    /** One gesture; `des` are its dice, in order, as [faces, value]. */
    jouer(commande: string, donnees: Record<string, unknown>, plus: { pour?: string; des?: [number, number][] } = {}): GesteExemple {
      etats[E_COURSE] = etat;
      const des = [...(plus.des ?? [])];
      const cles: string[] = [];
      const r = moduleCourse.decider(lecture, {
        sorte: `swn/course:${commande}`, forme: 1, espace: E_COURSE, donnees, ou: { episode: COURSE, scene: SCENES.sillage },
        acteur: { compte: 1, role: 'mj', porte: 'ecran', ...(plus.pour ? { pour: plus.pour } : {}) },
      }, {
        reel: () => { const [faces, valeur] = des.shift() ?? [0, 0]; if (faces === 0) throw new Error(`example: « ${commande} » asks for a die that is not written`); return (valeur - 0.5) / faces; },
        cle: () => { nom += 1; cles.push(nomTireExemple(nom)); return cles[cles.length - 1]!; },
      });
      if ('refus' in r || r.suites || des.length > 0) throw new Error(`example: « ${commande} » does not play as written: ${JSON.stringify(r)}`);
      return r.entrees.map((e, i): EntreeExemple => {
        for (const x of e.ecarts) {
          const plie = appliquerEcart(etat, x);
          if ('impossible' in plie) throw new Error(`example: ${x.chemin}: ${plie.impossible}`);
          etat = plie.doc as EtatCourse;
        }
        const { sorte, forme, donnees: d, ecarts, jets, mesures, dit, ou, annulable } = e;
        const qui = [plus.pour, ...Object.values(dit?.donnees ?? {})].filter((x): x is string => typeof x === 'string' && Object.hasOwn(participants, x));
        return dans(COURSE, {
          sorte, forme, donnees: d, ecarts, annulable, phrase: dit ? moduleCourse.dire(dit, noms(...qui)) : '',
          ...(plus.pour && i === 0 ? { pour: plus.pour } : {}), ...(i === 0 && cles.length > 0 ? { cles } : {}),
          ...(jets ? { jets } : {}), ...(mesures ? { mesures } : {}), ...(dit ? { dit } : {}), ...(ou?.repere ? { repere: ou.repere } : {}),
          ...(e.public ? { public: e.public as NonNullable<EntreeExemple['public']> } : {}), ...(qui.length > 0 ? { noms: noms(...qui) } : {}),
        });
      });
    },
  };
})();

/** The race, up to the start of its first stage. */
const COURSE_DEBUT: GesteExemple[] = [
  gesteEpisodeCreer({ cle: COURSE, module: 'swn/course', forme: 1, element: COURSE, titre: ELEMENT_COURSE.titre, scene: SCENES.sillage, etat: course.depart, alias: { [COLIBRI]: nomTireExemple(39) } }),
  course.jouer('engager', { concurrents: ['colibri', 'mante', 'butor'] }, { des: [[8, 4], [8, 3]] }),
  course.jouer('initiative', { concurrent: 'colibri', de: 2 }, { pour: COLIBRI }),
  course.jouer('route', { concurrent: 'colibri', route: 'dedans' }, { pour: COLIBRI }),
  course.jouer('partir', {}),
];

/**
 * The first stage of the race: the rolls of the GM's ships, a race roll said at the table with its shock, which brings the
 * ranking, and its validation.
 */
const COURSE_ETAPE_1: GesteExemple[] = [
  course.jouer('phase', { vers: 'jets' }),
  course.jouer('jeter', { concurrent: 'mante' }, { des: [[6, 4], [6, 3]] }),
  course.jouer('jeter', { concurrent: 'butor' }, { des: [[6, 2], [6, 3]] }),
  course.jouer('jeter', { concurrent: 'colibri', total: 9 }, { pour: COLIBRI, des: [[6, 3], [6, 6], [6, 1], [6, 4]] }),
  course.jouer('valider', {}),
];
/** The ranking the race publishes at the end of its first stage. */
const VUE_COURSE = course.vue();
const CLASSEMENT = VUE_COURSE.classement.map(({ nom, points }) => ({ nom, points }));

/** What the device plays under the lease, between the two gestures of the core: a character loses hit points. */
const SUITE_PV: GesteExemple[] = [[{
  sorte: 'swn/pj:pv', espace: entite(MINA), pour: MINA, donnees: { delta: -3 },
  ecarts: [nb(entite(MINA), '/jeu/pv_actuels', -3, [0, { chemin: '/derive/pv_max' }])],
  mesures: [{ nom: 'swn.pv_perdus', valeur: 3, cible: MINA, ecart: 0 }],
  public: { table: { modele: 'swn.pj.touche', donnees: { qui: pidExemple(MINA) } }, soi: { [MINA]: { modele: 'swn.pj.pv', donnees: { delta: -3, reste: 8 } } } },
  dit: { modele: 'swn.pj.pv', donnees: { qui: MINA, delta: -3, reste: 8 } }, noms: noms(MINA), phrase: 'Mina Ostrow : −3 PV, reste 8.',
}]];

// ───────────────────────────────────────────────────────────── the files and the views the game system adds

const FICHIERS: Record<string, FichierExemple> = {
  'portrait-ilse-varn': fichierExemple(21, 'Ilse Varn', 'image/webp', 'webp', 51200),
  'portrait-dorian-hale': fichierExemple(22, 'Dorian Hale', 'image/webp', 'webp', 49152),
  'portrait-mina-ostrow': fichierExemple(23, 'Mina Ostrow', 'image/webp', 'webp', 50176),
  'portrait-teo-brandt': fichierExemple(24, 'Teo Brandt', 'image/webp', 'webp', 47104),
  'portrait-rhea-maddox': fichierExemple(25, 'Rhea Maddox', 'image/webp', 'webp', 52224),
  'portrait-le-colibri': fichierExemple(26, 'Le Colibri', 'image/webp', 'webp', 73728),
  'portrait-la-mante': fichierExemple(27, 'La Mante', 'image/webp', 'webp', 75776),
};
const jeton = (cle: string): string => ({ ...FICHIERS_SOCLE_EXEMPLE, ...FICHIERS })[cle]!.jeton;

/** The characters as the table knows them: by `pid`, with their name and their portrait. An NPC has no name. */
const ANNUAIRE = {
  [pidExemple(ILSE)]: { nom: 'Ilse Varn', media: jeton('portrait-ilse-varn') },
  [pidExemple(DORIAN)]: { nom: 'Dorian Hale', media: jeton('portrait-dorian-hale') },
  [pidExemple(MINA)]: { nom: 'Mina Ostrow', media: jeton('portrait-mina-ostrow') },
  [pidExemple(TEO)]: { nom: 'Teo Brandt', media: jeton('portrait-teo-brandt') },
};

/**
 * The players' screen at five more moments (`schemaVueTable`). What an episode shows (`donnees` of a layer or of a view
 * `episode`) is PROVISIONAL: its module makes it against a schema it declares, which no module declares yet.
 *
 * - `combat`: an image, the alert, a counter per character, and the order of the ground fight over it. The squad is a
 *   shape (its alias, no name, no image); no hit point, no figure the table does not see.
 * - `course`: the own view of the race, as its module makes it (`schemaVueCourse`).
 * - `fin`: the screen at the end of the package: the race board, alone, its ranking read from the race, `note_mj` left out.
 * - `suite`: the screen after what the device played: the image of the scene again, and its counter.
 */
const VUES: Record<string, VueTable> & { fin: VueTable; suite: VueTable } = {
  ...VUES_SOCLE_EXEMPLE,
  combat: {
    v: 1,
    vue: { genre: 'image', media: jeton('relais-kestrel'), titre: null },
    calques: {
      alerte: { genre: 'alerte', teinte: 'rouge', clignote: true },
      mefiance: { genre: 'compteur', nom: 'Méfiance du quai', presentation: 'jauge', valeur: 3 },
      air: { genre: 'compteur', nom: 'Réserve d’air', presentation: 'compteur', valeur: 0, par: { [pidExemple(ILSE)]: 6, [pidExemple(DORIAN)]: 5, [pidExemple(MINA)]: 6, [pidExemple(TEO)]: 6 } },
      ordre: {
        genre: 'episode', module: 'swn/sol',
        donnees: { phase: 'cours', round: 1, tour: 2, liste: [{ qui: pidExemple(DORIAN), a_nous: true }, { qui: ALIAS_GARDES }, { qui: pidExemple(ILSE), a_nous: true }, { qui: NES[RHEA]!.pid }, { qui: pidExemple(MINA), a_nous: true }, { qui: pidExemple(TEO), a_nous: true }] },
      },
    },
    annuaire: { ...ANNUAIRE, [ALIAS_GARDES]: { nom: null, media: null }, [NES[RHEA]!.pid]: { nom: null, media: jeton('portrait-rhea-maddox') } },
    efface: [], calme: false,
  },
  course: {
    v: 1,
    vue: { genre: 'episode', module: 'swn/course', donnees: VUE_COURSE },
    calques: {}, annuaire: {}, efface: [], calme: false,
  },
  fin: {
    v: 1,
    vue: { genre: 'artefact', artefact: 'tableau-de-course', reglages: { titre: 'Course des épaves' }, etat: { classement: CLASSEMENT, tour: 1 } },
    calques: {}, annuaire: {}, efface: [], calme: false,
  },
  suite: {
    v: 1,
    vue: { genre: 'image', media: jeton('champ-d-epaves'), titre: null },
    calques: { mefiance: { genre: 'compteur', nom: 'Méfiance du quai', presentation: 'jauge', valeur: 1 } },
    annuaire: {}, efface: [], calme: false,
  },
};

// ───────────────────────────────────────────────────────────── the complete example

/**
 * THE EXAMPLE SESSION (`SeanceExemple`, in the file of the core share): the package, its journal as read, its gestures as
 * sent, the lease, the views, and what the device plays afterwards with its upload.
 *
 * The evening, in order: the opening and the evening; the quay (a scene launched with its setting, a tracker, cited rolls,
 * finds, a counter, a note, a portrait, an undo); a point of Effort; an alarm; the relay (a ground fight); the wake (a
 * space fight, then a race followed by an animated display); an undo taken back, a correction by hand. Then, on the
 * device: the screen given back, a counter, hit points, a note.
 */
export const SEANCE_EXEMPLE: SeanceExemple = composerSeanceExemple({
  elements: ELEMENTS,
  modules: [...PROVISOIRE_EXEMPLE.modules, ...FIXES_EXEMPLE].map((cle) => ({ cle, regles: 1, forme: 1 })),
  reserve: [
    // A character of the universe who may walk in without notice, and a ship that has a combat sheet. PROVISIONAL starts.
    { genre: 'swn/pj', source: 'noor-castellan', nom: 'Noor Castellan', amorce: amorcePj('noor-castellan', 45, 'guerrier', 60, [{ ligne: 1, id: 'fusil-d-assaut', qte: 1 }]) },
    { genre: 'swn/vaisseau', source: 'le-butor', nom: 'Le Butor', amorce: amorceVaisseau('le-butor', 'ennemi', null) },
  ],
  contributions: {
    // PROVISIONAL: what each tool hands the page so that its rules run without the server.
    'swn/seance': { ...CONTEXTE_PNJ, vaisseaux: VAISSEAUX_EXEMPLE, vaisseaux_combat: FICHES_COMBAT_EXEMPLE },
    'swn/personnages': { catalogue: '4.2', reglages: '1' },
  },
  fichiers: FICHIERS,
  portraits: Object.fromEntries([ILSE, DORIAN, MINA, TEO, RHEA, COLIBRI, MANTE].map((cle) => [cle, `portrait-${cle.slice(cle.indexOf('.') + 1)}`])),
  deroule: [
    gesteOuvrir(DEPARTS),
    ...GESTES_SOCLE_EXEMPLE.soiree,
    ...GESTES_SOCLE_EXEMPLE.quai,
    ...EFFORT_DE_MINA,
    ...GESTES_SOCLE_EXEMPLE.quaiFin,
    ...GESTES_SOCLE_EXEMPLE.relais,
    ...COMBAT_AU_SOL,
    ...GESTES_SOCLE_EXEMPLE.sillage,
    ...COMBAT_SPATIAL,
    ...COURSE_DEBUT,
    ...GESTES_SOCLE_EXEMPLE.tableau,
    ...COURSE_ETAPE_1,
    ...GESTES_SOCLE_EXEMPLE.fin,
  ],
  suite: [...GESTES_SOCLE_EXEMPLE.suiteEcran, ...SUITE_PV, ...GESTES_SOCLE_EXEMPLE.suiteNote],
  vues: VUES,
});
