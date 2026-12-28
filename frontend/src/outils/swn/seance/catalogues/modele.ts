// What the management of the two catalogues of `swn/seance` works on, without React: a line of a catalogue, the draft of one,
// the profile unfolded as the session will freeze it, what a hull typed in shares with its crew, and the words of the lists.
// Every rule comes from the pure files of the server (`profil.ts`, `combat-vaisseau.ts`): none is written a second time.
import { bonusArme, verifierFicheCombat, type ManqueCombat } from '../../../../../../src/outils/swn/seance/combat-vaisseau';
import {
  deplier, pvDeProfil, resoudreProfil, verifierProfil, type ArmeLue, type FauteProfil, type LectureResolution, type ProfilResolu,
} from '../../../../../../src/outils/swn/seance/profil';
import {
  schemaFicheCombat, type AjustementsCoque, type ArmeSaisie, type CombatResolu, type Coque, type Equipage, type FicheCombat,
} from '../../../../../../src/outils/swn/seance/types-combat';
import { REQUIS_SANS_BASE, schemaProfil, type Profil } from '../../../../../../src/outils/swn/seance/types-profil';
import type { GesteEffacer, UsagesElement } from './acces';
import { fautesDe, libelleValeur, type ListeProfil } from './champs';

export type Nature = 'profils' | 'vaisseaux_combat';
export type Origine = 'systeme' | 'univers' | 'remplace' | 'retire';

/** A line of a catalogue as its management reads it. `enveloppe`: every text beside the data, given back as it came. */
export interface Element<T> {
  cle: string; nom: string; resume: string;
  origine: Origine; masque: boolean; version: number;
  enveloppe: { nom_en?: string; description?: string; source?: string };
  /** `null`: a shape this page cannot read. */
  donnees: T | null;
}
export type ElementProfil = Element<Profil>;
export type ElementCombat = Element<FicheCombat>;

/** What is written of an element, or not written yet. */
export interface Brouillon<T> { cle: string; nom: string; resume: string; donnees: T }

/** An element of the equipment catalogue, for the choice of a weapon or an object. */
export interface Equipement extends ArmeLue { cle: string; estArme: boolean }

// ───────────────────────────────────────────────────────────── keys

/** The key a name gives: lower case, no accent, hyphens; `prises` pushes it to the next free number. */
export function cleDepuis(nom: string, prises: ReadonlySet<string> = new Set(), sinon = ''): string {
  const nue = nom.normalize('NFD').replace(/\p{M}+/gu, '').replace(/œ/gi, 'oe').replace(/æ/gi, 'ae').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 56).replace(/-+$/, '') || sinon;
  let cle = nue;
  for (let n = 2; prises.has(cle); n++) cle = `${nue}-${n}`;
  return cle;
}
export const CLE_BONNE = /^[a-z0-9][a-z0-9_-]{0,63}$/;

// ───────────────────────────────────────────────────────────── profiles

export const PROFIL_VIDE: Profil = { v: 1, espece: 'humain' };

/** How a profile reads around itself: every profile of the universe that is not withdrawn, and the weapons. No equipment at all: nothing can be said of a weapon. */
export function lectureDe(profils: readonly ElementProfil[], equipement: readonly Equipement[]): LectureResolution {
  const parCle = new Map(profils.filter((e) => e.origine !== 'retire').map((e) => [e.cle, e.donnees]));
  const armes = new Map(equipement.map((e) => [e.cle, e]));
  return { profil: (cle) => parCle.get(cle) ?? null, arme: (cle) => (equipement.length === 0 ? undefined : armes.get(cle) ?? null) };
}

/** What the profile inherits, unfolded: `null` without a base, or when its chain does not hold. */
export function heritage(cle: string, p: Profil, l: LectureResolution): Profil | null {
  if (p.base === undefined) return null;
  const base = l.profil(p.base);
  const lu = base ? deplier(p.base, base, l) : null;
  // A base that comes back to this profile is a loop: the check says so, nothing is shown as inherited.
  return lu && 'profil' in lu && 'profil' in deplier(cle, p, l) ? lu.profil : null;
}

/** The profile as a session would freeze it today, or why there is none. */
export const resolu = (cle: string, p: Profil, l: LectureResolution): { resolu: ProfilResolu } | { faute: FauteProfil } => resoudreProfil(cle, p, l);

