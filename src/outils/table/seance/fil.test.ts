// The thread of the session (session model § 8.1): one case per command, through the real cycle, then undo in any order.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { Auteur } from './appliquer.js';
import { verifierModuleSeance } from './contrat.js';
import { phrase } from './dire.js';
import type { Entree } from './entree.js';
import { DORIAN, EMBUSCADE, ILSE, MINA, PLAN, TEO, VENUS, VIGILES, fil, partieFil, preparationEssai, reglesFil } from './exemples/monde-fil.js';
import { ARTEFACT_EXEMPLE } from './exemples/seance-exemple.js';
import { moduleFil, type VueJoueurFil } from './fil.js';
import { hasardRejoue } from './hasard.js';
import { Partie } from './monde-noyau.js';
import { episodesEnCours } from './rangement.js';
import { schemasCommandesFil, type EtatFil } from './types-fil.js';

const etat = (p: Partie): EtatFil => p.etat<EtatFil>('fil');
const entree = (p: Partie, id: string): Entree => p.ligne(id).entree;
/** Plays a command of the thread that must pass; gives its entry. */
const joue = (p: Partie, nom: string, donnees: object = {}, plus: object = {}, auteur: Partial<Auteur> = {}): Entree => entree(p, p.jouer(fil(nom, donnees, plus), auteur));
const dit = (p: Partie, e: Entree): string | null => phrase(e, Object.fromEntries(Object.entries(etat(p).participants).map(([cle, x]) => [cle, x.nom])));
const table = (p: Partie, e: Entree): unknown => { const x = p.ligne(e.id).public; return x && 'table' in x ? x.table : null; };
const joueur = (...tenus: string[]): Partial<Auteur> => ({ compte: 9, role: 'joueur', porte: 'ecran', tenus });
/** A session with the first scene launched. */
const auQuai = (): Partie => { const p = partieFil(); joue(p, 'lancer', { scene: 'quai', mise_en_place: 'tout' }); return p; };
/** The same, with the prepared duel open. */
const enDuel = (): Partie => { const p = auQuai(); p.jouer(p.socle('episode_creer', { cle: EMBUSCADE, module: 'essai/duel', element: EMBUSCADE })); return p; };

test('le module du fil tient le contrat et décide ses vingt commandes', () => {
  const m = moduleFil(preparationEssai());
  assert.deepEqual(verifierModuleSeance(m as never), []);
  assert.deepEqual(Object.keys(m.commandes).sort(), Object.keys(schemasCommandesFil).sort());
  assert.deepEqual(Object.entries(m.commandes).filter(([, d]) => d.joueur).map(([n]) => n).sort(), ['jet_completer', 'jet_libre']);
});

test('lancer : la scène et toute sa mise en place en une entrée, annulable tant qu\'elle est la dernière', () => {
  const p = partieFil();
  const avant = etat(p);
  const e = joue(p, 'lancer', { scene: 'quai', mise_en_place: 'tout' });
  const s = etat(p);
  assert.equal(s.scene, 'quai');
  assert.deepEqual(s.scenes_lancees, ['quai']);
  assert.deepEqual(s.ecran, { vue: { genre: 'image', image: 'plan-du-quai', titre: 'Le quai 9' }, calques: { mefiance: { genre: 'compteur', sur: 'mefiance' } }, garde: null, vus: {} });
  assert.deepEqual(s.son, { musique: { son: 'theme-des-confins', gain_db: -6 }, fonds: { 'ambiance-du-quai': { gain_db: -10 } } });
  assert.equal(e.annulable, 'dernier');
  assert.equal(dit(p, e), 'Scène lancée : Le quai 9.');
  p.annuler(e.id);
  assert.deepEqual(etat(p), avant);
});

test('lancer : sans l\'écran, ou sans rien', () => {
  const p = partieFil();
  joue(p, 'lancer', { scene: 'quai', mise_en_place: 'sans_ecran' });
  assert.deepEqual(etat(p).ecran.vue, { genre: 'rien' });
  assert.deepEqual(etat(p).ecran.calques, {});
  assert.equal(etat(p).son.musique?.son, 'theme-des-confins');
  joue(p, 'lancer', { scene: 'relais', mise_en_place: 'rien' });
  assert.equal(etat(p).son.musique?.son, 'theme-des-confins');
  assert.deepEqual(etat(p).scenes_lancees, ['quai', 'relais']);
  assert.equal(p.refus(fil('lancer', { scene: 'absente', mise_en_place: 'tout' })), 'scene_inconnue');
});

