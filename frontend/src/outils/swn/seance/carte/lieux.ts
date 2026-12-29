// What the map of the session says of its places: every place it can name, the search among them, and the card of one. Pure: it
// reads two readers of the map (`src/outils/swn/carte/lecteur.ts`), the one shown and the players', and holds no state.
import type { LecteurCarte } from '../../../../../../src/outils/swn/carte/lecteur';
import { plier } from '../../../../../../src/outils/swn/carte/systeme';
import { cases } from '../../galaxie/geo';
import { joursSpike, typeDeRouteEnMots, voisinsDefinis, zonesDeHexagone } from '../../galaxie/panneau-logique';
import { libelleGenreElement, nomAstre, nomElement, nomFormation, typeAstre, typeFormation } from '../../galaxie/systeme-libelles';
import type { InterieurSysteme, ZoneCarte } from '../../galaxie/types';

export type SorteLieu = 'systeme' | 'etoile' | 'zone' | 'route' | 'astre' | 'formation' | 'element';
/**
 * The key of a place on this screen. Of the galaxy: `systeme:<cle>`, `etoile:<q>,<r>` (a drawn star), `zone:<cle>`, `route:<id>`;
 * inside a system, the hexagon comes first: `astre:<q>,<r>/<cle>`, `formation:…`, `element:…`.
 */
export type CleLieu = string;
export interface Hexagone { q: number; r: number }

export const cleGalaxie = (sorte: 'systeme' | 'zone' | 'route', cle: string | number): CleLieu => `${sorte}:${cle}`;
export const cleEtoile = ({ q, r }: Hexagone): CleLieu => `etoile:${q},${r}`;
export const cleInterieure = (sorte: 'astre' | 'formation' | 'element', { q, r }: Hexagone, cle: string): CleLieu => `${sorte}:${q},${r}/${cle}`;
/** The two halves of a key; `dans` is the hexagon of the system for what lies inside one, and for a drawn star. */
export function lireCle(cle: CleLieu): { sorte: SorteLieu; cle: string; dans: Hexagone | null } {
  const deux = cle.indexOf(':');
  const sorte = cle.slice(0, deux) as SorteLieu, reste = cle.slice(deux + 1);
  const m = /^(-?\d+),(-?\d+)(?:\/(.*))?$/su.exec(reste);
  if (!m || sorte === 'systeme' || sorte === 'zone' || sorte === 'route') return { sorte, cle: reste, dans: null };
  return { sorte, cle: m[3] ?? '', dans: { q: Number(m[1]), r: Number(m[2]) } };
}

export interface Lieu {
  cle: CleLieu;
  sorte: SorteLieu;
  nom: string;
  /** « Système », « Station », « Lune · Glace ». */
  genre: string;
  /** Where it is: « système Kestrel », the zones of a system. Empty when there is nothing to say. */
  ou: string;
  /** The hexagon of a system, or of the system that holds it; `null` for a zone and a route. */
  hex: Hexagone | null;
  /** The players do not read it. */
  mj: boolean;
}

/** One level of reading, with its directory and its interiors kept: they do not change while the package is the same. */
export interface MondeCarte {
  lecteur: LecteurCarte;
  /** The players' reading of the same galaxy; `null` when it is closed to them. What it does not say is the GM's. */
  joueurs: LecteurCarte | null;
  repertoire: ReturnType<LecteurCarte['repertoire']>;
  interieur: (h: Hexagone) => InterieurSysteme | null;
  lieux: () => readonly Lieu[];
}

/** The interior as the drawing of the tool takes it, without the right to write nor its tokens: the map of a session is read only. */
function sansEcriture(i: ReturnType<LecteurCarte['interieur']>): InterieurSysteme | null {
  if (!i) return null;
  const { peutEcrire: _p, versionSysteme: _v, ...reste } = i;
  return reste as unknown as InterieurSysteme;
}

export function mondeCarte(lecteur: LecteurCarte, joueurs: LecteurCarte | null): MondeCarte {
  const lus = new Map<string, InterieurSysteme | null>();
  let tous: readonly Lieu[] | null = null;
  const monde: MondeCarte = {
    lecteur, joueurs, repertoire: lecteur.repertoire(),
    interieur: (h) => {
      const k = `${h.q},${h.r}`;
      if (!lus.has(k)) lus.set(k, sansEcriture(lecteur.interieur(h.q, h.r)));
      return lus.get(k)!;
    },
    lieux: () => (tous ??= inventorier(monde)),
  };
  return monde;
}