/** What the server would refuse in a profile, by path. */
export function fautesProfil(cle: string, p: Profil, l: LectureResolution): Map<string, string> {
  const fautes = fautesDe(schemaProfil, p);
  // All that is missing at once: the check of the server stops at the first.
  if (p.base === undefined) for (const c of REQUIS_SANS_BASE) if (p[c] === undefined && !fautes.has(c)) fautes.set(c, 'à remplir, puisqu’il n’hérite d’aucun profil');
  if (fautes.size > 0) return fautes;
  const f = verifierProfil(cle, p, l);
  if (f) fautes.set(f.champ, f.raison);
  return fautes;
}

/** One line of a list of a profile, whoever wrote it. */
export interface LigneHeritee<T> {
  cle: string;
  /** `propre`: written here alone; `change`: written here over the one of the base; `herite`: the base's; `retire`: the base's, not kept. */
  etat: 'propre' | 'change' | 'herite' | 'retire';
  valeur: T;
  /** The rank in the profile's own list, when it is written there. */
  rang: number | null;
}
/** A list of a profile and what it inherits, in the order a session reads it: those of the base first, then its own. */
export function lignesHeritees<T extends { cle: string }>(propres: readonly T[] = [], base: readonly T[] = [], sans: readonly string[] = []): LigneHeritee<T>[] {
  const heritees = base.map(({ cle }, i): LigneHeritee<T> => {
    const rang = propres.findIndex((x) => x.cle === cle);
    return rang >= 0 ? { cle, etat: 'change', valeur: propres[rang]!, rang } : { cle, etat: sans.includes(cle) ? 'retire' : 'herite', valeur: base[i]!, rang: null };
  });
  const connues = new Set(base.map((x) => x.cle));
  return [...heritees, ...propres.flatMap((valeur, rang): LigneHeritee<T>[] => (connues.has(valeur.cle) ? [] : [{ cle: valeur.cle, etat: 'propre', valeur, rang }]))];
}

/** A list written back in the profile: left out once empty. */
export const poserListe = (p: Profil, liste: ListeProfil, lignes: readonly { cle: string }[]): Profil => {
  const { [liste]: _avant, ...reste } = p;
  return (lignes.length === 0 ? reste : { ...reste, [liste]: lignes }) as Profil;
};
/** Keeps an inherited line, or takes it out of what is inherited. */
export function garder(p: Profil, cle: string, garde: boolean): Profil {
  const { sans = [], ...reste } = p;
  const suite = garde ? sans.filter((x) => x !== cle) : [...new Set([...sans, cle])];
  return suite.length === 0 ? reste : { ...reste, sans: suite };
}
/** Another base, or none: what was refused from the former one means nothing any more. */
export function changerBase(p: Profil, base: string | undefined): Profil {
  const { base: _b, sans: _s, ...reste } = p;
  return base === undefined ? reste : { ...reste, base };
}

/** Whether a line of the draft is named elsewhere in it (a cost, a series, a trigger): its key must then stay. */
export function estCitee(p: Profil, cle: string): boolean {
  const effets = (l: { effets?: readonly unknown[] }) => (l.effets ?? []).some((e) => (e as { ressource?: string }).ressource === cle);
  return (p.actions ?? []).some((a) => (a.couts ?? []).some((c) => c.ressource === cle) || (a.t === 'serie' && a.serie.includes(cle)) || ('effets' in a && effets(a)))
    || (p.declencheurs ?? []).some((d) => (d.active ?? []).includes(cle) || (d.retire ?? []).includes(cle) || effets(d));
}

/**
 * The key of a line whose name changes. A key already in the catalogue never moves; that of a new line follows its name while
 * nothing names it.
 */
export function cleSuivie(avant: { cle?: string; nom?: string }, nom: string, connue: boolean, citee: boolean, prises: ReadonlySet<string>): string {
  const cle = avant.cle ?? '';
  if (connue || citee) return cle;
  const autres = new Set([...prises].filter((x) => x !== cle));
  return cle === '' || cle === cleDepuis(avant.nom ?? '', autres) ? cleDepuis(nom, autres) : cle;
}

// ───────────────────────────────────────────────────────────── ships

export const COQUE_VIDE: Extract<Coque, { source: 'saisie' }> = { source: 'saisie', classe: 'chasseur', pv: 8, ca: 14, armure: 0, vitesse: 3, armes: [] };
export const EQUIPAGE_VIDE: Extract<Equipage, { genre: 'pnj' }> = { genre: 'pnj', pc: 4, competence: 1 };
export const COMBAT_VIDE: FicheCombat = { v: 1, coque: COQUE_VIDE, equipage: EQUIPAGE_VIDE };

/** What the server would refuse in a combat sheet of a universe, by path. */
export function fautesCombat(f: FicheCombat): Map<string, string> {
  const fautes = fautesDe(schemaFicheCombat, f);
  if (fautes.size > 0) return fautes;
  const faute = verifierFicheCombat(f, 'univers');
  if (faute) fautes.set(faute.champ, faute.raison);
  return fautes;
}

