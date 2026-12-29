import { z } from 'zod';

import { refParticipant, type Commande, type Decision, type DefCommande, type EntreeDecidee, type Hasard, type ModuleSeance } from './contrat.js';
import { assemblerRegles, type DecideurSocle, type Regles } from './frontiere.js';
import { appliquerLot, type Auteur, type Ecriture, type Resultat, type Seance } from './appliquer.js';
import type { LigneLue } from './compter.js';
import { schemaEtatFil, type EtatFil } from './types-fil.js';
import { MODULE_FIL, MODULE_SOCLE } from './entree.js';

/**
 * A small invented world for the tests of the core: a hero, a squad, a duel, a thread, and just enough of a decider for the
 * core to open a session. No game system; nothing here is loaded by the product.
 */

/** A chance that repeats: a linear congruence from a seed, and names no two of which are the same. */
export function hasardSeme(graine: number): Hasard {
  let x = graine >>> 0;
  let n = 0;
  return {
    reel: () => { x = (Math.imul(x, 1664525) + 1013904223) >>> 0; return x / 0x100000000; },
    cle: () => { n += 1; return `n${graine.toString(36)}x${n.toString(36).padStart(8, '0')}`.slice(0, 16); },
  };
}

type Heros = { vie: number; derive: { vie_max: number }; sac: Record<string, { reste: number }>; titres: string[] };
const etatHeros = z.strictObject({
  vie: z.int().min(0), derive: z.strictObject({ vie_max: z.int() }), sac: z.record(z.string(), z.strictObject({ reste: z.int() })), titres: z.array(z.string()),
});
const valider = <E,>(schema: z.ZodType<E>) => (brut: unknown): { etat: E } | { erreur: { chemin: string; raison: string } } => {
  const r = schema.safeParse(brut);
  return r.success ? { etat: r.data } : { erreur: { chemin: `/${r.error.issues[0]!.path.join('/')}`, raison: r.error.issues[0]!.message } };
};
const phrase = (dit: { modele: string }): string => dit.modele;
/** The entry a command becomes, before what is proper to it. */
const entree = (c: Commande, d: Partial<EntreeDecidee>): EntreeDecidee => ({
  sorte: c.sorte, forme: c.forme, regles: 1, donnees: c.donnees, ecarts: [], annulable: 'toujours',
  ...(c.remplace ? { remplace: c.remplace } : {}), ...(c.cause ? { cause: c.cause } : {}), ...d,
});

/** The bounds of the life of a hero: the maximum is read in the document, never frozen. */
export const BORNES_VIE = [0, { chemin: '/derive/vie_max' }] as [number, { chemin: string }];

const heros: ModuleSeance<Heros> = {
  cle: 'essai/heros', role: 'entite', regles: 1, forme: 1,
  commandes: {
    vie: { forme: 1, schema: z.strictObject({ delta: z.int() }), joueur: true },
    niveau: { forme: 1, schema: z.strictObject({ vie_max: z.int() }) },
    boire: { forme: 1, schema: z.strictObject({ objet: z.string() }), joueur: true },
  },
  chemins: [
    { chemin: '/vie', g: 'nombre', mj: true, par: 'episode' },
    { chemin: '/derive/vie_max', g: 'nombre', par: 'episode' },
    { chemin: '/sac/*/reste', g: 'nombre', mj: true, par: 'episode' },
    { chemin: '/titres', g: 'ensemble', par: 'episode' },
  ],
  vide: (amorce) => {
    const a = (amorce ?? {}) as { vie?: number };
    return { vie: a.vie ?? 10, derive: { vie_max: a.vie ?? 10 }, sac: { gourde: { reste: 2 } }, titres: [] };
  },
  valider: valider(etatHeros),
  migrer: (e) => e as Heros,
  verifierJoueur: (_l, c, tenus) => c.acteur.pour !== undefined && tenus.includes(c.acteur.pour) && c.espace === `entite:${c.acteur.pour}`,
  decider: (l, c): Decision => {
    const espace = c.espace!;
    if (c.sorte.endsWith(':vie')) return { entrees: [entree(c, { ecarts: [{ espace, chemin: '/vie', g: 'nombre', delta: c.donnees.delta as number, bornes: BORNES_VIE }] })] };
    if (c.sorte.endsWith(':niveau')) return { entrees: [entree(c, { ecarts: [{ espace, chemin: '/derive/vie_max', g: 'valeur', apres: c.donnees.vie_max }] })] };
    const objet = c.donnees.objet as string;
    if (!l.etat<Heros>(espace)!.sac[objet]) return { refus: { code: 'objet_absent', raison: 'Le sac ne contient pas cet objet.', champ: 'objet' } };
    return { entrees: [entree(c, {
      ecarts: [{ espace, chemin: `/sac/${objet}/reste`, g: 'nombre', delta: -1, bornes: [0, null] }],
      durables: [{ n: 1, participant: espace.slice('entite:'.length), forme: 1, action: { type: 'consommer', objet, n: 1 } }],
    })] };
  },
  vue: () => null,
  dire: phrase,
  durables: { consommer: { forme: 1, schema: z.strictObject({ type: z.literal('consommer'), objet: z.string(), n: z.int().min(1) }) } },
};

