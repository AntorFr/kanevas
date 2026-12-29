import type { Noms } from './contrat.js';
import { nomDeCle } from './nommer.js';
import { MODULE_FIL, MODULE_SOCLE, type Dit, type Entree, type Jet } from './entree.js';

/**
 * The sentences of the journal (session model § 3.8): what an entry says, made at READING time from its template and its
 * data, the same on the screen, for an agent and in a player's journal. An entry of a closed session must still read when
 * its preparation is gone: the titles it needs are in its data, never looked up here.
 *
 * A template and its data come either from the `dit` of an entry (participants by key) or from a part a reader received
 * (participants by `pid`): the same words serve both, and `noms` is given by the reference the data carry.
 */

/** The sentence of a module, from a template and its data. */
export type Dire = (dit: Dit, noms: Noms) => string;

const texte = (v: unknown): string => (typeof v === 'string' ? v : typeof v === 'number' ? String(v) : '');
const objet = (v: unknown): Record<string, unknown> => (typeof v === 'object' && v !== null && !Array.isArray(v) ? v as Record<string, unknown> : {});
/** The name of a participant, empty when it has none here: the sentence is then worded without it. */
const nomDe = (noms: Noms, ref: unknown): string => (typeof ref === 'string' && Object.hasOwn(noms, ref) ? noms[ref]! : '');
const signe = (n: unknown): string => (typeof n !== 'number' ? '' : n < 0 ? `−${-n}` : `+${n}`);
const nombre = (n: unknown): string => (typeof n !== 'number' ? '' : n < 0 ? `−${-n}` : String(n));
const majuscule = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
const pluriel = (n: number, un: string, plusieurs = `${un}s`): string => `${n} ${n > 1 ? plusieurs : un}`;

/** What a list of effects had to skip (§ 7.4), at the end of its sentence. */
function sautes(d: Record<string, unknown>): string {
  const liste = Array.isArray(d.sautes) ? d.sautes.map((s) => texte(objet(s).raison)).filter((s) => s !== '') : [];
  return liste.length === 0 ? '' : ` Sauté : ${liste.join(' ')}`;
}

const GENRES_MONTRES: Readonly<Record<string, string>> = {
  image: 'Image montrée', portrait: 'Portrait montré', titre: 'Carton montré', compteur: 'Compteur montré', carte: 'Carte montrée',
  episode: 'Épisode montré', artefact: 'Affichage montré', outil: 'Montré aux joueurs',
};
const LECTURES: Readonly<Record<string, string>> = { musique: 'Musique', fond: 'Fond sonore', bruitage: 'Bruitage' };

/** A roll as it is read: who, what, how much, and the threshold when the reader has it. Never a verdict. */
function jet(d: Record<string, unknown>, noms: Noms): string {
  const public_ = objet(d.jet);
  const qui = nomDe(noms, d.qui ?? public_.sujet);
  const total = d.total ?? public_.total;
  const tete = [qui, texte(d.libelle)].filter((s) => s !== '').join(', ') || 'Un jet';
  const table = (d.source ?? public_.source) === 'table' ? ' à la table' : '';
  const plus = typeof d.bonus === 'number' ? `, bonus ajouté ${signe(d.bonus)}` : '';
  const seuil = typeof d.seuil === 'number' ? ` (seuil ${d.seuil})` : '';
  return typeof total === 'number' ? `${tete} : ${nombre(total)}${table}${plus}${seuil}.` : `${tete}${plus}${seuil}.`;
}

