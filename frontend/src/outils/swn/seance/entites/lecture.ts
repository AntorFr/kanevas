// What the sheets and the gallery read of a session: who is there, who is in the scene in play, under which picture. Pure.
import type { DonneesSocle } from '../../../../../../src/outils/table/seance/elements';
import type { EtatFil } from '../../../../../../src/outils/table/seance/types-fil';
import { inventaireDe, ficheDeSeance, type ContextePj, type EtatPj, type ObjetPj } from '../../../../../../src/outils/swn/seance/pj';
import { debout, type EtatPnj } from '../../../../../../src/outils/swn/seance/pnj';
import { MALUS_PEU_MANIABLE } from '../../../../../../src/outils/swn/seance/espace-regles';
import type { ClasseVaisseau } from '../../../../../../src/outils/swn/seance/types-combat';
import { postesDe, type ArmeEnJeu, type EtatVaisseau, type Poste } from '../../../../../../src/outils/swn/seance/vaisseau';
import type { Fiche } from '../../../../../../src/outils/swn/personnages/types';
import type { EtatLu, PreparationJouee, SceneJouee } from '../../../table/seance/donnees/port';

/** What every sheet reads. `ctx`: what computes the sheet of a character, `null` while it is not read (or cannot be). */
export interface Monde {
  fil: EtatFil;
  preparation: PreparationJouee;
  etats: Readonly<Record<string, EtatLu>>;
  ctx: ContextePj | null;
}
/** The three entities. */
export const [PJ, PNJ, VAISSEAU] = ['swn/pj', 'swn/pnj', 'swn/vaisseau'] as const;

const de = <T>(o: Readonly<Record<string, T>>, cle: string): T | undefined => (Object.hasOwn(o, cle) ? o[cle] : undefined);
/** The state of a participant, when it is of that module. */
export const etatDe = <E>(m: Monde, module: string, participant: string): E | null => {
  const lu = de(m.etats, `entite:${participant}`);
  return lu?.module === module ? (lu.etat as E) : null;
};
/** The computed sheet of a character in session, `null` when nothing can compute it. A fault of the catalogue is not one of the screen. */
export function ficheDe(etat: EtatPj, ctx: ContextePj | null): Fiche | null {
  if (!ctx) return null;
  try {
    const f = ficheDeSeance(etat, ctx);
    return f.pv ? f : null;
  } catch { return null; }
}
/** The inventory by place; without a catalogue the objects are named by their key. */
export const inventaire = (etat: EtatPj, ctx: ContextePj | null): Record<'pret' | 'range' | 'bord', ObjetPj[]> =>
  inventaireDe(etat, ctx ?? { personnages: { catalogue: { version: '', natures: {} } as never, reglages: {} } });

// ───────────────────────────────────────────────────────────── the pictures

/** Every file the preparation names, those of the scenes first. */
const fichiersDe = (p: PreparationJouee) => [...p.scenes.flatMap((s) => s.fichiers), ...(p.fichiers ?? [])];
const plat = (s: string): string => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/** What a key reads like, when nothing gives a name: « garrick-pell » is « Garrick Pell ». */
export const nomDeCle = (cle: string): string => cle.split('-').map((m) => m.charAt(0).toUpperCase() + m.slice(1)).join(' ');
/** The picture and the name of a lore sheet: those of a file that bears its name. The preparation carries the key alone. */
function personneDeFiche(p: PreparationJouee, fiche: string): { nom: string; portrait: string | null } {
  const dite = de(p.fiches ?? {}, fiche);
  const f = fichiersDe(p).find((x) => plat(x.nom) === fiche);
  return { nom: dite?.nom ?? f?.nom ?? nomDeCle(fiche), portrait: dite?.portrait ?? f?.media ?? null };
}
/**
 * The medium of a ship that is not in the session yet: the file its combat sheet names, in the start the reserve holds for it;
 * `null` for a sheet that is not in reserve, or has no picture.
 */
export function vaisseauEnReserve(p: PreparationJouee, source: string): string | null {
  const cle = (p.reserve.find((r) => r.genre === VAISSEAU && r.source === source)?.amorce as { combat?: { portrait?: string } } | undefined)?.combat?.portrait;
  return cle === undefined ? null : fichiersDe(p).find((f) => f.cle === cle)?.media ?? null;
}
/**
 * The medium of a participant: the file its state names (someone who came in since the preparation was read is only there),
 * else the picture the preparation says, else a file that bears its name.
 */
export function portraitDe(m: Monde, participant: string): string | null {
  const cle = etatDe<EtatPnj>(m, PNJ, participant)?.profil.portrait ?? etatDe<EtatVaisseau>(m, VAISSEAU, participant)?.combat.portrait;
  const nom = de(m.fil.participants, participant)?.nom;
  const f = fichiersDe(m.preparation);
  return f.find((x) => x.cle === cle)?.media
    ?? m.preparation.participants.find((x) => x.cle === participant)?.portrait
    ?? (nom === undefined ? undefined : f.find((x) => plat(x.nom) === plat(nom)))?.media ?? null;
}