const figurant: ModuleSeance<{ nombre: number }> = {
  cle: 'essai/figurant', role: 'entite', regles: 1, forme: 1, commandes: {},
  chemins: [{ chemin: '/nombre', g: 'nombre', mj: true, par: 'episode' }],
  vide: (amorce) => ({ nombre: (amorce as { nombre?: number } | null)?.nombre ?? 1 }),
  valider: valider(z.strictObject({ nombre: z.int().min(0) })),
  migrer: (e) => e as { nombre: number },
  decider: () => ({ refus: { code: 'rien', raison: 'Un figurant ne fait rien.' } }),
  vue: () => null, dire: phrase,
};

/**
 * The state of a duel: its turn, its blows, and how the table sees each fighter. `regle` is laid whole by the settlement of a
 * blow, and holds what its target answered (`parade`).
 */
export interface Duel { tour: number; main: string | null; coups: Record<string, { force: number; sur: string | null; regle?: { parade: string | null } }>; lignes: Record<string, 'portrait' | 'silhouette' | 'cache'> }
const vuParticipant = z.enum(['portrait', 'silhouette', 'cache']);
const etatDuel = z.strictObject({
  tour: z.int().min(0), main: z.string().nullable(),
  coups: z.record(z.string(), z.strictObject({ force: z.int(), sur: z.string().nullable(), regle: z.strictObject({ parade: z.string().nullable() }).optional() })), lignes: z.record(z.string(), vuParticipant),
});
const partCoup = z.strictObject({ modele: z.literal('essai.duel.touche'), donnees: z.strictObject({ sur: z.string().nullable() }) });
const partCoupSoi = z.strictObject({ modele: z.literal('essai.duel.touche'), donnees: z.strictObject({ sur: z.string(), perdu: z.int() }) });