test('lancer : une mise en place qui ouvre sur un portrait ne garde pas l\'image de la scène d\'avant', () => {
  const base = preparationEssai();
  const p = partieFil({ ...base, elements: base.elements.map((e) => (e.cle === 'mise-en-place-relais'
    ? { ...e, donnees: { libelle: 'x', mise_en_place: true, effets: [{ effet: 'montrer', vue: { genre: 'portrait', fiche: 'osric-tallow' } }, { effet: 'montrer', vue: { genre: 'image', image: 'perdue' } }] } } : e)) });
  joue(p, 'lancer', { scene: 'quai', mise_en_place: 'tout' });
  const e = joue(p, 'lancer', { scene: 'relais', mise_en_place: 'tout' });
  assert.equal(etat(p).ecran.vue.genre, 'portrait');
  assert.equal(etat(p).ecran.garde, null);
  assert.equal(dit(p, e), 'Scène lancée : Le relais Kestrel. Sauté : L’image « perdue » n’existe pas.');
});

test('agir : les effets d\'un bouton en une entrée, le bruitage en ordre ; l\'annuler rend l\'état', () => {
  const p = auQuai();
  const avant = etat(p);
  const e = joue(p, 'agir', { action: 'declencher-l-alarme' });
  assert.equal(etat(p).compteurs.mefiance!.valeur, 2);
  assert.deepEqual(e.ordres, [{ genre: 'son', donnees: { son: 'alarme' } }]);
  assert.equal(dit(p, e), 'Action : Déclencher l’alarme.');
  p.annuler(e.id);
  assert.deepEqual(etat(p), avant);
  assert.equal(p.refus(fil('agir', { action: 'absente' })), 'action_inconnue');
});

test('montrer puis annuler rend l\'écran d\'avant, sur les octets', () => {
  const p = auQuai();
  const avant = JSON.stringify(etat(p).ecran);
  for (const vue of [
    { genre: 'image', image: 'salle-des-machines' }, { genre: 'portrait', fiche: 'osric-tallow' }, { genre: 'portrait', participant: MINA }, { genre: 'titre', texte: 'Deux jours plus tôt' },
    { genre: 'compteur', sur: 'mefiance' }, { genre: 'carte', carte: 'le-quai' }, { genre: 'episode', episode: EMBUSCADE },
    { genre: 'artefact', artefact: ARTEFACT_EXEMPLE, reglages: {} }, { genre: 'rien' },
  ]) {
    const e = joue(p, 'montrer', { vue });
    assert.notEqual(dit(p, e), 'fil.montrer', vue.genre);
    p.annuler(e.id);
    assert.equal(JSON.stringify(etat(p).ecran), avant, vue.genre);
  }
});

test('masquer et remettre l\'écran', () => {
  const p = auQuai();
  const avant = etat(p).ecran;
  joue(p, 'masquer');
  assert.deepEqual(etat(p).ecran, { vue: { genre: 'rien' }, calques: {}, garde: { vue: avant.vue, calques: avant.calques }, vus: {} });
  assert.equal(p.refus(fil('masquer')), 'deja_masque');
  joue(p, 'remettre_ecran');
  assert.deepEqual(etat(p).ecran, avant);
  assert.equal(p.refus(fil('remettre_ecran')), 'rien_a_remettre');
});

test('le dessin d\'un outil garde l\'écran d\'avant, et « remettre » le rend ; ce qui n\'est pas pour les joueurs est refusé', () => {
  const p = auQuai();
  const avant = etat(p).ecran;
  const plan = (reglages: object, module = PLAN) => fil('montrer', { vue: { genre: 'outil', module, reglages } });
  assert.equal(p.refus(plan({ lieu: 'cale' }, 'essai/absent')), 'vue_inconnue');
  assert.equal(p.refus(plan({ lieu: 3 })), 'reglages_invalides');
  assert.equal(p.refus(plan({ lieu: 'crypte' })), 'rien_a_montrer');
  assert.equal(p.refus(plan({ lieu: 'panne' })), 'vue_en_panne');
  assert.equal(p.refus(plan({ lieu: 'bavard', note: 'secret' })), 'vue_en_panne');
  assert.deepEqual(etat(p).ecran, avant);

  p.jouer(plan({ lieu: 'cale' }));
  p.jouer(plan({ lieu: 'pont' }));
  assert.deepEqual(etat(p).ecran, { ...avant, vue: { genre: 'outil', module: PLAN, reglages: { lieu: 'pont' } }, garde: { vue: avant.vue, calques: avant.calques } });
  joue(p, 'remettre_ecran');
  assert.deepEqual(etat(p).ecran, avant);
});

