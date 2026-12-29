import type { z } from 'zod';

import {
  MAX_COMMANDES_JOUEUR, MAX_COMMANDES_LOT, PROFONDEUR_SUITES, REFUS_DEJA_REMISE, REFUS_ENTREE_TROP_ANCIENNE, REFUS_JOUEUR,
  schemaCommandeEnvoyee, schemaCommandeJoueur,
  type Commande, type DefCommande, type EntreeDecidee, type EpisodeCreer, type Hasard, type Lecture, type ModuleSeance,
  type Naissance, type Refus,
} from './contrat.js';
import {
  bascules, compter, descendance, durableCompte, entreeCompte, estLue, estNaissance, porteuseDuRepere, refusAnnulable, refusRetablir, suite,
  type Bascule, type Compte, type Ligne, type LigneLue,
} from './compter.js';
import { appliquerEcart, cheminCorrespond, type Ecart } from './ecarts.js';
import {
  ANNULABLES_IMPOSES, COMMANDES_SOCLE, MODULE_FIL, MODULE_SOCLE, SORTE_ILLISIBLE, schemaEntree, schemaPartPublique,
  type ActeurEntree, type Annulable, type CommandeSocle, type Entree, type Ou, type PartPublique, type PorteActeur, type RoleActeur,
} from './entree.js';
import {
  FauteModule, documentDe, ecartPermis, ecartPermisAuSocle, garderDes, garderEntree, garderSorte, moduleDeLEspace, partPublique,
  type Etats, type Frontiere, type LectureSocle, type Regles,
} from './frontiere.js';
import { compterHasard } from './hasard.js';
import { cleDeRef, contient, parcourirRefs, refsAReprendre } from './joueur.js';
import { repliEntreeIllisible, type EtatPaquet, type RepliEntreeIllisible } from './paquet.js';
import { replier } from './plier.js';
import { titreDonne } from './rangement.js';
import type { EpisodeFil, EtatFil, ParticipantFil } from './types-fil.js';
import { schemasCommandesSocle, type ParticipantAjouter } from './types-socle.js';

/**
 * The cycle of a command (session model § 5.1): a command comes in, checked entries and folded documents come out, or a
 * refusal and nothing at all. PURE: it reads no base, no clock, no chance; what it needs of them is handed to it. The server
 * and the page of the app run this same file, then store what it returns in ONE transaction.
 */

/** A session in memory: its documents by space and its whole journal, in the order of the ranks. Never changed in place. */
export interface Seance { etats: Etats; journal: readonly Ligne[] }

/** Who commands. The door sets it, never the sender. `tenus`: the keys of the participants this account holds (§ 10.2). */
export interface Auteur { compte: number | null; role: RoleActeur; porte: PorteActeur; tenus?: readonly string[] }

/**
 * What the writer brings: its pen, the last `n` written with it, the hour, the chance, and what it read outside for this
 * command when the command needs it (`LectureSocle.apport`).
 */
export interface Ecriture { plume: string; dernierN: number; le: string; hasard: Hasard; apport?: unknown }

/** What a command, or a batch, gives when it is accepted: the session after it, and what is to be stored. */
export interface Applique {
  seance: Seance;
  /** The rows to file, in order. */
  lignes: LigneLue[];
  /** The documents to write: those that moved, each at its new version. One whose `etat` is `null` no longer exists. */
  touches: string[];
  dernierN: number;
  /** Whether what counted changed for earlier entries: the two projections are then to be written again (`projections`). */
  compteChange: boolean;
}
/** The outcome. `commande` is the rank, in the batch, of the one refused; it is absent for a player. */
export type Resultat = Applique | { refus: Refus; commande?: number };

/** The rules version and the data shape of the kinds of the core. */
export const REGLES_SOCLE = 1;
export const FORME_SOCLE = 1;

/** The kinds that change what counts (§ 3.4), and the gesture that gathers: played alone, never inside another. */
const SEULES: readonly CommandeSocle[] = ['annuler', 'retablir', 'remettre', 'migrer', 'geste'];

/** A refusal on its way out: it leaves nothing of what was begun. */
class Refuse extends Error {
  constructor(readonly refus: Refus) { super(refus.code); }
}
const refuser = (code: string, raison: string, champ?: string): never => {
  throw new Refuse({ code, raison, ...(champ === undefined ? {} : { champ }) });
};

/** Freezes a document handed to a module: one that writes in what it reads fails at once instead of corrupting a state. */
function geler<T>(v: T): T {
  if (typeof v === 'object' && v !== null && !Object.isFrozen(v)) {
    Object.freeze(v);
    for (const x of Object.values(v)) geler(x);
  }
  return v;
}

/** The JSON of a value, read back: what is folded here is exactly what is stored. */
const enJson = <T,>(v: T): T => JSON.parse(JSON.stringify(v)) as T;

/**
 * What a module reads (§ 5.1): the folded documents, brought to today's shape in memory when they are older (§ 3.6: reading
 * writes nothing), the participants, the elements, the context of its game system.
 */
export function lecture(etats: Etats, regles: Regles, module: string): Lecture<unknown> {
  const lus = new Map<string, unknown>();
  const etat = <T,>(espace: string): T | undefined => {
    if (!lus.has(espace)) {
      const doc = documentDe(etats, espace);
      const m = doc && regles.modules.get(doc.module);
      lus.set(espace, doc && geler(m && doc.forme < m.forme ? m.migrer(geler(doc.etat), doc.forme) : doc.etat));
    }
    return lus.get(espace) as T | undefined;
  };
  return {
    etat,
    espaces: (prefixe) => Object.keys(etats).filter((e) => e.startsWith(prefixe) && documentDe(etats, e) !== undefined),
    element: (cle) => regles.element(cle),
    participant: (cle) => {
      const fil = etat<EtatFil>('fil');
      const p = fil && Object.hasOwn(fil.participants, cle) ? fil.participants[cle] : undefined;
      return p && { genre: p.genre, nom: p.nom, pid: p.pid, portee: p.portee };
    },
    systeme: regles.systeme(module),
  };
}

/** What filing an entry gives: the documents, the spaces that moved, the journal, what flipped in it; or why it does not fold. */
type Repli = { etats: Etats; touches: Set<string>; journal: readonly Ligne[]; bascules: readonly Bascule[] } | { impossible: string };

/** The data of `table/socle:migrer`, when an entry is one. */
const migration = (e: Entree): { espace: string; de: number; vers: number } | null =>
  e.sorte === `${MODULE_SOCLE}:migrer` ? e.donnees as { espace: string; de: number; vers: number } : null;

/**
 * Folds one new row over the documents (§ 3.3). What it makes to earlier entries comes first: every space where a delta
 * starts or stops counting is folded again from its base. Then its own deltas, at the end. All of them or none.
 *
 * A document is born by a delta of the core on the whole document. Its base is the ABSENT document, just before the entry:
 * undoing the creation makes it absent again. When the entry can never be undone (the opening), the base is the document
 * itself, as the model writes it (§ 4.2).
 */
