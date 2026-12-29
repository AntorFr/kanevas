import { z } from 'zod';

import type { Commande, Decision, DefCommande, EntreeDecidee, Hasard, Lecture, ModuleSeance, Refus } from './contrat.js';
import { direFil } from './dire.js';
import type { Ecart } from './ecarts.js';
import {
  artefactDe, avancer, calquer, compter, coteJoueurs, couperSons, de, departArtefact, ecranActuel, elementDe, elementsDe, jouerEffets,
  miseEnPlaceDe, montrer, nomFichier, nomPublic, poser, reglerArtefact, rendreOutil, retirerOrdreDe, segment, sonner, sorteFil,
  type ChoixJet, type EffetsJoues, type Fait, type OutilFil, type PreparationFil,
} from './effets.js';
import {
  MODULE_FIL, MOTIF_NOM_TIRE, schemaCleParticipant, schemaJetPublic,
  type Annulable, type De, type Jet, type JetPublic, type PartLue,
} from './entree.js';
import { sansSeuil } from './liens.js';
import { estRetire, rangeSous, titreDonne } from './rangement.js';
import {
  FORME_ETAT_FIL, schemaEtatFil, schemasCommandesFil,
  type Calque, type EtatFil, type JetDemande, type LanceurJetCite, type LectureSon, type MarqueApproche, type MiseEnPlace, type Vue,
} from './types-fil.js';

/**
 * The thread of the session (session model § 8.1): the scene in play, what the players' screen shows, the sound asked, the
 * counters, the notes, the rolls of the texts. A module like the others, made FOR one session: the core hands a module its
 * elements one key at a time, and the thread also needs the scenes, the displays, the files and what each tool brings
 * (`PreparationFil`), so it is closed over them.
 *
 * It decides twenty commands. What the core decides on the thread (participants, evenings, episodes) is in `socle.ts`.
 */

/** The version of the rules of the thread, written in every entry it decides. */
export const REGLES_FIL = 1;

/**
 * What the thread starts from (`LectureSocle.naissanceFil`): the salt of the session, and who opens it. The participants
 * themselves are written after it by the core; they are here for the counters kept per person.
 */
export const schemaAmorceFil = z.strictObject({
  sel: z.string().regex(MOTIF_NOM_TIRE),
  participants: z.array(z.strictObject({ cle: schemaCleParticipant, genre: z.string().min(1).max(64) })).optional(),
});
/** What the thread starts from. */
export type AmorceFil = z.infer<typeof schemaAmorceFil>;

/** What a player reads beside the players' screen (`vuePour`): the rolls that wait for them. Never the number to reach. */
export interface VueJoueurFil { jets: { nom: string; qui: string; libelle: string }[] }

// ---- What the table reads of an entry (§ 3.2).

const nomTire = z.string().regex(MOTIF_NOM_TIRE);
const partie = <M extends string, D extends z.ZodType>(modele: M, donnees: D) => z.strictObject({ modele: z.literal(modele), donnees });
/** A roll the table heard: its label and its dice. Never a threshold, a bonus, nor the roll of an opponent. */
export const schemaPublicJet = partie('fil.jet', z.strictObject({ libelle: z.string().min(1).max(200), jet: schemaJetPublic }));
/** A find: its hidden name as long as it has one, and who found it when the table may know. */
export const schemaPublicTrouvaille = partie('fil.trouvaille', z.strictObject({ nom: z.string().min(1).max(200), par: nomTire.nullable() }));
/** A move of a counter the players see. */
export const schemaPublicCompteur = partie('fil.compteur', z.strictObject({
  nom: z.string().min(1).max(200), delta: z.int().optional(), valeur: z.int().optional(), qui: nomTire.optional(),
}));

/** The commands of the thread, as the core reads them (§ 5.1). */
const COMMANDES: Record<keyof typeof schemasCommandesFil, DefCommande> = {
  ...Object.fromEntries(Object.entries(schemasCommandesFil).map(([nom, schema]) => [nom, { forme: 1, schema }])) as Record<keyof typeof schemasCommandesFil, DefCommande>,
  trouvaille: { forme: 1, schema: schemasCommandesFil.trouvaille, public: { table: schemaPublicTrouvaille } },
  compteur: { forme: 1, schema: schemasCommandesFil.compteur, public: { table: schemaPublicCompteur } },
  jet_cite: { forme: 1, schema: schemasCommandesFil.jet_cite, public: { table: schemaPublicJet } },
  jet_libre: { forme: 1, schema: schemasCommandesFil.jet_libre, joueur: true, public: { table: schemaPublicJet } },
  // What completes a roll names it by the name the roll drew: the core finds its entry, nobody cites an entry id.
  jet_completer: {
    forme: 1, schema: schemasCommandesFil.jet_completer, joueur: true, public: { table: schemaPublicJet },
    suit: { champ: 'jet', sortes: [`${MODULE_FIL}:jet_cite`] },
  },
};