/** The figures of a design, typed in: what a ship starts from when its hull stops following its design. Two identical weapons share a key. */
export function saisieDepuis(c: CombatResolu): Extract<Coque, { source: 'saisie' }> {
  return {
    source: 'saisie', classe: c.classe, pv: c.pv, ca: c.ca, armure: c.armure, vitesse: c.vitesse ?? 0,
    armes: c.armes.map(({ cle, nom, degats, perforant, traits }) => ({
      cle, nom, degats, ...(perforant > 0 ? { perforant } : {}), ...(traits.length > 0 ? { traits: [...traits] } : {}),
    })),
    ...(c.systemes.length > 0 ? { systemes: c.systemes.map((s) => s.nom) } : {}),
  };
}

/** The bonus of an NPC crew once the weapons of the ship have changed: it follows a weapon whose key moved, and goes with one that leaves. */
export function suivreArmes(equipage: Equipage, avant: readonly ArmeSaisie[], apres: readonly ArmeSaisie[]): Equipage {
  if (equipage.genre === 'joueurs' || equipage.bonus === undefined) return equipage;
  const bonus: Record<string, number> = {};
  apres.forEach((a, i) => {
    // Same length and a key that is gone: that weapon was renamed in place. Any other weapon answers to its own key.
    const ancienne = avant.length === apres.length ? avant[i]!.cle : a.cle;
    const n = equipage.bonus![a.cle] ?? (apres.some((x) => x.cle === ancienne) ? undefined : equipage.bonus![ancienne]);
    if (n !== undefined) bonus[a.cle] = n;
  });
  return poserBonus(equipage, bonus);
}
export function poserBonus(equipage: Extract<Equipage, { genre: 'pnj' }>, bonus: Record<string, number>): Extract<Equipage, { genre: 'pnj' }> {
  const { bonus: _avant, ...reste } = equipage;
  return Object.keys(bonus).length === 0 ? reste : { ...reste, bonus };
}

/** The weapons a crew may have a bonus with: one line per key, in the order of the ship. */
export const armesParCle = (armes: readonly { cle: string; nom: string }[]): { cle: string; nom: string }[] =>
  armes.filter((a, i) => a.cle !== '' && armes.findIndex((x) => x.cle === a.cle) === i).map(({ cle, nom }) => ({ cle, nom }));

// ───────────────────────────────────────────────────────────── the words

/** A bonus with its sign: « +2 », « −1 ». */
export const signe = (n: number): string => (n < 0 ? `−${-n}` : `+${n}`);
const pluriel = (n: number, mot: string): string => `${n} ${mot}${n > 1 ? 's' : ''}`;

/** The figures of a profile on one line. */
export function direProfil(r: ProfilResolu): string {
  return [`${r.dv} DV`, `${pvDeProfil(r)} PV`, `CA ${r.ca}`, `attaque ${signe(r.attaque)}`, ...(r.escouade ? [`escouade de ${r.escouade.defaut}`] : [])].join(' · ');
}
/** The figures of a combat sheet on one line: those it says itself. */
export function direCombat(f: FicheCombat): string {
  const c = f.coque;
  const coque = c.source === 'conception' ? ['Coque d’après sa conception'] : [libelleValeur('classe', c.classe), `${c.pv} PV`, `CA ${c.ca}`, `armure ${c.armure}`, `vitesse ${c.vitesse}`];
  return [...coque, direEquipage(f.equipage)].join(' · ');
}
export const direEquipage = (e: Equipage): string => (e.genre === 'joueurs' ? 'équipage : les joueurs' : `équipage${e.niveau ? ` (${e.niveau})` : ''} : ${e.pc} PC, compétence ${e.competence}`);

/** What a session left on the sheet of a ship that follows a design, one sentence each. `conception`: its figures before that, once read. */
export function direAjustements(a: AjustementsCoque, conception: CombatResolu | undefined): string[] {
  const chiffre = (cle: 'ca' | 'armure' | 'vitesse' | 'pv', mot: string): string[] =>
    (a[cle] === undefined ? [] : [`${mot} : ${a[cle]}${conception ? ` (conception : ${conception[cle] ?? 'aucune'})` : ''}`]);
  const nomDe = (id: string): string => conception?.armes.find((x) => x.id === id)?.nom ?? id;
  const arme = (x: Omit<ArmeSaisie, 'cle'>): string => [x.nom, x.degats, ...(x.perforant ? [`perforant ${x.perforant}`] : []), ...(x.traits ?? []).map((t) => t.replace(/_/g, ' '))].join(', ');
  return [
    ...chiffre('ca', 'CA'), ...chiffre('armure', 'Armure'), ...chiffre('vitesse', 'Vitesse'), ...chiffre('pv', 'PV au plus'),
    ...Object.entries(a.armes ?? {}).map(([id, x]) => (x === null ? `Arme retirée : ${nomDe(id)}` : `Arme changée : ${nomDe(id)} (${arme(x)})`)),
    ...(a.armes_en_plus ?? []).map((x) => `Arme en plus : ${arme(x)}`),
  ];
}