function plierLigne(seance: Seance, ligne: LigneLue, regles: Regles, formes?: Readonly<Record<string, number>>): Repli {
  const etats: Record<string, EtatPaquet> = { ...seance.etats };
  const touches = new Set<string>();
  const journal = suite(seance.journal, ligne);
  const basculent = bascules(seance.journal, journal);
  for (const espace of new Set(basculent.flatMap((b) => b.ecarts.map((e) => e.espace)))) {
    const doc = etats[espace];
    if (!doc) continue;
    etats[espace] = { ...doc, etat: replier(seance.journal, espace, doc, compter(journal)) };
    touches.add(espace);
  }
  const { entree, rang } = ligne;
  const migre = migration(entree);
  const nes = new Set<string>();
  for (const ecart of entree.ecarts) {
    const { espace } = ecart;
    const doc = Object.hasOwn(etats, espace) ? etats[espace] : undefined;
    if (migre) {
      if (!doc) return { impossible: `unknown space ${espace}` };
      const apres = ecart.g === 'valeur' ? ecart.apres : undefined;
      const m = regles.modules.get(doc.module);
      const depart = m && doc.forme < migre.vers ? enJson(m.migrer(geler(doc.depart), doc.forme)) : doc.depart;
      etats[espace] = { ...doc, forme: migre.vers, etat: apres, pli: apres, pli_rang: rang, depart };
    } else if (estNaissance(entree, ecart) && ecart.g === 'valeur') {
      const module = moduleDeLEspace(regles, etats, espace);
      const forme = module === undefined ? undefined : formes?.[module] ?? regles.modules.get(module)?.forme;
      if (module === undefined || forme === undefined) return { impossible: `no module owns ${espace}` };
      const base = doc ? { pli: doc.pli, pli_rang: doc.pli_rang } : { pli: null, pli_rang: rang - 1 };
      etats[espace] = { module, forme, version: doc?.version ?? 0, etat: ecart.apres ?? null, ...base, depart: null, alerte: null };
      nes.add(espace);
    } else {
      if (!doc || doc.etat === null) return { impossible: `unknown space ${espace}` };
      const r = appliquerEcart(doc.etat, ecart);
      if ('impossible' in r) return { impossible: `${espace} ${ecart.chemin}: ${r.impossible}` };
      etats[espace] = { ...doc, etat: r.doc };
    }
    touches.add(espace);
  }
  // Once every delta of the entry is folded: the opening lays the thread, then the participants in it.
  for (const espace of nes) {
    const doc = etats[espace]!;
    etats[espace] = { ...doc, depart: doc.etat, ...(entree.annulable === 'jamais' ? { pli: doc.etat, pli_rang: rang } : {}) };
  }
  return { etats, touches, journal, bascules: basculent };
}

/** Has the owners check documents (§ 5.1, step 5). `invalides`: those that were valid, or did not exist, and no longer are. */
function valider(avant: Etats, apres: Etats, touches: Iterable<string>, regles: Regles): { etats: Etats; invalides: { espace: string; chemin: string; raison: string }[] } {
  const etats: Record<string, EtatPaquet> = { ...apres };
  const invalides: { espace: string; chemin: string; raison: string }[] = [];
  for (const espace of touches) {
    const doc = documentDe(etats, espace);
    const m = doc && regles.modules.get(doc.module);
    if (!doc || !m || doc.forme !== m.forme) continue;
    const r = m.valider(geler(doc.etat), regles.systeme(m.cle));
    const alerte = 'erreur' in r ? `${r.erreur.chemin}: ${r.erreur.raison}`.slice(0, 500) : null;
    if ('erreur' in r && (documentDe(avant, espace)?.alerte ?? null) === null) invalides.push({ espace, ...r.erreur });
    if (alerte !== doc.alerte) etats[espace] = { ...doc, alerte };
  }
  return { etats, invalides };
}

/** Whether changing what counts would reach under the base of a fold (§ 3.4): the space can no longer be folded from there. */
const sousLaBase = (etats: Etats, b: Bascule): boolean => b.ecarts.some((e) => {
  const doc = Object.hasOwn(etats, e.espace) ? etats[e.espace] : undefined;
  return doc !== undefined && doc.pli !== null && b.ligne.rang <= doc.pli_rang;
});

/** A command being decided, from the screen, from a gesture or from another module. */
interface Recue {
  sorte: string; forme: number; donnees: Record<string, unknown>; acteur: ActeurEntree;
  espace?: string | undefined; remplace?: string | undefined; cause?: string | undefined;
}

/** What the core adds to a decided entry. */
interface Pose { acteur: ActeurEntree; ou: Ou; cles?: string[]; vues?: Entree['vues'] }

/** The work in progress on a session: every step replaces its session; a refusal throws it away whole. */
class Cycle {
  seance: Seance;
  readonly lignes: LigneLue[] = [];
  readonly touches = new Set<string>();
  n: number;
  compteChange = false;

  constructor(seance: Seance, readonly regles: Regles, readonly auteur: Auteur, readonly ecriture: Ecriture) {
    this.seance = seance;
    this.n = ecriture.dernierN;
  }

  lire(module: string): Lecture<unknown> { return lecture(this.seance.etats, this.regles, module); }
  get fil(): EtatFil | undefined { return this.lire(MODULE_FIL).etat<EtatFil>('fil'); }
  get compte(): Compte { return compter(this.seance.journal); }
  get rang(): number { return (this.seance.journal.at(-1)?.rang ?? 0) + 1; }
  get prochain(): string { return `${this.ecriture.plume}.${this.n + 1}`; }

  frontiere(module: string, role: ModuleSeance['role']): Frontiere {
    const { entrees } = this.compte;
    return { regles: this.regles, etats: this.seance.etats, fil: this.fil, module, role, estEntree: (id) => entrees.has(id) };
  }

  /** `ou` as the core composes it (§ 3.1): the open evening, the scene in play, the episode. */
  ou(episode?: string): Ou {
    const fil = this.fil;
    const soiree = Object.entries(fil?.soirees ?? {}).find(([, s]) => s.fermee_le === null)?.[0];
    return {
      ...(soiree === undefined ? {} : { soiree: Number(soiree) }),
      ...(fil?.scene ? { scene: fil.scene } : {}),
      ...(episode === undefined ? {} : { episode }),
    };
  }

  /** The episode a space falls in: itself, or the one a participant of its reach was born in. */
  episodeDe(espace: string): string | undefined {
    if (espace.startsWith('episode:')) return espace.slice('episode:'.length);
    return espace.startsWith('entite:') ? this.fil?.participants[espace.slice('entite:'.length)]?.episode ?? undefined : undefined;
  }

  /** Makes the entry whole and holds it to its schema: what a module got wrong stops here. */
  composer(d: EntreeDecidee, pose: Pose, module: string): Entree {
    const { public: _public, ou, ...reste } = d;
    const place = { ...pose.ou, ...(ou?.repere === undefined ? {} : { repere: ou.repere }) };
    const lu = schemaEntree.safeParse(enJson({
      ...reste, v: 1, id: this.prochain, le: this.ecriture.le, acteur: pose.acteur,
      ...(Object.keys(place).length > 0 ? { ou: place } : {}),
      ...(pose.cles?.length ? { cles: pose.cles } : {}),
      ...(pose.vues && Object.keys(pose.vues).length > 0 ? { vues: pose.vues } : {}),
    }));
    if (lu.success) return lu.data;
    const i = lu.error.issues[0]!;
    const code = i.path[0] === 'ecarts' ? 'ecart_interdit' : i.path[0] === 'mesures' ? 'mesure_inconnue' : i.path[0] === 'durables' ? 'durable_invalide' : 'decision_invalide';
    throw new FauteModule(code, module, `${String(d.sorte)}: /${i.path.join('/')} ${i.message}`);
  }