const commandesDuel: Record<string, DefCommande> = {
  entrer: { forme: 1, schema: z.strictObject({ qui: refParticipant(), vue: vuParticipant }) },
  debuter: { forme: 1, schema: z.strictObject({}) },
  suivant: { forme: 1, schema: z.strictObject({}) },
  frapper: { forme: 1, schema: z.strictObject({}) },
  regler: { forme: 1, schema: z.strictObject({ coup: z.string(), sur: refParticipant() }), public: { table: partCoup, soi: partCoupSoi } },
  parer: { forme: 1, schema: z.strictObject({ coup: z.string(), parade: z.string() }), joueur: true },
  defier: { forme: 1, schema: z.strictObject({ contre: refParticipant() }), joueur: true },
  rallier: { forme: 1, schema: z.strictObject({ nom: z.string(), profondeur: z.int().optional() }) },
};
const duel: ModuleSeance<Duel> = {
  cle: 'essai/duel', role: 'episode', regles: 1, forme: 1, commandes: commandesDuel, chemins: [],
  vide: () => ({ tour: 0, main: null, coups: {}, lignes: {} }),
  naitre: (_l, element) => {
    if (!element) return { etat: { tour: 0, main: null, coups: {}, lignes: {} }, titre: null, participants: [], deja: [] };
    const d = element.donnees as { titre: string; vigiles: number; deja?: string[]; renfort?: number };
    const cle = `${element.cle}.vigiles`;
    return {
      etat: { tour: 0, main: null, coups: {}, lignes: { [cle]: 'silhouette', ...Object.fromEntries((d.deja ?? []).map((k) => [k, 'portrait' as const])) } },
      titre: d.titre,
      participants: [{ cle, module: 'essai/figurant', genre: 'essai/figurant', nom: 'Vigiles', amorce: { nombre: d.vigiles }, portee: 'episode', source: null }],
      deja: d.deja ?? [],
      ...(d.renfort === undefined ? {} : { ecarts: (d.deja ?? []).map((k) => ({ espace: `entite:${k}`, chemin: '/derive/vie_max', g: 'nombre' as const, delta: d.renfort! })) }),
    };
  },
  valider: valider(etatDuel),
  migrer: (e) => e as Duel,
  participants: (e) => Object.keys(e.lignes),
  vues: (e) => e.lignes,
  verifierJoueur: (l, c) => (c.sorte.endsWith(':parer')
    ? l.etat<Duel>(c.espace!)!.coups[c.donnees.coup as string]?.sur === c.acteur.pour
    : l.etat<Duel>(c.espace!)!.lignes[c.donnees.contre as string] !== undefined),
  decider: (l, c, hasard): Decision => {
    const espace = c.espace!;
    const etat = l.etat<Duel>(espace)!;
    const alias = (k: string): string | null => {
      const vue = etat.lignes[k] ?? 'cache';
      if (vue === 'cache') return null;
      return vue === 'portrait' ? l.participant(k)!.pid : l.etat<EtatFil>('fil')!.episodes[espace.slice('episode:'.length)]!.alias[k] ?? null;
    };
    switch (c.sorte.split(':')[1]) {
      case 'entrer': return { entrees: [entree(c, { ecarts: [{ espace, chemin: `/lignes/${c.donnees.qui as string}`, g: 'valeur', apres: c.donnees.vue }] })] };
      case 'debuter': return { entrees: [entree(c, { annulable: 'dernier', ou: { repere: 'debut' }, ecarts: [{ espace, chemin: '/tour', g: 'valeur', apres: 1 }] })] };
      case 'suivant': return { entrees: [
        entree(c, { annulable: 'dernier', ecarts: [{ espace, chemin: '/tour', g: 'valeur', avant: etat.tour, apres: etat.tour + 1 }] }),
        entree(c, { ecarts: [{ espace, chemin: '/main', g: 'valeur', apres: null }] }),
      ] };
      case 'frapper': {
        const de = Math.floor(hasard.reel() * 6) + 1;
        return { entrees: [entree(c, {
          jets: [{ cle: 'force', formule: '1d6', des: [{ faces: 6, valeur: de, garde: true }], total: de, source: 'app' }],
          ecarts: [{ espace, chemin: `/coups/c-${hasard.cle()}`, g: 'valeur', apres: { force: de, sur: null } }],
        })] };
      }
      case 'regler': {
        const coup = etat.coups[c.donnees.coup as string];
        const sur = c.donnees.sur as string;
        if (!coup) return { refus: { code: 'coup_inconnu', raison: 'Ce coup n\'existe pas.', champ: 'coup' } };
        if (coup.sur !== null) return { refus: { code: 'coup_regle', raison: 'Ce coup est déjà réglé.' } };
        const perdu = Math.min(l.etat<Heros>(`entite:${sur}`)!.vie, coup.force);
        const nom = alias(sur);
        return { entrees: [entree(c, {
          ecarts: [
            { espace: `entite:${sur}`, chemin: '/vie', g: 'nombre', delta: -coup.force, bornes: BORNES_VIE },
            { espace, chemin: `/coups/${c.donnees.coup as string}/sur`, g: 'valeur', apres: sur },
            { espace, chemin: `/coups/${c.donnees.coup as string}/regle`, g: 'valeur', apres: { parade: null } },
          ],
          mesures: [{ nom: 'essai.perdus', valeur: perdu, cible: sur, ecart: 0 }],
          dit: { modele: 'essai.duel.touche', donnees: { sur, perdu } },
          public: { table: { modele: 'essai.duel.touche', donnees: { sur: nom } }, ...(nom ? { soi: { [sur]: { modele: 'essai.duel.touche', donnees: { sur: nom, perdu } } } } : {}) },
        })] };
      }
      // The answer of a player to a blow: a delta on the state of the episode, never an entry in place of another.
      case 'parer': return { entrees: [entree(c, { ecarts: [{ espace, chemin: `/coups/${c.donnees.coup as string}/regle/parade`, g: 'valeur', avant: null, apres: c.donnees.parade }] })] };
      case 'defier': return { entrees: [entree(c, { ecarts: [{ espace, chemin: '/main', g: 'valeur', apres: c.donnees.contre }] })] };
      default: {
        const p = (c.donnees.profondeur as number | undefined) ?? 1;
        const cle = `${espace.slice('episode:'.length)}.${c.donnees.nom as string}`;
        const suite = { forme: 1, acteur: c.acteur, ou: c.ou };
        return { entrees: [entree(c, {})], suites: [
          ...(p > 1 ? [{ ...suite, sorte: c.sorte, espace, donnees: { nom: `${c.donnees.nom as string}b`, profondeur: p - 1 } }] : []),
          { ...suite, sorte: `${MODULE_SOCLE}:participant_ajouter`, donnees: { cle, genre: 'essai/figurant', nom: 'Renfort', portee: 'episode', episode: espace.slice('episode:'.length), source: null, amorce: { nombre: 1 } } },
          { ...suite, sorte: 'essai/duel:entrer', espace, donnees: { qui: cle, vue: 'cache' } },
        ] };
      }
    }
  },
  vue: () => null, dire: phrase,
};