test('calque, son, sons_couper, jalon', () => {
  const p = auQuai();
  assert.equal(dit(p, joue(p, 'jalon', { suivi: 'ronde', jalon: 'ronde-loin' })), 'La ronde des gardes : Au loin.');
  assert.equal(dit(p, joue(p, 'calque', { calque: 'ronde', pose: { genre: 'suivi', suivi: 'ronde' } })), 'La ronde des gardes : montré aux joueurs.');
  assert.equal(dit(p, joue(p, 'calque', { calque: 'ronde', pose: null })), 'La ronde des gardes : retiré de l’écran des joueurs.');
  assert.equal(p.refus(fil('calque', { calque: 'ronde', pose: null })), 'rien_a_retirer');
  const e = joue(p, 'son', { lecture: 'bruitage', son: 'alarme', gain_db: -3 });
  assert.deepEqual([e.ecarts, e.ordres], [[], [{ genre: 'son', donnees: { son: 'alarme', gain_db: -3 } }]]);
  assert.equal(dit(p, e), 'Bruitage : Alarme.');
  assert.equal(p.refus(fil('son', { lecture: 'fond', son: 'moteurs', actif: false })), 'rien_a_couper');
  assert.equal(dit(p, joue(p, 'sons_couper', { lectures: ['musique'] })), 'Musique coupée.');
  assert.deepEqual(etat(p).son, { musique: null, fonds: { 'ambiance-du-quai': { gain_db: -10 } } });
  joue(p, 'sons_couper');
  assert.equal(p.refus(fil('sons_couper')), 'rien_a_couper');
});

test('compteur : la table lit ceux qu\'elle voit, le MJ seul les autres', () => {
  const p = auQuai();
  const e = joue(p, 'compteur', { sur: 'mefiance', delta: 1 });
  assert.equal(dit(p, e), 'Méfiance du quai : +1.');
  assert.deepEqual(table(p, e), { modele: 'fil.compteur', donnees: { nom: 'Méfiance du quai', delta: 1 } });
  const air = joue(p, 'compteur', { sur: 'air', valeur: 3, participant: DORIAN });
  assert.equal(dit(p, air), 'Réserve d’air, Dorian Hale : 3.');
  assert.deepEqual(table(p, air), { modele: 'fil.compteur', donnees: { nom: 'Réserve d’air', valeur: 3, qui: p.pid(DORIAN) } });
  assert.equal(table(p, joue(p, 'compteur', { sur: 'dette.echeance', delta: 1 })), null);
  const q = enDuel();
  const cache = joue(q, 'compteur', { sur: 'air', delta: 1, participant: VIGILES });
  assert.equal(table(q, cache), null, 'une silhouette n\'est pas nommée');
});

test('annuler dans le désordre : un compteur garde ce que les autres gestes y ont mis', () => {
  const p = partieFil();
  const un = joue(p, 'compteur', { sur: 'mefiance', delta: 1 });
  const deux = joue(p, 'compteur', { sur: 'mefiance', delta: 2 });
  p.annuler(un.id);
  assert.equal(etat(p).compteurs.mefiance!.valeur, 2);
  p.annuler(deux.id);
  assert.equal(etat(p).compteurs.mefiance!.valeur, 0);
  const a = joue(p, 'marque', { element: 'grille-des-entrepots', approche: 'crocheter', marque: 'rate' });
  joue(p, 'marque', { element: 'grille-des-entrepots', approche: 'forcer', marque: 'reussi' });
  p.annuler(a.id);
  assert.deepEqual(etat(p).marques['grille-des-entrepots'], { forcer: 'reussi' });
});

