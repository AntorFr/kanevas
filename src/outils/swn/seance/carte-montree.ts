// The map as the players see it while the GM shows it: from the package and the GM's framing, the ONE place that makes what leaves
// for their screen. Everything here is READ AT THE LEVEL `joueur` (`lecteurCarte`), never the GM's answer with something taken out:
// a hidden system, a private route, a secret zone, a reserved element, the seed, a flag, a text of the GM is not in the message at
// all. What the GM frames, opens or touches and the players may not read is left out too, its place included.
import { z } from 'zod';

import type { VueBlocs } from '../carte/blocs.js';
import type { CoeurCarte } from '../carte/coeur.js';
import type { NiveauLecture } from '../carte/filtre.js';
import { lecteurCarte, type LecteurCarte, type RepertoireCarte } from '../carte/lecteur.js';
import { lirePaquetCarte, type PaquetCarte, type PaquetGalaxie } from '../carte/paquet.js';
import { TAILLE_BLOC, blocDe, type EtoileGeneree } from '../carte/tirage.js';

/** The key of what draws it: the module of the view of genre `outil`. */
export const MODULE_CARTE = 'swn/carte';

const NIVEAU: NiveauLecture = 'joueur';
/** The players' screen is sixteen by nine: around what the GM frames, it shows what this shape adds. */
export const FORME_ECRAN = 16 / 9;
/** How many points a region drawn by a finger may have. */
export const POINTS_MAX = 200;
/** The side of a tile of stars, in blocks: the largest rectangle one reading gives. */
export const COTE_TUILE = 12;
const TUILES_MAX = 120;

const mesure = z.number().min(-1e6).max(1e6);
const hexagone = z.strictObject({ q: z.int().min(-1e6).max(1e6), r: z.int().min(-1e6).max(1e6) });
/** A rectangle of the plan: of the galaxy (one unit is the radius of a hexagon) or of the open system (its own plan). */
const schemaRect = z.strictObject({ x: mesure, y: mesure, largeur: z.number().positive().max(1e6), hauteur: z.number().positive().max(1e6) });
export type RectPlan = z.infer<typeof schemaRect>;

/** What the finger of the GM says: a place, whose mark fades by itself, and a region, which stays. In the plan of what is shown; no name, no key. */
const schemaPointage = z.strictObject({
  /** `n` tells a mark from the one before, laid at the same place. */
  repere: z.strictObject({ n: z.int().min(0), x: mesure, y: mesure }).nullable(),
  region: z.array(z.tuple([mesure, mesure])).min(3).max(POINTS_MAX).nullable(),
});
export type Pointage = z.infer<typeof schemaPointage>;

/** What the GM's screen says of its map: his framing, the system open, the place touched, by HIS keys. It stays on his side. */
export const schemaPose = z.strictObject({
  galaxie: z.int(),
  /** The hexagon of the system open; `null`: the galaxy. */
  systeme: hexagone.nullable(),
  /** `null`: nothing is framed yet; the whole of it is shown. */
  vue: schemaRect.nullable(),
  /** The place touched, by the key of the GM's map: `systeme:<cle>`, `zone:<cle>`, `route:<id>`, `etoile:<q>,<r>`, `astre:<q>,<r>/<cle>`… */
  choisi: z.string().min(1).max(300).nullable(),
  /** `zones`: those ticked or unticked by hand, by the GM's key. */
  calques: z.strictObject({ noms: z.boolean(), routes: z.boolean(), etoiles: z.boolean(), zones: z.record(z.string(), z.boolean()) }),
  pointage: schemaPointage.nullable(),
});
export type PoseCarte = z.infer<typeof schemaPose>;

// ----- What leaves. Every object is STRICT: a field the players do not know is refused, not passed on.