const fil: ModuleSeance<EtatFil> = {
  cle: MODULE_FIL, role: 'fil', regles: 1, forme: 1,
  commandes: { noter: { forme: 1, schema: z.strictObject({ texte: z.string() }) } },
  chemins: [],
  vide: (amorce) => ({
    sel: (amorce as { sel: string }).sel, scene: null, scenes_lancees: [], soirees: {}, participants: {}, episodes: {},
    ecran: { vue: { genre: 'rien' }, calques: {}, garde: null, vus: {} }, son: { musique: null, fonds: {} },
    suivis: {}, compteurs: {}, marques: {}, trouvailles: {}, notes: {}, artefacts: {}, jets_attente: {},
  }),
  valider: valider(schemaEtatFil),
  migrer: (e) => e as EtatFil,
  decider: (_l, c, hasard) => ({ entrees: [entree(c, { ecarts: [{ espace: 'fil', chemin: `/notes/n-${hasard.cle()}`, g: 'valeur', apres: { texte: c.donnees.texte, scene: null, soiree: c.ou.soiree ?? null } }] })] }),
  vue: () => null, dire: phrase,
};

/** Just enough of the kinds of the core that are ordinary decisions: opening, an evening, the end of an episode, leaving. */
const socle: DecideurSocle = {
  decider: (l, c, hasard) => {
    const nom = c.sorte.split(':')[1];
    const un = (d: Partial<EntreeDecidee>): Decision => ({ entrees: [entree(c, d)] });
    if (nom === 'ouvrir') {
      const venus = (l.apport ?? []) as Parameters<typeof l.naissance>[0][];
      return un({ annulable: 'jamais', ecarts: [...l.naissanceFil({ sel: hasard.cle() }), ...venus.flatMap((p) => l.naissance(p, hasard))] });
    }
    if (nom === 'soiree_ouvrir') return un({ ecarts: [{ espace: 'fil', chemin: `/soirees/${Object.keys(l.etat<EtatFil>('fil')!.soirees).length + 1}`, g: 'valeur', apres: { ouverte_le: l.le, fermee_le: null } }] });
    if (nom === 'episode_clore') return un({ ecarts: [{ espace: 'fil', chemin: `/episodes/${c.donnees.cle as string}/statut`, g: 'valeur', apres: 'fini' }] });
    if (nom === 'participant_sortir') return un({ ecarts: [{ espace: 'fil', chemin: `/participants/${c.donnees.cle as string}/sorti`, g: 'valeur', apres: { motif: c.donnees.motif } }] });
    if (nom === 'rafraichir') return un({ ecarts: l.apport as EntreeDecidee['ecarts'] });
    return { refus: { code: 'commande_inconnue', raison: 'Cette commande n\'est pas dans ce monde d\'essai.' } };
  },
};

/** The modules of this world, to replace one by one in a test. */
export const MODULES_ESSAI = { heros, figurant, duel, fil } as unknown as Record<'heros' | 'figurant' | 'duel' | 'fil', ModuleSeance>;

/** The rules of this world; `plus` replaces a module, the decider of the core or an element. */
export function reglesEssai(plus: Partial<Record<'heros' | 'figurant' | 'duel' | 'fil', Partial<ModuleSeance>>> & { socle?: DecideurSocle } = {}): Regles {
  const m = (k: 'heros' | 'figurant' | 'duel' | 'fil'): ModuleSeance => ({ ...MODULES_ESSAI[k], ...plus[k] });
  return assemblerRegles({
    fil: m('fil'), socle: plus.socle ?? socle,
    outils: [{
      modules: [m('heros'), m('figurant'), m('duel')], mesures: [{ nom: 'essai.perdus' }], systeme: { nom: 'essai' },
      genresParticipant: [{ genre: 'essai/heros', module: 'essai/heros' }, { genre: 'essai/figurant', module: 'essai/figurant' }],
    }],
    element: (cle) => (cle === 'quai' || cle === 'pont'
      ? { cle, genre: 'essai/duel', forme: 1, section: null, position: 0, donnees: { titre: `Sur le ${cle}`, vigiles: 3, deja: ['j.antor'], ...(cle === 'pont' ? { renfort: 5 } : {}) } }
      : undefined),
  });
}