const PHRASES_FIL: Readonly<Record<string, (d: Record<string, unknown>, noms: Noms) => string>> = {
  'fil.lancer': (d) => `Scène lancée : ${texte(d.titre) || texte(d.scene)}${d.mise_en_place === 'sans_ecran' ? ', sans toucher à l’écran' : d.mise_en_place === 'rien' ? ', sans sa mise en place' : ''}.${sautes(d)}`,
  'fil.agir': (d) => `Action : ${texte(d.libelle) || texte(d.action)}.${sautes(d)}`,
  'fil.montrer': (d, noms) => {
    if (d.genre === 'rien') return 'L’écran des joueurs revient à l’attente.';
    const quoi = nomDe(noms, d.qui) || texte(d.nom);
    return `${GENRES_MONTRES[texte(d.genre)] ?? 'Montré'}${quoi ? ` : ${quoi}` : ''}.`;
  },
  'fil.masquer': () => 'L’écran des joueurs est masqué.',
  'fil.remettre_ecran': () => 'L’écran d’avant est remis.',
  'fil.calque': (d) => (d.pose === true ? `${majuscule(texte(d.nom) || texte(d.calque))} : montré aux joueurs.` : `${majuscule(texte(d.nom) || texte(d.calque))} : retiré de l’écran des joueurs.`),
  'fil.son': (d) => `${LECTURES[texte(d.lecture)] ?? 'Son'}${d.actif === false ? ' arrêté' : ''} : ${texte(d.nom) || nomDeCle(texte(d.son))}.`,
  'fil.sons_couper': (d) => {
    const l = Array.isArray(d.lectures) ? d.lectures : [];
    return l.length === 1 ? (l[0] === 'musique' ? 'Musique coupée.' : 'Fonds sonores coupés.') : 'Musique et fonds sonores coupés.';
  },
  'fil.jalon': (d) => `${texte(d.titre) || texte(d.suivi)} : ${texte(d.nom) || texte(d.jalon)}.`,
  'fil.compteur': (d, noms) => {
    const qui = nomDe(noms, d.qui);
    return `${texte(d.nom) || texte(d.sur)}${qui ? `, ${qui}` : ''} : ${typeof d.delta === 'number' ? signe(d.delta) : nombre(d.valeur)}.`;
  },
  'fil.marque': (d) => `${texte(d.titre) || texte(d.element)}, « ${texte(d.libelle) || texte(d.approche)} » : ${d.marque === 'reussi' ? 'réussi' : d.marque === 'rate' ? 'raté' : 'marque retirée'}.`,
  'fil.trouvaille': (d, noms) => {
    const qui = nomDe(noms, d.par);
    const quoi = texte(d.nom) || texte(d.trouvaille);
    return qui ? `${qui} trouve : ${quoi}.` : `Trouvé : ${quoi}.`;
  },
  'fil.artefact': (d) => {
    const champs = (v: unknown): string[] => (Array.isArray(v) ? v.map(texte) : []);
    const [change, branche, debranche] = [champs(d.champs), champs(d.branches), champs(d.debranches)];
    const suite = [
      ...(change.length > 0 ? [`${change.join(', ')} changé${change.length > 1 ? 's' : ''}`] : []),
      ...(branche.length > 0 ? [`${branche.join(', ')} ${branche.length > 1 ? 'suivent' : 'suit'} la séance`] : []),
      ...(debranche.length > 0 ? [`${debranche.join(', ')} ne ${debranche.length > 1 ? 'suivent' : 'suit'} plus la séance`] : []),
    ].join(', ');
    return `${texte(d.nom) || texte(d.artefact)}${suite ? ` : ${suite}` : ''}.`;
  },
  'fil.noter': (d) => `Note : « ${texte(d.texte)} »`,
  'fil.note_retirer': (d) => `Note retirée : « ${texte(d.texte)} »`,
  'fil.jet_libre': (d, noms) => {
    const qui = nomDe(noms, d.qui);
    if (typeof d.formule !== 'string') return `${qui ? `${qui}, jet` : 'Jet'} à la table : ${nombre(d.total)}.`;
    return `${qui ? `${qui} lance` : 'Lancé :'} ${d.formule}${qui ? ' :' : ','} ${nombre(d.total)}.`;
  },
  'fil.jet_cite': jet,
  'fil.jet_attendu': (d, noms) => {
    const qui = nomDe(noms, d.qui);
    return `${qui ? `${qui} lance` : 'On lance'} ${texte(d.libelle)} à la table${typeof d.seuil === 'number' ? ` (seuil ${d.seuil})` : ''} : total attendu.`;
  },
  'fil.jet_complete': jet,
  'fil.episode_renommer': (d) => `« ${texte(d.avant)} » s’appelle maintenant « ${texte(d.titre)} ».`,
  'fil.episode_retirer': (d) => `« ${texte(d.titre)} » : ${d.retire === false ? 'remis dans la liste' : 'retiré de la liste'}.`,
  'fil.jet': jet,
};

/** The sentence of an entry, or of a part received, of `table/fil`. A template it does not know gives its own name. */
export const direFil: Dire = (dit, noms) => (Object.hasOwn(PHRASES_FIL, dit.modele) ? PHRASES_FIL[dit.modele]!(dit.donnees, noms) : dit.modele);