test('marque : sur un obstacle ou un hôte, retirée par null', () => {
  const p = auQuai();
  assert.equal(dit(p, joue(p, 'marque', { element: 'grille-des-entrepots', approche: 'crocheter', marque: 'reussi' })), 'La grille des entrepôts, « Crocheter le verrou » : réussi.');
  assert.equal(dit(p, joue(p, 'marque', { element: 'chef-de-quai', approche: 'payer', marque: 'rate' })), 'Osric Tallow, « Payer la taxe de quai » : raté.');
  joue(p, 'marque', { element: 'grille-des-entrepots', approche: 'fouiller', marque: 'reussi' });
  joue(p, 'marque', { element: 'grille-des-entrepots', approche: 'crocheter', marque: null });
  assert.deepEqual(etat(p).marques['grille-des-entrepots'], { fouiller: 'reussi' });
  assert.equal(p.refus(fil('marque', { element: 'grille-des-entrepots', approche: 'crocheter', marque: null })), 'rien_a_retirer');
  assert.equal(p.refus(fil('marque', { element: 'grille-des-entrepots', approche: 'absente', marque: 'rate' })), 'approche_inconnue');
});

test('trouvaille : la table lit le nom caché, et qui a trouvé si elle peut le savoir', () => {
  const p = auQuai();
  const e = joue(p, 'trouvaille', { trouvaille: 'badge-d-acces', par: TEO });
  assert.equal(dit(p, e), 'Teo Brandt trouve : Badge d’accès.');
  assert.deepEqual(table(p, e), { modele: 'fil.trouvaille', donnees: { nom: 'Une carte grise', par: p.pid(TEO) } });
  assert.equal(dit(p, joue(p, 'trouvaille', { trouvaille: 'journal-du-relais', par: null })), 'Trouvé : Journal du relais.');
  assert.equal(p.refus(fil('trouvaille', { trouvaille: 'absente', par: null })), 'trouvaille_inconnue');
});

test('affichage : réglé, branché, débranché', () => {
  const p = auQuai();
  assert.equal(dit(p, joue(p, 'artefact', { artefact: ARTEFACT_EXEMPLE, etat: { tour: 1 } })), 'Tableau de course : tour changé.');
  joue(p, 'artefact', { artefact: ARTEFACT_EXEMPLE, branches: { classement: { episode: EMBUSCADE, donnee: 'classement' } } });
  assert.equal(dit(p, joue(p, 'artefact', { artefact: ARTEFACT_EXEMPLE, branches: { classement: null } })), 'Tableau de course : classement ne suit plus la séance.');
  assert.equal(p.refus(fil('artefact', { artefact: ARTEFACT_EXEMPLE })), 'sans_effet');
});

test('noter, puis retirer la note', () => {
  const p = auQuai();
  p.jouer(p.socle('soiree_ouvrir'));
  const e = joue(p, 'noter', { texte: 'Il a peur.' });
  const [cle] = Object.keys(etat(p).notes);
  assert.equal(cle, `n-${e.cles![0]!}`);
  assert.deepEqual(etat(p).notes[cle!], { texte: 'Il a peur.', scene: 'quai', soiree: 1 });
  assert.equal(dit(p, joue(p, 'note_retirer', { note: cle })), 'Note retirée : « Il a peur. »');
  assert.equal(p.refus(fil('note_retirer', { note: cle })), 'note_inconnue');
});

test('jet libre : chaque dé écrit, publié s\'il est d\'un joueur, jamais s\'il est d\'un adversaire', () => {
  const p = enDuel();
  const e = joue(p, 'jet_libre', { formule: '2d6+1', sujet: DORIAN });
  const [j] = e.jets!;
  assert.equal(j!.total, j!.des!.reduce((s, d) => s + d.valeur, 1));
  assert.equal(dit(p, e), `Dorian Hale lance 2d6+1 : ${j!.total}.`);
  assert.deepEqual(table(p, e), { modele: 'fil.jet', donnees: { libelle: '2d6+1', jet: { des: j!.des, total: j!.total, source: 'serveur', sujet: p.pid(DORIAN) } } });
  assert.equal(table(p, joue(p, 'jet_libre', { formule: '1d20' })), null);
  p.jouer({ sorte: 'essai/duel:entrer', donnees: { qui: VIGILES, vue: 'portrait' } });
  assert.equal(table(p, joue(p, 'jet_libre', { formule: '1d20', sujet: VIGILES })), null, 'montré, il reste un adversaire');
  assert.equal(joue(p, 'jet_libre', { total: 12, sujet: MINA }).jets![0]!.des, null);
});