/** The two heroes of the examples, as the opening receives them. */
export const HEROS_ESSAI = [
  { cle: 'j.antor', genre: 'essai/heros', nom: 'Antor', portee: 'seance' as const, source: null, amorce: { vie: 10 } },
  { cle: 'j.lise', genre: 'essai/heros', nom: 'Lise', portee: 'seance' as const, source: null, amorce: { vie: 6 } },
];

/** A session nothing was played in. */
export const SEANCE_VIDE: Seance = { etats: {}, journal: [] };

/** One game played by the core, command after command: what a page or a service does around `appliquer`. */
export class Partie {
  seance: Seance = SEANCE_VIDE;
  n = 0;
  /** The hour moves by one second per touch. */
  heure = 0;
  readonly hasard: Hasard;
  constructor(readonly regles: Regles = reglesEssai(), graine = 7) { this.hasard = hasardSeme(graine); }

  /** Plays, and keeps what comes out unless it is refused. */
  essayer(commande: object | object[], auteur: Partial<Auteur> = {}, plus: Partial<Ecriture> = {}): Resultat {
    this.heure += 1;
    const deux = (n: number): string => String(n).padStart(2, '0');
    const le = `2030-01-${deux(9 + Math.floor(this.heure / 14400))}T${deux(20 + Math.floor(this.heure / 3600) % 4)}:${deux(Math.floor(this.heure / 60) % 60)}:${deux(this.heure % 60)}.000Z`;
    const r = appliquerLot(this.seance, this.regles, { compte: 1, role: 'mj', porte: 'ecran', ...auteur },
      (Array.isArray(commande) ? commande : [commande]).map((c) => ({ forme: 1, donnees: {}, ...c as object })),
      { plume: 'srv', dernierN: this.n, le, hasard: this.hasard, ...plus });
    if (!('refus' in r)) { this.seance = r.seance; this.n = r.dernierN; }
    return r;
  }
  /** Plays a command that must pass; gives the id of its first entry. */
  jouer(commande: object | object[], auteur: Partial<Auteur> = {}, plus: Partial<Ecriture> = {}): string {
    const r = this.essayer(commande, auteur, plus);
    if ('refus' in r) throw new Error(`Refused: ${JSON.stringify(r)}`);
    return r.lignes[0]!.entree.id;
  }
  /** Plays a command that must be refused; gives the code. */
  refus(commande: object | object[], auteur: Partial<Auteur> = {}): string {
    const avant = this.seance;
    const r = this.essayer(commande, auteur);
    if (!('refus' in r) || this.seance !== avant) throw new Error('Expected a refusal.');
    return r.refus.code;
  }
  socle(nom: string, donnees: object = {}): { sorte: string; donnees: object } { return { sorte: `${MODULE_SOCLE}:${nom}`, donnees }; }
  annuler(cible: string): string { return this.jouer(this.socle('annuler', { cible })); }
  retablir(cible: string): string { return this.jouer(this.socle('retablir', { cible })); }
  etat<T = Record<string, unknown>>(espace: string): T { return this.seance.etats[espace]?.etat as T; }
  ligne(id: string): LigneLue { return this.seance.journal.find((l): l is LigneLue => !('illisible' in l) && l.entree.id === id)!; }
  pid(cle: string): string { return this.etat<EtatFil>('fil').participants[cle]!.pid; }

  /** A session open with the two heroes. */
  static ouverte(regles?: Regles, graine?: number): Partie {
    const p = new Partie(regles, graine);
    p.jouer(p.socle('ouvrir'), {}, { apport: HEROS_ESSAI });
    return p;
  }
  /** The same, with the duel of the element « quai » open under the key `quai`, Lise and Antor in it, and begun. */
  static enDuel(regles?: Regles, graine?: number): Partie {
    const p = Partie.ouverte(regles, graine);
    p.jouer(p.socle('episode_creer', { cle: 'quai', module: 'essai/duel', element: 'quai' }));
    p.jouer({ sorte: 'essai/duel:entrer', donnees: { qui: 'j.lise', vue: 'portrait' } });
    p.jouer({ sorte: 'essai/duel:debuter' });
    return p;
  }
  /** A blow thrown; gives its name and the entry. */
  frapper(): { coup: string; id: string; force: number } {
    const id = this.jouer({ sorte: 'essai/duel:frapper', espace: 'episode:quai' });
    const { cles, jets } = this.ligne(id).entree;
    return { coup: `c-${cles![0]!}`, id, force: jets![0]!.total! };
  }
}