const bout = z.strictObject({ cle: z.string(), q: z.int(), r: z.int() });
const schemaRepertoire = z.strictObject({
  systemes: z.array(z.strictObject({
    id: z.int(), cle: z.string(), nom: z.string(), q: z.int(), r: z.int(), taille: z.number(), couleur: z.string().nullable(), classe: z.string().optional(), disparue: z.literal(true).optional(),
  })),
  routes: z.array(z.strictObject({ id: z.int(), depuis: bout, vers: bout, longueur: z.number(), type_lien: z.string().optional() })),
  zones: z.array(z.strictObject({
    id: z.int(), nom: z.string(), contour: z.array(z.tuple([z.number(), z.number()])), plages: z.array(z.tuple([z.int(), z.int(), z.int()])).optional(), hexagones: z.int().optional(),
    couleur: z.string(), affichage_defaut: z.boolean(),
  })),
});
const aspect = z.record(z.string(), z.unknown());
const schemaInterieur = z.strictObject({
  q: z.int(), r: z.int(), nom: z.string().nullable(), etat: z.enum(['tire', 'defini']), transition: z.number(), voile: z.string().nullable(), version_generateur: z.int(),
  astres: z.array(z.strictObject({
    cle: z.string(), genre: z.enum(['etoile', 'planete', 'lune', 'comete']), parent_cle: z.string().nullable(), etoile_rang: z.int(), type: z.string(), nom: z.string().nullable(),
    orbite: z.number().nullable(), heure: z.number(), taille: z.number(), aspect, fiche: z.null(),
  })),
  formations: z.array(z.strictObject({ cle: z.string(), forme: z.enum(['anneau', 'nuage']), nom: z.string().nullable(), parametres: aspect, etoile_rang: z.int(), fiche: z.null() })),
  elements: z.array(z.strictObject({
    cle: z.string(), genre: z.string(), nom: z.string(), sur: z.string().nullable(), orbite: z.number().nullable(), heure: z.number(),
    autour: z.strictObject({ rang: z.number(), heure: z.number() }).nullable(), aspect, fiche: z.null(),
  })),
});
/** What the players' screen draws the map from. */
export const schemaCarteMontree = z.strictObject({
  galaxie: z.strictObject({ id: z.int(), titre: z.string() }),
  /** What must be seen, whole; the screen adds around it what its shape needs. `null`: a system, at its own framing. */
  vue: schemaRect.nullable(),
  calques: z.strictObject({ noms: z.boolean(), routes: z.boolean(), etoiles: z.boolean(), zones: z.record(z.string(), z.boolean()) }),
  /** The place touched, by a key of THIS message: a zone by its id. `null` when nothing is, or when the players do not read it. */
  choisi: z.string().nullable(),
  pointage: schemaPointage.nullable(),
  repertoire: schemaRepertoire,
  /** The drawn stars around what is shown, tile by tile (`lireTuile`); none in a system. */
  tuiles: z.array(z.strictObject({ tx: z.int(), ty: z.int(), etoiles: z.string() })),
  systeme: z.strictObject({
    interieur: schemaInterieur,
    sorties: z.array(z.strictObject({ q: z.int(), r: z.int(), heure: z.number(), nom: z.string().nullable(), distance: z.number(), type_lien: z.string().nullable() })),
  }).nullable(),
});
export type CarteMontree = z.infer<typeof schemaCarteMontree>;

// ----- The stars of a tile, in a few characters each: the message goes several times a second.

const RACINE_3 = Math.sqrt(3);
const FIN = 36 * 36 - 1;