const HORS_ZONE = 'hors des zones';
const systemeEn = (m: MondeCarte, h: Hexagone) => m.repertoire.systemes.find((s) => s.q === h.q && s.r === h.r);
/** The key of what stands at a hexagon: a defined system, else its drawn star. */
export const lieuDeLHexagone = (m: MondeCarte, h: Hexagone): CleLieu => { const s = systemeEn(m, h); return s ? cleGalaxie('systeme', s.cle) : cleEtoile(h); };

/** The star a system turns round: touching it is touching the system. */
const estCentre = (a: InterieurSysteme['astres'][number]): boolean => a.genre === 'etoile' && a.etoile_rang === 0;

/** What `cle` names at this level, `null` when it names nothing: unknown and hidden are the same answer. */
export function lireLieu(m: MondeCarte, cle: CleLieu): Lieu | null {
  const { sorte, cle: c, dans } = lireCle(cle);
  if (sorte === 'systeme') {
    const s = m.repertoire.systemes.find((x) => x.cle === c);
    if (!s) return null;
    const zones = zonesDeHexagone(s.q, s.r, m.repertoire.zones as ZoneCarte[]).filter((n) => n !== '');
    return { cle, sorte, nom: s.nom, genre: 'Système', ou: zones.join(' · ') || HORS_ZONE, hex: { q: s.q, r: s.r }, mj: s.secret === true };
  }
  if (sorte === 'zone') {
    const z = m.repertoire.zones.find((x) => (x.cle ?? String(x.id)) === c);
    return z ? { cle, sorte, nom: z.nom || 'Zone sans nom', genre: z.affichage_defaut ? 'Zone' : 'Territoire', ou: '', hex: null, mj: z.secret === true } : null;
  }
  if (sorte === 'route') {
    const r = m.repertoire.routes.find((x) => String(x.id) === c);
    if (!r) return null;
    const nom = (k: string) => m.repertoire.systemes.find((s) => s.cle === k)?.nom ?? '';
    return { cle, sorte, nom: `${nom(r.depuis.cle)} – ${nom(r.vers.cle)}`, genre: 'Route', ou: `${typeDeRouteEnMots(r.type_lien).mot.toLowerCase()} · ${cases(r.longueur)}`, hex: null, mj: r.publique === false };
  }
  if (!dans) return null;
  const i = m.interieur(dans);
  if (!i) return null;
  const s = systemeEn(m, dans);
  if (sorte === 'etoile') return s ? null : { cle, sorte, nom: 'Étoile sans nom', genre: 'Système non défini', ou: zonesDeHexagone(dans.q, dans.r, m.repertoire.zones as ZoneCarte[]).join(' · ') || HORS_ZONE, hex: dans, mj: false };
  const mj = s?.secret === true;
  const chez = s ? `système ${s.nom}` : 'étoile sans nom';
  const pres = (parent: string | null) => { const p = parent === null ? undefined : i.astres.find((a) => a.cle === parent); return p ? `${nomAstre(p)} · ${chez}` : chez; };
  if (sorte === 'astre') {
    const a = i.astres.find((x) => x.cle === c);
    return a ? { cle, sorte, nom: nomAstre(a), genre: a.genre === 'planete' ? `Planète · ${typeAstre(a)}` : typeAstre(a), ou: pres(a.genre === 'lune' ? a.parent_cle : null), hex: dans, mj } : null;
  }
  if (sorte === 'formation') {
    const f = i.formations.find((x) => x.cle === c);
    return f ? { cle, sorte, nom: nomFormation(f), genre: typeFormation(f), ou: chez, hex: dans, mj } : null;
  }
  const e = i.elements?.find((x) => x.cle === c);
  return e ? { cle, sorte, nom: nomElement(e), genre: libelleGenreElement(e.genre), ou: pres(e.sur), hex: dans, mj: mj || e.reserve === true } : null;
}

const lus = (m: MondeCarte, cles: readonly CleLieu[]): Lieu[] => cles.flatMap((c) => { const l = lireLieu(m, c); return l ? [l] : []; });

