import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { Readable } from 'node:stream';
import { fileURLToPath } from 'node:url';

import type { Db } from '../../db/db.js';
import { attachmentsDir } from '../../config/env.js';
import { modulesActifs } from '../../outils/registre.js';
import { appliquerCatalogue } from '../../services/catalogues.js';
import { assurerCompte } from '../../services/comptes.js';
import { changerCleFiche } from '../../services/cles.js';
import { creerFiche, lireFiche } from '../../services/fiches.js';
import { ajouterFichier, assurerFichier } from '../../services/fichiers.js';
import type { JetonRequete } from '../../services/jetons.js';
import { ajouterMembre } from '../../services/membres.js';
import { poserActivation, poserVisibilite } from '../../services/outils.js';
import { ecrireContenu } from '../../services/sections.js';
import { attendreMesures } from '../../services/sons-mesures.js';
import { deposerSon, poserSonsDeSection, type EntreeSonSaisie } from '../../services/sons.js';
import { rattacherSysteme } from '../../services/systemes.js';
import { creerConception, enregistrerConception } from '../../services/swn/conceptions.js';
import { semerGalaxieEssai } from '../../services/swn/galaxies.js';
import { changerIdentite, poserPersonnage } from '../../services/swn/personnages.js';
import { poserElements, type PorteurElements } from '../../services/table/elements.js';
import { poserParticipants, poserScenarios, poserScenes, poserSeance } from '../../services/table/seances.js';
import { creerUnivers } from '../../services/univers.js';

/**
 * The session of play of the stub world: a universe of its own, « Les Confins d'essai », with both tools of the session on,
 * their catalogues applied, and two sessions laid through the services — « La balise muette », ready to be opened and played
 * to the end (notes with cited rolls, moments, pictures, portraits, sounds, a ground fight, a space fight, a race), and
 * « Les épaves de Cendrefer », still to prepare. Everything is invented; the pictures are drawn and the sounds synthesised
 * here, so that no file ships. A universe of its own: nothing of the other trial universes changes.
 */

const EXEMPLES = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'outils', 'swn', 'exemples');
const exemple = (nom: string): unknown => JSON.parse(readFileSync(join(EXEMPLES, nom), 'utf8'));

export const UNIVERS_SEANCE_ESSAI = "Les Confins d'essai";
export const SEANCE_PRETE = 'la-balise-muette';
export const SEANCE_A_PREPARER = 'les-epaves-de-cendrefer';

// ───────────────────────────────────────────────────────────── pictures, drawn

type Rvb = readonly [number, number, number];

const CRC = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

function morceau(type: string, donnees: Buffer): Buffer {
  const tete = Buffer.alloc(8);
  tete.writeUInt32BE(donnees.length, 0);
  tete.write(type, 4, 'ascii');
  let c = 0xffffffff;
  for (const o of Buffer.concat([tete.subarray(4), donnees])) c = CRC[(c ^ o) & 0xff]! ^ (c >>> 8);
  const queue = Buffer.alloc(4);
  queue.writeUInt32BE((c ^ 0xffffffff) >>> 0, 0);
  return Buffer.concat([tete, donnees, queue]);
}

/** Bytes as a zlib stream of STORED blocks: what a compressor writes changes with its version, and the dump of the stub world with it. */
function sansCompression(brut: Buffer): Buffer {
  const parts: Buffer[] = [Buffer.from([0x78, 0x01])];
  for (let i = 0; i < brut.length; i += 0xffff) {
    const bloc = brut.subarray(i, i + 0xffff);
    const tete = Buffer.alloc(5);
    tete[0] = i + 0xffff >= brut.length ? 1 : 0;
    tete.writeUInt16LE(bloc.length, 1);
    tete.writeUInt16LE(bloc.length ^ 0xffff, 3);
    parts.push(tete, bloc);
  }
  let a = 1;
  let b = 0;
  for (const o of brut) { a = (a + o) % 65521; b = (b + a) % 65521; }
  const adler = Buffer.alloc(4);
  adler.writeUInt32BE(((b << 16) | a) >>> 0, 0);
  return Buffer.concat([...parts, adler]);
}

/** A PNG whose every pixel is asked to `teinte`, 256 colours at most (one byte a pixel): the same bytes on every machine. */
function png(largeur: number, hauteur: number, teinte: (x: number, y: number) => Rvb): Buffer {
  const palette = new Map<string, number>();
  const brut = Buffer.alloc((1 + largeur) * hauteur);
  for (let y = 0; y < hauteur; y += 1) {
    for (let x = 0; x < largeur; x += 1) {
      const cle = teinte(x, y).join();
      let n = palette.get(cle);
      if (n === undefined) palette.set(cle, n = palette.size);
      brut[y * (1 + largeur) + 1 + x] = n;
    }
  }
  if (palette.size > 256) throw new Error(`stub picture: ${palette.size} colours, 256 at most`);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(largeur, 0);
  ihdr.writeUInt32BE(hauteur, 4);
  ihdr[8] = 8;
  ihdr[9] = 3;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    morceau('IHDR', ihdr), morceau('PLTE', Buffer.from([...palette.keys()].flatMap((c) => c.split(',').map(Number)))),
    morceau('IDAT', sansCompression(brut)), morceau('IEND', Buffer.alloc(0)),
  ]);
}

