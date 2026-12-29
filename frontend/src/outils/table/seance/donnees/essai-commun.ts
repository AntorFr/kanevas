// The common trial of those who play a session (session model § 5.1, § 11.5): the server's service and the engine of the page
// run the same core, so the same gestures, with the same dice and at the same hours, must lead to the same states and to the
// same prints. ONE series of gestures, played by whoever is handed here, held to what the core gives. For the tests alone:
// nothing of it is loaded by the product.
//
// To hold another realisation to it, hand `essaiCommun` a function that opens the session of the invented world
// (`src/outils/table/seance/monde-noyau.ts`) with the chance and the clock it receives, and says how it plays.
import assert from 'node:assert/strict';

import { appliquerLot, type Ecriture, type Seance } from '../../../../../../src/outils/table/seance/appliquer';
import { estLue } from '../../../../../../src/outils/table/seance/compter';
import type { CommandeEnvoyee, Hasard } from '../../../../../../src/outils/table/seance/contrat';
import { empreinte } from '../../../../../../src/outils/table/seance/empreinte';
import type { Regles } from '../../../../../../src/outils/table/seance/frontiere';
import { HEROS_ESSAI, SEANCE_VIDE, hasardSeme, reglesEssai } from '../../../../../../src/outils/table/seance/monde-noyau';
import type { Bail, Paquet } from '../../../../../../src/outils/table/seance/paquet';
import type { LotReponse } from '../../../../../../src/outils/table/seance/portes';

/** What a realisation plays with: nothing else may decide a die, a name or an hour. */
export interface MondeCommun {
  regles: Regles;
  hasard: Hasard;
  /** One second later at each call: called once per batch that is DECIDED, the opening included. */
  maintenant(): string;
  /** Who is there at the opening (`LectureSocle.apport`). */
  venus: typeof HEROS_ESSAI;
}

/** A session being played: the opened session of the invented world. */
export interface Jouable {
  /** One batch: what was filed, or the code of the refusal, nothing being filed then. */
  jouer(commandes: CommandeEnvoyee[], attendus?: Record<string, number>): Promise<LotReponse | { refus: string }>;
  /** Every state document, by space. */
  etats(): Promise<Record<string, { version: number; etat: unknown }>>;
  /** The kinds of the entries filed, in order. */
  sortes(): Promise<string[]>;
}
/** Opens the session of the invented world (`table/socle:ouvrir`, already played when it returns). */
export type Monter = (monde: MondeCommun) => Jouable | Promise<Jouable>;

export const mondeCommun = (): MondeCommun => {
  let seconde = 0;
  return {
    regles: reglesEssai(), hasard: hasardSeme(7), venus: HEROS_ESSAI,
    maintenant: () => new Date(Date.UTC(2030, 0, 9, 20, 0, seconde += 1)).toISOString(),
  };
};

const commande = (sorte: string, donnees: Record<string, unknown> = {}, plus: Partial<CommandeEnvoyee> = {}): CommandeEnvoyee => ({ sorte, forme: 1, donnees, ...plus });
export const socle = (nom: string, donnees: Record<string, unknown> = {}): CommandeEnvoyee => commande(`table/socle:${nom}`, donnees);
export const essai = commande;

/** What a step may name of the ones before: the mother entry each filed. The pen differs from one realisation to another, never the order. */
type Vus = Record<string, LotReponse['entrees'][number]['entree']>;
interface Etape { nom: string; commandes(vus: Vus): CommandeEnvoyee[]; attendus?: Record<string, number>; refus?: string }
const QUAI = 'episode:quai';
const coupDe = (vus: Vus, nom: string): string => `c-${vus[nom]!.cles![0]!}`;