// ───────────────────────────────────────────────────────────── the people

type Hote = DonneesSocle['hote'];
/** Someone of the session: a participant, or a host the notes name and who has no figure. */
export interface Personne {
  /** The key of the participant, or `fiche:<key of the lore sheet>`. */
  cle: string;
  genre: 'pj' | 'pnj' | 'hote';
  nom: string;
  /** What they are there: « Chef de quai ». */
  role: string | null;
  portrait: string | null;
  /** What the notes say of them, the scene in play first. */
  hotes: Hote[];
  /** Out of the fight: no hit point left, or nobody standing. */
  hors: boolean;
  /** What a portrait on the players' screen is asked for with. */
  vue: { participant: string } | { fiche: string };
}
export interface Gens { joueurs: Personne[]; scene: SceneJouee | null; ici: Personne[]; ailleurs: Personne[] }

export const sceneEnCours = (m: Pick<Monde, 'fil' | 'preparation'>): SceneJouee | null => m.preparation.scenes.find((s) => s.cle === m.fil.scene) ?? null;
const elements = <G extends keyof DonneesSocle>(p: PreparationJouee, genre: G) =>
  p.elements.filter((e) => e.genre === genre).sort((a, b) => a.position - b.position).map((e) => ({ cle: e.cle, section: e.section, donnees: e.donnees as unknown as DonneesSocle[G] }));

/** Whether a participant is out of it: greyed everywhere. */
export function horsDe(m: Monde, participant: string): boolean {
  const pj = etatDe<EtatPj>(m, PJ, participant);
  if (pj) return pj.jeu.pv_actuels === 0;
  const pnj = etatDe<EtatPnj>(m, PNJ, participant);
  return pnj !== null && debout(pnj).length === 0;
}

/**
 * Everyone, in three groups. WHO IS IN THE SCENE is worked out, the session has no field for it: a host of the notes of the
 * scene, or someone an episode of the scene names. Everyone else is « elsewhere ». A participant taken out is not listed.
 */
export function gensDe(m: Monde): Gens {
  const scene = sceneEnCours(m);
  const hotes = elements(m.preparation, 'hote');
  const ici = (e: { section: string | null }): boolean => scene !== null && scene.section !== null && e.section === scene.section;
  const parFiche = new Map<string, { hotes: Hote[]; ici: boolean }>();
  for (const e of [...hotes.filter(ici), ...hotes.filter((x) => !ici(x))]) {
    const x = parFiche.get(e.donnees.fiche) ?? { hotes: [], ici: ici(e) };
    x.hotes.push(e.donnees);
    parFiche.set(e.donnees.fiche, x);
  }
  const enEpisode = new Set(Object.entries(m.fil.episodes).filter(([, e]) => scene !== null && e.scene === scene.cle).flatMap(([cle, e]) => [
    ...Object.keys(e.alias), ...Object.entries(m.fil.participants).filter(([, p]) => p.episode === cle).map(([k]) => k),
  ]));
  const gens: Gens = { joueurs: [], scene, ici: [], ailleurs: [] };
  const vues = new Set<string>();
  for (const [cle, p] of Object.entries(m.fil.participants)) {
    if (p.retire || (p.genre !== PJ && p.genre !== PNJ)) continue;
    const fiche = etatDe<EtatPnj>(m, PNJ, cle)?.profil.fiche ?? null;
    const note = fiche === null ? undefined : parFiche.get(fiche);
    if (note) vues.add(fiche!);
    const x: Personne = {
      cle, genre: p.genre === PJ ? 'pj' : 'pnj', nom: p.nom, role: note?.hotes.find((h) => h.fonction)?.fonction ?? null, portrait: portraitDe(m, cle),
      hotes: note?.hotes ?? [], hors: horsDe(m, cle), vue: { participant: cle },
    };
    (p.genre === PJ ? gens.joueurs : note?.ici || enEpisode.has(cle) ? gens.ici : gens.ailleurs).push(x);
  }
  for (const [fiche, x] of parFiche) {
    if (vues.has(fiche)) continue;
    (x.ici ? gens.ici : gens.ailleurs).push({ cle: `fiche:${fiche}`, genre: 'hote', ...personneDeFiche(m.preparation, fiche), role: x.hotes.find((h) => h.fonction)?.fonction ?? null, hotes: x.hotes, hors: false, vue: { fiche } });
  }
  return gens;
}
export const toutLeMonde = (g: Gens): Personne[] => [...g.joueurs, ...g.ici, ...g.ailleurs];