/** One whole file as the stream an upload takes. */
const flux = (octets: Buffer): Readable => Readable.from([octets]);

const assombrir = ([r, v, b]: Rvb, f: number): Rvb => [Math.round(r * f), Math.round(v * f), Math.round(b * f)];
const dans = (x: number, y: number, cx: number, cy: number, rx: number, ry: number): boolean => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1;

/** A head and shoulders in the colour given, on a darker ground. */
const portrait = (couleur: Rvb): Buffer => png(256, 256, (x, y) => {
  if (dans(x, y, 128, 100, 48, 58)) return couleur;
  if (dans(x, y, 128, 270, 104, 100)) return assombrir(couleur, 0.75);
  return assombrir(couleur, 0.18 + (y / 256) * 0.12);
});

/** A ship seen from above: a pointed hull and two wings. */
const vaisseau = (couleur: Rvb): Buffer => png(256, 256, (x, y) => {
  const d = Math.abs(x - 128);
  if (y > 32 && y < 216 && d < (y - 32) * 0.22) return couleur;
  if (y > 130 && y < 190 && d < (y - 100) * 0.9) return assombrir(couleur, 0.65);
  return [10, 14, 28];
});

/** A scenery: a graded ground, a grid of floor or of stars, a few bright blocks. */
const decor = (couleur: Rvb, blocs: readonly (readonly [number, number, number, number])[]): Buffer => png(640, 360, (x, y) => {
  if (blocs.some(([bx, by, l, h]) => x >= bx && x < bx + l && y >= by && y < by + h)) return couleur;
  if (x % 80 === 0 || y % 80 === 0) return assombrir(couleur, 0.45);
  return assombrir(couleur, 0.12 + (y / 360) * 0.2);
});

// ───────────────────────────────────────────────────────────── sounds, synthesised

const FREQUENCE = 8000;

/** A mono 16-bit WAV of `secondes`, one sample per call of `onde` (between -1 and 1). */
function wav(secondes: number, onde: (t: number) => number): Buffer {
  const n = Math.round(secondes * FREQUENCE);
  const b = Buffer.alloc(44 + n * 2);
  b.write('RIFF', 0, 'ascii');
  b.writeUInt32LE(36 + n * 2, 4);
  b.write('WAVEfmt ', 8, 'ascii');
  b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20);
  b.writeUInt16LE(1, 22);
  b.writeUInt32LE(FREQUENCE, 24);
  b.writeUInt32LE(FREQUENCE * 2, 28);
  b.writeUInt16LE(2, 32);
  b.writeUInt16LE(16, 34);
  b.write('data', 36, 'ascii');
  b.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i += 1) b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, onde(i / FREQUENCE))) * 12000), 44 + i * 2);
  return b;
}

const sinus = (f: number, t: number): number => Math.sin(2 * Math.PI * f * t);

const SONS: readonly { cle: string; nom: string; type: 'musique' | 'fond' | 'bruitage'; secondes: number; onde: (t: number) => number }[] = [
  { cle: 'confins-theme', nom: 'Thème des Confins', type: 'musique', secondes: 4, onde: (t) => 0.5 * sinus([220, 262, 330, 392][Math.floor(t) % 4]!, t) },
  { cle: 'confins-tension', nom: 'Tension', type: 'musique', secondes: 4, onde: (t) => 0.35 * (sinus(110, t) + sinus(117, t)) },
  { cle: 'confins-quai', nom: 'Ambiance du quai', type: 'fond', secondes: 4, onde: (t) => 0.25 * sinus(70, t) + 0.1 * sinus(151, t) * sinus(0.5, t) },
  { cle: 'confins-machines', nom: 'Machines du relais', type: 'fond', secondes: 4, onde: (t) => 0.3 * sinus(55, t) * (1 + 0.5 * sinus(3, t)) },
  { cle: 'confins-moteurs', nom: 'Moteurs', type: 'fond', secondes: 4, onde: (t) => 0.2 * (sinus(90, t) + sinus(93, t) + sinus(186, t)) },
  { cle: 'confins-alarme', nom: 'Alarme', type: 'bruitage', secondes: 2, onde: (t) => 0.6 * sinus(t % 0.5 < 0.25 ? 880 : 660, t) },
];

// ───────────────────────────────────────────────────────────── the texts of the scenes