// ---- Dice.

/** Rolls a formula die by die. `garder`: the best or the worst `n` count, the others stay written as set aside. */
function lancerDes(formule: string, hasard: Hasard, garder?: { n: number; sens: 'haut' | 'bas' }): { des: De[]; somme: number; n: number; faces: number; plus: number } {
  const lu = /^([1-9][0-9]?)d([0-9]+)([+-][0-9]+)?$/.exec(formule);
  if (!lu) throw new Error(`Not a dice formula: ${formule}`);
  const [n, faces, plus] = [Number(lu[1]), Number(lu[2]), Number(lu[3] ?? 0)];
  const valeurs = Array.from({ length: n }, () => Math.floor(hasard.reel() * faces) + 1);
  const rangs = valeurs.map((_, i) => i).sort((a, b) => (garder?.sens === 'bas' ? valeurs[a]! - valeurs[b]! : valeurs[b]! - valeurs[a]!) || a - b);
  const gardes = new Set(garder ? rangs.slice(0, garder.n) : rangs);
  const des = valeurs.map((valeur, i) => ({ faces, valeur, garde: gardes.has(i) }));
  return { des, somme: des.reduce((s, d) => s + (d.garde ? d.valeur : 0), 0), n, faces, plus };
}

/** The formula of an entry, `2d6+1`; nothing when no formula says this roll (dice set aside, a bonus out of its pattern). */
const formuleDe = (n: number, faces: number, bonus: number): string | undefined =>
  (Math.abs(bonus) > 999 ? undefined : `${n}d${faces}${bonus === 0 ? '' : bonus > 0 ? `+${bonus}` : bonus}`);

const sansSys = (sys: Record<string, unknown> | undefined): { sys?: Record<string, unknown> } => (sys && Object.keys(sys).length > 0 ? { sys } : {});

// ---- Deciding.

interface Suite { ecarts?: Ecart[]; ordres?: EffetsJoues['ordres']; jets?: Jet[]; dit: { modele: string; donnees: Record<string, unknown> }; annulable?: Annulable; table?: PartLue | null }

const refus = (code: string, raison: string, champ?: string): { refus: Refus } => ({ refus: { code, raison, ...(champ === undefined ? {} : { champ }) } });

/** The one entry a command of the thread writes. */
function ecrire(c: Commande, s: Suite): Decision {
  const entree: EntreeDecidee = {
    sorte: c.sorte, forme: c.forme, regles: REGLES_FIL, donnees: c.donnees, ecarts: s.ecarts ?? [], dit: s.dit, annulable: s.annulable ?? 'toujours',
    ...(s.jets ? { jets: s.jets } : {}), ...(s.ordres?.length ? { ordres: s.ordres } : {}), ...(s.table ? { public: { table: s.table } } : {}),
  };
  return { entrees: [entree] };
}

/** An effect a command asks alone: refused when it means nothing, written otherwise. */
const seul = (c: Commande, fait: Fait, dit: (f: Extract<Fait, { ecarts: Ecart[] }>) => Suite['dit'], table?: PartLue | null): Decision =>
  ('refus' in fait ? fait : ecrire(c, {
    ecarts: fait.ecarts, ...(fait.ordres ? { ordres: fait.ordres } : {}), dit: dit(fait), annulable: fait.cree ? 'dernier' : 'toujours', ...(table ? { table } : {}),
  }));

/** The title of an episode, open or only prepared. */
const titreEpisode = (p: PreparationFil, etat: EtatFil, cle: string): string => {
  const titre = de(etat.episodes, cle)?.titre ?? titreDonne(etat, cle) ?? p.elements.find((e) => e.cle === cle)?.donnees.titre;
  return typeof titre === 'string' ? titre : cle;
};

/** What the GM calls a view: written in the entry, so that the journal still reads when the preparation has changed. */
function nommerVue(p: PreparationFil, etat: EtatFil, vue: Vue): Record<string, unknown> {
  switch (vue.genre) {
    case 'rien': return {};
    case 'image': return { nom: vue.titre ?? elementsDe(p, 'image').find((e) => e.donnees.fichier === vue.image)?.donnees.titre ?? nomFichier(p, vue.image) };
    case 'portrait': return vue.participant !== undefined ? { qui: vue.participant } : { nom: de(p.fiches, vue.fiche!)?.nom ?? vue.fiche };
    case 'titre': return { nom: vue.texte };
    case 'compteur': return { nom: elementDe(p, 'compteur', vue.sur)?.donnees.nom ?? vue.sur };
    case 'carte': return { nom: vue.carte };
    case 'episode': return { nom: titreEpisode(p, etat, vue.episode) };
    case 'artefact': return { nom: artefactDe(p, vue.artefact)?.manifeste.nom ?? vue.artefact };
    case 'outil': { const rendu = rendreOutil(p, vue.module, vue.reglages); return 'nom' in rendu ? { nom: rendu.nom } : {}; }
  }
}