function ecrireTuile(lecteur: LecteurCarte, tx: number, ty: number): string {
  const de = { bx: tx * COTE_TUILE, by: ty * COTE_TUILE };
  const v = lecteur.blocs(de, { bx: de.bx + COTE_TUILE - 1, by: de.by + COTE_TUILE - 1 });
  return (v?.blocs ?? []).map((b) => b.generes.map(([q, r, taille, lettre]) =>
    ((q - b.bx * TAILLE_BLOC) * TAILLE_BLOC + r - b.by * TAILLE_BLOC).toString(36) + Math.round(Math.min(1, Math.max(0, taille)) * FIN).toString(36).padStart(2, '0') + lettre).join(',')).join(';');
}
/** The blocks of a tile, as the map reads them. */
export function lireTuile({ tx, ty, etoiles }: CarteMontree['tuiles'][number]): VueBlocs['blocs'] {
  return etoiles.split(';').map((texte, i) => {
    const bx = tx * COTE_TUILE + (i % COTE_TUILE), by = ty * COTE_TUILE + Math.floor(i / COTE_TUILE);
    return {
      bx, by,
      generes: texte === '' ? [] : texte.split(',').map((e): EtoileGeneree => {
        const rang = parseInt(e[0]!, 36);
        return [bx * TAILLE_BLOC + Math.floor(rang / TAILLE_BLOC), by * TAILLE_BLOC + (rang % TAILLE_BLOC), parseInt(e.slice(1, 3), 36) / FIN, e.slice(3)];
      }),
    };
  });
}

// ----- The framing

/** The rectangle a screen of this shape shows when it must show `r` whole. */
export function elargir(r: RectPlan, forme: number): RectPlan {
  const largeur = Math.max(r.largeur, r.hauteur * forme), hauteur = Math.max(r.hauteur, r.largeur / forme);
  return { x: r.x + (r.largeur - largeur) / 2, y: r.y + (r.hauteur - hauteur) / 2, largeur, hauteur };
}

/** The whole of what the players read of a galaxy; around the origin when they read nothing by name. */
function rectEntier({ systemes, zones }: RepertoireCarte): RectPlan {
  const hexs: (readonly [number, number])[] = systemes.map((s) => [s.q, s.r]);
  for (const x of zones) for (const [r, q0, q1] of x.plages ?? []) hexs.push([q0, r], [q1, r]);
  for (const x of zones) if (!x.plages) for (const [q, r] of x.contour) hexs.push([q, r]);
  if (hexs.length === 0) hexs.push([0, 0]);
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const [q, r] of hexs) { const x = RACINE_3 * (q + r / 2), y = 1.5 * r; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const marge = 4;
  return { x: x0 - marge, y: y0 - marge, largeur: x1 - x0 + 2 * marge, hauteur: y1 - y0 + 2 * marge };
}

/** The tiles the screen may need: what it shows, and a margin for the move between two messages. The nearest first when there are too many. */
function tuilesDe(vue: RectPlan): { tx: number; ty: number }[] {
  const e = elargir(vue, FORME_ECRAN), m = 2 + 0.1 * e.largeur;
  const coins = [[e.x - m, e.y - m], [e.x + e.largeur + m, e.y - m], [e.x - m, e.y + e.hauteur + m], [e.x + e.largeur + m, e.y + e.hauteur + m]]
    .map(([x, y]) => blocDe((RACINE_3 / 3) * x! - y! / 3, (2 / 3) * y!));
  const t = (b: number) => Math.floor(b / COTE_TUILE);
  const [tx0, tx1] = [t(Math.min(...coins.map((c) => c.bx))), t(Math.max(...coins.map((c) => c.bx)))];
  const [ty0, ty1] = [t(Math.min(...coins.map((c) => c.by))), t(Math.max(...coins.map((c) => c.by)))];
  const centre = blocDe((RACINE_3 / 3) * (e.x + e.largeur / 2) - (e.y + e.hauteur / 2) / 3, (2 / 3) * (e.y + e.hauteur / 2));
  const [cx, cy] = [Math.min(tx1, Math.max(tx0, t(centre.bx))), Math.min(ty1, Math.max(ty0, t(centre.by)))];
  const out: { tx: number; ty: number }[] = [];
  // Ring by ring, so that a rectangle of any size costs no more than the tiles kept.
  for (let k = 0; out.length < TUILES_MAX && k <= Math.max(cx - tx0, tx1 - cx, cy - ty0, ty1 - cy); k++) {
    for (let ty = cy - k; ty <= cy + k; ty++) for (let tx = cx - k; tx <= cx + k; tx++) {
      if (Math.max(Math.abs(tx - cx), Math.abs(ty - cy)) !== k || tx < tx0 || tx > tx1 || ty < ty0 || ty > ty1) continue;
      out.push({ tx, ty });
    }
  }
  return out.slice(0, TUILES_MAX);
}

