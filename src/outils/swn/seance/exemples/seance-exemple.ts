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
// │ PROVISIONAL. The states of the episodes are NOT fixed yet: each one is fixed with its episode module. Everything │
// │ this file writes under `swn/sol` and `swn/espace` (state documents, data of commands, sentence templates,        │
// │ measures, public parts, what an episode shows the table) and the data of the two genres `swn/rencontre` and      │
// │ `swn/engagement` follow the EXTRACTS of the session model (§ 5.3, § 5.4, § 6.5, § 7.5) and nothing more. The     │
// │ slice that fixes a shape rewrites its share here. `PROVISOIRE_EXEMPLE` lists them for a test to read.            │
// │ FIXED already, and checked by a test: the profiles (`schemaProfil`), the combat sheets (`schemaFicheCombat`) and │
// │ the resolved ones (`schemaCombatResolu`); the three rule entities, the race and its element (`FIXES_EXEMPLE`).   │
// └──────────────────────────────────────────────────────────────────────────────────────────────────────────────────┘
import { appliquerEcart } from '../../../table/seance/ecarts.js';
import type { ElementPaquet } from '../../../table/seance/paquet.js';
import {
  FICHIERS_SOCLE_EXEMPLE, FIL, GESTES_SOCLE_EXEMPLE, PARTICIPANTS_EXEMPLE, SCENES, VUES_SOCLE_EXEMPLE, composerSeanceExemple, ens, fichierExemple, gesteEpisodeCreer,
  gesteOuvrir, nb, nomTireExemple, nomsExemple, pidExemple, val,
  type EntreeExemple, type FichierExemple, type GesteExemple, type SeanceExemple,
} from '../../../table/seance/exemples/seance-exemple.js';
import type { ParticipantFil, VueTable } from '../../../table/seance/types-fil.js';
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
  modules: ['swn/sol', 'swn/espace'],
  genres: ['swn/rencontre', 'swn/engagement'],
  contributions: ['swn/seance', 'swn/personnages'],
} as const;

/**
 * The modules whose state and commands are FIXED: what this file writes for them comes from the module itself, or a test
 * replays it (`pj.test.ts` checks the states, the start and the two gestures written here; `pnj.ts` and `vaisseau.ts` make the
 * states written here, and their tests play the gestures again; `course.ts` writes every entry of the race here).
 */
export const FIXES_EXEMPLE = ['swn/pj', 'swn/pnj', 'swn/vaisseau', 'swn/course'] as const;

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
          equipiers: [{ participant: ILSE, postes: ['passerelle'], capitaine_stellaire: true }, { participant: DORIAN, postes: ['artillerie'] }, { participant: TEO, postes: ['ingenierie'] }, { participant: MINA, postes: ['comms'] }],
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
const TIR_1 = `t-${nomTireExemple(301)}`;
const TIR_2 = `t-${nomTireExemple(302)}`;
const TIR_3 = `t-${nomTireExemple(303)}`;
const ETAT_1 = `e-${nomTireExemple(304)}`;
const JET_1 = `j-${nomTireExemple(305)}`;
const drawn = (nom: string): string => nom.slice(2);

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

const ligneSol = (vue: string) => ({ init: null, de: null, rang: null, present: true, vue });
/** The ground fight as `naitre` lays it: in preparation, nobody has rolled. */
const SOL_DEPART = {
  phase: 'preparation', round: 0, pas: 0, courant: null,
  lignes: { [ILSE]: ligneSol('portrait'), [DORIAN]: ligneSol('portrait'), [MINA]: ligneSol('portrait'), [TEO]: ligneSol('portrait'), [GARDES]: ligneSol('silhouette'), [RHEA]: ligneSol('portrait') },
  tirs: {}, attentes: {}, etats: {}, nuages: {}, moral: {},
};
const ordreSol = (cle: string, init: number, d: number, rang: number) => [val(E_SOL, `/lignes/${cle}/init`, init), val(E_SOL, `/lignes/${cle}/de`, d), val(E_SOL, `/lignes/${cle}/rang`, rang)];