  /**
   * Files an entry and folds it. A fresh delta that means nothing is a fault: it was decided on this very state. When it
   * changes what counted, its public part says which earlier parts no longer hold (§ 3.2); it is made for that alone if the
   * entry had none, and there is still none when no reader had been told anything.
   */
  poser(entree: Entree, publique: PartPublique | null): LigneLue {
    let ligne: LigneLue = { rang: this.rang, entree, public: publique && enJson(publique), pliee: true };
    const r = plierLigne(this.seance, ligne, this.regles);
    if ('impossible' in r) throw new FauteModule('ecart_interdit', entree.sorte.split(':')[0]!, `${entree.sorte}: ${r.impossible}`);
    let { journal } = r;
    if (r.bascules.length > 0) {
      const annule = refsAReprendre(journal);
      if (annule.length > 0) {
        ligne = { ...ligne, public: { ...(ligne.public ?? { v: 1, ref: this.ecriture.hasard.cle() }), annule } };
        journal = suite(this.seance.journal, ligne);
      }
    }
    if (r.bascules.length > 0 || entree.sorte === `${MODULE_SOCLE}:remettre`) this.compteChange = true;
    this.seance = { etats: r.etats, journal };
    this.lignes.push(ligne);
    for (const e of r.touches) this.touches.add(e);
    this.n += 1;
    return ligne;
  }

  /** Files an entry of the core. */
  poserSocle(nom: CommandeSocle, donnees: Record<string, unknown>, d: Partial<EntreeDecidee> & { annulable: Annulable }, pose: Pose): LigneLue {
    const decidee: EntreeDecidee = {
      sorte: `${MODULE_SOCLE}:${nom}`, forme: FORME_SOCLE, regles: REGLES_SOCLE, donnees, ecarts: [], dit: { modele: `socle.${nom}`, donnees }, ...d,
    };
    return this.poser(this.composer(decidee, pose, MODULE_SOCLE), null);
  }

  /** Has the owners check what moved; what becomes invalid refuses the whole command. */
  verifier(avant: Etats, touches: Iterable<string>): void {
    const { etats, invalides } = valider(avant, this.seance.etats, touches, this.regles);
    if (invalides[0]) refuser('etat_invalide', `${invalides[0].espace} : ${invalides[0].raison}`, invalides[0].chemin);
    this.seance = { ...this.seance, etats };
  }

  /**
   * Writes the change of shape of the spaces a command touches (§ 3.6): an entry of its own, which lays the document in its new
   * shape and becomes the base of the fold. A document its module refuses after its own migration is kept with an alert:
   * an evening is not stopped for that.
   */
  migrer(espaces: Iterable<string>, acteur?: ActeurEntree): void {
    for (const espace of new Set(espaces)) {
      const doc = documentDe(this.seance.etats, espace);
      const m = doc && this.regles.modules.get(doc.module);
      if (!doc || !m || doc.forme >= m.forme) continue;
      const apres = m.migrer(geler(doc.etat), doc.forme);
      this.poserSocle('migrer', { espace, de: doc.forme, vers: m.forme },
        { annulable: ANNULABLES_IMPOSES.migrer, ecarts: [{ espace, chemin: '', g: 'valeur', apres }] },
        { acteur: acteur ?? { compte: this.auteur.compte, role: 'systeme', porte: this.auteur.porte }, ou: this.ou(this.episodeDe(espace)) });
      const { etats } = valider(this.seance.etats, this.seance.etats, [espace], this.regles);
      this.seance = { ...this.seance, etats };
    }
  }

  /** Reads the data of a command by its strict schema (§ 5.1, step 1), and checks that whom it names is there. */
  donnees(schema: z.ZodType, forme: number, c: Recue): Record<string, unknown> {
    if (c.forme !== forme) refuser('forme_perimee', 'Cette page est d\'une autre version que la séance : rechargez-la.', 'forme');
    const lu = schema.safeParse(c.donnees);
    if (!lu.success) refuser('donnees_invalides', lu.error!.issues[0]!.message, `/${lu.error!.issues[0]!.path.join('/')}`);
    const donnees = lu.data as Record<string, unknown>;
    parcourirRefs(schema, donnees, (ref) => { this.connu(ref); return ref; });
    return donnees;
  }

  connu(cle: string): void {
    if (!this.fil || !Object.hasOwn(this.fil.participants, cle)) refuser('participant_inconnu', `« ${cle} » n'est pas dans la séance.`);
  }

  /** Plays one command; returns the id of its mother entry. `mere`: the entry it is a daughter of. */
  jouer(c: Recue, mere?: string, profondeur = 0): string {
    const [module = '', nom = ''] = c.sorte.split(':');
    if (module === MODULE_SOCLE) return this.jouerSocle(nom, c, mere);
    if (!this.fil) refuser('seance_non_ouverte', 'La séance n\'est pas ouverte.');
    return this.jouerModule(module, nom, c, mere, profondeur);
  }

  /** The id of the last entry of one of these kinds that drew this name (`cles`) and still counts; none when no such entry does. */
  entreeDuNom(nom: unknown, sortes: readonly string[]): string | undefined {
    if (typeof nom !== 'string') return undefined;
    for (let i = this.seance.journal.length - 1; i >= 0; i -= 1) {
      const l = this.seance.journal[i]!;
      if (estLue(l) && sortes.includes(l.entree.sorte) && l.entree.cles?.includes(nom) && entreeCompte(this.compte, l)) return l.entree.id;
    }
    return undefined;
  }

  // ---- A command of a module.