test('jet cité par l\'app : les dés de l\'outil, le bonus, le seuil pour le MJ seul', () => {
  const p = auQuai();
  const e = joue(p, 'jet_cite', { jet: { cle: 'reparation', seuil: 8, libelle: 'Réparation 8' }, sujet: TEO, lance: 'app' }, {}, { porte: 'app' });
  const [j] = e.jets!;
  assert.deepEqual([j!.formule, j!.bonus, j!.seuil, j!.source, e.cles!.length], ['2d6+1', 1, 8, 'app', 1]);
  assert.equal(dit(p, e), `Teo Brandt, Réparation : ${j!.total} (seuil 8).`);
  const lu = JSON.stringify(table(p, e));
  assert.ok(lu.includes('"libelle":"Réparation"') && !lu.includes('seuil') && !lu.includes('bonus'));
  assert.deepEqual(etat(p).jets_attente, {});
  const chance = joue(p, 'jet_cite', { jet: { cle: 'chance', seuil: 9 }, sujet: TEO, lance: 'app' }).jets![0]!;
  assert.equal(chance.des!.length, 3);
  assert.equal(chance.des!.filter((d) => d.garde).length, 2);
  assert.equal(chance.total, chance.des!.map((d) => d.valeur).sort((a, b) => b - a).slice(0, 2).reduce((a, b) => a + b));
  assert.equal(chance.formule, undefined);
  assert.deepEqual(chance.sys, { don: true });
  assert.equal(p.refus(fil('jet_cite', { jet: { cle: 'cuisine', seuil: 8 }, sujet: TEO, lance: 'app' })), 'jet_inconnu');
});

test('jet cité à la table : il attend dans l\'état, et son total le retire', () => {
  const p = auQuai();
  const e = joue(p, 'jet_cite', { jet: { cle: 'persuasion', seuil: 9, libelle: 'Persuasion' }, sujet: MINA, lance: 'table' });
  const nom = e.cles![0]!;
  assert.deepEqual(etat(p).jets_attente, { [nom]: { jet: { cle: 'persuasion', seuil: 9, libelle: 'Persuasion' }, sujet: MINA, lance: 'table' } });
  assert.equal(dit(p, e), 'Mina Ostrow lance Persuasion à la table (seuil 9) : total attendu.');
  assert.equal(p.ligne(e.id).public, null);
  assert.equal(p.refus(fil('jet_completer', { jet: nom, bonus: 1 })), 'total_requis');
  const f = joue(p, 'jet_completer', { jet: nom, total: 11 });
  assert.deepEqual(etat(p).jets_attente, {});
  assert.equal(dit(p, f), 'Mina Ostrow, Persuasion : 11 à la table (seuil 9).');
  assert.deepEqual(table(p, f), { modele: 'fil.jet', donnees: { libelle: 'Persuasion', jet: { des: null, total: 11, source: 'table', sujet: p.pid(MINA) } } });
  p.annuler(f.id);
  assert.deepEqual(Object.keys(etat(p).jets_attente), [nom], 'annulé, il attend de nouveau');
  assert.equal(joue(p, 'jet_cite', { jet: { cle: 'persuasion', seuil: 9 }, sujet: MINA, lance: 'table', total: 7 }).jets![0]!.total, 7);
});