/** The ground fight, from its creation to its end: order, shots, a defensive reroll that REPLACES a settlement, a state laid, a rout. */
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
  [dans(SOL, {
    sorte: 'swn/sol:initiative', pour: DORIAN, donnees: { qui: DORIAN, de: 7 }, annulable: 'dernier',
    jets: [{ cle: 'initiative', formule: '1d8+1', des: null, bonus: 1, total: 8, source: 'table', sujet: DORIAN }],
    ecarts: [val(E_SOL, `/lignes/${DORIAN}/de`, 7), val(E_SOL, `/lignes/${DORIAN}/init`, 8)],
    dit: { modele: 'swn.sol.initiative', donnees: { qui: DORIAN, total: 8 } }, noms: noms(DORIAN), phrase: 'Dorian Hale, initiative : 8.',
  })],
  [dans(SOL, {
    sorte: 'swn/sol:debuter', donnees: {}, repere: 'debut', annulable: 'dernier',
    jets: [
      { cle: `initiative.${ILSE}`, formule: '1d8', des: [de(8, 5)], bonus: 0, total: 5, source: 'app', sujet: ILSE },
      { cle: `initiative.${MINA}`, formule: '1d8', des: [de(8, 3)], bonus: 0, total: 3, source: 'app', sujet: MINA },
      { cle: `initiative.${TEO}`, formule: '1d8', des: [de(8, 2)], bonus: 0, total: 2, source: 'app', sujet: TEO },
      { cle: `initiative.${GARDES}`, formule: '1d8', des: [de(8, 6)], bonus: 0, total: 6, source: 'app', sujet: GARDES },
      { cle: `initiative.${RHEA}`, formule: '1d8', des: [de(8, 4)], bonus: 0, total: 4, source: 'app', sujet: RHEA },
    ],
    ecarts: [
      val(E_SOL, '/phase', 'cours'), val(E_SOL, '/round', 1), val(E_SOL, '/pas', 1), val(E_SOL, '/courant', DORIAN),
      val(E_SOL, `/lignes/${DORIAN}/rang`, 0), ...ordreSol(GARDES, 6, 6, 1), ...ordreSol(ILSE, 5, 5, 2), ...ordreSol(RHEA, 4, 4, 3), ...ordreSol(MINA, 3, 3, 4), ...ordreSol(TEO, 2, 2, 5),
    ],
    vues: { [ILSE]: 'portrait', [DORIAN]: 'portrait', [MINA]: 'portrait', [TEO]: 'portrait', [GARDES]: 'silhouette', [RHEA]: 'portrait' },
    public: { table: { modele: 'swn.sol.debut', donnees: { round: 1 } } },
    dit: { modele: 'swn.sol.debut', donnees: { premier: DORIAN } }, noms: noms(DORIAN), phrase: 'Le combat commence : round 1, à Dorian Hale.',
  })],
  [dans(SOL, {
    sorte: 'swn/sol:tir_joueur', pour: DORIAN, donnees: { arme: 'fusil-d-assaut', toucher: 17, degats: 7 }, cles: [drawn(TIR_1)],
    jets: [{ cle: 'toucher', des: null, total: 17, source: 'table', sujet: DORIAN }, { cle: 'degats', des: null, total: 7, source: 'table', sujet: DORIAN }],
    ecarts: [val(E_SOL, `/tirs/${TIR_1}`, { de: DORIAN, arme: 'fusil-d-assaut', toucher: 17, degats: 7, regle: null })],
    vues: { [DORIAN]: 'portrait' },
    public: { table: { modele: 'swn.sol.tir', donnees: { de: pidExemple(DORIAN), toucher: 17 } } },
    dit: { modele: 'swn.sol.tir', donnees: { de: DORIAN, arme: 'fusil-d-assaut', toucher: 17, degats: 7 } }, noms: noms(DORIAN), phrase: 'Dorian Hale tire (fusil d’assaut) : 17 pour toucher, 7 dégâts.',
  })],
  [dans(SOL, {
    sorte: 'swn/sol:regler', donnees: { tir: TIR_1, sur: { qui: GARDES, membre: 'm1' } },
    ecarts: [nb(entite(GARDES), '/membres/m1/pv', -7, [0, { chemin: '/derive/pv_max' }]), val(E_SOL, `/tirs/${TIR_1}/regle`, { sur: GARDES, membre: 'm1' })],
    mesures: [{ nom: 'swn.sol.degats', valeur: 7, sujet: DORIAN, cible: GARDES, ecart: 0 }],
    vues: { [DORIAN]: 'portrait', [GARDES]: 'silhouette' },
    public: { table: { modele: 'swn.sol.touche', donnees: { de: pidExemple(DORIAN), sur: ALIAS_GARDES, a_terre: true } } },
    dit: { modele: 'swn.sol.touche', donnees: { de: DORIAN, sur: GARDES, membre: 'm1', perdu: 7 } }, noms: noms(DORIAN, GARDES), phrase: 'Dorian Hale touche Gardes du relais (m1) : 7 dégâts, à terre.',
  })],
  [dans(SOL, { sorte: 'swn/sol:suivant', donnees: { depuis_pas: 1 }, annulable: 'dernier', ecarts: [val(E_SOL, '/pas', 2), val(E_SOL, '/courant', GARDES)], dit: { modele: 'swn.sol.suivant', donnees: { a: GARDES } }, noms: noms(GARDES), phrase: 'Au tour de Gardes du relais.' })],
  [dans(SOL, {
    sorte: 'swn/sol:attaquer', donnees: { de: GARDES, membres: ['m2', 'm3'], arme: 'fusil' }, cles: [drawn(TIR_2), drawn(TIR_3)],
    jets: [
      { cle: 'toucher.m2', formule: '1d20+1', des: [de(20, 16)], bonus: 1, total: 17, source: 'app', sujet: GARDES }, { cle: 'degats.m2', formule: '1d10', des: [de(10, 6)], bonus: 0, total: 6, source: 'app', sujet: GARDES },
      { cle: 'toucher.m3', formule: '1d20+1', des: [de(20, 4)], bonus: 1, total: 5, source: 'app', sujet: GARDES }, { cle: 'degats.m3', formule: '1d10', des: [de(10, 3)], bonus: 0, total: 3, source: 'app', sujet: GARDES },
    ],
    ecarts: [
      val(E_SOL, `/tirs/${TIR_2}`, { de: GARDES, membre: 'm2', arme: 'fusil', toucher: 17, degats: 6, regle: null }),
      val(E_SOL, `/tirs/${TIR_3}`, { de: GARDES, membre: 'm3', arme: 'fusil', toucher: 5, degats: 3, regle: null }),
    ],
    dit: { modele: 'swn.sol.attaque', donnees: { de: GARDES, tirs: 2 } }, noms: noms(GARDES), phrase: 'Gardes du relais attaquent : deux tirs à régler.',
  })],
  [dans(SOL, {
    sorte: 'swn/sol:regler', etiquette: 'reglement-sur-ilse', donnees: { tir: TIR_2, sur: { qui: ILSE } },
    ecarts: [nb(entite(ILSE), '/jeu/pv_actuels', -6, [0, { chemin: '/derive/pv_max' }]), val(E_SOL, `/tirs/${TIR_2}/regle`, { sur: ILSE })],
    mesures: [{ nom: 'swn.sol.degats', valeur: 6, sujet: GARDES, cible: ILSE, ecart: 0 }],
    vues: { [ILSE]: 'portrait', [GARDES]: 'silhouette' },
    public: { table: { modele: 'swn.sol.touche', donnees: { de: ALIAS_GARDES, sur: pidExemple(ILSE) } }, soi: { [ILSE]: { modele: 'swn.sol.touche_soi', donnees: { perdu: 6, reste: 8 } } } },
    dit: { modele: 'swn.sol.touche', donnees: { de: GARDES, sur: ILSE, perdu: 6 } }, noms: noms(GARDES, ILSE), phrase: 'Gardes du relais (m2) touchent Ilse Varn : 6 dégâts.',
  })],
  [dans(SOL, {
    sorte: 'swn/sol:reaction', pour: ILSE, remplace: 'reglement-sur-ilse', donnees: { tir: TIR_2, reaction: 'esquive' },
    jets: [{ cle: 'relance', formule: '1d20+2', des: [de(20, 13)], bonus: 2, total: 15, source: 'app', sujet: ILSE, seuil: 14 }],
    ecarts: [val(E_SOL, `/tirs/${TIR_2}/regle`, { rate: true, par: 'reaction' })],
    vues: { [ILSE]: 'portrait', [GARDES]: 'silhouette' },
    public: { table: { modele: 'swn.sol.esquive', donnees: { qui: pidExemple(ILSE) } } },
    dit: { modele: 'swn.sol.reaction', donnees: { qui: ILSE, reaction: 'esquive', total: 15 } }, noms: noms(ILSE), phrase: 'Ilse Varn esquive (15) : le tir est manqué, le règlement d’avant ne compte plus.',
  })],
  [dans(SOL, { sorte: 'swn/sol:regler', donnees: { tir: TIR_3, rate: true }, ecarts: [val(E_SOL, `/tirs/${TIR_3}/regle`, { rate: true })], dit: { modele: 'swn.sol.rate', donnees: { de: GARDES, membre: 'm3' } }, noms: noms(GARDES), phrase: 'Gardes du relais (m3) : manqué.' })],
  ...GESTES_SOCLE_EXEMPLE.air,
  [dans(SOL, { sorte: 'swn/sol:suivant', donnees: { depuis_pas: 2 }, annulable: 'dernier', ecarts: [val(E_SOL, '/pas', 3), val(E_SOL, '/courant', ILSE)], dit: { modele: 'swn.sol.suivant', donnees: { a: ILSE } }, noms: noms(ILSE), phrase: 'Au tour d’Ilse Varn.' })],
  [dans(SOL, {
    sorte: 'swn/sol:etat_poser', donnees: { sur: RHEA, membre: 'm1', etat: 'sonne', fin: { round: 2 } }, cles: [drawn(ETAT_1)],
    ecarts: [val(E_SOL, `/etats/${ETAT_1}`, { sur: RHEA, membre: 'm1', etat: 'sonne', fin: { round: 2 } })],
    dit: { modele: 'swn.sol.etat_pose', donnees: { sur: RHEA, etat: 'sonne' } }, noms: noms(RHEA), phrase: 'Rhea Maddox est sonnée jusqu’au round 2.',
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
    dit: { modele: 'swn.sol.declencheur', donnees: { qui: RHEA, declencheur: 'fuite' } }, noms: noms(RHEA), phrase: 'Rhea Maddox : Fuite vers La Mante.',
  })],
  [dans(SOL, {
    sorte: 'swn/sol:test', donnees: { qui: GARDES, genre: 'moral' },
    jets: [{ cle: 'moral', formule: '2d6', des: [de(6, 5), de(6, 5)], bonus: 0, total: 10, source: 'app', sujet: GARDES, seuil: 8 }],
    ecarts: [val(E_SOL, `/moral/${GARDES}`, { seuil: 8, perte_round: 1 })],
    dit: { modele: 'swn.sol.test', donnees: { qui: GARDES, genre: 'moral', total: 10, seuil: 8 } }, noms: noms(GARDES), phrase: 'Gardes du relais, moral : 10 (seuil 8).',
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

const tourEspace = (pc: number) => ({ pc, joues: [], faites: [], qui: {}, soutien: null, effets: [], contre: null, malus: 0, cap_engage: null });
/** The space fight as `naitre` lays it: two ships, nobody has rolled. */
const ESPACE_DEPART = {
  phase: 'preparation', round: 0, pas: 0, courant: null,
  vx: { [COLIBRI]: { init: null, vue: 'portrait', ...tourEspace(0) }, [MANTE]: { init: null, vue: 'portrait', ...tourEspace(0) } },
  jets: {}, tirs: {},
};

/** The space fight: an action that costs command points and waits for a total, a shot, the fields of the turn reset by `valeur`. */
const COMBAT_SPATIAL: GesteExemple[] = [
  gesteEpisodeCreer({
    cle: ACCROCHAGE, module: 'swn/espace', forme: 1, element: ACCROCHAGE, titre: 'Accrochage dans le sillage', scene: SCENES.sillage, etat: ESPACE_DEPART, alias: ALIAS_ACCROCHAGE,
    nes: [{ cle: MANTE, participant: NES[MANTE]!, module: 'swn/vaisseau', forme: 1, amorce: AMORCE_MANTE, etat: etatVaisseau(AMORCE_MANTE) }],
  }),
  [dans(ACCROCHAGE, {
    sorte: 'swn/espace:debuter', donnees: {}, repere: 'debut', annulable: 'dernier',
    jets: [{ cle: `initiative.${COLIBRI}`, formule: '1d8+2', des: [de(8, 6)], bonus: 2, total: 8, source: 'app', sujet: COLIBRI }, { cle: `initiative.${MANTE}`, formule: '1d8+1', des: [de(8, 3)], bonus: 1, total: 4, source: 'app', sujet: MANTE }],
    ecarts: [
      val(E_ACCROCHAGE, '/phase', 'cours'), val(E_ACCROCHAGE, '/round', 1), val(E_ACCROCHAGE, '/pas', 1), val(E_ACCROCHAGE, '/courant', COLIBRI),
      val(E_ACCROCHAGE, `/vx/${COLIBRI}/init`, 8), val(E_ACCROCHAGE, `/vx/${MANTE}/init`, 4), val(E_ACCROCHAGE, `/vx/${COLIBRI}/pc`, 5), val(E_ACCROCHAGE, `/vx/${MANTE}/pc`, 4),
    ],
    vues: { [COLIBRI]: 'portrait', [MANTE]: 'portrait' },
    dit: { modele: 'swn.espace.debut', donnees: { premier: COLIBRI } }, noms: noms(COLIBRI), phrase: 'Le combat spatial commence : round 1, au Colibri.',
  })],
  [dans(ACCROCHAGE, {
    sorte: 'swn/espace:agir', pour: ILSE, donnees: { vaisseau: COLIBRI, poste: 'passerelle', action: 'evitement' }, cles: [drawn(JET_1)],
    jets: [{ cle: 'action', des: null, total: null, source: 'table', sujet: ILSE, seuil: 9 }],
    ecarts: [
      nb(E_ACCROCHAGE, `/vx/${COLIBRI}/pc`, -2, [0, null]), ens(E_ACCROCHAGE, `/vx/${COLIBRI}/faites`, ['evitement']), val(E_ACCROCHAGE, `/vx/${COLIBRI}/qui/${ILSE}`, 'passerelle'),
      val(E_ACCROCHAGE, `/jets/${JET_1}`, { action: 'evitement', v: COLIBRI, par: ILSE, niveau: 1, total: null, res: null }),
    ],
    dit: { modele: 'swn.espace.action_tentee', donnees: { v: COLIBRI, action: 'evitement', par: ILSE } }, noms: noms(COLIBRI, ILSE), phrase: 'Le Colibri, Ilse Varn au pilotage : manœuvre d’évitement, total attendu (−2 PC).',
  })],
  [dans(ACCROCHAGE, {
    sorte: 'swn/espace:total', pour: ILSE, donnees: { jet: JET_1, total: 10 },
    jets: [{ cle: 'action', des: null, total: 10, source: 'table', sujet: ILSE, seuil: 9 }],
    ecarts: [val(E_ACCROCHAGE, `/jets/${JET_1}/total`, 10), val(E_ACCROCHAGE, `/jets/${JET_1}/res`, 'reussi'), ens(E_ACCROCHAGE, `/vx/${COLIBRI}/effets`, ['evitement'])],
    public: { table: { modele: 'swn.espace.action', donnees: { v: pidExemple(COLIBRI), action: 'evitement', reussi: true } } },
    dit: { modele: 'swn.espace.action_reussie', donnees: { v: COLIBRI, action: 'evitement', total: 10 } }, noms: noms(COLIBRI), phrase: 'Le Colibri : manœuvre d’évitement réussie (10).',
  })],
  [dans(ACCROCHAGE, {
    sorte: 'swn/espace:tirer', pour: DORIAN, donnees: { vaisseau: COLIBRI, arme: 'canon-jumele', sur: MANTE, toucher: 18, degats: 9 },
    jets: [{ cle: 'toucher', des: null, total: 18, source: 'table', sujet: DORIAN }, { cle: 'degats', des: null, total: 9, source: 'table', sujet: DORIAN }],
    ecarts: [nb(E_ACCROCHAGE, `/vx/${COLIBRI}/pc`, -1, [0, null]), nb(entite(MANTE), '/coque/pv', -4, [0, { chemin: '/derive/pv_max' }]), val(E_ACCROCHAGE, `/vx/${COLIBRI}/qui/${DORIAN}`, 'artillerie')],
    mesures: [{ nom: 'swn.espace.coque_perdue', valeur: 4, sujet: COLIBRI, cible: MANTE, ecart: 1 }],
    vues: { [COLIBRI]: 'portrait', [MANTE]: 'portrait' },
    public: { table: { modele: 'swn.espace.touche', donnees: { de: pidExemple(COLIBRI), sur: NES[MANTE]!.pid } } },
    dit: { modele: 'swn.espace.touche', donnees: { de: COLIBRI, sur: MANTE, arme: 'canon-jumele', perdu: 4 } }, noms: noms(COLIBRI, MANTE, DORIAN), phrase: 'Le Colibri (Dorian Hale, canon jumelé) touche La Mante : 9 dégâts, 4 après l’armure.',
  })],
  [dans(ACCROCHAGE, {
    sorte: 'swn/espace:suivant', donnees: { depuis_pas: 1 }, annulable: 'dernier',
    ecarts: [val(E_ACCROCHAGE, '/pas', 2), val(E_ACCROCHAGE, '/courant', MANTE), val(E_ACCROCHAGE, `/vx/${MANTE}`, { init: 4, vue: 'portrait', ...tourEspace(4) })],
    dit: { modele: 'swn.espace.suivant', donnees: { a: MANTE } }, noms: noms(MANTE), phrase: 'Au tour de La Mante.',
  })],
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
    systeme: { combats_resolus: COMBATS_RESOLUS_EXEMPLE }, le: '2030-01-09T21:00:00.000Z',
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
        donnees: { round: 1, tour: 2, liste: [{ qui: pidExemple(DORIAN), a_nous: true }, { qui: ALIAS_GARDES }, { qui: pidExemple(ILSE), a_nous: true }, { qui: NES[RHEA]!.pid }, { qui: pidExemple(MINA), a_nous: true }, { qui: pidExemple(TEO), a_nous: true }] },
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
    'swn/seance': { ...CONTEXTE_PNJ, vaisseaux_combat: FICHES_COMBAT_EXEMPLE, combats_resolus: COMBATS_RESOLUS_EXEMPLE },
    'swn/personnages': { catalogue: '4.2', reglages: '1' },
  },
  fichiers: FICHIERS,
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