const SCENARIO: readonly { titre: string; texte: string }[] = [
  {
    titre: 'Le quai 9',
    texte: [
      'Le relais Kestrel ne répond plus depuis deux jours. Le Colibri s’amarre au quai 9, où un seul homme attend.',
      '',
      '> Le sas s’ouvre sur un quai presque vide. Les néons tremblent.',
      '',
      'Osric Tallow tient le quai. Il peut ouvrir la grille des entrepôts : [Se faufiler 8](jet:furtivite:8) pour passer sans lui,',
      '[Réparer le verrou 8](jet:bricolage:8) pour forcer la main à la serrure. Si tout tourne mal : [déclencher l’alarme](action:declencher-l-alarme).',
    ].join('\n'),
  },
  {
    titre: 'Le relais Kestrel',
    texte: [
      'Les gardes tiennent la passerelle et l’air se raréfie dans les coursives basses. Rhea Maddox ne négocie pas : elle attend un vaisseau.',
      '',
      'Approcher sans être vu : [Discrétion 9](jet:furtivite:9). Couper l’alimentation de la passerelle : [Bricolage 10](jet:bricolage:10).',
    ].join('\n'),
  },
  {
    titre: 'Le sillage',
    texte: [
      'La Mante décroche du relais et plonge dans le champ d’épaves. Le Colibri n’a qu’une chance de la rattraper avant le point de saut.',
      '',
      'Garder la trajectoire entre les débris : [Pilotage 8](jet:conduite:8).',
    ].join('\n'),
  },
];

const SONS_DES_SCENES: readonly EntreeSonSaisie[][] = [
  [{ son: 'confins-theme', lecture: 'musique', boucle: true, gainDb: -6 }, { son: 'confins-quai', lecture: 'fond', boucle: true, gainDb: -10 }, { son: 'confins-alarme', lecture: 'bruitage', boucle: false }],
  [{ son: 'confins-tension', lecture: 'musique', boucle: true, gainDb: -4 }, { son: 'confins-machines', lecture: 'fond', boucle: true, gainDb: -12 }, { son: 'confins-alarme', lecture: 'bruitage', boucle: false }],
  [{ son: 'confins-tension', lecture: 'musique', boucle: true, gainDb: -4 }, { son: 'confins-moteurs', lecture: 'fond', boucle: true, gainDb: -8 }],
];

// ───────────────────────────────────────────────────────────── the catalogues

/** What the trial catalogue of the ships leaves out: the speed and the armour of the hull, the damage of its weapon. Without them a design neither races nor hits. */
const VAISSEAUX = (essai: { coques: { cle: string }[]; armes: { cle: string }[] }) => ({
  catalogue: 'swn/vaisseaux', version: 'vaisseaux-confins-1',
  coques: essai.coques.filter((c) => c.cle === 'fregate').map((c) => ({ ...c, vitesse: 3, armure: 5 })),
  armes: essai.armes.filter((a) => a.cle === 'laser').map((a) => ({ ...a, degats: '2d6' })),
});

/** The weapons the profiles name, and the skills the posts of a ship roll. */
const PERSONNAGES_ET_ARMES = {
  catalogue: 'swn/personnages', version: 'confins-2',
  competences: [
    { cle: 'pilotage', nom: 'Pilotage', donnees: {} },
    { cle: 'tir', nom: 'Tir de bord', donnees: {} },
    { cle: 'reparation', nom: 'Réparation', donnees: {} },
    { cle: 'programmation', nom: 'Programmation', donnees: {} },
    { cle: 'commandement', nom: 'Commandement', donnees: {} },
  ],
  equipement: [
    { cle: 'fusil-du-relais', nom: 'Fusil du relais', donnees: { categorie: 'arme_distance', degats: '1d10' } },
    { cle: 'pistolet-court', nom: 'Pistolet court', donnees: { categorie: 'arme_distance', degats: '1d6' } },
  ],
};