const direFormule = (f: unknown): string => (typeof f === 'string' ? f : f && typeof f === 'object' ? `${(f as { des: string }).des} ${libelleValeur('par', (f as { par: string }).par)}` : '');
type EffetDit = { t: string; formule?: unknown; nom?: string; dit?: string; profil?: string; nombre?: unknown; ressource?: string; delta?: number };
const direEffet = (e: EffetDit): string => {
  switch (e.t) {
    case 'degats': return `${direFormule(e.formule)} de dégâts`;
    case 'soin': return `soigne ${direFormule(e.formule)}`;
    case 'etat': return `état « ${e.nom ?? ''} »`;
    case 'invocation': return `appelle ${String(e.nombre ?? '')} ${e.profil ?? ''}`.trim();
    case 'ressource': return `${e.ressource ?? ''} ${signe(e.delta ?? 0)}`.trim();
    default: return e.dit ?? '';
  }
};
/** A sentence taken into another: its first letter only is lowered (« ses PV tombent sous »). */
const enSuite = (t: string): string => t.charAt(0).toLowerCase() + t.slice(1);
/** One line of a list of a profile in a few words, as it is written: what follows its name. `arme` reads a weapon. */
export function direLigne(liste: ListeProfil, brute: object, arme: (cle: string) => ArmeLue | null | undefined = () => undefined): string {
  const v = brute as Record<string, unknown> & { effets?: EffetDit[] };
  const mots: string[] = [];
  if (liste === 'traits') return String(v.texte ?? '');
  if (liste === 'ressources') {
    if (v.genre !== undefined) mots.push(libelleValeur('genre', String(v.genre)).toLowerCase());
    if (v.max !== undefined) mots.push(`${v.max} au plus`);
    if (v.absorbe === true) mots.push('prend les dégâts avant les PV');
    if (v.recharge !== undefined) mots.push(`recharge : ${libelleValeur('recharge', String(v.recharge)).toLowerCase()}`);
    return mots.join(' · ');
  }
  if (liste === 'declencheurs') {
    const q = v.quand as { t: string; fraction?: number; n?: number } | undefined;
    if (q) mots.push(enSuite(libelleValeur('t', q.t)) + (q.fraction === undefined ? '' : ` ${Math.round(q.fraction * 100)} %`) + (q.n === undefined ? '' : ` (${q.n})`));
    if (v.tactique) mots.push(String(v.tactique));
    return [...mots, ...(v.effets ?? []).map(direEffet)].join(' · ');
  }
  if (v.t === 'arme') {
    const a = typeof v.arme === 'string' ? arme(v.arme) : undefined;
    mots.push(a ? `${a.nom}${a.degats ? `, ${a.degats}` : ''}` : String(v.arme ?? ''));
  } else if (v.t === 'serie') mots.push(((v.serie as string[]) ?? []).join(', puis '));
  if (v.degats !== undefined) mots.push(direFormule(v.degats));
  if (typeof v.toucher === 'number') mots.push(`toucher ${signe(v.toucher)}`);
  if (typeof v.fois === 'number' && v.fois > 1) mots.push(`${v.fois} fois par round`);
  if (typeof v.portee_m === 'number') mots.push(`${v.portee_m} m`);
  const z = v.zone as { forme: string; taille_m?: number } | undefined;
  if (z) mots.push(`${libelleValeur('forme', z.forme).toLowerCase()} de ${z.taille_m ?? '…'} m`);
  for (const e of v.effets ?? []) mots.push(direEffet(e));
  const l = v.limite as { usages?: number; par: string } | undefined;
  if (l) mots.push(`${l.usages ?? '…'} par ${libelleValeur('par', l.par)}`);
  if (v.actif === false) mots.push('indisponible au début');
  return mots.filter(Boolean).join(' · ');
}