  jouerModule(cle: string, nom: string, c: Recue, mere: string | undefined, profondeur: number): string {
    const module = this.regles.modules.get(cle);
    const def = module && Object.hasOwn(module.commandes, nom) ? module.commandes[nom] : undefined;
    if (!module || !def) return refuser('commande_inconnue', `« ${c.sorte} » n'existe pas dans cette séance.`);
    const donnees = this.donnees(def.schema, def.forme, c);
    if (c.acteur.pour !== undefined) this.connu(c.acteur.pour);
    const espace = this.espaceVise(module, c);
    const episode = this.episodeDe(espace);
    if (module.role === 'episode' && this.fil?.episodes[episode!]?.statut === 'fini') {
      refuser('episode_fini', 'Cet épisode est fini. Pour le reprendre, annulez sa clôture.');
    }
    // A command that follows an entry by a drawn name (`DefCommande.suit`): the core finds the entry, nobody cites its id.
    if (c.cause === undefined && def.suit !== undefined) {
      const suivie = this.entreeDuNom(donnees[def.suit.champ], def.suit.sortes);
      if (suivie !== undefined) c = { ...c, cause: suivie };
    }
    if (c.cause !== undefined) this.compteEncore(c.cause, 'cause');
    const ou = this.ou(episode);
    const lu = c.remplace === undefined ? this.lire(cle) : lecture(this.sansRemplacee(c.remplace, c, ou), this.regles, cle);
    const commande: Commande = {
      sorte: c.sorte, forme: def.forme, donnees, acteur: c.acteur, ou, espace,
      ...(c.remplace === undefined ? {} : { remplace: c.remplace }), ...(c.cause === undefined ? {} : { cause: c.cause }),
    };
    if (c.acteur.role === 'joueur' && profondeur === 0 && module.verifierJoueur?.(lu, commande, this.auteur.tenus ?? []) !== true) refuser(REFUS_JOUEUR, '');

    const h = compterHasard(this.ecriture.hasard);
    const d = module.decider(lu, geler(commande), h.hasard);
    if ('refus' in d) throw new Refuse(d.refus);
    const f = this.frontiere(cle, module.role);
    if (d.entrees.length === 0) throw new FauteModule('decision_invalide', cle, `${c.sorte}: a decision has at least one entry`);
    garderDes(f, d.entrees, h.reels());
    for (const e of d.entrees) {
      for (const [lien, v] of [['remplace', e.remplace], ['cause', e.cause]] as const) {
        if (v !== undefined && v !== c[lien]) throw new FauteModule('decision_invalide', cle, `${e.sorte}: \`${lien}\` is not the one of the command`);
      }
      if (e.cible !== undefined) throw new FauteModule('decision_invalide', cle, `${e.sorte}: only the core aims at an entry`);
    }
    const porteRemplace = d.entrees.some((e) => e.remplace !== undefined);
    const rangAvant = this.rang;
    this.migrer(d.entrees.flatMap((e) => e.ecarts.map((x) => x.espace)));
    // A change of shape moves the base of the fold: the replaced entry may now lie under it.
    if (c.remplace !== undefined && this.rang !== rangAvant) this.sansRemplacee(c.remplace, c, ou);
    const avant = this.seance.etats;
    const cites = new Set<string>(c.acteur.pour === undefined ? [] : [c.acteur.pour]);
    parcourirRefs(def.schema, donnees, (ref) => { cites.add(ref); return ref; });
    let tete = '';
    const touches = new Set<string>();
    for (const [i, e] of d.entrees.entries()) {
      const cause = i === 0 ? mere ?? e.cause ?? c.cause : e.cause ?? tete;
      const remplace = i === 0 && !porteRemplace ? c.remplace : e.remplace;
      const entree = this.composer({ ...e, ...(cause === undefined ? {} : { cause }), ...(remplace === undefined ? {} : { remplace }) },
        { acteur: c.acteur, ou, cles: i === 0 ? h.noms() : [], vues: this.vues(lu, episode, e, cites) }, cle);
      const defEntree: DefCommande = garderSorte(f, entree);
      garderEntree(f, entree);
      const ligne = this.poser(entree, partPublique(f, e, defEntree, () => this.ecriture.hasard.cle()));
      if (i === 0) tete = ligne.entree.id;
      for (const x of entree.ecarts) touches.add(x.espace);
    }
    if (c.remplace !== undefined) for (const x of this.touches) touches.add(x);
    this.verifier(avant, touches);
    for (const s of d.suites ?? []) {
      if (profondeur + 1 > PROFONDEUR_SUITES) throw new FauteModule('decision_invalide', cle, `${c.sorte}: what follows goes more than ${PROFONDEUR_SUITES} levels deep`);
      if (SEULES.some((x) => s.sorte === `${MODULE_SOCLE}:${x}`)) throw new FauteModule('decision_invalide', cle, `${c.sorte}: ${s.sorte} is never a consequence`);
      const pour = s.acteur?.pour ?? c.acteur.pour;
      this.jouer({ sorte: s.sorte, forme: s.forme, donnees: s.donnees, espace: s.espace, acteur: { ...c.acteur, ...(pour === undefined ? {} : { pour }) } }, tete, profondeur + 1);
    }
    return tete;
  }

  /** The space a command aims at (§ 11.5): the one it names, else the only one it can mean. */
  espaceVise(module: ModuleSeance, c: Recue): string {
    if (module.role === 'fil') {
      if (c.espace !== undefined && c.espace !== 'fil') refuser('espace_inconnu', 'Cette commande vise le fil de la séance.', 'espace');
      return 'fil';
    }
    if (c.espace !== undefined) {
      if (documentDe(this.seance.etats, c.espace)?.module !== module.cle) refuser('espace_inconnu', `« ${c.espace} » n'est pas un état que cette commande change.`, 'espace');
      return c.espace;
    }
    const { pour } = c.acteur;
    const possibles = module.role === 'entite'
      ? (pour === undefined ? [] : [`entite:${pour}`])
      : Object.entries(this.fil!.episodes).filter(([, e]) => e.module === module.cle && e.statut === 'en_cours').map(([cle]) => `episode:${cle}`)
        .filter((e) => c.acteur.role !== 'joueur' || this.participe(module, e, pour!));
    const [un, ...autres] = possibles.filter((e) => documentDe(this.seance.etats, e)?.module === module.cle);
    if (un === undefined || autres.length > 0) return refuser('espace_requis', 'Il faut dire sur quoi porte cette commande.', 'espace');
    return un;
  }

  participe(module: ModuleSeance, espace: string, cle: string): boolean {
    const etat = this.lire(module.cle).etat(espace);
    if (etat === undefined) return false;
    return module.participants ? module.participants(etat).includes(cle) : Object.hasOwn(module.vues?.(etat) ?? {}, cle);
  }

  /** What the table saw of each participant an entry names (§ 3.1 `vues`), as the episode said it BEFORE the entry. */
  vues(l: Lecture<unknown>, episode: string | undefined, e: EntreeDecidee, cites: ReadonlySet<string>): Entree['vues'] {
    const doc = episode === undefined ? undefined : documentDe(this.seance.etats, `episode:${episode}`);
    const etat = l.etat(`episode:${episode}`);
    const vues = doc && etat !== undefined ? this.regles.modules.get(doc.module)?.vues?.(etat) : undefined;
    if (!vues) return undefined;
    const noms = new Set([...cites, ...(e.jets ?? []).map((j) => j.sujet), ...(e.mesures ?? []).flatMap((m) => [m.sujet, m.cible]),
      ...(e.durables ?? []).map((a) => a.participant), ...e.ecarts.filter((x) => x.espace.startsWith('entite:')).map((x) => x.espace.slice('entite:'.length))]);
    return Object.fromEntries([...noms].flatMap((n) => (n !== undefined && Object.hasOwn(vues, n) ? [[n, vues[n]!]] : [])));
  }

  // ---- Entries that stop counting.

  /** An entry another one names must still count: what is attached to a dead entry would be born dead. */
  compteEncore(id: string, champ: string): LigneLue {
    const l = this.compte.entrees.get(id);
    if (!l) return refuser('entree_inconnue', 'Cette entrée n\'est pas dans le journal.', champ);
    if (!entreeCompte(this.compte, l)) refuser('entree_ne_compte_plus', 'Cette entrée a déjà été annulée ou changée.', champ);
    return l;
  }

  /**
   * The documents as they are once the replaced entry no longer counts (§ 3.4 « Changer »): it is on THEM that the replacing
   * command is decided, or it would count what the first one had done.
   */
  sansRemplacee(id: string, c: Recue, ou: Ou): Etats {
    this.compteEncore(id, 'remplace');
    const non = refusAnnulable(this.seance.journal, id);
    if (non) throw new Refuse({ ...non, champ: 'remplace' });
    const creuse: Entree = {
      v: 1, id: this.prochain, le: this.ecriture.le, sorte: c.sorte, forme: c.forme, regles: 1, acteur: c.acteur, ou, donnees: {}, ecarts: [], remplace: id, annulable: 'toujours',
    };
    const ligne: LigneLue = { rang: this.rang, entree: creuse, public: null, pliee: true };
    this.repliable(id, bascules(this.seance.journal, suite(this.seance.journal, ligne)));
    const r = plierLigne(this.seance, ligne, this.regles);
    return 'impossible' in r ? this.seance.etats : r.etats;
  }

  /**
   * Refuses to change what counts under the base of a fold, or when a reset already took everything away (§ 3.4). What was undone
   * one by one is no reset: a daughter that no longer counts by itself is not something left to give back.
   */
  repliable(id: string, b: readonly Bascule[]): void {
    if (b.some((x) => sousLaBase(this.seance.etats, x))) refuser(REFUS_ENTREE_TROP_ANCIENNE, 'Cette entrée est trop ancienne : corrigez à la main.');
    const { entrees } = this.compte;
    const ecarts = [...descendance(this.seance.journal, id)].filter((x) => !this.compte.sans.has(x)).reduce((n, x) => n + entrees.get(x)!.entree.ecarts.length, 0);
    if (ecarts > 0 && b.every((x) => x.ecarts.length === 0)) refuser(REFUS_DEJA_REMISE, 'Une remise a déjà rendu tout ce que cette entrée avait changé.');
  }