test('un jet déjà fait se complète par son nom tiré : le socle retrouve l\'entrée, sans rien changer à l\'état', () => {
  const p = auQuai();
  const e = joue(p, 'jet_cite', { jet: { cle: 'reparation', seuil: 8 }, sujet: TEO, lance: 'app' });
  const avant = etat(p);
  // The caller names the roll by its drawn name alone: no entry id, the core finds the entry that drew it.
  const f = joue(p, 'jet_completer', { jet: e.cles![0], bonus: 2 });
  assert.deepEqual([f.cause, f.ecarts, f.jets![0]!.bonus], [e.id, [], 2]);
  assert.equal(dit(p, f), 'Jet complété, bonus ajouté +2.');
  assert.equal(dit(p, joue(p, 'jet_completer', { jet: e.cles![0], total: 9 })), 'Total du jet changé : 9.');
  assert.deepEqual(etat(p), avant);
  assert.equal(p.refus(fil('jet_completer', { jet: e.cles![0] })), 'sans_effet');
  // The entry id still names it, as before; a name nobody drew names no roll.
  assert.equal(joue(p, 'jet_completer', { jet: e.cles![0], bonus: 1 }, { cause: e.id }).cause, e.id);
  assert.equal(p.refus(fil('jet_completer', { jet: 'k7f2qd9a', bonus: 2 })), 'jet_inconnu');
  // An entry that no longer counts is not found by its name.
  p.annuler(e.id);
  assert.equal(p.refus(fil('jet_completer', { jet: e.cles![0], bonus: 2 })), 'jet_inconnu');
});

test('un joueur ne lance que pour qui il tient, et ne dit que le total qu\'on attend de lui', () => {
  const p = auQuai();
  const pour = { pour: p.pid(MINA) };
  assert.equal(p.ligne(p.jouer(fil('jet_libre', { formule: '1d20' }, pour), joueur(MINA))).entree.jets![0]!.sujet, MINA);
  assert.equal(p.refus(fil('jet_libre', { formule: '1d20', sujet: p.pid(TEO) }, pour), joueur(MINA)), 'refuse');
  assert.equal(p.refus(fil('jet_libre', { formule: '1d20' }, pour), joueur(TEO)), 'refuse');
  assert.equal(p.refus(fil('compteur', { sur: 'mefiance', delta: 1 }, pour), joueur(MINA)), 'refuse');
  const nom = joue(p, 'jet_cite', { jet: { cle: 'persuasion', seuil: 9, libelle: 'Persuasion 9' }, sujet: MINA, lance: 'table' }).cles![0]!;
  const m = moduleFil(preparationEssai());
  const vu = (tenus: string[]) => m.vuePour!(etat(p), undefined as never, tenus) as VueJoueurFil;
  assert.deepEqual(vu([MINA]), { jets: [{ nom, qui: p.pid(MINA), libelle: 'Persuasion' }] });
  assert.deepEqual(vu([TEO]), { jets: [] });
  assert.equal(p.refus(fil('jet_completer', { jet: nom, total: 9 }, { pour: p.pid(TEO) }), joueur(TEO)), 'refuse');
  assert.equal(p.refus(fil('jet_completer', { jet: nom, total: 9, bonus: 3 }, pour), joueur(MINA)), 'refuse');
  p.jouer(fil('jet_completer', { jet: nom, total: 9 }, pour), joueur(MINA));
  assert.deepEqual(etat(p).jets_attente, {});
});

test('le fil ouvre aux épisodes l\'alias d\'un participant entré après leur début', () => {
  const base = preparationEssai();
  const [outil] = base.outils!;
  const duel = outil!.modules.find((m) => m.cle === 'essai/duel')!;
  const entrant = { ...duel, decider: (l, c, h) => {
    const d = duel.decider(l, c, h);
    if (!('entrees' in d) || !c.sorte.endsWith(':entrer')) return d;
    const alias = { espace: 'fil', chemin: `/episodes/${EMBUSCADE}/alias/${c.donnees.qui as string}`, g: 'valeur' as const, apres: h.cle() };
    return { ...d, entrees: d.entrees.map((e) => ({ ...e, ecarts: [...e.ecarts, alias] })) };
  } } as typeof duel;
  const prep = { ...base, outils: [{ ...outil!, modules: outil!.modules.map((m) => (m === duel ? entrant : m)) }] };
  const p = new Partie(reglesFil(prep));
  p.jouer(p.socle('ouvrir'), {}, { apport: VENUS });
  p.jouer(p.socle('episode_creer', { cle: EMBUSCADE, module: 'essai/duel', element: EMBUSCADE }));
  assert.equal(etat(p).episodes[EMBUSCADE]!.alias[ILSE], undefined);
  const id = p.jouer({ sorte: 'essai/duel:entrer', donnees: { qui: ILSE, vue: 'silhouette' } });
  assert.equal(etat(p).episodes[EMBUSCADE]!.alias[ILSE], entree(p, id).cles![0]);
});