// ----- The message

/** A galaxy as the players read it, its answers kept: they do not change while the package is the same. */
interface Montreur { lecteur: LecteurCarte; repertoire: RepertoireCarte; tuiles: Map<string, string>; interieurs: Map<string, CarteMontree['systeme']> }
const montreurs = new WeakMap<CoeurCarte, WeakMap<PaquetGalaxie, Montreur | null>>();

function montreurDe(coeur: CoeurCarte, p: PaquetGalaxie): Montreur | null {
  let siens = montreurs.get(coeur);
  if (!siens) montreurs.set(coeur, (siens = new WeakMap()));
  let m = siens.get(p);
  if (m === undefined) {
    const lecteur = lecteurCarte(coeur, p, NIVEAU);
    siens.set(p, (m = lecteur && { lecteur, repertoire: lecteur.repertoire(), tuiles: new Map(), interieurs: new Map() }));
  }
  return m;
}

/** What is in a system for the players: what the drawing needs, without a text, a sheet or a token. */
function systemeMontre(m: Montreur, q: number, r: number): CarteMontree['systeme'] {
  const cle = `${q},${r}`;
  if (!m.interieurs.has(cle)) {
    const i = m.lecteur.interieur(q, r);
    m.interieurs.set(cle, i && {
      interieur: {
        q: i.q, r: i.r, nom: i.nom, etat: i.etat, transition: i.transition, voile: i.voile, version_generateur: i.version_generateur,
        astres: i.astres.map((a) => ({
          cle: a.cle, genre: a.genre, parent_cle: a.parent_cle, etoile_rang: a.etoile_rang, type: a.type, nom: a.nom, orbite: a.orbite, heure: a.heure, taille: a.taille, aspect: a.aspect, fiche: null,
        })),
        formations: i.formations.map((f) => ({ cle: f.cle, forme: f.forme, nom: f.nom, parametres: f.parametres, etoile_rang: f.etoile_rang, fiche: null })),
        elements: i.elements.map((e) => ({
          cle: e.cle, genre: e.genre, nom: e.nom, sur: e.sur, orbite: e.orbite, heure: e.heure, autour: e.autour, aspect: { ...e.aspect }, fiche: null,
        })),
      },
      sorties: m.lecteur.sorties(q, r) ?? [],
    });
  }
  return m.interieurs.get(cle)!;
}

/** The place the GM touched, by a key the players' map knows; `null` when they do not read it. */
function choisiPublic(m: Montreur, p: PaquetGalaxie, systeme: CarteMontree['systeme'], choisi: string | null): string | null {
  if (choisi === null) return null;
  const deux = choisi.indexOf(':'), sorte = choisi.slice(0, deux), cle = choisi.slice(deux + 1);
  if (sorte === 'systeme') return !systeme && m.repertoire.systemes.some((s) => s.cle === cle) ? choisi : null;
  if (sorte === 'route') return !systeme && m.repertoire.routes.some((r) => String(r.id) === cle) ? choisi : null;
  if (sorte === 'zone') {
    // Turned to the players, the GM's own map names a zone by its id already.
    const id = (p.zones.find((x) => x.cle === cle) ?? p.zones.find((x) => String(x.id) === cle))?.id;
    return !systeme && m.repertoire.zones.some((x) => x.id === id) ? `zone:${id}` : null;
  }
  const lu = /^(-?\d+),(-?\d+)(?:\/(.*))?$/su.exec(cle);
  if (!lu) return null;
  const [q, r] = [Number(lu[1]), Number(lu[2])];
  if (sorte === 'etoile') return !systeme && m.lecteur.interieur(q, r)?.etat === 'tire' ? choisi : null;
  const i = systeme?.interieur;
  if (!i || i.q !== q || i.r !== r) return null;
  const liste = sorte === 'astre' ? i.astres : sorte === 'formation' ? i.formations : sorte === 'element' ? i.elements : [];
  return liste.some((x) => x.cle === lu[3]) ? choisi : null;
}