/** What a combat sheet lacks to be played in full, said to whoever can repair it. */
export function direManque(m: ManqueCombat): string {
  switch (m.quoi) {
    case 'conception_introuvable': return `Aucune conception sur la fiche « ${m.cle} » : choisissez-en une autre, ou saisissez la coque.`;
    case 'conception_inutilisable': return 'Les chiffres de cette conception ne font pas un vaisseau jouable : corrigez-la dans le concepteur de vaisseaux.';
    case 'arme_retiree': return `L’arme « ${m.cle} » n’est plus au catalogue des vaisseaux : elle ne tirera pas.`;
    case 'arme_sans_degats': return `L’arme « ${m.cle} » n’a pas de dégâts.`;
    case 'rang_moteur_inconnu': return 'Le rang du moteur est inconnu : un élément de la conception a quitté le catalogue.';
    case 'ajustement_sans_arme': return `Un changement gardé d’une séance vise l’arme « ${m.cle} », que la conception n’a plus : il est ignoré.`;
    case 'bonus_sans_arme': return `L’équipage a un bonus pour « ${m.cle} », que ce vaisseau ne porte pas : il est ignoré.`;
  }
}
/** What the catalogues no longer hold of a resolved profile (`equipement:<key>`, `profil:<key>`). */
export function direManqueProfil(m: string): string {
  const [quoi, ...cle] = m.split(':');
  return quoi === 'profil' ? `Le profil « ${cle.join(':')} » n’existe plus.` : `« ${cle.join(':')} » n’est pas au catalogue d’équipement.`;
}

/** What uses an element, said before it goes: a sentence, one line each, and what follows from it. */
export function direUsages({ seances, profils }: UsagesElement, geste: GesteEffacer): { phrase: string; lignes: { cle: string; texte: string; ou: string[] }[]; suite: string | null } {
  if (seances.length + profils.length === 0) return { phrase: 'Aucune séance à jouer ne s’en sert.', lignes: [], suite: null };
  const quoi = [...(seances.length > 0 ? [pluriel(seances.length, 'séance')] : []), ...(profils.length > 0 ? [profils.length > 1 ? `${profils.length} autres profils` : '1 autre profil'] : [])];
  return {
    phrase: `${quoi.join(' et ')} ${seances.length + profils.length > 1 ? 's’en servent' : 's’en sert'} :`,
    lignes: [
      ...seances.map((s) => ({ cle: `s ${s.cle}`, texte: `Séance « ${s.titre} », ${s.statut === 'ouverte' ? 'en cours' : 'préparée'}`, ou: s.ou })),
      ...profils.map((p) => ({ cle: `p ${p.cle}`, texte: `Profil « ${p.nom} », ${p.lien === 'herite' ? 'qui en hérite' : 'qui l’appelle en renfort'}`, ou: [] })),
    ],
    suite: geste === 'original' ? 'Ils prendront les chiffres de l’original, sauf ce qui est déjà en jeu.' : 'Ce qui est déjà en jeu continue ; le reste sera à corriger avant de jouer.',
  };
}

export const ORIGINES: Readonly<Record<Origine, string>> = { systeme: 'Système', univers: 'Univers', remplace: 'Remplacé pour l’univers', retire: 'Retiré de l’univers' };

/** The bonus to hit of an NPC crew with a weapon when the sheet says none. */
export const bonusHabituel = (equipage: Extract<Equipage, { genre: 'pnj' }>, cle: string): number => {
  const { bonus: _b, ...reste } = equipage;
  return bonusArme(reste, cle)!;
};
export { pluriel };

/** Whether two drafts say the same thing, whatever the order of their fields. */
export function meme(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (a === null || b === null || typeof a !== 'object' || typeof b !== 'object' || Array.isArray(a) !== Array.isArray(b)) return false;
  const dits = (o: object) => Object.keys(o).filter((k) => (o as Record<string, unknown>)[k] !== undefined);
  const cles = dits(a);
  return cles.length === dits(b).length && cles.every((k) => Object.hasOwn(b, k) && meme((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k]));
}
export const brouillonDe = <T,>(e: Element<T> & { donnees: T }): Brouillon<T> => ({ cle: e.cle, nom: e.nom, resume: e.resume, donnees: e.donnees });

/** What is wrong in the identity of an element. `prises`: the keys of the catalogue; only a new element is held to a free one. */
export function fautesIdentite(b: Brouillon<unknown>, nouveau: boolean, prises: ReadonlySet<string>): Map<string, string> {
  const fautes = new Map<string, string>();
  if (b.nom.trim() === '') fautes.set('nom', 'à remplir');
  if (nouveau && !CLE_BONNE.test(b.cle)) fautes.set('cle', 'minuscules, chiffres, tirets, 64 au plus');
  else if (nouveau && prises.has(b.cle)) fautes.set('cle', 'déjà prise par un autre élément du catalogue');
  return fautes;
}