/** The series: an evening, a duel, a blow undone then done again, a batch, a gesture, a reset, a correction, and what is refused on the way. */
export const SUITE_COMMUNE: readonly Etape[] = [
  { nom: 'soiree', commandes: () => [socle('soiree_ouvrir')] },
  { nom: 'note', commandes: () => [essai('table/fil:noter', { texte: 'La balise s’est tue à la tombée du jour.' })] },
  { nom: 'duel', commandes: () => [socle('episode_creer', { cle: 'quai', module: 'essai/duel', element: 'quai' })] },
  { nom: 'entrer', commandes: () => [essai('essai/duel:entrer', { qui: 'j.lise', vue: 'portrait' })] },
  { nom: 'debuter', commandes: () => [essai('essai/duel:debuter')] },
  { nom: 'coup', commandes: () => [essai('essai/duel:frapper', {}, { espace: QUAI })] },
  { nom: 'regler', commandes: (v) => [essai('essai/duel:regler', { coup: coupDe(v, 'coup'), sur: 'j.lise' }, { espace: QUAI })] },
  { nom: 'regler deux fois', refus: 'coup_regle', commandes: (v) => [essai('essai/duel:regler', { coup: coupDe(v, 'coup'), sur: 'j.lise' }, { espace: QUAI })] },
  { nom: 'annuler', commandes: (v) => [socle('annuler', { cible: v.regler!.id })] },
  { nom: 'retablir', commandes: (v) => [socle('retablir', { cible: v.annuler!.id })] },
  { nom: 'boire', commandes: () => [essai('essai/heros:boire', { objet: 'gourde' }, { pour: 'j.antor' })] },
  { nom: 'lot', commandes: () => [-1, -2].map((delta) => essai('essai/heros:vie', { delta }, { pour: 'j.antor' })) },
  { nom: 'lot refusé', refus: 'objet_absent', commandes: () => [essai('essai/heros:vie', { delta: -1 }, { pour: 'j.antor' }), essai('essai/heros:boire', { objet: 'potion' }, { pour: 'j.antor' })] },
  { nom: 'périmée', refus: 'seance_perimee', attendus: { 'entite:j.antor': 1 }, commandes: () => [essai('essai/heros:vie', { delta: -1 }, { pour: 'j.antor' })] },
  { nom: 'à jour', attendus: { 'entite:j.antor': 3 }, commandes: () => [essai('essai/heros:vie', { delta: 1 }, { pour: 'j.antor' })] },
  { nom: 'second coup', commandes: () => [essai('essai/duel:frapper', {}, { espace: QUAI })] },
  { nom: 'geste', commandes: (v) => [socle('geste', { commandes: [
    essai('essai/duel:regler', { coup: coupDe(v, 'second coup'), sur: 'j.antor' }, { espace: QUAI }), essai('table/fil:noter', { texte: 'Antor encaisse.' }),
  ] })] },
  { nom: 'suivant', commandes: () => [essai('essai/duel:suivant')] },
  { nom: 'remettre', commandes: () => [socle('remettre', { espaces: [QUAI, 'entite:j.lise'], repere: 'debut' })] },
  { nom: 'corriger', commandes: () => [socle('corriger', { espace: 'entite:j.antor', chemin: '/vie', delta: 2 })] },
];

/** What is compared: the outcome of each step, then the session as it is filed. */
export interface Releve {
  /** By step: how many entries were filed and the versions given back, or the code of the refusal. */
  etapes: Record<string, { entrees: number; versions: Record<string, number> } | { refus: string }>;
  etats: Record<string, { version: number; etat: unknown; empreinte: string }>;
  sortes: string[];
}

/** Plays the common series and notes what came of it. */
export async function jouerSuiteCommune(monter: Monter): Promise<Releve> {
  const joue = await monter(mondeCommun());
  const vus: Vus = {};
  const etapes: Releve['etapes'] = {};
  for (const etape of SUITE_COMMUNE) {
    const r = await joue.jouer(etape.commandes(vus), etape.attendus);
    if ('refus' in r) { etapes[etape.nom] = { refus: r.refus }; continue; }
    vus[etape.nom] = r.entrees[0]!.entree;
    etapes[etape.nom] = { entrees: r.entrees.length, versions: r.versions };
  }
  const etats = Object.fromEntries(Object.entries(await joue.etats()).map(([espace, { version, etat }]) => [espace, { version, etat, empreinte: empreinte(etat) }]));
  return { etapes, etats, sortes: await joue.sortes() };
}