/** Whether what the GM has on his map is open to the players: the galaxy, and the system when one is open. */
export function poseMontrable(coeur: CoeurCarte, carte: PaquetCarte, pose: Pick<PoseCarte, 'galaxie' | 'systeme'>): boolean {
  const p = carte.galaxies.find((g) => g.galaxie.id === pose.galaxie);
  const m = p && montreurDe(coeur, p);
  return !!m && (pose.systeme === null || systemeMontre(m, pose.systeme.q, pose.systeme.r) !== null);
}

/**
 * What the players see of the map, and its public name; `null` when the galaxy is not open to them. A system they do not read is not
 * said to be one: they get the whole galaxy, without a framing nor a mark that would tell where it is.
 */
export function montrerCarte(coeur: CoeurCarte, carte: PaquetCarte, pose: PoseCarte): { nom: string; donnees: CarteMontree } | null {
  const p = carte.galaxies.find((g) => g.galaxie.id === pose.galaxie);
  const m = p && montreurDe(coeur, p);
  if (!p || !m) return null;
  const systeme = pose.systeme && systemeMontre(m, pose.systeme.q, pose.systeme.r);
  const lisible = pose.systeme === null || systeme !== null;
  const vue = systeme ? pose.vue : (lisible ? pose.vue : null) ?? rectEntier(m.repertoire);
  const tuiles = systeme || !pose.calques.etoiles ? [] : tuilesDe(vue!).map(({ tx, ty }) => {
    const cle = `${tx},${ty}`;
    if (!m.tuiles.has(cle)) m.tuiles.set(cle, ecrireTuile(m.lecteur, tx, ty));
    return { tx, ty, etoiles: m.tuiles.get(cle)! };
  });
  const parCle = new Map(p.zones.map((x) => [x.cle, x.id]));
  const lues = new Set(m.repertoire.zones.map((x) => x.id));
  const zones = Object.fromEntries(Object.entries(pose.calques.zones).flatMap(([cle, v]) => { const id = parCle.get(cle); return id !== undefined && lues.has(id) ? [[String(id), v]] : []; }));
  const nomSysteme = systeme && (systeme.interieur.nom ?? 'une étoile sans nom');
  return {
    nom: nomSysteme ? `Carte de ${nomSysteme}` : carte.galaxies.length > 1 ? `Carte « ${p.galaxie.titre} »` : 'Carte de la galaxie',
    donnees: {
      galaxie: { id: p.galaxie.id, titre: p.galaxie.titre }, vue, calques: { ...pose.calques, zones },
      choisi: lisible ? choisiPublic(m, p, systeme, pose.choisi) : null, pointage: lisible ? pose.pointage : null,
      repertoire: m.repertoire as CarteMontree['repertoire'], tuiles, systeme,
    },
  };
}

/**
 * The view the tool brings to the session (`VueOutil`), once for the server and once for the page: only who loads the core differs.
 * `part` is its share: the package of the map under `carte`.
 */
export const vueCarte = (coeur: () => CoeurCarte | null) => ({
  module: MODULE_CARTE,
  reglages: schemaPose,
  donnees: schemaCarteMontree,
  rendre: (part: unknown, reglages: unknown): { nom: string; donnees: CarteMontree } | null => {
    const c = coeur(), carte = lirePaquetCarte((part as { carte?: unknown } | null)?.carte);
    if (!c) throw new Error('The core that draws the sky is not loaded.');
    return carte ? montrerCarte(c, carte, reglages as PoseCarte) : null;
  },
});