/** Every place with a name of its own: the zones, the systems, and what the defined ones hold. Their central star is themselves. */
function inventorier(m: MondeCarte): Lieu[] {
  const cles: CleLieu[] = m.repertoire.zones.filter((z) => z.nom !== '').map((z) => cleGalaxie('zone', z.cle ?? String(z.id)));
  for (const s of m.repertoire.systemes) {
    cles.push(cleGalaxie('systeme', s.cle));
    const i = m.interieur(s);
    if (!i) continue;
    for (const a of i.astres) if (a.nom && !estCentre(a)) cles.push(cleInterieure('astre', s, a.cle));
    for (const f of i.formations) if (f.nom) cles.push(cleInterieure('formation', s, f.cle));
    for (const e of i.elements ?? []) if (e.nom) cles.push(cleInterieure('element', s, e.cle));
  }
  return lus(m, cles);
}

// ----- The search

/** What a search compares: no accent, no capital, one apostrophe. */
const compare = (s: string): string => plier(s).replace(/[’`]/gu, "'").trim();
const parNom = (a: Lieu, b: Lieu): number => a.nom.localeCompare(b.nom, 'fr') || (a.cle < b.cle ? -1 : 1);
/** The letters to change to go from one word to the other. */
function ecart(a: string, b: string): number {
  let ligne = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const suite = [i];
    for (let j = 1; j <= b.length; j++) suite.push(Math.min(ligne[j]! + 1, suite[j - 1]! + 1, ligne[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1)));
    ligne = suite;
  }
  return ligne[b.length]!;
}

export const LIEUX_MAX = 40;
/** `trouves`: how many bear the text, of which `lieux` shows the first ones. `proches`: nothing does, these are the nearest names. */
export interface Recherche { lieux: Lieu[]; trouves: number; proches: boolean }

/** At each letter. Nothing typed: the systems. A name that starts with the text first, then the systems, then the alphabet. */
export function chercherLieux(lieux: readonly Lieu[], texte: string): Recherche {
  const t = compare(texte);
  if (t === '') {
    const systemes = lieux.filter((l) => l.sorte === 'systeme').sort(parNom);
    return { lieux: systemes, trouves: systemes.length, proches: false };
  }
  const debut = (l: Lieu) => (compare(l.nom).startsWith(t) ? 0 : 1);
  const trouves = lieux.filter((l) => compare(l.nom).includes(t))
    .sort((a, b) => debut(a) - debut(b) || Number(b.sorte === 'systeme') - Number(a.sorte === 'systeme') || parNom(a, b));
  if (trouves.length > 0) return { lieux: trouves.slice(0, LIEUX_MAX), trouves: trouves.length, proches: false };
  const mots = (l: Lieu) => { const n = compare(l.nom); return [n, ...n.split(/[ '-]+/u)].filter((x) => x !== ''); };
  const proches = lieux.map((l) => ({ l, e: Math.min(...mots(l).map((x) => ecart(t, x))) }))
    // A word whose every letter was changed is not near.
    .filter(({ e }) => e <= Math.max(2, t.length * 0.34) && e < t.length).sort((a, b) => a.e - b.e || parNom(a.l, b.l)).slice(0, 4).map(({ l }) => l);
  return { lieux: proches, trouves: 0, proches: true };
}

// ----- The card

export interface RouteDuLieu {
  vers: Lieu;
  longueur: number;
  /** « publique », « sans type ». */
  mot: string;
  /** Days at drives 1, 2 and 3; « × » past the reach. */
  jours: [string, string, string];
  mj: boolean;
}
export interface FicheLieu {
  lieu: Lieu;
  /** What the players read of it too. */
  textes: string[];
  /** What the GM alone reads. */
  textesMj: string[];
  /** On the spot and around: what it holds, or what turns round it. */
  autour: Lieu[];
  routes: RouteDuLieu[];
  /** The system to enter, for a system and a drawn star. */
  entrer: Hexagone | null;
}

/** The written texts of a place at one level. */
function textesDe(lecteur: LecteurCarte, interieur: (h: Hexagone) => InterieurSysteme | null, cle: CleLieu): string[] {
  const { sorte, cle: c, dans } = lireCle(cle);
  const garder = (l: readonly (string | null | undefined)[]) => [...new Set(l.flatMap((t) => { const x = t?.trim(); return x ? [x] : []; }))];
  if (sorte === 'systeme') {
    const s = lecteur.systeme(c);
    if (!s) return [];
    const centre = interieur(s)?.astres.find(estCentre);
    return garder([s.notes, centre?.fiche?.resume, centre?.description]);
  }
  if (!dans) return [];
  const i = interieur(dans);
  const x = sorte === 'astre' ? i?.astres.find((a) => a.cle === c) : sorte === 'formation' ? i?.formations.find((f) => f.cle === c) : i?.elements?.find((e) => e.cle === c);
  return garder([x?.fiche?.resume, x?.description]);
}

/** The card of a place; `null` when this level does not read it. */
export function ficheLieu(m: MondeCarte, cle: CleLieu): FicheLieu | null {
  const lieu = lireLieu(m, cle);
  if (!lieu) return null;
  const { sorte, cle: c, dans } = lireCle(cle);
  const lues = textesDe(m.lecteur, m.interieur, cle);
  const { joueurs } = m;
  const publics = new Set(joueurs ? textesDe(joueurs, (h) => joueurs.interieur(h.q, h.r) as unknown as InterieurSysteme | null, cle) : []);
  const fiche: FicheLieu = { lieu, textes: lues.filter((t) => publics.has(t)), textesMj: lues.filter((t) => !publics.has(t)), autour: [], routes: [], entrer: null };

  if (sorte === 'zone') {
    const z = m.repertoire.zones.find((x) => (x.cle ?? String(x.id)) === c)!;
    fiche.autour = lus(m, m.repertoire.systemes.filter((s) => zonesDeHexagone(s.q, s.r, [z as ZoneCarte]).length > 0).map((s) => cleGalaxie('systeme', s.cle))).sort(parNom);
    return fiche;
  }
  if (sorte === 'systeme' || sorte === 'route') {
    fiche.routes = m.repertoire.routes.filter((r) => (sorte === 'route' ? String(r.id) === c : r.depuis.cle === c || r.vers.cle === c)).flatMap((r) => {
      const vers = lireLieu(m, cleGalaxie('systeme', r.depuis.cle === c ? r.vers.cle : r.depuis.cle));
      return vers ? [{ vers, longueur: r.longueur, mot: typeDeRouteEnMots(r.type_lien).mot.toLowerCase(), jours: [1, 2, 3].map((n) => joursSpike(r.longueur, n)) as [string, string, string], mj: r.publique === false }] : [];
    });
    if (sorte === 'route') {
      const r = m.repertoire.routes.find((x) => String(x.id) === c)!;
      fiche.autour = lus(m, [cleGalaxie('systeme', r.depuis.cle), cleGalaxie('systeme', r.vers.cle)]);
      return fiche;
    }
  }
  const h = lieu.hex!;
  const i = m.interieur(h);
  if (sorte === 'etoile') {
    fiche.entrer = h;
    // Its bodies have no name: what helps is the systems nearby.
    fiche.autour = lus(m, voisinsDefinis(h, m.repertoire.systemes).map((v) => cleGalaxie('systeme', v.cle)));
    return fiche;
  }
  if (!i) return fiche;
  const parent = sorte === 'systeme' ? null : c;
  if (sorte === 'systeme') fiche.entrer = h;
  fiche.autour = lus(m, [
    ...i.astres.filter((a) => !estCentre(a) && (parent === null ? a.genre !== 'lune' : a.genre === 'lune' && a.parent_cle === parent)).map((a) => cleInterieure('astre', h, a.cle)),
    ...(parent === null ? i.formations.map((f) => cleInterieure('formation', h, f.cle)) : []),
    ...(dans && sorte !== 'astre' ? [] : (i.elements ?? []).filter((e) => e.sur === parent).map((e) => cleInterieure('element', h, e.cle))),
  ]);
  return fiche;
}

// ----- The touch

/** How far (px) a finger may be from a place and still touch it, and how near two places are when only the reader can say which. */
const [PRISE, CONFONDUS] = [30, 13];
/** `nomme`: it has a name; a drawn star steps aside for one. */
export interface Visee { cle: CleLieu; x: number; y: number; nomme: boolean; /** Of a moon, its planet: it steps aside for it, whose card lists it. */ planete?: CleLieu }

/** What a finger at `x, y` touches: nothing, one place, or several to choose from, the nearest first. */
export function viser(places: readonly Visee[], x: number, y: number): CleLieu[] {
  const pres = places.map((p) => ({ ...p, d: Math.hypot(p.x - x, p.y - y) })).filter((p) => p.d < PRISE).sort((a, b) => a.d - b.d).filter((p, i) => i === 0 || p.nomme);
  const premier = pres[0];
  if (!premier) return [];
  const confondus = pres.filter((p) => p.d - premier.d < CONFONDUS);
  return [...new Set(confondus.filter((p) => !confondus.some((q) => q.cle === p.planete)).map((p) => p.cle))].slice(0, 5);
}