/** The people whose name or part holds these letters, whatever the accents and the case. */
export function chercher(g: Gens, mots: string): Gens {
  const cherche = plat(mots);
  if (cherche === '') return g;
  const tient = (x: Personne): boolean => plat(`${x.nom} ${x.role ?? ''}`).includes(cherche);
  return { ...g, joueurs: g.joueurs.filter(tient), ici: g.ici.filter(tient), ailleurs: g.ailleurs.filter(tient) };
}
/** The one after (or before), round the ribbon. */
export function voisin(tous: readonly { cle: string }[], courant: string, pas: 1 | -1): string {
  const i = tous.findIndex((x) => x.cle === courant);
  return i < 0 ? courant : tous[(i + pas + tous.length) % tous.length]!.cle;
}
/** Whether the players see this portrait right now. */
export function estMontre(fil: EtatFil, vue: Personne['vue']): boolean {
  const v = fil.ecran.vue;
  return v.genre === 'portrait' && ('participant' in vue ? v.participant === vue.participant : v.fiche === vue.fiche);
}

// ───────────────────────────────────────────────────────────── a character, around their sheet

/** The ship someone is aboard, with their posts there. */
export function bordDe(m: Monde, participant: string): { cle: string; nom: string; postes: Poste[] } | null {
  for (const [cle, p] of Object.entries(m.fil.participants)) {
    const e = p.retire || p.genre !== VAISSEAU ? null : etatDe<EtatVaisseau>(m, VAISSEAU, cle);
    if (e && Object.hasOwn(e.equipage.a_bord, participant)) return { cle, nom: e.nom, postes: postesDe(e, participant) };
  }
  return null;
}

/** What this session adds to someone: the counters kept for each of them, and the reminders about them. */
export function propresA(m: Monde, participant: string): { compteurs: { cle: string; donnees: DonneesSocle['compteur']; valeur: number }[]; rappels: { cle: string; donnees: DonneesSocle['rappel'] }[] } {
  const scene = sceneEnCours(m);
  const sert = (e: { section: string | null }): boolean => e.section === null || e.section === scene?.section;
  return {
    compteurs: elements(m.preparation, 'compteur').filter((e) => sert(e) && e.donnees.pour === 'participant')
      .map((e) => ({ cle: e.cle, donnees: e.donnees, valeur: de(de(m.fil.compteurs, e.cle)?.par ?? {}, participant) ?? 0 })),
    rappels: elements(m.preparation, 'rappel').filter((e) => sert(e) && e.donnees.participant === participant),
  };
}

// ───────────────────────────────────────────────────────────── words

/** A bonus as it is read: « +2 », « −1 », « +0 ». */
export const signe = (n: number): string => (n < 0 ? `−${-n}` : `+${n}`);
/** Dice as they are read: « 2d6+1 », « 1d8−1 ». */
export const des = (formule: string): string => formule.replace(/-/g, '−');
/** The damage of a weapon and what is added to it. A design may name a weapon without its damage: the GM then says them. */
export const ditDegats = (formule: string, bonus = 0): string => (formule.trim() === '' ? 'dégâts à dire' : `${des(formule)}${bonus === 0 ? '' : ` ${signe(bonus)}`}`);
export const NOMS_ATTRIBUTS: Readonly<Record<string, string>> = { FOR: 'Force', DEX: 'Dextérité', CON: 'Constitution', INT: 'Intelligence', SAG: 'Sagesse', CHA: 'Charisme' };
export const NOMS_LIEUX = { pret: 'Sur soi', range: 'Dans le sac', bord: 'À bord' } as const;
/** The class of a hull in words: read, never set at the table. */
export const NOMS_CLASSES: Readonly<Record<ClasseVaisseau, string>> = { chasseur: 'Chasseur', fregate: 'Frégate', croiseur: 'Croiseur', capital: 'Capital' };
const QUALITES: Readonly<Record<string, string>> = { flak: 'flak', peu_maniable: 'peu maniable' };
/** What a weapon has of its own, for a line under its name. */
export const ditQualites = (a: Pick<ArmeEnJeu, 'traits' | 'perforant'>): string[] =>
  [...(a.perforant > 0 ? [`perforant ${a.perforant}`] : []), ...a.traits.map((t) => QUALITES[t] ?? t.replace(/_/g, ' '))];
/** What being a fighter changes to a shot, by the traits of the weapon: what the app counts already, said so that it can be checked. */
export const contreChasseur = (traits: readonly string[]): string[] => [
  ...(traits.includes('flak') ? ['Flak\u00a0: deux jets, le meilleur compte'] : []),
  ...(traits.includes('peu_maniable') ? [`Peu maniable\u00a0: −${-MALUS_PEU_MANIABLE} pour toucher`] : []),
];
export const NOMS_POSTES: Readonly<Record<Poste, string>> = { passerelle: 'Passerelle', artillerie: 'Artillerie', ingenierie: 'Ingénierie', comms: 'Comms', capitaine: 'Capitaine' };