  /**
   * Undo, or undo an undo: ONE entry, which aims at what was asked. What it changes for the readers of the public parts is
   * in its own part, as for every entry that changes what counts (`poser`).
   */
  defaire(nom: 'annuler' | 'retablir', cible: string, acteur: ActeurEntree): string {
    const visee = this.compte.entrees.get(cible);
    if (!visee) return refuser('entree_inconnue', 'Cette entrée n\'est pas dans le journal.', 'cible');
    if (nom === 'annuler' && (!visee.pliee || this.compte.sans.get(cible)?.motif === 'annulee')) refuser('deja_annulee', 'Cette entrée est déjà annulée.', 'cible');
    const non = nom === 'annuler' ? refusAnnulable(this.seance.journal, cible) : refusRetablir(this.seance.journal, cible);
    if (non) throw new Refuse(nom === 'annuler' ? non : { ...non, champ: 'cible' });
    const donnees = { cible };
    const dit = { modele: `socle.${nom}`, donnees: { cible, sorte: visee.entree.sorte, ...(visee.entree.dit ? { dit: visee.entree.dit } : {}) } };
    const entree = this.composer({ sorte: `${MODULE_SOCLE}:${nom}`, forme: FORME_SOCLE, regles: REGLES_SOCLE, donnees, ecarts: [], dit, cible, annulable: ANNULABLES_IMPOSES[nom] },
      { acteur, ou: this.ou(visee.entree.ou?.episode) }, MODULE_SOCLE);
    const b = bascules(this.seance.journal, suite(this.seance.journal, { rang: this.rang, entree, public: null, pliee: true }));
    if (nom === 'annuler') this.repliable(cible, b);
    else if (b.some((x) => sousLaBase(this.seance.etats, x))) refuser(REFUS_ENTREE_TROP_ANCIENNE, 'Cette entrée est trop ancienne : corrigez à la main.');
    const etats = this.seance.etats;
    const { id } = this.poser(entree, null).entree;
    const touches = new Set(b.flatMap((x) => x.ecarts.map((e) => e.espace)));
    this.verifier(etats, touches);
    this.migrer(touches);
    return id;
  }

  remettre(espaces: string[], repere: string, acteur: ActeurEntree): string {
    for (const e of espaces) {
      if (e === 'fil') refuser('espace_interdit', 'Le fil de la séance ne se remet pas : il porte les participants et les épisodes.', 'espaces');
      if (!documentDe(this.seance.etats, e)) refuser('espace_inconnu', `« ${e} » n'existe pas dans cette séance.`, 'espaces');
    }
    const episodes = [...new Set(espaces.filter((e) => e.startsWith('episode:')))];
    if (episodes.length > 1) refuser('repere_ambigu', 'On remet un épisode à la fois.', 'espaces');
    const episode = this.episodeDe(episodes[0] ?? espaces.find((e) => this.episodeDe(e) !== undefined) ?? '');
    const p = porteuseDuRepere(this.seance.journal, repere, episode);
    if (!p) return refuser('repere_inconnu', 'Rien à remettre : ce moment n\'a pas encore été joué.', 'repere');
    for (const e of espaces) {
      const doc = this.seance.etats[e]!;
      if (doc.pli !== null && p.rang <= doc.pli_rang) refuser(REFUS_ENTREE_TROP_ANCIENNE, 'Ce moment est trop ancien : corrigez à la main.');
    }
    const avant = this.seance.etats;
    const id = this.poserSocle('remettre', { espaces, repere }, { annulable: ANNULABLES_IMPOSES.remettre }, { acteur, ou: this.ou(episode) }).entree.id;
    this.verifier(avant, espaces);
    for (const e of espaces) this.touches.add(e);
    this.migrer(espaces);
    return id;
  }

  // ---- The kinds of the core.

  jouerSocle(nom: string, c: Recue, mere: string | undefined): string {
    if (c.acteur.role === 'joueur' && mere === undefined) refuser(REFUS_JOUEUR, '');
    if (!(COMMANDES_SOCLE as readonly string[]).includes(nom)) refuser('commande_inconnue', `« ${c.sorte} » n'existe pas.`);
    const commande = nom as CommandeSocle;
    if (mere !== undefined && SEULES.includes(commande)) refuser('geste_interdit', 'Cette commande se joue seule, pas dans un geste.');
    for (const champ of ['espace', 'remplace', 'cause'] as const) if (c[champ] !== undefined) refuser('champ_interdit', `Cette commande ne porte pas « ${champ} ».`, champ);
    if (commande === 'ouvrir' ? this.fil !== undefined : this.fil === undefined) {
      refuser(this.fil ? 'seance_deja_ouverte' : 'seance_non_ouverte', this.fil ? 'La séance est déjà ouverte.' : 'La séance n\'est pas ouverte.');
    }
    const schema: z.ZodType = schemasCommandesSocle[commande];
    // The commands of a gesture are read one by one, each on the state the previous one left.
    const d = commande === 'geste' ? this.lireGeste(c) : this.donnees(schema, FORME_SOCLE, c);
    const { acteur } = c;
    switch (commande) {
      case 'annuler': case 'retablir': return this.defaire(commande, d.cible as string, acteur);
      case 'remettre': return this.remettre(d.espaces as string[], d.repere as string, acteur);
      case 'corriger': return this.corriger(d as { espace: string; chemin: string; delta?: number; valeur?: unknown }, acteur, mere);
      case 'migrer': return this.migrerSurDemande(d as { espace: string; de: number; vers: number }, acteur);
      case 'geste': return this.geste(d as { commandes: z.infer<typeof schemaCommandeEnvoyee>[] }, acteur);
      case 'episode_creer': return this.naitreEpisode(d as EpisodeCreer, acteur, mere);
      case 'participant_ajouter': return this.naitreParticipant(d as ParticipantAjouter, acteur, mere);
      default: return this.deciderSocle(commande, d, c, mere);
    }
  }

  lireGeste(c: Recue): Record<string, unknown> {
    if (c.forme !== FORME_SOCLE) refuser('forme_perimee', 'Cette page est d\'une autre version que la séance : rechargez-la.', 'forme');
    const lu = schemasCommandesSocle.geste.safeParse(c.donnees);
    if (!lu.success) refuser('donnees_invalides', lu.error!.issues[0]!.message, `/${lu.error!.issues[0]!.path.join('/')}`);
    return lu.data as Record<string, unknown>;
  }

  corriger(d: { espace: string; chemin: string; delta?: number; valeur?: unknown }, acteur: ActeurEntree, mere: string | undefined): string {
    const { espace, chemin } = d;
    const doc = documentDe(this.seance.etats, espace);
    if (!doc) return refuser('espace_inconnu', `« ${espace} » n'existe pas dans cette séance.`, 'espace');
    const g = Object.hasOwn(d, 'delta') ? 'nombre' as const : 'valeur' as const;
    const ouvert = this.regles.modules.get(doc.module)?.chemins.some((o) => o.mj === true && o.g === g && cheminCorrespond(o.chemin, chemin));
    if (!ouvert) refuser('chemin_ferme', 'Ce champ ne se corrige pas à la main.', 'chemin');
    this.migrer([espace]);
    const avant = this.seance.etats;
    const etat = documentDe(avant, espace)!.etat;
    const ecart: Ecart = g === 'nombre' ? { espace, chemin, g, delta: d.delta! } : { espace, chemin, g, apres: d.valeur };
    const essai = appliquerEcart(etat, ecart);
    if ('impossible' in essai) refuser('chemin_impossible', 'Ce champ n\'existe pas dans cet état.', 'chemin');
    const l = this.poserSocle('corriger', { ...d }, { annulable: 'toujours', ecarts: [ecart], ...(mere === undefined ? {} : { cause: mere }) }, { acteur, ou: this.ou(this.episodeDe(espace)) });
    this.verifier(avant, [espace]);
    return l.entree.id;
  }