const CATALOGUE_SEANCE = {
  catalogue: 'swn/seance', version: 'confins-1',
  profils: [
    {
      cle: 'gardes-du-relais', nom: 'Gardes du relais', resume: 'Miliciens du relais ; escouade, 1 DV',
      donnees: {
        v: 1, espece: 'humain', appartient: ['relais-kestrel'], portrait: 'portrait-gardes', dv: 1, ca: 13, attaque: 1, bonus_degats: 0,
        deplacement_m: 10, moral: 8, competence: 1, sauvegarde: 15, escouade: { defaut: 4, max: 8 },
        actions: [
          { cle: 'fusil', nom: 'Fusil du relais', t: 'arme', arme: 'fusil-du-relais', portee_m: 100 },
          { cle: 'matraque', nom: 'Matraque', t: 'naturelle', degats: '1d4' },
        ],
        declencheurs: [{ cle: 'debandade', nom: 'Débandade', quand: { t: 'effectif_sous', fraction: 0.5 }, tactique: 'Ils décrochent vers la passerelle.' }],
        tactique: 'Tiennent la passerelle et tirent à couvert.',
        butin: [{ nom: 'Cellules d’énergie', qte: 2 }, { nom: 'Solde du mois', credits: 40 }],
      },
    },
    {
      cle: 'rhea-maddox', nom: 'Rhea Maddox', resume: 'Celle qui tient le relais ; 4 DV',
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
  ],
  vaisseaux_combat: [
    { cle: 'le-colibri', nom: 'Le Colibri', donnees: { v: 1, fiche: 'le-colibri', portrait: 'portrait-le-colibri', coque: { source: 'conception', conception: 'le-colibri' }, equipage: { genre: 'joueurs' } } },
    {
      cle: 'la-mante', nom: 'La Mante',
      donnees: {
        v: 1, fiche: 'la-mante', appartient: ['relais-kestrel'], portrait: 'portrait-la-mante',
        coque: { source: 'saisie', classe: 'fregate', pv: 25, ca: 14, armure: 5, vitesse: 3, armes: [{ cle: 'lance-a-ions', nom: 'Lance à ions', degats: '3d6', perforant: 10, traits: ['chauffe'] }], systemes: ['brouilleur'] },
        equipage: { genre: 'pnj', pc: 4, competence: 2, initiative: 1, bonus: { 'lance-a-ions': 5 }, niveau: 'aguerri' },
      },
    },
    {
      cle: 'le-butor', nom: 'Le Butor',
      donnees: {
        v: 1, portrait: 'portrait-le-butor',
        coque: { source: 'saisie', classe: 'chasseur', pv: 12, ca: 16, armure: 2, vitesse: 5, armes: [{ cle: 'canon-leger', nom: 'Canon léger', degats: '1d8' }] },
        equipage: { genre: 'pnj', pc: 3, competence: 1 },
      },
    },
  ],
};

// ───────────────────────────────────────────────────────────── the characters

const PERSONNAGES: readonly { nom: string; classe: string; couleur: Rvb; joueuse: boolean; formation: Record<string, number> }[] = [
  { nom: 'Ilse Varn', classe: 'lame', couleur: [200, 120, 90], joueuse: true, formation: { pilotage: 1, commandement: 1 } },
  { nom: 'Dorian Hale', classe: 'lame', couleur: [110, 150, 200], joueuse: false, formation: { tir: 1, visee: 1 } },
  { nom: 'Mina Ostrow', classe: 'lame', couleur: [150, 190, 110], joueuse: false, formation: { furtivite: 1, programmation: 1 } },
  { nom: 'Teo Brandt', classe: 'lame', couleur: [190, 160, 210], joueuse: false, formation: { reparation: 1, bricolage: 1 } },
];

/** Imported as they stand: a crew that has played a while, each trained for a post. A skill at 0 gives no command point and lays no effect. */
const histoire = (classe: string, formation: Record<string, number>) => ({
  classe,
  creation: {
    methode: 'import',
    instantane: {
      niveau: 2, attributs: { FOR: 14, DEX: 12, CON: 11, INT: 10, SAG: 9, CHA: 7 }, competences: { conduite: 0, bricolage: 0, visee: 0, ...formation },
      talents: [{ id: 'coriace' }, { id: 'tireur-d-elite' }], techniques: [], pv_max: 13, ameliorations_attributs: 0, points_gardes: 0,
    },
  },
  equipement: [{ ligne: 1, id: 'pistolet-d-essai' }, { ligne: 2, id: 'lame-d-essai' }, { ligne: 3, id: 'cuirasse-d-essai' }],
});

// ───────────────────────────────────────────────────────────── the elements of the session

type Pose = { cle: string; genre: string; section?: string; forme: 1; donnees: Record<string, unknown> };
const el = (cle: string, genre: string, section: string | null, donnees: Record<string, unknown>): Pose =>
  ({ cle, genre, forme: 1, donnees, ...(section === null ? {} : { section }) });

/** The elements of the ready session. `scenes`: the keys of its scenes; `p`: the keys of its participants. */
function elements(scenes: { quai: string; relais: string; sillage: string }, sections: readonly string[], p: { ilse: string; dorian: string; mina: string; teo: string; colibri: string }): Pose[] {
  const [quai, relais, sillage] = sections as [string, string, string];
  const air = (participant: string) => ({ effet: 'compteur', sur: 'air', valeur: 6, participant });
  return [
    el('mise-en-place-quai', 'action', quai, {
      libelle: 'Mise en place du quai', mise_en_place: true,
      effets: [
        { effet: 'montrer', vue: { genre: 'image', image: 'plan-du-quai', titre: 'Le quai 9' } },
        { effet: 'son', lecture: 'musique', son: 'confins-theme', gain_db: -6 },
        { effet: 'son', lecture: 'fond', son: 'confins-quai', gain_db: -10 },
        { effet: 'compteur', sur: 'mefiance', valeur: 0 },
      ],
    }),
    el('mise-en-place-relais', 'action', relais, {
      libelle: 'Mise en place du relais', mise_en_place: true,
      effets: [
        { effet: 'montrer', vue: { genre: 'image', image: 'relais-kestrel' } },
        { effet: 'son', lecture: 'musique', son: 'confins-tension', gain_db: -4 },
        { effet: 'son', lecture: 'fond', son: 'confins-quai', actif: false },
        { effet: 'son', lecture: 'fond', son: 'confins-machines', gain_db: -12 },
        air(p.ilse), air(p.dorian), air(p.mina), air(p.teo),
      ],
    }),
    el('mise-en-place-sillage', 'action', sillage, {
      libelle: 'Mise en place du sillage', mise_en_place: true,
      effets: [
        { effet: 'montrer', vue: { genre: 'image', image: 'champ-d-epaves' } },
        { effet: 'calque', calque: 'alerte', pose: null },
        { effet: 'son', lecture: 'fond', son: 'confins-machines', actif: false },
        { effet: 'son', lecture: 'fond', son: 'confins-moteurs', gain_db: -8 },
      ],
    }),
    el('declencher-l-alarme', 'action', quai, {
      libelle: 'Déclencher l’alarme',
      effets: [
        { effet: 'calque', calque: 'alerte', pose: { genre: 'alerte', teinte: 'rouge', clignote: true } },
        { effet: 'compteur', sur: 'mefiance', delta: 2 },
        { effet: 'son', lecture: 'bruitage', son: 'confins-alarme' },
      ],
    }),
    el('arrivee-au-quai', 'moment', quai, {
      titre: 'L’arrivée', presentation: 'hotes', lire: 'Le sas s’ouvre sur un quai presque vide. Un homme en combinaison grise vous attend, une tablette sous le bras.',
      image: 'plan-du-quai', sons: ['confins-quai'],
    }),
    el('les-entrepots', 'moment', quai, { titre: 'Les entrepôts', presentation: 'obstacles', lire: 'Derrière la grille, des rangées de caisses scellées.' }),
    el('la-passerelle', 'moment', relais, { titre: 'La passerelle', presentation: 'texte', lire: 'Quatre gardes barrent la passerelle. Derrière eux, une femme vous observe.' }),
    el('la-poursuite', 'moment', sillage, { titre: 'La poursuite', presentation: 'issues', lire: 'Les épaves tournent lentement. La Mante file entre deux carcasses.', image: 'champ-d-epaves' }),
    el('chef-de-quai', 'hote', quai, {
      fiche: 'osric-tallow', moment: 'arrivee-au-quai', fonction: 'Chef de quai',
      approches: [
        { cle: 'convaincre', libelle: 'Le faire parler de la grille', jet: { cle: 'furtivite', seuil: 9, libelle: 'Discrétion' }, reussi: { lire: 'Il soupire et tend son badge.', trouvaille: 'badge-d-acces' }, rate: { lire: 'Il referme sa tablette.', effets: [{ sur: 'mefiance', delta: 1 }] } },
        { cle: 'payer', libelle: 'Payer la taxe de quai', precision: 'Cent crédits, sans reçu.', reussi: { trouvaille: 'badge-d-acces' } },
      ],
      savoir: [{ titre: 'La balise', texte: 'Elle s’est tue il y a deux jours, juste après l’arrivée d’un cargo sans immatriculation.' }],
      interpreter: { voix: 'Basse, lente.', maniere: 'Ne finit jamais ses phrases.', phrases: ['« Le relais ? Personne n’y monte sans… enfin. »'], pousse: 'Qu’on le paie.', tait: 'Qui lui a demandé de fermer la grille.' },
      demandes: [{ question: 'Qui commande le relais ?', reponse: 'Une certaine Maddox, depuis trois semaines.' }],
      suspect: { sur: 'mefiance', delta: 1 },
    }),
    el('grille-des-entrepots', 'obstacle', quai, {
      titre: 'La grille des entrepôts', moment: 'les-entrepots', lire: 'Une grille à barreaux, verrou magnétique.', image: 'plan-du-quai',
      approches: [
        { cle: 'crocheter', libelle: 'Réparer le verrou', jet: { cle: 'bricolage', seuil: 8, libelle: 'Bricolage', variantes: [{ si: { trouvailles: 1, parmi: ['journal-du-relais'] }, seuil: 6 }] }, reussi: { lire: 'Le verrou cède sans bruit.' }, rate: { lire: 'Une diode rouge s’allume.', effets: [{ sur: 'mefiance', delta: 1 }], alerte: true } },
        { cle: 'badge', libelle: 'Passer le badge', ouverte_par: ['badge-d-acces'], reussi: { lire: 'La grille coulisse.' } },
      ],
      ensuite: [{ cle: 'fouiller', libelle: 'Fouiller les caisses', reussi: { trouvaille: 'journal-du-relais' } }],
      savoir: [{ titre: 'Les caisses', texte: 'Du matériel de transmission, démonté.' }],
    }),
    el('ronde', 'suivi', null, { titre: 'La ronde des gardes', jauge: 'mefiance', alerte: 'La ronde est là', scenes: [scenes.quai, scenes.relais] }),
    el('ronde-loin', 'jalon', null, { suivi: 'ronde', nom: 'Au loin', titre: 'La ronde est loin', faire: 'Laisser agir librement.' }),
    el('ronde-proche', 'jalon', null, { suivi: 'ronde', nom: 'Proche', lire: 'Des pas résonnent dans la coursive.' }),
    el('ronde-ici', 'jalon', null, { suivi: 'ronde', nom: 'Ici', lire: 'Deux gardes débouchent sur le quai.', sons: ['confins-alarme'], par_participant: { sur: 'air', delta: -1 } }),
    el('badge-d-acces', 'trouvaille', quai, { nom: 'Badge d’accès', nom_cache: 'Une carte grise', sert: 'Ouvre la grille des entrepôts.' }),
    el('journal-du-relais', 'trouvaille', quai, { nom: 'Journal du relais', sert: 'Donne les horaires de la ronde : la grille devient plus facile.' }),
    el('mefiance', 'compteur', null, {
      nom: 'Méfiance du quai', presentation: 'jauge', max: 6, etendue: 'seance', pour: 'tous', aux_joueurs: true,
      seuils: [{ a: 3, texte: 'On vous observe.' }, { a: 6, texte: 'Le quai est bouclé.' }],
    }),
    el('air', 'compteur', relais, { nom: 'Réserve d’air', presentation: 'compteur', max: 6, etendue: 'scene', pour: 'participant', aux_joueurs: true, jet: { faces: 6, dit: 'Sur 1, la réserve baisse d’un cran.' } }),
    el('vers-le-relais', 'issue', quai, { titre: 'Monter au relais', texte: 'Par la coursive de service, une fois la grille passée.', vers_scene: scenes.relais }),
    el('plan-du-quai', 'image', quai, { fichier: 'plan-du-quai', titre: 'Plan du quai 9', surprise: false }),
    el('salle-des-machines', 'image', quai, { fichier: 'salle-des-machines', titre: 'La salle des machines', surprise: true }),
    el('son-alarme', 'son', quai, { son: 'confins-alarme', favori: true }),
    el('rappel-mina', 'rappel', quai, { participant: p.mina, titre: 'Elle connaît Tallow', texte: 'Mina a déjà traité avec le chef de quai : il lui doit un service.', moment: 'arrivee-au-quai' }),

    el('embuscade-au-relais', 'swn/rencontre', relais, {
      titre: 'Embuscade au relais',
      lignes: [
        { cle: 'gardes', profil: 'gardes-du-relais', nom: 'Gardes du relais', nombre: 4, camp: 'ennemi', vue: 'silhouette', arme: 'fusil' },
        { cle: 'maddox', pnj: 'rhea-maddox', camp: 'ennemi', vue: 'portrait', ajustements: { moral: 11 } },
      ],
    }),
    el('accrochage', 'swn/engagement', sillage, {
      titre: 'Accrochage dans le sillage',
      lignes: [
        {
          cle: 'colibri', source: { participant: p.colibri }, camp: 'joueurs', vue: 'portrait',
          equipiers: [{ participant: p.ilse, postes: ['passerelle', 'capitaine'] }, { participant: p.dorian, postes: ['artillerie'] }, { participant: p.teo, postes: ['ingenierie'] }, { participant: p.mina, postes: ['comms'] }],
        },
        { cle: 'mante', source: { combat: 'la-mante' }, nom: 'La Mante', camp: 'ennemi', vue: 'portrait', pc: 4, competence: 2, bonus: { 'lance-a-ions': 5 }, initiative: 1 },
      ],
    }),
    el('course-des-epaves', 'swn/course', sillage, {
      titre: 'La course des épaves',
      bareme: [5, 3, 1], zero_pv: { points: 2, pv: 5 },
      concurrents: [
        { cle: 'colibri', nom: 'Le Colibri', source: { participant: p.colibri }, a_nous: true },
        { cle: 'mante', nom: 'La Mante', source: { combat: 'la-mante' }, bonus_course: 1, profil: 'champion' },
        { cle: 'butor', nom: 'Le Butor', source: { combat: 'le-butor' }, seul: true },
      ],
      etapes: [
        { cle: 'carcasse', titre: 'La carcasse du cargo', court: 'Cargo', scene: scenes.sillage, lire: 'La coque éventrée d’un cargo barre le passage : la contourner, ou passer dedans.', obstacle: 'la carcasse', drapeaux: {}, routes: [{ cle: 'large', nom: 'Au large', bonus: 0 }, { cle: 'dedans', nom: 'Dedans', bonus: 2, choc: 12 }] },
        { cle: 'nuee', titre: 'La nuée', court: 'Nuée', scene: scenes.sillage, infos: 'Les débris fins aveuglent les capteurs.', drapeaux: { aveugle: true, caisses: 2 }, routes: [{ cle: 'large', nom: 'Au large', bonus: 0 }] },
        { cle: 'arrivee', titre: 'Le point de saut', court: 'Saut', scene: scenes.sillage, drapeaux: { fin: true }, routes: [] },
      ],
      cartes: [
        { cle: 'poussee', nom: 'Poussée', texte: '+2 au jet de course de cette étape.', effet: { t: 'jet', n: 2 } },
        { cle: 'ecran-de-debris', nom: 'Écran de débris', texte: '+2 de CA jusqu’à la fin de l’étape.', effet: { t: 'ca', n: 2 } },
      ],
    }),
  ];
}

// ───────────────────────────────────────────────────────────── the seed

/**
 * Lays the universe and its two sessions, last of the illustrated stub world. Needs the trial universes (their game system),
 * and the modules `swn` and `table`.
 */
export async function semerSeance(db: Db, racine: string = attachmentsDir): Promise<void> {
  const actifs = new Set(modulesActifs().map((m) => m.nom));
  if (!actifs.has('swn') || !actifs.has('table')) return;
  const essai = db.prepare("SELECT systeme_id FROM univers WHERE nom = ?").get("Éneria d'essai") as { systeme_id: number } | undefined;
  if (!essai) return;
  const antorId = assurerCompte(db, 'antor').id;
  const leaId = assurerCompte(db, 'lea').id;
  const antor = { compteId: antorId };

  const u = creerUnivers(db, antorId, { nom: UNIVERS_SEANCE_ESSAI, description: 'Un univers inventé pour essayer la séance de jeu.' }).id;
  rattacherSysteme(db, antorId, u, essai.systeme_id);
  ajouterMembre(db, antorId, u, 'lea', 'joueur');
  const niveau = { niveau: 'univers' as const, id: u };
  // The core first: a tool that brings rules is refused while the session is off.
  for (const cle of ['table/seance', 'swn/seance']) poserActivation(db, antorId, niveau, cle, true);
  poserVisibilite(db, antorId, niveau, 'table/seance', { mj: true, joueur: true }); // the players' screen reads by it
  semerGalaxieEssai(db, u);

  // Sounds, then pictures under their keys: the sheets, the catalogues and the elements name them.
  for (const s of SONS) {
    await deposerSon(db, antor, u, flux(wav(s.secondes, s.onde)), s.nom, { cle: s.cle, type: s.type, visibilite: 'mj', boucleSansCouture: s.type !== 'bruitage' }, racine);
  }
  await attendreMesures();
  // The import function is the one that files a file under a key; no token is created for a seed.
  const semis = { compteId: antorId, universId: u, niveau: 'ecriture' } as unknown as JetonRequete;
  const image = async (cle: string, octets: Buffer): Promise<void> => {
    await assurerFichier(db, semis, null, cle, { nom: `${cle}.png`, visibilite: 'mj', flux: flux(octets) }, new Date(), racine);
  };
  await image('plan-du-quai', decor([120, 150, 200], [[80, 120, 160, 60], [320, 60, 70, 200], [460, 220, 120, 80]]));
  await image('relais-kestrel', decor([190, 130, 90], [[240, 80, 160, 200], [120, 200, 400, 30]]));
  await image('champ-d-epaves', decor([120, 190, 170], [[60, 60, 60, 24], [200, 210, 110, 30], [380, 110, 40, 90], [500, 260, 80, 20]]));
  await image('salle-des-machines', decor([200, 90, 80], [[100, 90, 80, 180], [280, 90, 80, 180], [460, 90, 80, 180]]));
  await image('portrait-gardes', portrait([150, 150, 160]));
  await image('portrait-rhea-maddox', portrait([210, 90, 110]));
  await image('portrait-osric-tallow', portrait([170, 170, 130]));
  await image('portrait-le-colibri', vaisseau([90, 190, 210]));
  await image('portrait-la-mante', vaisseau([170, 200, 90]));
  await image('portrait-le-butor', vaisseau([210, 140, 80]));

  const appliquer = (outil: string, fichier: unknown): void => {
    const r = appliquerCatalogue(db, antor, niveau, outil, fichier) as { refusTotal?: number };
    if (r.refusTotal) throw new Error(`Seed of the session: the catalogue of ${outil} is refused: ${JSON.stringify(r)}`);
  };
  appliquer('swn/vaisseaux', VAISSEAUX(exemple('catalogue-essai.json') as Parameters<typeof VAISSEAUX>[0])); // before the design: its result is stored

  // The lore sheets, under the keys the catalogues and the elements name.
  const fiche = async (type: string, titre: string, cle: string, description: string, illustration: Buffer): Promise<number> => {
    const id = creerFiche(db, antorId, u, { type, titre, ...(type === 'personnage' ? { charge: { pj: false } } : {}), sections: [{ titre: 'Description', joueursLisent: true }] }).id;
    changerCleFiche(db, antor, u, id, cle);
    const s = lireFiche(db, antor, u, id).sections[0]!;
    ecrireContenu(db, antorId, u, id, s.id, description, s.version);
    await ajouterFichier(db, antor, u, flux(illustration), `${titre}.png`, { ou: 'illustration', ficheId: id }, racine);
    return id;
  };
  await fiche('lieu', 'Relais Kestrel', 'relais-kestrel', 'Un relais de communication au bord d’un champ d’épaves.', decor([190, 130, 90], [[240, 80, 160, 200]]));
  await fiche('personnage', 'Rhea Maddox', 'rhea-maddox', 'Elle tient le relais depuis trois semaines.', portrait([210, 90, 110]));
  await fiche('personnage', 'Osric Tallow', 'osric-tallow', 'Le chef du quai 9.', portrait([170, 170, 130]));
  await fiche('vaisseau', 'La Mante', 'la-mante', 'Une frégate sans immatriculation.', vaisseau([170, 200, 90]));
  const colibri = await fiche('vaisseau', 'Le Colibri', 'le-colibri', 'La frégate des quatre associés.', vaisseau([90, 190, 210]));
  creerConception(db, antor, u, { ficheId: colibri, coque: 'fregate', auteurId: leaId });
  const ligne = (nature: string, cle: string) => ({ nature, cle, quantite: 1 });
  enregistrerConception(db, { compteId: leaId }, u, colibri, {
    coque: 'fregate', version: 1, choix: [ligne('moteurs', 'moteur-2'), ligne('amenagements', 'soute'), ligne('armes', 'laser')],
  });

  // The catalogues: the characters' first (the profiles name its weapons), then those of the session.
  appliquer('swn/personnages', exemple('catalogue-essai-personnages.json'));
  appliquer('swn/personnages', PERSONNAGES_ET_ARMES);
  appliquer('swn/seance', CATALOGUE_SEANCE);

  const sources: string[] = [];
  for (const p of PERSONNAGES) {
    const { id, cle } = poserPersonnage(db, antor, u, {
      nom: p.nom, xp: 3, credits: 100, compteId: p.joueuse ? leaId : null, histoire: { ...histoire(p.classe, p.formation), identite: { nom: p.nom } },
    });
    const posee = await ajouterFichier(db, antor, u, flux(portrait(p.couleur)), `${p.nom}.png`, { ou: 'mediatheque' }, racine);
    changerIdentite(db, antor, u, id, { portrait: posee.id, version: 1 });
    sources.push(cle);
  }

  // The scenario of the ready session, and the one still to prepare.
  const scenario = (titre: string, cle: string, sections: readonly { titre: string; texte: string }[]) => {
    const id = creerFiche(db, antorId, u, { type: 'aventure', titre, sections: sections.map((s) => ({ titre: s.titre, joueursLisent: false })) }).id;
    changerCleFiche(db, antor, u, id, cle);
    const vues = lireFiche(db, antor, u, id).sections.filter((v) => sections.some((s) => s.titre === v.titre));
    vues.forEach((v, i) => ecrireContenu(db, antorId, u, id, v.id, sections[i]!.texte, v.version));
    const cles = vues.map((v) => (db.prepare('SELECT cle FROM sections WHERE id = ?').get(v.id) as { cle: string }).cle);
    return { id, cle, sections: vues.map((v) => v.id), cles };
  };
  const balise = scenario('La balise muette', 'balise-muette', SCENARIO);
  balise.sections.forEach((sectionId, i) => poserSonsDeSection(db, antor, u, balise.id, sectionId, SONS_DES_SCENES[i]!));
  const epaves = scenario('Les épaves de Cendrefer', 'epaves-de-cendrefer', [
    { titre: 'La ferraille', texte: 'Un ferrailleur vend des pièces d’un vaisseau disparu. Reste à écrire la suite.' },
  ]);

  const poser = (porteur: PorteurElements, poses: Pose[]): void => {
    const r = poserElements(db, antor, u, porteur, { elements: poses });
    if (r.refusees) throw new Error(`Seed of the session: elements refused: ${JSON.stringify(r.refus)}`);
  };

  // « La balise muette », ready.
  const scenes = { quai: 'quai', relais: 'relais', sillage: 'sillage' };
  let version = poserSeance(db, antor, u, SEANCE_PRETE, { titre: 'La balise muette', serie: 'Les Confins', ouverture: 'membres' }).version;
  version = poserScenarios(db, antor, u, SEANCE_PRETE, { version_lue: version, scenarios: [{ fiche: balise.cle }] }).version;
  version = poserScenes(db, antor, u, SEANCE_PRETE, {
    version_lue: version,
    scenes: [scenes.quai, scenes.relais, scenes.sillage].map((cle, i) => ({ cle, titre: SCENARIO[i]!.titre, fiche: balise.cle, section: balise.cles[i]! })),
  }).version;
  poserParticipants(db, antor, u, SEANCE_PRETE, {
    version_lue: version,
    participants: [
      ...PERSONNAGES.map((p, i) => ({ genre: 'swn/pj', source: sources[i]!, nom: p.nom })),
      { genre: 'swn/vaisseau', source: 'le-colibri', nom: 'Le Colibri' },
    ],
  });
  const cleDe = (source: string): string => (db.prepare(
    'SELECT p.cle FROM seance_participants p JOIN seance_seances s ON s.id = p.seance_id WHERE s.univers_id = ? AND s.cle = ? AND p.source_cle = ?',
  ).get(u, SEANCE_PRETE, source) as { cle: string }).cle;
  const [ilse, dorian, mina, teo] = sources.map(cleDe) as [string, string, string, string];
  poser({ scenario: balise.cle }, elements(scenes, balise.cles, { ilse, dorian, mina, teo, colibri: cleDe('le-colibri') }));

  // « Les épaves de Cendrefer », to prepare: a scenario and one scene, nobody expected, one sound still missing.
  let seconde = poserSeance(db, antor, u, SEANCE_A_PREPARER, { titre: 'Les épaves de Cendrefer', serie: 'Les Confins' }).version;
  seconde = poserScenarios(db, antor, u, SEANCE_A_PREPARER, { version_lue: seconde, scenarios: [{ fiche: epaves.cle }] }).version;
  poserScenes(db, antor, u, SEANCE_A_PREPARER, { version_lue: seconde, scenes: [{ cle: 'ferraille', titre: 'La ferraille', fiche: epaves.cle, section: epaves.cles[0]! }] });
  poser({ seance: SEANCE_A_PREPARER }, [el('grincement', 'son', null, { son: 'confins-grincement', favori: false })]);
}