function nommerCalque(p: PreparationFil, etat: EtatFil, calque: Calque): string {
  switch (calque.genre) {
    case 'suivi': return elementDe(p, 'suivi', calque.suivi)?.donnees.titre ?? calque.suivi;
    case 'compteur': return elementDe(p, 'compteur', calque.sur)?.donnees.nom ?? calque.sur;
    case 'alerte': return 'Alerte';
    case 'annonce': return `Annonce « ${calque.texte} »`;
    case 'episode': return titreEpisode(p, etat, calque.episode);
  }
}

const avecSautes = (joues: EffetsJoues): Record<string, unknown> => (joues.sautes.length > 0 ? { sautes: joues.sautes } : {});

/** Whether the roll of this participant may be told to the table: its player rolled it, or the players play it. */
const jetLisible = (p: PreparationFil, l: Lecture<unknown>, etat: EtatFil, c: Commande, qui: string): boolean =>
  c.acteur.role === 'joueur' || coteJoueurs(p, { cle: qui, genre: de(etat.participants, qui)?.genre ?? '' }, l.etat(`entite:${qui}`));

/** The public part of a roll, `null` when the table must not know of it. */
function publierJet(p: PreparationFil, l: Lecture<unknown>, etat: EtatFil, c: Commande, qui: string | undefined, libelle: string, jet: Pick<Jet, 'des' | 'total' | 'source'>): PartLue | null {
  if (qui === undefined || !jetLisible(p, l, etat, c, qui)) return null;
  const sujet = nomPublic(l, p, qui);
  if (sujet === null || typeof jet.total !== 'number') return null;
  const lu: JetPublic = { des: jet.des ?? null, total: jet.total, source: jet.source, sujet };
  return { modele: 'fil.jet', donnees: { libelle, jet: lu } };
}

/** The label of a roll without the number to reach, for the journal and for the table. */
const libelleJet = (jet: JetDemande): string => sansSeuil(jet.libelle ?? '', jet.seuil) || jet.cle;