  migrerSurDemande(d: { espace: string; de: number; vers: number }, acteur: ActeurEntree): string {
    const doc = documentDe(this.seance.etats, d.espace);
    const m = doc && this.regles.modules.get(doc.module);
    if (!doc || !m) return refuser('espace_inconnu', `« ${d.espace} » n'existe pas dans cette séance.`, 'espace');
    if (doc.forme !== d.de || m.forme !== d.vers || d.de >= d.vers) refuser('forme_perimee', 'Cet état n\'est pas à la forme annoncée.', 'de');
    this.migrer([d.espace], acteur);
    return this.lignes.at(-1)!.entree.id;
  }

  /**
   * Several commands as ONE gesture (§ 3.5): an empty mother, then each command on the state the one before left, all daughters.
   * The mother is as hard to undo as the hardest of them.
   */
  geste(d: { commandes: z.infer<typeof schemaCommandeEnvoyee>[] }, acteur: ActeurEntree): string {
    const debut = this.lignes.length;
    const mere = this.poserSocle('geste', d as unknown as Record<string, unknown>, { annulable: 'toujours', dit: { modele: 'socle.geste', donnees: { sortes: d.commandes.map((x) => x.sorte) } } }, { acteur, ou: this.ou() });
    for (const x of d.commandes) {
      if (x.cause !== undefined) refuser('champ_interdit', 'Dans un geste, une commande ne nomme pas une autre cause.', 'cause');
      const { pour, ...reste } = x;
      if (pour !== undefined) this.connu(pour);
      this.jouer({ ...reste, acteur: pour === undefined ? acteur : { ...acteur, pour } }, mere.entree.id);
    }
    const filles = this.lignes.slice(debut + 1).map((l) => l.entree).filter((e) => e.sorte !== `${MODULE_SOCLE}:migrer`);
    const annulable = (['jamais', 'dernier', 'repere'] as const).find((a) => filles.some((e) => e.annulable === a)) ?? 'toujours';
    const episodes = new Set(filles.map((e) => e.ou?.episode));
    const episode = episodes.size === 1 ? [...episodes][0] : undefined;
    const finale: LigneLue = { ...mere, entree: { ...mere.entree, annulable, ...(episode === undefined ? {} : { ou: { ...mere.entree.ou, episode } }) } };
    this.lignes[debut] = finale;
    this.seance = { ...this.seance, journal: this.seance.journal.map((l) => (l === mere ? finale : l)) };
    return mere.entree.id;
  }

  /** The deltas that bring a participant in (§ 4.2): its line in the thread, and its document as its entity module makes it. */
  naissance(p: ParticipantAjouter, hasard: Hasard): Ecart[] {
    const fil = this.fil;
    const m = this.regles.modules.get(this.regles.genres.get(p.genre) ?? '');
    if (!m || m.role !== 'entite') return refuser('genre_inconnu', `Aucun outil actif ne connaît les participants « ${p.genre} ».`, 'genre');
    const pris = new Set(Object.values(fil?.participants ?? {}).map((x) => x.pid));
    let pid = hasard.cle();
    while (pris.has(pid)) pid = hasard.cle();
    const ligne: ParticipantFil = { nom: p.nom, genre: p.genre, pid, portee: p.portee, episode: p.episode ?? null, source: p.source, retire: false, sorti: null };
    return [
      { espace: 'fil', chemin: `/participants/${p.cle}`, g: 'valeur', apres: ligne },
      { espace: `entite:${p.cle}`, chemin: '', g: 'valeur', apres: m.vide(p.amorce, this.regles.systeme(m.cle)) },
    ];
  }

  naitreParticipant(p: ParticipantAjouter, acteur: ActeurEntree, mere: string | undefined): string {
    if (Object.hasOwn(this.fil!.participants, p.cle)) refuser('participant_existe', `« ${p.cle} » est déjà dans la séance.`, 'cle');
    if (p.episode !== undefined && this.fil!.episodes[p.episode]?.statut !== 'en_cours') refuser('episode_inconnu', 'Cet épisode n\'est pas en cours.', 'episode');
    this.migrer(['fil']);
    const avant = this.seance.etats;
    const h = compterHasard(this.ecriture.hasard);
    const ecarts = this.naissance(p, h.hasard);
    const l = this.poserSocle('participant_ajouter', { ...p }, {
      annulable: 'dernier', ecarts, dit: { modele: 'socle.participant_ajouter', donnees: { cle: p.cle, nom: p.nom, genre: p.genre } }, ...(mere === undefined ? {} : { cause: mere }),
    }, { acteur, ou: this.ou(p.episode), cles: h.noms() });
    this.verifier(avant, ['fil', `entite:${p.cle}`]);
    return l.entree.id;
  }