/** The core alone, with the one guard it leaves to its caller: what the others are held to. */
export const parLeNoyau: Monter = (monde) => {
  let { seance, dernierN } = ouvrirAuNoyau(monde);
  return {
    async jouer(commandes, attendus = {}) {
      if (Object.entries(attendus).some(([espace, version]) => seance.etats[espace]?.version !== version)) return { refus: 'seance_perimee' };
      const r = appliquerLot(seance, monde.regles, { compte: 1, role: 'mj', porte: 'ecran' }, commandes, ecriture(monde, dernierN));
      if ('refus' in r) return { refus: r.refus.code };
      ({ seance, dernierN } = r);
      return { entrees: r.lignes.map((l) => ({ rang: l.rang, entree: l.entree, public: l.public })), versions: Object.fromEntries(r.touches.map((e) => [e, r.seance.etats[e]!.version])) };
    },
    etats: async () => seance.etats,
    sortes: async () => seance.journal.filter(estLue).map((l) => l.entree.sorte),
  };
};
const ecriture = (monde: MondeCommun, dernierN: number, apport?: unknown): Ecriture => ({ plume: 'srv', dernierN, le: monde.maintenant(), hasard: monde.hasard, apport });

/** The session just opened by the core: where a device starts from, since it only takes away a session already open. */
export function ouvrirAuNoyau(monde: MondeCommun): { seance: Seance; dernierN: number } {
  const r = appliquerLot(SEANCE_VIDE, monde.regles, { compte: 1, role: 'mj', porte: 'ecran' }, [socle('ouvrir')], ecriture(monde, 0, monde.venus));
  if ('refus' in r) throw new Error(`The invented world does not open: ${r.refus.code}`);
  return r;
}

/** Holds a realisation to the core: every outcome, every state, every print, the whole journal. */
export async function essaiCommun(monter: Monter): Promise<void> {
  const [attendu, obtenu] = [await jouerSuiteCommune(parLeNoyau), await jouerSuiteCommune(monter)];
  // First that the series does what it says, so that two realisations wrong together are not held to be right.
  for (const { nom, refus } of SUITE_COMMUNE) assert.equal((attendu.etapes[nom] as { refus?: string }).refus, refus, nom);
  assert.deepEqual(obtenu.etapes, attendu.etapes);
  assert.deepEqual(obtenu.etats, attendu.etats);
  assert.deepEqual(obtenu.sortes, attendu.sortes);
}

/** The lease of the invented session, and its package cut from a session as the core holds it. */
export const BAIL_COMMUN: Bail = { bail: 'b4', appareil: 'Tablette de la table', statut: 'actif', depuis_rang: 0, dernier_n: 0, pris_le: '2030-01-09T19:30:00.000Z', rendu_le: null };
export function paquetCommun(seance: Seance): Paquet {
  const etats = JSON.parse(JSON.stringify(seance.etats)) as Paquet['etats'];
  return {
    version_format: 1, version_kanevas: '0.70.0', empreinte: empreinte(etats),
    seance: { cle: 'la-balise', titre: 'La balise muette', serie: '', statut: 'ouverte', ouverture: 'personne', version: 2 },
    scenarios: [{ position: 0, fiche: 'la-balise', prefixe: '' }], scenes: [], elements: [], participants: [], reserve: [],
    modules: ['table/socle', 'table/fil', 'essai/heros', 'essai/figurant', 'essai/duel'].map((cle) => ({ cle, regles: 1, forme: 1 })), etats,
    journal: {
      dernier_rang: seance.journal.at(-1)?.rang ?? 0,
      entrees: seance.journal.filter(estLue).map((l) => ({ rang: l.rang, entree: JSON.parse(JSON.stringify(l.entree)) as unknown, public: l.public, ...(l.pliee ? {} : { pliee: false as const }) })),
    },
    contributions: {}, artefacts: [], fichiers: [], medias: [], manques: [],
  };
}