test('le MJ corrige un compteur et une note, pas l\'écran ni le sel', () => {
  const p = auQuai();
  p.jouer(p.socle('corriger', { espace: 'fil', chemin: '/compteurs/mefiance/valeur', valeur: 2 }));
  p.jouer(p.socle('corriger', { espace: 'fil', chemin: `/compteurs/air/par/${ILSE}`, delta: 1 }));
  assert.deepEqual([etat(p).compteurs.mefiance!.valeur, etat(p).compteurs.air!.par[ILSE]], [2, 1]);
  assert.equal(p.refus(p.socle('corriger', { espace: 'fil', chemin: '/sel', valeur: 'x'.repeat(8) })), 'chemin_ferme');
  assert.equal(p.refus(p.socle('corriger', { espace: 'fil', chemin: '/ecran/vue', valeur: {} })), 'chemin_ferme');
});

test('rejouer un jet avec les dés écrits redonne la même entrée', () => {
  const p = auQuai();
  const avant = p.seance;
  const n = p.n;
  const e = joue(p, 'jet_cite', { jet: { cle: 'chance', seuil: 9 }, sujet: TEO, lance: 'app' });
  const ref = p.ligne(e.id).public!.ref;
  p.seance = avant;
  p.n = n;
  const id = p.jouer(fil('jet_cite', { jet: { cle: 'chance', seuil: 9 }, sujet: TEO, lance: 'app' }), {}, { hasard: hasardRejoue([{ jets: e.jets, cles: e.cles, ref }]), le: e.le });
  assert.deepEqual(entree(p, id), e);
});

test('la liste des épisodes : un combat préparé se renomme avant de s\'ouvrir, ouvert il garde son nom, rejoué aussi ; chaque pas se défait', () => {
  const p = auQuai();
  const e = joue(p, 'episode_renommer', { cle: EMBUSCADE, titre: '  La souricière ' });
  assert.equal(e.annulable, 'toujours');
  assert.match(dit(p, e)!, /^« .+ » s’appelle maintenant « La souricière »\.$/);
  p.jouer(p.socle('episode_creer', { cle: EMBUSCADE, module: 'essai/duel', element: EMBUSCADE }));
  assert.equal(etat(p).episodes[EMBUSCADE]!.titre, 'La souricière');
  const encore = joue(p, 'episode_renommer', { cle: EMBUSCADE, titre: 'Deuxième manche' });
  assert.deepEqual([etat(p).episodes[EMBUSCADE]!.titre, etat(p).rangement!.titres[EMBUSCADE]], ['Deuxième manche', 'Deuxième manche']);
  assert.equal(p.refus(fil('episode_renommer', { cle: EMBUSCADE, titre: 'Deuxième manche' })), 'sans_effet');
  p.annuler(encore.id);
  assert.deepEqual([etat(p).episodes[EMBUSCADE]!.titre, etat(p).rangement!.titres[EMBUSCADE]], ['La souricière', 'La souricière']);
  assert.equal(p.refus(fil('episode_renommer', { cle: 'inconnu', titre: 'X' })), 'episode_inconnu');
});

test('la liste des épisodes : retirer un combat ôte son ordre de l\'écran des joueurs sans rien perdre de lui, et cela se défait', () => {
  const p = enDuel();
  joue(p, 'calque', { calque: 'ordre', pose: { genre: 'episode', episode: EMBUSCADE } });
  const avant = etat(p);
  const e = joue(p, 'episode_retirer', { cle: EMBUSCADE, retire: true });
  assert.match(dit(p, e)!, / : retiré de la liste\.$/);
  assert.equal('ordre' in etat(p).ecran.calques, false);
  assert.deepEqual(etat(p).episodes, avant.episodes);
  assert.deepEqual(episodesEnCours(etat(p)), []);
  assert.equal(p.refus(fil('episode_retirer', { cle: EMBUSCADE, retire: true })), 'sans_effet');
  p.annuler(e.id);
  assert.deepEqual(etat(p), avant);
  joue(p, 'episode_retirer', { cle: EMBUSCADE, retire: true });
  joue(p, 'episode_retirer', { cle: EMBUSCADE, retire: false });
  assert.equal(episodesEnCours(etat(p)).length, 1);
});