  /**
   * An episode is born (§ 5.2): its module reads the element, or nothing when it is improvised, and returns its state and its
   * participants. One entry creates the episode, with the settings given to those who were there; one daughter per newcomer.
   * Undoing it takes everything back, as long as nothing was played in the episode since.
   */
  naitreEpisode(d: EpisodeCreer, acteur: ActeurEntree, mere: string | undefined): string {
    const fil = this.fil!;
    if (Object.hasOwn(fil.episodes, d.cle)) {
      refuser('episode_existe', fil.episodes[d.cle]!.statut === 'fini' ? 'Cet épisode est fini. Pour le reprendre, annulez sa clôture.' : 'Cet épisode est déjà ouvert.', 'cle');
    }
    if (!/^[a-z0-9][a-z0-9.-]*$/.test(d.cle)) refuser('cle_invalide', 'La clé d\'un épisode s\'écrit en minuscules, chiffres, points et tirets.', 'cle');
    const m = this.regles.modules.get(d.module);
    if (!m || m.role !== 'episode' || !m.naitre) return refuser('module_inconnu', `Aucun outil actif ne mène les épisodes « ${d.module} ».`, 'module');
    const element = 'element' in d ? this.regles.element(d.element) : undefined;
    if ('element' in d && !element) refuser('element_inconnu', `« ${d.element} » n'est pas dans la préparation.`, 'element');
    const faute = (detail: string): never => { throw new FauteModule('decision_invalide', m.cle, `naitre: ${detail}`); };

    const h = compterHasard(this.ecriture.hasard);
    const lu = this.lire(m.cle);
    const ne: Naissance = m.naitre(lu, element ?? null, h.hasard);
    const f = this.frontiere(m.cle, 'episode');
    garderDes(f, [], h.reels());
    // The title the GM gave to the prepared one comes first (`rangement.ts`).
    const titre = ('element' in d ? titreDonne(fil, d.element) : undefined) ?? ne.titre ?? ('titre' in d ? d.titre : faute('a prepared episode has a title'));
    for (const cle of ne.deja) if (!lu.participant(cle)) faute(`« ${cle} » is not in the session`);
    for (const p of ne.participants) {
      if (lu.participant(p.cle)) faute(`« ${p.cle} » is already in the session: it belongs in \`deja\``);
      if (this.regles.genres.get(p.genre) !== p.module) faute(`« ${p.cle} »: the kind ${p.genre} is not one of ${p.module}`);
    }
    const reglages = ne.ecarts ?? [];
    for (const e of reglages) {
      if (!ne.deja.some((cle) => e.espace === `entite:${cle}`) || !ecartPermis(f, e)) throw new FauteModule('ecart_interdit', m.cle, `naitre: ${e.g} ${e.espace} ${e.chemin}`);
    }
    // One alias each, whatever the table sees today: a shape shown later already has its name in this episode.
    const alias = Object.fromEntries([...ne.participants.map((p) => p.cle), ...ne.deja].map((cle) => [cle, h.hasard.cle()]));
    const ligne: EpisodeFil = {
      module: m.cle, titre, scene: ('scene' in d ? d.scene : undefined) ?? fil.scene, statut: 'en_cours', element: 'element' in d ? d.element : null, alias,
    };
    this.migrer(['fil', ...reglages.map((e) => e.espace)]);
    const avant = this.seance.etats;
    const ou = this.ou(d.cle);
    const tete = this.poserSocle('episode_creer', { ...d }, {
      annulable: 'dernier', dit: { modele: 'socle.episode_creer', donnees: { cle: d.cle, module: m.cle, titre } }, ...(mere === undefined ? {} : { cause: mere }),
      ecarts: [
        { espace: 'fil', chemin: `/episodes/${d.cle}`, g: 'valeur', apres: ligne },
        { espace: `episode:${d.cle}`, chemin: '', g: 'valeur', apres: ne.etat },
        ...reglages,
      ],
    }, { acteur, ou, cles: h.noms() }).entree.id;
    this.verifier(avant, ['fil', `episode:${d.cle}`, ...reglages.map((e) => e.espace)]);
    for (const p of ne.participants) {
      const lue = schemasCommandesSocle.participant_ajouter.safeParse({
        cle: p.cle, genre: p.genre, nom: p.nom, portee: p.portee, source: p.source, amorce: p.amorce, ...(p.portee === 'episode' ? { episode: d.cle } : {}),
      });
      if (!lue.success) return faute(`« ${p.cle} »: ${lue.error.issues[0]!.message}`);
      this.naitreParticipant(lue.data, acteur, tete);
    }
    return tete;
  }

  /** The other kinds of the core: decided on the thread by the decider handed in the rules, held to the core's own border. */
  deciderSocle(nom: CommandeSocle, donnees: Record<string, unknown>, c: Recue, mere: string | undefined): string {
    const { socle } = this.regles;
    if (!socle) return refuser('commande_inconnue', `« ${c.sorte} » n'existe pas dans cette séance.`);
    const cle = [donnees.cle, donnees.participant].find((x): x is string => typeof x === 'string');
    const episode = nom === 'episode_clore' ? cle : cle === undefined ? undefined : this.episodeDe(`entite:${cle}`);
    if (nom === 'episode_clore' && !Object.hasOwn(this.fil!.episodes, cle!)) refuser('episode_inconnu', 'Cet épisode n\'est pas dans la séance.', 'cle');
    const ou = this.ou(episode);
    const l: LectureSocle = {
      ...this.lire(MODULE_SOCLE), systeme: undefined, le: this.ecriture.le, apport: this.ecriture.apport,
      naissance: (p, hasard) => this.naissance(p, hasard),
      naissanceFil: (amorce) => {
        const m = this.regles.modules.get(MODULE_FIL);
        if (!m) throw new Error('The rules of a session hold the module of the thread.');
        return [{ espace: 'fil', chemin: '', g: 'valeur', apres: m.vide(amorce, this.regles.systeme(m.cle)) }];
      },
    };
    const h = compterHasard(this.ecriture.hasard);
    const d = socle.decider(l, geler({ sorte: c.sorte, forme: FORME_SOCLE, donnees, acteur: c.acteur, ou }), h.hasard);
    if ('refus' in d) throw new Refuse(d.refus);
    const f = this.frontiere(MODULE_SOCLE, 'fil');
    garderDes(f, d.entrees, h.reels());
    const vises = [...(Array.isArray(donnees.participants) ? donnees.participants as string[] : []), ...(cle === undefined ? [] : [cle])];
    const impose = (ANNULABLES_IMPOSES as Partial<Record<CommandeSocle, Annulable>>)[nom];
    if (d.entrees.length === 0 || d.suites?.length) throw new FauteModule('decision_invalide', MODULE_SOCLE, `${c.sorte}: at least one entry, and nothing that follows`);
    this.migrer(d.entrees.flatMap((e) => e.ecarts.map((x) => x.espace)));
    const avant = this.seance.etats;
    let tete = '';
    const touches = new Set<string>();
    for (const [i, e] of d.entrees.entries()) {
      if (e.sorte !== c.sorte || e.regles !== REGLES_SOCLE || e.forme !== FORME_SOCLE || e.public || (impose !== undefined && e.annulable !== impose)) {
        throw new FauteModule('decision_invalide', MODULE_SOCLE, `${c.sorte}: not the entry this kind writes`);
      }
      const cause = i === 0 ? mere : tete;
      const entree = this.composer({ ...e, ...(cause === undefined ? {} : { cause }) }, { acteur: c.acteur, ou, cles: i === 0 ? h.noms() : [] }, MODULE_SOCLE);
      garderEntree(f, entree, (x) => ecartPermisAuSocle(f, nom, vises, x));
      // The entry that opens an evening is of that evening: it says so once folded.
      const soiree = nom === 'soiree_ouvrir' ? soireeOuverte(entree.ecarts) : undefined;
      const ligne = this.poser(soiree === undefined ? entree : { ...entree, ou: { ...entree.ou, soiree } }, null);
      if (i === 0) tete = ligne.entree.id;
      for (const x of entree.ecarts) touches.add(x.espace);
    }
    this.verifier(avant, touches);
    return tete;
  }

  /** Closes the work: each document that moved takes ONE version, however many commands moved it. */
  finir(depart: Seance): Applique {
    const etats: Record<string, EtatPaquet> = { ...this.seance.etats };
    for (const e of this.touches) etats[e] = { ...etats[e]!, version: (depart.etats[e]?.version ?? 0) + 1 };
    return { seance: { ...this.seance, etats }, lignes: this.lignes, touches: [...this.touches], dernierN: this.n, compteChange: this.compteChange };
  }
}

/** The evening a delta of the thread opens, if one does. */
function soireeOuverte(ecarts: readonly Ecart[]): number | undefined {
  const n = ecarts.map((e) => /^\/soirees\/([1-9][0-9]*)$/.exec(e.chemin)?.[1]).find((x) => x !== undefined);
  return n === undefined ? undefined : Number(n);
}