const PHRASES_SOCLE: Readonly<Record<string, (d: Record<string, unknown>, noms: Noms) => string>> = {
  'socle.ouvrir': (d) => `La séance est ouverte${typeof d.participants === 'number' ? ` : ${d.participants === 0 ? 'aucun participant' : pluriel(d.participants, 'participant')}` : ''}.`,
  'socle.clore': (d) => `La séance est close${typeof d.soiree === 'number' ? `, et la soirée ${d.soiree} avec elle` : ''}.`,
  'socle.rouvrir': () => 'La séance est rouverte.',
  'socle.soiree_ouvrir': (d) => `Soirée ${texte(d.soiree)} : on commence.`,
  'socle.soiree_fermer': (d) => `Soirée ${texte(d.soiree)} : on s’arrête là.`,
  'socle.participant_ajouter': (d, noms) => `${nomDe(noms, d.cle) || texte(d.nom)} entre en jeu.`,
  'socle.participant_retirer': (d, noms) => `${nomDe(noms, d.cle) || texte(d.nom)} est retiré de la séance.`,
  'socle.participant_sortir': (d, noms) => `${nomDe(noms, d.cle) || texte(d.nom)} sort du jeu (${texte(d.motif)}).`,
  'socle.participant_garder': (d, noms) => `${nomDe(noms, d.nouveau) || nomDe(noms, d.cle) || texte(d.nom)} reste dans la séance après l’épisode.`,
  'socle.episode_creer': (d) => `Épisode ouvert : ${texte(d.titre)}.`,
  'socle.episode_clore': (d) => `Épisode fini : ${texte(d.titre) || texte(d.cle)}.`,
  'socle.rafraichir': (d, noms) => {
    const qui = (Array.isArray(d.participants) ? d.participants : []).map((r) => nomDe(noms, r)).filter((s) => s !== '');
    return `Relu${qui.length > 1 ? 's' : ''} depuis la fiche${qui.length > 0 ? ` : ${qui.join(', ')}` : ''}.`;
  },
  'socle.reporter': (d, noms) => {
    const qui = nomDe(noms, d.participant) || texte(d.nom);
    return `Reporté sur la fiche${qui ? ` : ${qui}` : ''}.`;
  },
  'socle.remettre': (d) => `Remis comme au moment « ${texte(d.repere)} ».`,
  'socle.corriger': (d, noms) => {
    const espace = texte(d.espace);
    const qui = espace.startsWith('entite:') ? nomDe(noms, espace.slice('entite:'.length)) : '';
    const champ = texte(d.chemin).split('/').slice(1).map((s) => s.replace(/~1/g, '/').replace(/~0/g, '~')).join(' › ');
    const vers = typeof d.delta === 'number' ? ` : ${signe(d.delta)}` : ` = ${typeof d.valeur === 'object' && d.valeur !== null ? JSON.stringify(d.valeur) : typeof d.valeur === 'number' ? nombre(d.valeur) : String(d.valeur)}`;
    return `Corrigé à la main : ${qui ? `${qui}, ` : ''}${champ}${vers}.`;
  },
  'socle.migrer': () => 'L’état a pris sa nouvelle forme.',
  'socle.geste': (d) => `Un geste de ${pluriel(Array.isArray(d.sortes) ? d.sortes.length : 0, 'action')}.`,
};

/** How the other modules say their entries, by module key; the ones of the core are known here. */
export type Diseurs = (module: string) => Dire | undefined;
const AUCUN: Diseurs = () => undefined;

/**
 * The sentence of an entry of `table/socle`. An undo and a redo repeat the sentence of the gesture they aim at: `autres` gives the
 * words of the module that wrote it; without it, an entry of another module is not named.
 */
export function direSocle(dit: Dit, noms: Noms, autres: Diseurs = AUCUN): string {
  const d = dit.donnees;
  if (dit.modele === 'socle.annuler' || dit.modele === 'socle.retablir') {
    const verbe = dit.modele === 'socle.annuler' ? 'Annulé' : 'Rétabli';
    // What a redo gives back is the gesture: it is quoted itself, not the undo that had taken it away.
    const defait = objet(d.dit);
    const parDessus = dit.modele === 'socle.retablir' && defait.modele === 'socle.annuler' ? objet(defait.donnees) : d;
    const vise = objet(parDessus.dit);
    const quoi = typeof vise.modele === 'string' && typeof parDessus.sorte === 'string'
      ? phrase({ sorte: parDessus.sorte, dit: { modele: vise.modele, donnees: objet(vise.donnees) } }, noms, autres) : null;
    return quoi === null ? `${verbe} : un geste.` : `${verbe} : « ${quoi} »`;
  }
  return Object.hasOwn(PHRASES_SOCLE, dit.modele) ? PHRASES_SOCLE[dit.modele]!(d, noms) : dit.modele;
}

/**
 * The sentence of any entry of the journal, `null` when it carries nothing to say or when no module here knows how. It never
 * throws: a journal is read to the end, whatever one module makes of its own data.
 */
export function phrase(entree: Pick<Entree, 'sorte' | 'dit'>, noms: Noms, autres: Diseurs = AUCUN): string | null {
  if (!entree.dit) return null;
  const module = entree.sorte.split(':')[0]!;
  try {
    if (module === MODULE_FIL) return direFil(entree.dit, noms);
    if (module === MODULE_SOCLE) return direSocle(entree.dit, noms, autres);
    return autres(module)?.(entree.dit, noms) ?? null;
  } catch { return null; }
}

/**
 * A roll as it stands once what came after it is added (§ 7.6): the journal, the report and the statistics read THIS one, not
 * the first total. `suites` are the rolls of the entries `jet_completer` that count, in order. A total said replaces the one
 * before; a bonus said without a total adds to it.
 */
export function jetComplet(premier: Jet, suites: readonly Jet[]): Jet {
  return suites.reduce<Jet>((j, s) => {
    const total = typeof s.total === 'number' ? s.total : typeof j.total === 'number' ? j.total + (s.bonus ?? 0) : j.total;
    const bonus = s.bonus === undefined ? j.bonus : (j.bonus ?? 0) + s.bonus;
    return { ...j, ...(total === undefined ? {} : { total }), ...(bonus === undefined ? {} : { bonus }), ...(s.sys ? { sys: { ...j.sys, ...s.sys } } : {}) };
  }, premier);
}