/** Makes the module of the thread for one session. */
export function moduleFil(p: PreparationFil): ModuleSeance<EtatFil> {
  const outilDuJet = (cle: string): (OutilFil & { jets: NonNullable<OutilFil['jets']> }) | undefined =>
    p.outils?.find((o): o is OutilFil & { jets: NonNullable<OutilFil['jets']> } => o.jets?.verifier(cle, o.systeme) === true);

  /** The setting of a scene, or the button of a text (§ 7.4). The effects are played on the state `depart`. */
  const jouer = (l: Lecture<unknown>, depart: EtatFil, action: { cle: string; donnees: { effets: readonly unknown[] } }, sansEcran = false): EffetsJoues =>
    jouerEffets(p, { ...l, etat: <T,>(espace: string) => (espace === 'fil' ? depart as T : l.etat<T>(espace)) }, action.donnees.effets, { depuis: action.cle, sansEcran, scene: depart.scene });

  const lancer = (l: Lecture<unknown>, etat: EtatFil, c: Commande): Decision => {
    const d = c.donnees as { scene: string; mise_en_place: MiseEnPlace };
    const scene = p.scenes.find((s) => s.cle === d.scene);
    if (!scene) return refus('scene_inconnue', `La scène « ${d.scene} » n’est pas dans la séance.`, 'scene');
    const action = d.mise_en_place === 'rien' ? undefined : miseEnPlaceDe(p, scene);
    const joues = action && jouer(l, { ...etat, scene: scene.cle, ecran: { ...etat.ecran, garde: null } }, action, d.mise_en_place === 'sans_ecran');
    return ecrire(c, {
      ecarts: [
        poser('/scene', scene.cle), { espace: 'fil', chemin: '/scenes_lancees', g: 'ensemble', plus: [scene.cle] }, poser('/ecran/garde', null),
        // A scene that opens on a portrait must not give back the picture of the scene before.
        ...(joues?.ecarts ?? []).filter((e) => !(e.espace === 'fil' && e.chemin.startsWith('/ecran/garde'))),
      ],
      ordres: joues?.ordres ?? [], annulable: 'dernier',
      dit: { modele: 'fil.lancer', donnees: { scene: scene.cle, titre: scene.titre, mise_en_place: d.mise_en_place, ...(joues ? avecSautes(joues) : {}) } },
    });
  };

  const agir = (l: Lecture<unknown>, etat: EtatFil, c: Commande): Decision => {
    const action = elementDe(p, 'action', c.donnees.action as string);
    if (!action) return refus('action_inconnue', `L’action « ${String(c.donnees.action)} » n’est pas dans la préparation.`, 'action');
    const joues = jouer(l, etat, action);
    if (joues.ecarts.length === 0 && joues.ordres.length === 0) return refus('sans_effet', joues.sautes[0]?.raison ?? 'Cette action ne changerait rien.', 'action');
    return ecrire(c, {
      ecarts: joues.ecarts, ordres: joues.ordres, annulable: joues.cree ? 'dernier' : 'toujours',
      dit: { modele: 'fil.agir', donnees: { action: action.cle, libelle: action.donnees.libelle, ...avecSautes(joues) } },
    });
  };

  const ecran = (etat: EtatFil, c: Commande): Decision => {
    const { vue, calques, garde } = etat.ecran;
    if (c.sorte === sorteFil('masquer')) {
      if (vue.genre === 'rien' && Object.keys(calques).length === 0) return refus('deja_masque', 'L’écran des joueurs ne montre déjà rien.');
      return ecrire(c, {
        ecarts: [...(garde === null ? [poser('/ecran/garde', ecranActuel(etat))] : []), poser('/ecran/vue', { genre: 'rien' }), poser('/ecran/calques', {})],
        dit: { modele: 'fil.masquer', donnees: {} },
      });
    }
    if (garde === null) return refus('rien_a_remettre', 'Il n’y a pas d’écran d’avant à remettre.');
    return ecrire(c, { ecarts: [poser('/ecran/vue', garde.vue), poser('/ecran/calques', garde.calques), poser('/ecran/garde', null)], dit: { modele: 'fil.remettre_ecran', donnees: {} } });
  };

  const calque = (etat: EtatFil, c: Commande): Decision => {
    const d = c.donnees as { calque: string; pose: Calque | null };
    const avant = de(etat.ecran.calques, d.calque) ?? de(etat.ecran.garde?.calques, d.calque);
    if (d.pose === null && avant === undefined) return refus('rien_a_retirer', 'Ce calque n’est pas à l’écran.', 'calque');
    const montre = d.pose ?? avant!;
    return seul(c, calquer(p, etat, d.calque, d.pose), () => ({ modele: 'fil.calque', donnees: { calque: d.calque, nom: nommerCalque(p, etat, montre), pose: d.pose !== null } }));
  };

  const son = (etat: EtatFil, c: Commande): Decision => {
    if (c.sorte === sorteFil('sons_couper')) {
      const lectures = (c.donnees.lectures as ('musique' | 'fond')[] | undefined) ?? ['musique', 'fond'];
      const joue = (lectures.includes('musique') && etat.son.musique !== null) || (lectures.includes('fond') && Object.keys(etat.son.fonds).length > 0);
      return joue ? seul(c, couperSons(lectures), () => ({ modele: 'fil.sons_couper', donnees: { lectures: [...new Set(lectures)] } })) : refus('rien_a_couper', 'Rien ne joue.');
    }
    const d = c.donnees as { lecture: LectureSon; son: string; actif?: boolean; gain_db?: number };
    if (d.actif === false && d.lecture !== 'bruitage' && !(d.lecture === 'musique' ? etat.son.musique?.son === d.son : de(etat.son.fonds, d.son) !== undefined)) {
      return refus('rien_a_couper', 'Ce son ne joue pas.', 'son');
    }
    return seul(c, sonner(p, etat, d), () => ({ modele: 'fil.son', donnees: { son: d.son, nom: nomFichier(p, d.son), lecture: d.lecture, ...(d.actif === false ? { actif: false } : {}) } }));
  };

  const compteur = (l: Lecture<unknown>, etat: EtatFil, c: Commande): Decision => {
    const d = c.donnees as { sur: string; delta?: number; valeur?: number; participant?: string };
    const element = elementDe(p, 'compteur', d.sur);
    const nom = element?.donnees.nom ?? d.sur;
    const change = d.delta !== undefined ? { delta: d.delta } : { valeur: d.valeur };
    const qui = d.participant === undefined ? undefined : nomPublic(l, p, d.participant);
    const table = element?.donnees.aux_joueurs && qui !== null ? { modele: 'fil.compteur', donnees: { nom, ...change, ...(qui === undefined ? {} : { qui }) } } : null;
    return seul(c, compter(p, etat, d), () => ({ modele: 'fil.compteur', donnees: { sur: d.sur, nom, ...change, ...(d.participant === undefined ? {} : { qui: d.participant }) } }), table);
  };

  const marque = (etat: EtatFil, c: Commande): Decision => {
    const d = c.donnees as { element: string; approche: string; marque: MarqueApproche | null };
    const obstacle = elementDe(p, 'obstacle', d.element);
    const hote = obstacle ? undefined : elementDe(p, 'hote', d.element);
    const approche = [...(obstacle?.donnees.approches ?? []), ...(obstacle?.donnees.ensuite ?? []), ...(hote?.donnees.approches ?? [])].find((a) => a.cle === d.approche);
    const cle = obstacle?.cle ?? hote?.cle;
    if (!approche || cle === undefined) return refus('approche_inconnue', `« ${d.element} » n’a pas l’approche « ${d.approche} ».`, 'approche');
    const range = de(etat.marques, cle);
    if (d.marque === null && de(range, d.approche) === undefined) return refus('rien_a_retirer', 'Cette approche n’est pas marquée.', 'marque');
    const chemin = `/marques/${segment(cle)}`;
    const titre = obstacle?.donnees.titre ?? de(p.fiches, hote!.donnees.fiche)?.nom ?? hote!.donnees.fonction ?? hote!.donnees.fiche;
    return ecrire(c, {
      ecarts: [d.marque === null ? poser(`${chemin}/${segment(d.approche)}`) : range ? poser(`${chemin}/${segment(d.approche)}`, d.marque) : poser(chemin, { [d.approche]: d.marque })],
      annulable: range ? 'toujours' : 'dernier',
      dit: { modele: 'fil.marque', donnees: { element: cle, approche: d.approche, titre, libelle: approche.libelle, marque: d.marque } },
    });
  };

  const trouvaille = (l: Lecture<unknown>, c: Commande): Decision => {
    const d = c.donnees as { trouvaille: string; par: string | null };
    const t = elementDe(p, 'trouvaille', d.trouvaille);
    if (!t) return refus('trouvaille_inconnue', `La trouvaille « ${d.trouvaille} » n’est pas dans la préparation.`, 'trouvaille');
    return ecrire(c, {
      ecarts: [poser(`/trouvailles/${segment(t.cle)}`, { par: d.par })],
      dit: { modele: 'fil.trouvaille', donnees: { trouvaille: t.cle, nom: t.donnees.nom, par: d.par } },
      table: { modele: 'fil.trouvaille', donnees: { nom: t.donnees.nom_cache ?? t.donnees.nom, par: d.par === null ? null : nomPublic(l, p, d.par) } },
    });
  };

  const artefact = (etat: EtatFil, c: Commande): Decision => {
    const d = c.donnees as { artefact: string; etat?: Record<string, unknown>; branches?: Parameters<typeof reglerArtefact>[2]['branches'] };
    const champs = Object.keys(d.etat ?? {});
    const branches = Object.entries(d.branches ?? {});
    if (champs.length === 0 && branches.length === 0) return refus('sans_effet', 'Rien à changer dans cet affichage.');
    return seul(c, reglerArtefact(p, etat, d), () => ({ modele: 'fil.artefact', donnees: {
      artefact: d.artefact, nom: artefactDe(p, d.artefact)!.manifeste.nom, champs,
      branches: branches.filter(([, b]) => b !== null).map(([x]) => x), debranches: branches.filter(([, b]) => b === null).map(([x]) => x),
    } }));
  };

  const note = (etat: EtatFil, c: Commande, hasard: Hasard): Decision => {
    if (c.sorte === sorteFil('noter')) {
      const texte = c.donnees.texte as string;
      const cle = `n-${hasard.cle()}`;
      return ecrire(c, { ecarts: [poser(`/notes/${cle}`, { texte, scene: etat.scene, soiree: c.ou.soiree ?? null })], dit: { modele: 'fil.noter', donnees: { note: cle, texte } } });
    }
    const cle = c.donnees.note as string;
    const lue = de(etat.notes, cle);
    if (!lue) return refus('note_inconnue', 'Cette note n’existe pas.', 'note');
    return ecrire(c, { ecarts: [poser(`/notes/${segment(cle)}`)], dit: { modele: 'fil.note_retirer', donnees: { note: cle, texte: lue.texte } } });
  };

  /** Where the dice of an entry were rolled, when it is not on the table: the page of the app decides offline, the server otherwise. */
  const source = (c: Commande): 'app' | 'serveur' => (c.acteur.porte === 'app' ? 'app' : 'serveur');

  const jetLibre = (l: Lecture<unknown>, etat: EtatFil, c: Commande, hasard: Hasard): Decision => {
    const d = c.donnees as { formule?: string; total?: number; sujet?: string };
    const sujet = d.sujet ?? c.acteur.pour;
    const qui = sujet === undefined ? {} : { sujet };
    let jet: Jet;
    if (d.formule !== undefined) {
      const r = lancerDes(d.formule, hasard);
      jet = { cle: 'libre', formule: d.formule, des: r.des, bonus: r.plus, total: r.somme + r.plus, source: source(c), ...qui };
    } else jet = { cle: 'libre', des: null, total: d.total!, source: 'table', ...qui };
    return ecrire(c, {
      jets: [jet], table: publierJet(p, l, etat, c, sujet, d.formule ?? 'Jet à la table', jet),
      dit: { modele: 'fil.jet_libre', donnees: { ...(sujet === undefined ? {} : { qui: sujet }), ...(d.formule === undefined ? {} : { formule: d.formule }), total: jet.total } },
    });
  };

  const jetCite = (l: Lecture<unknown>, etat: EtatFil, c: Commande, hasard: Hasard): Decision => {
    const d = c.donnees as { jet: JetDemande; sujet: string; lance: LanceurJetCite; total?: number; choix?: ChoixJet };
    const outil = outilDuJet(d.jet.cle);
    if (!outil) return refus('jet_inconnu', `Le jet « ${d.jet.cle} » n’existe pas dans ce système de jeu.`, 'jet.cle');
    const libelle = libelleJet(d.jet);
    const dit = { qui: d.sujet, libelle, seuil: d.jet.seuil };
    const commun = { cle: d.jet.cle, sujet: d.sujet, seuil: d.jet.seuil };
    // The name of the roll is drawn whoever rolls it: it is how what comes after names it.
    const nom = hasard.cle();
    if (d.lance === 'table') {
      const jet: Jet = { ...commun, des: null, total: d.total ?? null, source: 'table', ...sansSys(d.jet.sys) };
      if (d.total === undefined) {
        return ecrire(c, { ecarts: [poser(`/jets_attente/${nom}`, { jet: d.jet, sujet: d.sujet, lance: d.lance })], jets: [jet], dit: { modele: 'fil.jet_attendu', donnees: dit } });
      }
      return ecrire(c, { jets: [jet], dit: { modele: 'fil.jet_cite', donnees: { ...dit, total: d.total, source: 'table' } }, table: publierJet(p, l, etat, c, d.sujet, libelle, jet) });
    }
    const lu = { ...l, systeme: outil.systeme };
    if (!outil.jets.candidats(lu, d.jet.cle).some((x) => x.participant === d.sujet)) return refus('sujet_impossible', 'Ce jet ne se fait pas pour cette personne.', 'sujet');
    const des = outil.jets.preparer(lu, d.jet.cle, d.sujet, d.choix);
    if ('refus' in des) return refus('choix_impossible', des.refus, 'choix');
    const r = lancerDes(des.des, hasard, des.garder);
    const bonus = des.bonus + r.plus;
    const formule = des.garder ? undefined : formuleDe(r.n, r.faces, bonus);
    const jet: Jet = { ...commun, ...(formule === undefined ? {} : { formule }), des: r.des, bonus, total: r.somme + bonus, source: source(c), ...sansSys({ ...d.jet.sys, ...des.sys }) };
    return ecrire(c, { jets: [jet], dit: { modele: 'fil.jet_cite', donnees: { ...dit, total: jet.total } }, table: publierJet(p, l, etat, c, d.sujet, libelle, jet) });
  };

  const jetCompleter = (l: Lecture<unknown>, etat: EtatFil, c: Commande): Decision => {
    const d = c.donnees as { jet: string; total?: number; bonus?: number; sys?: Record<string, unknown> };
    const attente = de(etat.jets_attente, d.jet);
    const ajout = { ...(d.bonus === undefined ? {} : { bonus: d.bonus }), ...sansSys(d.sys) };
    if (attente) {
      if (d.total === undefined) return refus('total_requis', 'Il manque le total annoncé à la table.', 'total');
      const jet: Jet = { cle: attente.jet.cle, des: null, total: d.total, source: 'table', sujet: attente.sujet, seuil: attente.jet.seuil, ...sansSys({ ...attente.jet.sys, ...d.sys }), ...(d.bonus === undefined ? {} : { bonus: d.bonus }) };
      const libelle = libelleJet(attente.jet);
      return ecrire(c, {
        ecarts: [poser(`/jets_attente/${d.jet}`)], jets: [jet], table: publierJet(p, l, etat, c, attente.sujet, libelle, jet),
        dit: { modele: 'fil.jet_complete', donnees: { qui: attente.sujet, libelle, total: d.total, seuil: attente.jet.seuil, source: 'table' } },
      });
    }
    // A roll already made is known by its entry alone. The module never reads the journal: the core found the entry by the
    // drawn name (`suit`) and handed it as `cause`; without it, no cited roll that still counts drew this name.
    if (c.cause === undefined) return refus('jet_inconnu', 'Ce jet n’attend rien.', 'jet');
    if (d.total === undefined && Object.keys(ajout).length === 0) return refus('sans_effet', 'Rien à ajouter à ce jet.');
    return ecrire(c, {
      jets: [{ cle: 'complement', ...(d.total === undefined ? {} : { total: d.total }), ...ajout, source: 'table' }],
      dit: { modele: 'fil.jet_complete', donnees: { libelle: d.total === undefined ? 'Jet complété' : 'Total du jet changé', ...(d.total === undefined ? {} : { total: d.total }), ...(d.bonus === undefined ? {} : { bonus: d.bonus }) } },
    });
  };

  /** The list of the episodes as the GM tidies it: a title of its own, or out of the list. */
  const ranger = (etat: EtatFil, c: Commande): Decision => {
    const cle = c.donnees.cle as string;
    const sous = rangeSous(etat, cle);
    const episode = de(etat.episodes, cle);
    if (!episode && typeof p.elements.find((e) => e.cle === cle)?.donnees.titre !== 'string') return refus('episode_inconnu', `« ${cle} » n’est ni ouvert ni préparé.`, 'cle');
    // A session opened before the list could be tidied has no place for it: the first gesture lays it.
    const poserSous = (quoi: 'titres' | 'retires', valeur: string | true): Ecart =>
      (etat.rangement ? poser(`/rangement/${quoi}/${segment(sous)}`, valeur) : poser('/rangement', { titres: {}, retires: {}, [quoi]: { [sous]: valeur } }));
    const annulable = etat.rangement ? 'toujours' as const : 'dernier' as const;
    const avant = titreEpisode(p, etat, cle);
    if (c.sorte === sorteFil('episode_renommer')) {
      const titre = c.donnees.titre as string;
      if (titre === avant) return refus('sans_effet', 'C’est déjà son nom.', 'titre');
      // An improvised one has no other name to keep: nothing is born of it again.
      const ecarts = [...(episode ? [poser(`/episodes/${segment(cle)}/titre`, titre)] : []), ...(episode && episode.element === null ? [] : [poserSous('titres', titre)])];
      return ecrire(c, { ecarts, annulable: episode?.element === null ? 'toujours' : annulable, dit: { modele: 'fil.episode_renommer', donnees: { cle, avant, titre } } });
    }
    const retire = c.donnees.retire as boolean;
    if (retire === estRetire(etat, cle)) return refus('sans_effet', retire ? 'Il est déjà retiré de la liste.' : 'Il est déjà dans la liste.', 'cle');
    // Out of the list, its order leaves the players' screen: no key would take it off any more.
    const siens = Object.keys(etat.episodes).filter((x) => rangeSous(etat, x) === sous);
    return ecrire(c, {
      ecarts: retire ? [poserSous('retires', true), ...siens.flatMap((x) => retirerOrdreDe(etat, x))] : [poser(`/rangement/retires/${segment(sous)}`)],
      annulable: retire ? annulable : 'toujours', dit: { modele: 'fil.episode_retirer', donnees: { cle, titre: avant, retire } },
    });
  };

  return {
    cle: MODULE_FIL, role: 'fil', regles: REGLES_FIL, forme: FORME_ETAT_FIL,
    commandes: COMMANDES,
    chemins: [
      // Someone who enters a fight already begun gets their name there from the module of the fight (§ 5.2 `alias`).
      { chemin: '/episodes/*/alias/*', g: 'valeur', par: 'episode' },
      ...(['nombre', 'valeur'] as const).flatMap((g) => [{ chemin: '/compteurs/*/valeur', g, mj: true as const }, { chemin: '/compteurs/*/par/*', g, mj: true as const }]),
      ...['/notes/*/texte', '/participants/*/nom', '/participants/*/sorti', '/participants/*/retire', '/episodes/*/titre', '/episodes/*/scene']
        .map((chemin) => ({ chemin, g: 'valeur' as const, mj: true as const })),
    ],

    /**
     * The thread as the opening lays it. What the preparation already names is there from the start (counters at 0, marks,
     * displays): a gesture then changes a field and never makes its container, so undoing it, in any order, takes away
     * nothing of what the others wrote.
     */
    vide: (amorce) => {
      const { sel, participants = [] } = schemaAmorceFil.parse(amorce);
      // Nobody has a state yet: a participant whose side only its state tells (a ship) gets no counter of its own here.
      const joueurs = participants.filter((x) => coteJoueurs(p, x, undefined)).map((x) => x.cle);
      return {
        sel, scene: null, scenes_lancees: [], soirees: {}, participants: {}, episodes: {},
        ecran: { vue: { genre: 'rien' }, calques: {}, garde: null, vus: {} },
        son: { musique: null, fonds: {} },
        suivis: {},
        compteurs: Object.fromEntries(elementsDe(p, 'compteur').map((e) => [e.cle, {
          valeur: 0,
          par: e.donnees.pour === 'participant' ? Object.fromEntries(joueurs.filter((cle) => !e.donnees.sauf?.some((s) => s.participant === cle)).map((cle) => [cle, 0])) : {},
        }])),
        marques: Object.fromEntries([...elementsDe(p, 'obstacle'), ...elementsDe(p, 'hote').filter((e) => e.donnees.approches?.length)].map((e) => [e.cle, {}])),
        trouvailles: {}, notes: {},
        artefacts: Object.fromEntries((p.artefacts ?? []).map((a) => [a.cle, departArtefact(a.manifeste)])),
        jets_attente: {}, rangement: { titres: {}, retires: {} },
      };
    },
    valider: (brut) => {
      const lu = schemaEtatFil.safeParse(brut);
      if (lu.success) return { etat: lu.data };
      const i = lu.error.issues[0]!;
      return { erreur: { chemin: `/${i.path.join('/')}`, raison: i.message } };
    },
    migrer: (etat) => etat as EtatFil,

    decider: (l, c, hasard) => {
      const etat = l.etat<EtatFil>('fil')!;
      switch (c.sorte.slice(MODULE_FIL.length + 1) as keyof typeof schemasCommandesFil) {
        case 'lancer': return lancer(l, etat, c);
        case 'agir': return agir(l, etat, c);
        case 'montrer': {
          const { vue } = c.donnees as { vue: Vue };
          return seul(c, montrer(p, etat, vue), () => ({ modele: 'fil.montrer', donnees: { genre: vue.genre, ...nommerVue(p, etat, vue) } }));
        }
        case 'masquer': case 'remettre_ecran': return ecran(etat, c);
        case 'calque': return calque(etat, c);
        case 'son': case 'sons_couper': return son(etat, c);
        case 'jalon': {
          const { suivi, jalon } = c.donnees as { suivi: string; jalon: string };
          return seul(c, avancer(p, suivi, jalon), () => ({ modele: 'fil.jalon', donnees: { suivi, jalon, titre: elementDe(p, 'suivi', suivi)!.donnees.titre, nom: elementDe(p, 'jalon', jalon)!.donnees.nom } }));
        }
        case 'compteur': return compteur(l, etat, c);
        case 'marque': return marque(etat, c);
        case 'trouvaille': return trouvaille(l, c);
        case 'artefact': return artefact(etat, c);
        case 'noter': case 'note_retirer': return note(etat, c, hasard);
        case 'jet_libre': return jetLibre(l, etat, c, hasard);
        case 'jet_cite': return jetCite(l, etat, c, hasard);
        case 'jet_completer': return jetCompleter(l, etat, c);
        case 'episode_renommer': case 'episode_retirer': return ranger(etat, c);
      }
    },

    /** A player rolls for whoever they hold, and says the total that is waited for: nothing else is theirs to add (§ 10.3). */
    verifierJoueur: (l, c, tenus) => {
      const { pour } = c.acteur;
      if (pour === undefined || !tenus.includes(pour)) return false;
      if (c.sorte === sorteFil('jet_libre')) return c.donnees.sujet === undefined || c.donnees.sujet === pour;
      if (c.sorte !== sorteFil('jet_completer')) return false;
      const attente = de(l.etat<EtatFil>('fil')?.jets_attente, c.donnees.jet as string);
      return attente?.sujet === pour && c.donnees.total !== undefined && c.donnees.bonus === undefined && c.donnees.sys === undefined;
    },

    // The players' screen is built from the whole session (`vueTable`, vue.ts), not from the thread alone.
    vue: () => null,
    vuePour: (etat, _l, tenus): VueJoueurFil => ({
      jets: Object.entries(etat.jets_attente).filter(([, a]) => tenus.includes(a.sujet))
        .map(([nom, a]) => ({ nom, qui: etat.participants[a.sujet]!.pid, libelle: libelleJet(a.jet) })),
    }),
    dire: direFil,
  };
}