/** Reads what a player sent (§ 10.3): their names become keys, and nothing internal comes from them. */
function lireJoueur(cycle: Cycle, brute: unknown): Recue {
  const non = (): never => refuser(REFUS_JOUEUR, '');
  const { fil, regles, auteur } = cycle;
  const lue = schemaCommandeJoueur.safeParse(brute);
  if (!lue.success || !fil) return non();
  const { sorte, forme, donnees, pour } = lue.data;
  const [module = '', nom = ''] = sorte.split(':');
  const commandes = regles.modules.get(module)?.commandes;
  const def = commandes && Object.hasOwn(commandes, nom) ? commandes[nom] : undefined;
  if (!def || def.joueur !== true || !def.schema.safeParse(donnees).success) return non();
  const cle = cleDeRef(fil, pour);
  if (cle === null || !auteur.tenus?.includes(cle)) return non();
  const { entrees } = cycle.compte;
  if (contient(donnees, (t) => Object.hasOwn(fil.participants, t) || Object.hasOwn(cycle.seance.etats, t) || entrees.has(t))) return non();
  const traduites = parcourirRefs(def.schema, donnees, (ref) => cleDeRef(fil, ref) ?? non()) as Record<string, unknown>;
  return { sorte, forme, donnees: traduites, acteur: { compte: auteur.compte, role: 'joueur', pour: cle, porte: auteur.porte } };
}

/** Reads what a GM sent (§ 11.5). */
function lireMj(cycle: Cycle, brute: unknown): Recue {
  const lue = schemaCommandeEnvoyee.safeParse(brute);
  if (!lue.success) return refuser('commande_invalide', lue.error.issues[0]!.message, `/${lue.error.issues[0]!.path.join('/')}`);
  const { pour, ...reste } = lue.data;
  if (pour !== undefined) cycle.connu(pour);
  const { compte, role, porte } = cycle.auteur;
  return { ...reste, acteur: { compte, role, porte, ...(pour === undefined ? {} : { pour }) } };
}

/**
 * Plays a batch, all or nothing (§ 5.1, § 11.5). `commandes` are what was RECEIVED: the core reads them by the schema of a GM
 * or of a player. Refused, it returns the refusal and nothing else has happened; a player only ever learns `refuse`.
 *
 * It throws `FauteModule` when a module broke its contract: nothing has happened either, and it is not the caller's doing.
 *
 * What it leaves to the caller: the status of the session, the lease, the expected versions, the token of the gesture, and
 * who holds whom.
 */
export function appliquerLot(seance: Seance, regles: Regles, auteur: Auteur, commandes: readonly unknown[], ecriture: Ecriture): Resultat {
  const joueur = auteur.role === 'joueur';
  const cycle = new Cycle(seance, regles, auteur, ecriture);
  let i = 0;
  try {
    if (commandes.length === 0 || commandes.length > (joueur ? MAX_COMMANDES_JOUEUR : MAX_COMMANDES_LOT)) refuser('lot_invalide', 'Ce lot est vide ou trop long.');
    for (const doc of Object.values(seance.etats)) {
      const m = regles.modules.get(doc.module);
      if (m && doc.forme > m.forme) refuser('page_perimee', 'La séance est d\'une version plus récente : rechargez la page.');
    }
    for (; i < commandes.length; i++) cycle.jouer((joueur ? lireJoueur : lireMj)(cycle, enJson(commandes[i] ?? null)));
    return cycle.finir(seance);
  } catch (e) {
    if (!(e instanceof Refuse)) throw e;
    return joueur ? { refus: { code: REFUS_JOUEUR, raison: '' } } : { refus: e.refus, commande: i };
  }
}

/** Plays one command (§ 5.1). */
export const appliquer = (seance: Seance, regles: Regles, auteur: Auteur, commande: unknown, ecriture: Ecriture): Resultat =>
  appliquerLot(seance, regles, auteur, [commande], ecriture);

/** An entry brought back by a device, as texts (§ 11.4). `formes`: the shapes of the modules of its lease. */
export interface EntreeRecue { bail: string; n: number; texte: string; public: string | null; recuLe: string; formes?: Readonly<Record<string, number>> }
/** What became of it: the row to file, folded or not, and the texts to store when it could not be read. */
export interface Recu { seance: Seance; ligne: Ligne; touches: string[]; refus: string | null; repli: RepliEntreeIllisible | null; compteChange: boolean }

/**
 * Files an entry already PLAYED elsewhere (§ 11.4, step 3): it decides nothing again and never refuses. One that does not
 * read is kept as it came, under the reserved kind; one that does not fold is kept with `pliee` false and why, none of its
 * effects counting; the next ones go on. A document its module refuses is kept with its alert.
 */
export function recevoir(seance: Seance, regles: Regles, r: EntreeRecue): Recu {
  const rang = (seance.journal.at(-1)?.rang ?? 0) + 1;
  const lire = (texte: string): unknown => { try { return JSON.parse(texte); } catch { return undefined; } };
  const lu = schemaEntree.safeParse(lire(r.texte));
  const attendu = `${r.bail}.${r.n}`;
  const faux = !lu.success ? 'The envelope of the entry does not read.'
    : lu.data.sorte === SORTE_ILLISIBLE ? 'The kind is reserved.'
    : lu.data.id !== attendu ? `The entry names itself ${lu.data.id}, not ${attendu}.`
    : compter(seance.journal).entrees.has(attendu) ? 'An entry of this name is already filed.' : null;
  if (!lu.success || faux !== null) {
    const ligne: Ligne = { rang, illisible: true };
    const repli = repliEntreeIllisible({ bail: r.bail, n: r.n, texte: r.texte, recuLe: r.recuLe, refus: faux! });
    return { seance: { ...seance, journal: suite(seance.journal, ligne) }, ligne, touches: [], refus: repli.refus, repli, compteChange: false };
  }
  const part = schemaPartPublique.safeParse(r.public === null ? null : lire(r.public));
  const ligne: LigneLue = { rang, entree: lu.data, public: part.success ? part.data : null, pliee: true };
  const plie = plierLigne(seance, ligne, regles, r.formes);
  if ('impossible' in plie) {
    const gardee: LigneLue = { ...ligne, pliee: false };
    return { seance: { ...seance, journal: suite(seance.journal, gardee) }, ligne: gardee, touches: [], refus: plie.impossible.slice(0, 500), repli: null, compteChange: false };
  }
  const { journal } = plie;
  const etats: Record<string, EtatPaquet> = { ...valider(seance.etats, plie.etats, plie.touches, regles).etats };
  for (const e of plie.touches) etats[e] = { ...etats[e]!, version: (seance.etats[e]?.version ?? 0) + 1 };
  const compteChange = plie.bascules.length > 0 || ligne.entree.sorte === `${MODULE_SOCLE}:remettre`;
  return { seance: { etats, journal }, ligne, touches: [...plie.touches], refus: null, repli: null, compteChange };
}

/**
 * Reads the rows of a journal back into memory, from a package or from the base: a row whose entry does not read keeps its
 * rank and has no effect. `pliee` absent means folded. `sorte` is the COLUMN: the reserved kind wins over an entry that
 * reads but was filed under another name than its own.
 */
export function lireJournal(lignes: readonly { rang: number; entree: unknown; public: unknown; pliee?: boolean; sorte?: string }[]): readonly Ligne[] {
  return lignes.map((l): Ligne => {
    const lu = schemaEntree.safeParse(l.entree);
    if (!lu.success || l.sorte === SORTE_ILLISIBLE) return { rang: l.rang, illisible: true };
    const part = schemaPartPublique.safeParse(l.public);
    return { rang: l.rang, entree: lu.data, public: part.success ? part.data : null, pliee: l.pliee ?? true };
  });
}

/** The durable actions of a journal with whether each is still to propose (§ 4.4), for `seance_durables`. */
export const durablesDuJournal = (journal: readonly Ligne[]): { entree: string; n: number; participant: string; compte: boolean }[] =>
  journal.filter(estLue).filter((l) => l.pliee).flatMap((l) => (l.entree.durables ?? [])
    .map((d) => ({ entree: l.entree.id, n: d.n, participant: d.participant, compte: durableCompte(compter(journal), l, d) })));
