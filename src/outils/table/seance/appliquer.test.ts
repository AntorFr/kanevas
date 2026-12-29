// The cycle of a command (session model § 3.4, § 5.1, § 5.2, § 10.3, § 11.4), on an invented duel.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { z } from 'zod';

import { appliquer, appliquerLot, durablesDuJournal, lireJournal, recevoir, type Applique, type Auteur } from './appliquer.js';
import { compter, projections, type LigneLue } from './compter.js';
import type { Decision, ModuleSeance } from './contrat.js';
import { ANNULABLES_IMPOSES, MODULE_SOCLE, SORTE_ILLISIBLE, schemaEntree, type PartPublique } from './entree.js';
import { FauteModule } from './frontiere.js';
import { hasardRejoue } from './hasard.js';
import { partsRecues, refsMortes } from './joueur.js';
import { BORNES_VIE, HEROS_ESSAI, MODULES_ESSAI, Partie, SEANCE_VIDE, hasardSeme, reglesEssai, type Duel } from './monde-noyau.js';
import type { EtatFil } from './types-fil.js';

const QUAI = 'episode:quai';
const etats = (p: Partie): unknown => Object.fromEntries(Object.entries(p.seance.etats).map(([k, d]) => [k, d.etat]));
const vie = (p: Partie, cle: string): number => p.etat<{ vie: number }>(`entite:${cle}`).vie;
const regler = (coup: string, sur: string, plus: object = {}): object => ({ sorte: 'essai/duel:regler', espace: QUAI, donnees: { coup, sur }, ...plus });
const joueur = (...tenus: string[]): Partial<Auteur> => ({ compte: 9, role: 'joueur', porte: 'ecran', tenus });
/** The stored part of an entry that says something. */
const partDe = (p: Partie, id: string): Extract<PartPublique, { table: unknown }> => p.ligne(id).public as Extract<PartPublique, { table: unknown }>;
const parRef = (p: Partie) => (ref: string): PartPublique | null => (p.seance.journal as LigneLue[]).find((l) => l.public?.ref === ref)?.public ?? null;
/** The names of the texts the table still shows, read as a player's page reads them. */
const montre = (p: Partie): string[] => {
  const recues = (p.seance.journal as LigneLue[]).flatMap((l) => partsRecues(l.public, [], parRef(p)));
  const mortes = refsMortes(recues);
  return recues.filter((r) => 'part' in r && !mortes.has(r.ref)).map((r) => r.ref);
};
/** What a command gave, when it must pass. */
const passe = (p: Partie, c: object | object[], a: Partial<Auteur> = {}): Applique => {
  const r = p.essayer(c, a);
  assert.ok(!('refus' in r), JSON.stringify(r));
  return r;
};
/** A world whose duel decides something else for `suivant`. */
const duelQui = (decider: ModuleSeance['decider'], plus: Partial<ModuleSeance> = {}): Partie => {
  const p = Partie.enDuel(reglesEssai({ duel: { ...plus, decider: (l, c, h) => (c.sorte.endsWith(':suivant') ? decider(l, c, h) : MODULES_ESSAI.duel.decider(l, c, h)) } }));
  return p;
};
const suivant = { sorte: 'essai/duel:suivant', espace: QUAI };
const entree = (plus: object): Decision => ({ entrees: [{ sorte: 'essai/duel:suivant', forme: 1, regles: 1, donnees: {}, ecarts: [], annulable: 'toujours', ...plus }] });
/** A fault of code: thrown, with its code, and nothing has moved. */
function faute(p: Partie, code: string, c: object = suivant): void {
  const avant = p.seance;
  assert.throws(() => p.essayer(c), (e: unknown) => e instanceof FauteModule && e.code === code, code);
  assert.equal(p.seance, avant);
}

// ---- Opening, participants, episodes.

test('ouvrir crée le fil et les participants, sert de base au pli, et ne s\'annule pas', () => {
  const p = Partie.ouverte();
  const { entree: e } = p.ligne('srv.1');
  assert.deepEqual(Object.keys(p.seance.etats), ['fil', 'entite:j.antor', 'entite:j.lise']);
  for (const doc of Object.values(p.seance.etats)) {
    assert.deepEqual([doc.pli, doc.depart, doc.pli_rang, doc.version, doc.alerte], [doc.etat, doc.etat, 1, 1, null]);
  }
  assert.equal(e.annulable, 'jamais');
  assert.equal(e.cles!.length, 3, 'le sel du fil et les deux noms publics');
  assert.equal(p.refus(p.socle('annuler', { cible: 'srv.1' })), 'non_annulable');
  assert.equal(p.refus(p.socle('ouvrir')), 'seance_deja_ouverte');
  assert.equal(new Partie().refus({ sorte: 'essai/heros:vie', pour: 'j.antor', donnees: { delta: 1 } }), 'participant_inconnu');
  assert.equal(new Partie().refus(new Partie().socle('soiree_ouvrir')), 'seance_non_ouverte');
});

test('un épisode naît d\'un élément : son état, ses participants, un alias pour chacun, le réglage de ceux qui étaient là', () => {
  const p = Partie.ouverte();
  const id = p.jouer(p.socle('episode_creer', { cle: 'pont', module: 'essai/duel', element: 'pont' }));
  const fil = p.etat<EtatFil>('fil');
  assert.equal(fil.episodes.pont!.titre, 'Sur le pont');
  assert.deepEqual(Object.keys(fil.episodes.pont!.alias).sort(), ['j.antor', 'pont.vigiles']);
  assert.deepEqual([fil.participants['pont.vigiles']!.portee, fil.participants['pont.vigiles']!.episode], ['episode', 'pont']);
  assert.deepEqual(p.etat('entite:pont.vigiles'), { nombre: 3 });
  assert.deepEqual(p.etat('entite:j.antor').derive, { vie_max: 15 });
  assert.deepEqual(p.ligne(id).entree.ou, { episode: 'pont' });
  const fille = p.seance.journal.at(-1) as LigneLue;
  assert.deepEqual([fille.entree.sorte, fille.entree.cause], ['table/socle:participant_ajouter', id]);
});

test('annuler la création d\'un épisode reprend tout, tant que rien n\'y a été joué ; sa clé redevient libre', () => {
  const p = Partie.ouverte();
  const avant = etats(p) as Record<string, unknown>;
  const creer = p.socle('episode_creer', { cle: 'pont', module: 'essai/duel', element: 'pont' });
  const id = p.jouer(creer);
  p.annuler(id);
  assert.deepEqual(etats(p), { ...avant, 'episode:pont': null, 'entite:pont.vigiles': null });
  assert.equal(p.refus({ sorte: 'essai/duel:debuter', espace: 'episode:pont' }), 'espace_inconnu');
  p.jouer(creer);
  assert.deepEqual(p.etat('entite:pont.vigiles'), { nombre: 3 });
  const q = Partie.enDuel();
  assert.equal(q.refus(q.socle('annuler', { cible: 'srv.2' })), 'pas_le_dernier');
});

test('un épisode clos ne se joue plus ; le rouvrir, c\'est annuler sa clôture, même après un autre épisode', () => {
  const p = Partie.enDuel();
  const clore = p.jouer(p.socle('episode_clore', { cle: 'quai' }));
  assert.equal(p.refus(suivant), 'episode_fini');
  assert.equal(p.refus({ sorte: 'essai/duel:suivant' }), 'espace_requis', 'un épisode fini n\'est pas visé sans être nommé');
  assert.equal(p.refus(p.socle('episode_creer', { cle: 'quai', module: 'essai/duel', element: 'quai' })), 'episode_existe');
  p.jouer(p.socle('episode_creer', { cle: 'pont', module: 'essai/duel', element: 'pont' }));
  p.annuler(clore);
  p.jouer(suivant);
  assert.equal(p.etat<Duel>(QUAI).tour, 2);
});

test('la clé, le module et l\'élément d\'un épisode se vérifient avant de rien créer', () => {
  const p = Partie.ouverte();
  const creer = (d: object): string => p.refus(p.socle('episode_creer', { cle: 'x', module: 'essai/duel', element: 'quai', ...d }));
  assert.equal(creer({ cle: 'a/b' }), 'cle_invalide');
  assert.equal(creer({ module: 'essai/heros' }), 'module_inconnu');
  assert.equal(creer({ element: 'absent' }), 'element_inconnu');
  assert.equal(p.refus(p.socle('participant_ajouter', { cle: 'j.lise', genre: 'essai/heros', nom: 'Lise', portee: 'seance', source: null, amorce: null })), 'participant_existe');
  assert.equal(p.refus(p.socle('participant_ajouter', { cle: 'x.un', genre: 'autre/genre', nom: 'X', portee: 'seance', source: null, amorce: null })), 'genre_inconnu');
});

// ---- One command, one batch.

test('un lot refusé laisse tout intact et dit laquelle de ses commandes l\'est', () => {
  const p = Partie.enDuel();
  const avant = p.seance;
  const copie = JSON.stringify(avant);
  const r = p.essayer([{ sorte: 'essai/heros:vie', pour: 'j.antor', donnees: { delta: -1 } }, regler('c-rien', 'j.lise')]);
  assert.ok('refus' in r);
  assert.deepEqual([r.refus.code, r.commande], ['coup_inconnu', 1]);
  assert.equal(p.seance, avant);
  assert.equal(JSON.stringify(avant), copie);
});

test('chaque document touché prend une version par lot, pas une par commande', () => {
  const p = Partie.enDuel();
  const v = p.seance.etats['entite:j.antor']!.version;
  const un = { sorte: 'essai/heros:vie', pour: 'j.antor', donnees: { delta: -1 } };
  const r = passe(p, [un, un, un]);
  assert.deepEqual(r.touches, ['entite:j.antor']);
  assert.equal(p.seance.etats['entite:j.antor']!.version, v + 1);
  assert.deepEqual(r.lignes.map((l) => l.entree.id), ['srv.6', 'srv.7', 'srv.8']);
  assert.equal(r.compteChange, false);
});

test('une commande mal faite est refusée avec le champ en cause', () => {
  const p = Partie.enDuel();
  assert.equal(p.refus({ sorte: 'essai/duel:rien' }), 'commande_inconnue');
  assert.equal(p.refus({ sorte: 'essai/duel:suivant', forme: 2 }), 'forme_perimee');
  assert.equal(p.refus({ sorte: 'essai/heros:vie', pour: 'j.antor', donnees: { delta: 1, plus: 1 } }), 'donnees_invalides');
  assert.equal(p.refus({ sorte: 'essai/duel:suivant', inconnu: 1 }), 'commande_invalide');
  assert.equal(p.refus({ sorte: 'essai/duel:constructor' }), 'commande_inconnue');
  assert.equal(p.refus(regler('c-rien', 'personne')), 'participant_inconnu');
  assert.equal(p.refus([]), 'lot_invalide');
  assert.ok('refus' in appliquer(p.seance, p.regles, { compte: 1, role: 'mj', porte: 'ecran' }, null, { plume: 'srv', dernierN: p.n, le: '2030-01-09T21:00:00Z', hasard: p.hasard }));
});

test('l\'entrée porte la soirée, l\'épisode, les noms tirés, et comment la table voyait ceux qu\'elle nomme', () => {
  const p = Partie.enDuel();
  p.jouer(p.socle('soiree_ouvrir'));
  p.jouer({ sorte: 'essai/duel:entrer', donnees: { qui: 'j.antor', vue: 'silhouette' } });
  const { coup, id } = p.frapper();
  assert.deepEqual(p.ligne(id).entree.ou, { soiree: 1, episode: 'quai' });
  assert.deepEqual(p.ligne(id).entree.cles, [coup.slice(2)]);
  const e = p.ligne(p.jouer(regler(coup, 'j.antor'))).entree;
  assert.deepEqual(e.vues, { 'j.antor': 'silhouette' });
  for (const l of p.seance.journal as LigneLue[]) assert.deepEqual(schemaEntree.parse(l.entree), l.entree);
});

test('une décision ne peut pas écrire dans ce qu\'elle lit', () => {
  const p = duelQui((l) => { l.etat<Duel>(QUAI)!.tour = 9; return entree({}); });
  assert.throws(() => p.essayer(suivant), TypeError);
  assert.equal(p.etat<Duel>(QUAI).tour, 1);
});

test('un état que son module refuse fait refuser la commande', () => {
  const p = Partie.enDuel();
  assert.equal(p.refus(p.socle('corriger', { espace: 'entite:j.lise', chemin: '/vie', delta: -7 })), 'etat_invalide');
});

// ---- Undo, change, reset, correct, gather.

test('annuler un coup emporte le règlement qui en découle ; le rétablir rend les deux', () => {
  const p = Partie.enDuel();
  const avant = etats(p);
  const { coup, id, force } = p.frapper();
  p.jouer(regler(coup, 'j.antor', { cause: id }));
  assert.equal(vie(p, 'j.antor'), 10 - force);
  const undo = p.annuler(id);
  assert.deepEqual(etats(p), avant);
  assert.equal(p.refus(p.socle('annuler', { cible: id })), 'deja_annulee');
  assert.equal(p.refus(regler(coup, 'j.antor', { cause: id })), 'entree_ne_compte_plus');
  p.retablir(undo);
  assert.equal(vie(p, 'j.antor'), 10 - force);
  assert.equal(p.refus(p.socle('retablir', { cible: undo })), 'deja_retablie');
  assert.equal(p.refus(p.socle('retablir', { cible: id })), 'cible_invalide');
  assert.equal(p.refus(p.socle('annuler', { cible: 'srv.999' })), 'entree_inconnue');
});

test('changer un règlement se décide comme si le premier n\'avait pas eu lieu', () => {
  const p = Partie.enDuel();
  p.jouer(p.socle('corriger', { espace: 'entite:j.lise', chemin: '/vie', delta: -5 }));
  const { coup } = p.frapper();
  const premier = p.jouer(regler(coup, 'j.lise'));
  assert.deepEqual([vie(p, 'j.lise'), p.ligne(premier).entree.mesures![0]!.valeur], [0, 1]);
  const second = p.jouer(regler(coup, 'j.lise', { remplace: premier }));
  assert.equal(p.ligne(second).entree.mesures![0]!.valeur, 1, 'sur la vie d\'avant le premier, pas sur zéro');
  const r = passe(p, regler(coup, 'j.antor', { remplace: second }));
  assert.equal(r.compteChange, true);
  assert.equal(vie(p, 'j.lise'), 1);
  assert.equal(p.refus(regler(coup, 'j.antor', { remplace: second })), 'entree_ne_compte_plus');
  p.annuler(r.lignes[0]!.entree.id);
  assert.equal(vie(p, 'j.lise'), 0, 'le deuxième compte de nouveau');
  assert.equal(p.refus(regler(coup, 'j.antor')), 'coup_regle');
});

test('un changement refusé laisse le premier en place', () => {
  const p = Partie.enDuel();
  const { coup } = p.frapper();
  const premier = p.jouer(regler(coup, 'j.lise'));
  const avant = p.seance;
  assert.equal(p.refus(regler('c-rien', 'j.antor', { remplace: premier })), 'coup_inconnu');
  assert.equal(p.seance, avant);
});

test('remettre un épisode à son début, puis annuler la remise', () => {
  const p = Partie.enDuel();
  const debut = p.etat(QUAI);
  p.jouer(suivant);
  const { coup } = p.frapper();
  p.jouer(regler(coup, 'j.antor'));
  const joue = etats(p);
  const id = p.jouer(p.socle('remettre', { espaces: [QUAI, 'entite:j.antor'], repere: 'debut' }));
  assert.equal(vie(p, 'j.antor'), 10);
  assert.deepEqual(p.etat(QUAI), { ...debut, tour: 0 }, 'l\'entrée du repère est remise aussi');
  p.annuler(id);
  assert.deepEqual(etats(p), joue);
});

test('une remise se refuse sur le fil, sans repère, ou sur un espace qui n\'existe pas', () => {
  const p = Partie.enDuel();
  const remettre = (espaces: string[], repere = 'debut'): string => p.refus(p.socle('remettre', { espaces, repere }));
  assert.equal(remettre(['fil']), 'espace_interdit');
  assert.equal(remettre([QUAI], 'jamais-vu'), 'repere_inconnu');
  assert.equal(remettre(['entite:personne']), 'espace_inconnu');
});

test('annuler ce qu\'une remise a déjà entièrement rendu se refuse', () => {
  const p = Partie.enDuel();
  const { id } = p.frapper();
  p.jouer(p.socle('remettre', { espaces: [QUAI], repere: 'debut' }));
  assert.equal(p.refus(p.socle('annuler', { cible: id })), 'deja_remise');
});

test('annuler ce qui suivait une entrée ne la ferme pas : on l\'annule ensuite, même quand elle n\'avait elle-même rien changé', () => {
  const p = duelQui(() => entree({}));
  const avant = vie(p, 'j.antor');
  const jet = p.jouer(suivant);
  assert.equal(p.ligne(jet).entree.ecarts.length, 0);
  const suite = p.jouer({ sorte: 'essai/heros:vie', pour: 'j.antor', cause: jet, donnees: { delta: -2 } });
  assert.equal(vie(p, 'j.antor'), avant - 2);
  p.annuler(suite);
  p.annuler(jet);
  assert.equal(vie(p, 'j.antor'), avant);
  assert.equal(p.refus(p.socle('annuler', { cible: jet })), 'deja_annulee');
});

test('« dernier » : un tour ne s\'annule qu\'après ceux d\'ensuite', () => {
  const p = Partie.enDuel();
  const [un, deux] = [p.jouer(suivant), p.jouer(suivant)];
  assert.equal(p.refus(p.socle('annuler', { cible: un })), 'pas_le_dernier');
  p.annuler(deux);
  p.annuler(un);
  assert.equal(p.etat<Duel>(QUAI).tour, 1);
});

test('corriger n\'ouvre que les champs que leur propriétaire a ouverts au MJ, avec le bon genre d\'écart', () => {
  const p = Partie.enDuel();
  const corriger = (espace: string, chemin: string, plus: object = { delta: 1 }): string => p.refus(p.socle('corriger', { espace, chemin, ...plus }));
  assert.equal(corriger('entite:j.lise', '/derive/vie_max'), 'chemin_ferme');
  assert.equal(corriger('entite:j.lise', '/vie', { valeur: 3 }), 'chemin_ferme');
  assert.equal(corriger(QUAI, '/tour'), 'chemin_ferme');
  assert.equal(corriger('entite:j.lise', '/sac/lampe/reste'), 'chemin_impossible');
  assert.equal(corriger('entite:personne', '/vie'), 'espace_inconnu');
  const id = p.jouer(p.socle('corriger', { espace: 'entite:j.lise', chemin: '/sac/gourde/reste', delta: 3 }));
  p.annuler(id);
  assert.deepEqual(p.etat('entite:j.lise').sac, { gourde: { reste: 2 } });
});

test('un geste est une mère et ses filles : tout passe ou rien, tout s\'annule d\'un coup, aussi difficilement que la plus difficile', () => {
  const p = Partie.enDuel();
  const avant = etats(p);
  const perdre = (pour: string, delta: number): object => ({ sorte: 'essai/heros:vie', forme: 1, donnees: { delta }, pour });
  const id = p.jouer(p.socle('geste', { commandes: [perdre('j.antor', -3), perdre('j.lise', -2)] }));
  assert.deepEqual([vie(p, 'j.antor'), vie(p, 'j.lise')], [7, 4]);
  assert.equal(p.ligne(id).entree.annulable, 'toujours');
  p.annuler(id);
  assert.deepEqual(etats(p), avant);
  const tour = p.jouer(p.socle('geste', { commandes: [perdre('j.antor', -3), { ...suivant, forme: 1, donnees: {} }] }));
  assert.equal(p.ligne(tour).entree.annulable, 'dernier');
  p.jouer(suivant);
  assert.equal(p.refus(p.socle('annuler', { cible: tour })), 'pas_le_dernier');
  const seule = { ...p.socle('annuler', { cible: tour }), forme: 1 };
  assert.equal(p.refus(p.socle('geste', { commandes: [perdre('j.antor', -1), seule] })), 'geste_interdit');
  assert.equal(p.refus(p.socle('geste', { commandes: [perdre('j.antor', -1), { ...regler('c-rien', 'j.lise'), forme: 1 }] })), 'coup_inconnu');
});

test('les suites d\'une décision naissent filles, au plus deux niveaux', () => {
  const p = Partie.enDuel();
  const avant = etats(p) as object;
  const id = p.jouer({ sorte: 'essai/duel:rallier', espace: QUAI, donnees: { nom: 'renfort', profondeur: 2 } });
  assert.deepEqual([p.etat('entite:quai.renfort'), p.etat('entite:quai.renfortb')], [{ nombre: 1 }, { nombre: 1 }]);
  p.annuler(id);
  assert.deepEqual(etats(p), { ...avant, 'entite:quai.renfort': null, 'entite:quai.renfortb': null });
  faute(p, 'decision_invalide', { sorte: 'essai/duel:rallier', espace: QUAI, donnees: { nom: 'trop', profondeur: 4 } });
});

test('dans un geste, une commande ne nomme pas de cause : elle est fille du geste', () => {
  const p = Partie.enDuel();
  const { coup, id } = p.frapper();
  const reglement = { ...regler(coup, 'j.lise'), forme: 1 };
  const r = p.essayer(p.socle('geste', { commandes: [{ ...reglement, cause: id }] }));
  assert.ok('refus' in r);
  assert.deepEqual([r.refus.code, r.refus.champ], ['champ_interdit', 'cause']);
  const mere = p.jouer(p.socle('geste', { commandes: [reglement] }));
  assert.equal((p.seance.journal.at(-1) as LigneLue).entree.cause, mere);
});

test('annuler, ou rétablir, ce qui rendrait un état que son module refuse se refuse, et rien ne bouge', () => {
  const p = Partie.enDuel();
  const corriger = (delta: number): string => p.jouer(p.socle('corriger', { espace: 'entite:j.lise', chemin: '/vie', delta }));
  const soin = corriger(3);
  const perte = corriger(-8);
  assert.equal(vie(p, 'j.lise'), 1);
  assert.equal(p.refus(p.socle('annuler', { cible: soin })), 'etat_invalide', 'sans le soin : 6 - 8');
  const undo = p.annuler(perte);
  p.annuler(soin);
  assert.equal(p.refus(p.socle('retablir', { cible: undo })), 'etat_invalide');
  assert.equal(vie(p, 'j.lise'), 6);
});

test('rétablir après avoir rejoué se refuse : jamais deux règlements vivants pour un coup', () => {
  const p = Partie.enDuel();
  const { coup, force } = p.frapper();
  const undo = p.annuler(p.jouer(regler(coup, 'j.antor')));
  const rejoue = p.jouer(regler(coup, 'j.antor'));
  const r = p.essayer(p.socle('retablir', { cible: undo }));
  assert.ok('refus' in r);
  assert.deepEqual([r.refus.code, r.refus.champ], ['ecrit_depuis', 'cible']);
  const second = p.annuler(rejoue);
  p.retablir(undo);
  assert.equal(vie(p, 'j.antor'), 10 - force);
  assert.equal(p.refus(p.socle('retablir', { cible: second })), 'ecrit_depuis', 'le premier est revenu : l\'autre ne revient pas à côté');
});

// ---- What the decider of the core decides.

test('un participant sort de la séance avec son motif, et l\'annuler le ramène', () => {
  const p = Partie.enDuel();
  const sorti = (): unknown => p.etat<EtatFil>('fil').participants['j.lise']!.sorti;
  const motif = 'parti';
  const r = passe(p, p.socle('participant_sortir', { cle: 'j.lise', motif }));
  assert.deepEqual([sorti(), r.touches], [{ motif }, ['fil']]);
  assert.equal(vie(p, 'j.lise'), 6, 'son état reste');
  p.annuler(r.lignes[0]!.entree.id);
  assert.equal(sorti(), null);
  assert.equal(p.refus(p.socle('participant_sortir', { cle: 'j.personne', motif })), 'participant_inconnu');
  assert.equal(p.refus(p.socle('participant_sortir', { cle: 'j.lise', motif: '' })), 'donnees_invalides');
});

test('rafraîchir écrit ce que l\'appelant a relu dans l\'état des participants nommés, et d\'eux seuls', () => {
  const p = Partie.enDuel();
  const ecart = (espace: string, chemin = '/derive/vie_max'): object => ({ espace, chemin, g: 'valeur', apres: 12 });
  const commande = p.socle('rafraichir', { participants: ['j.lise'] });
  const id = p.jouer(commande, {}, { apport: [ecart('entite:j.lise')] });
  assert.deepEqual(p.etat('entite:j.lise').derive, { vie_max: 12 }, 'un champ que le MJ ne corrige pas à la main');
  p.annuler(id);
  assert.deepEqual(p.etat('entite:j.lise').derive, { vie_max: 6 });
  const avant = p.seance;
  for (const e of [ecart('entite:j.antor'), ecart(QUAI, '/tour'), ecart('fil', '/scene'), ecart('entite:j.lise', '')]) {
    assert.throws(() => p.essayer(commande, {}, { apport: [e] }), (x: unknown) => x instanceof FauteModule && x.code === 'ecart_interdit', JSON.stringify(e));
  }
  assert.equal(p.seance, avant);
});

// ---- The chance.

test('un hasard rejoué rend les mêmes jets et les mêmes noms, donc la même entrée', () => {
  const p = Partie.enDuel();
  const commandes = [{ sorte: 'essai/duel:frapper', espace: QUAI }, { sorte: 'essai/duel:rallier', espace: QUAI, donnees: { nom: 'renfort' } }];
  for (const c of [...commandes, null]) {
    const avant = p.seance;
    const n = p.n;
    const commande = c ?? regler(Object.keys(p.etat<Duel>(QUAI).coups)[0]!, 'j.lise');
    const r = passe(p, commande);
    const rejeu = appliquerLot(avant, p.regles, { compte: 1, role: 'mj', porte: 'ecran' }, [{ forme: 1, donnees: {}, ...commande }], {
      plume: 'srv', dernierN: n, le: r.lignes[0]!.entree.le, hasard: hasardRejoue(r.lignes.map((l) => ({ ...l.entree, ref: l.public?.ref }))),
    });
    assert.deepEqual(rejeu, r);
  }
});

test('un nombre tiré qui n\'est pas un dé écrit est une faute de code', () => {
  faute(duelQui((_l, _c, h) => { h.reel(); return entree({}); }), 'hasard_cache');
  faute(duelQui(() => entree({ jets: [{ cle: 'x', formule: '1d6', des: [{ faces: 6, valeur: 3, garde: true }], total: 3, source: 'app' }] })), 'hasard_cache');
  assert.throws(() => hasardRejoue([]).reel(), RangeError);
});

// ---- The border.

test('un écart sur un champ que son propriétaire n\'a pas ouvert est une faute, comme un écart qui n\'a pas de sens', () => {
  const lise = 'entite:j.lise';
  faute(duelQui(() => entree({ ecarts: [{ espace: lise, chemin: '/sac/gourde', g: 'valeur' }] })), 'ecart_interdit');
  faute(duelQui(() => entree({ ecarts: [{ espace: lise, chemin: '/vie', g: 'valeur', apres: 1 }] })), 'ecart_interdit');
  faute(duelQui(() => entree({ ecarts: [{ espace: 'fil', chemin: '/scene', g: 'valeur', apres: 'x' }] })), 'ecart_interdit');
  faute(duelQui(() => entree({ ecarts: [{ espace: 'entite:personne', chemin: '/vie', g: 'nombre', delta: 1 }] })), 'ecart_interdit');
  faute(duelQui(() => entree({ ecarts: [{ espace: lise, chemin: '/sac/lampe/reste', g: 'nombre', delta: 1 }] })), 'ecart_interdit');
  faute(duelQui(() => entree({ ecarts: [{ espace: QUAI, chemin: '', g: 'valeur' }] })), 'ecart_interdit');
});

test('une mesure que l\'outil n\'a pas déclarée est une faute, comme celle qui compte un écart qui n\'est pas un nombre', () => {
  faute(duelQui(() => entree({ mesures: [{ nom: 'essai.autre', valeur: 1 }] })), 'mesure_inconnue');
  faute(duelQui(() => entree({ ecarts: [{ espace: QUAI, chemin: '/main', g: 'valeur', apres: null }], mesures: [{ nom: 'essai.perdus', valeur: 1, ecart: 0 }] })), 'mesure_inconnue');
});

test('une action durable se juge sur la déclaration de l\'entité du participant : type, forme, champs, numéro', () => {
  const durable = (d: object): Partie => duelQui(() => entree({ durables: [{ n: 1, participant: 'j.lise', forme: 1, action: { type: 'consommer', objet: 'gourde', n: 1 }, ...d }] }));
  passe(durable({}), suivant);
  faute(durable({ participant: 'quai.vigiles' }), 'durable_invalide');
  faute(durable({ participant: 'personne' }), 'durable_invalide');
  faute(durable({ forme: 2 }), 'durable_invalide');
  faute(durable({ action: { type: 'inventer' } }), 'durable_invalide');
  faute(durable({ action: { type: 'consommer', objet: 'gourde', n: 1, secret: 1 } }), 'durable_invalide');
  const a = { n: 1, participant: 'j.lise', forme: 1, action: { type: 'consommer', objet: 'gourde', n: 1 } };
  faute(duelQui(() => entree({ durables: [a, a] })), 'durable_invalide');
});

test('une action durable n\'est plus à proposer quand son entrée est annulée ou son participant remis', () => {
  const p = Partie.enDuel();
  const boire = (pour: string): string => p.jouer({ sorte: 'essai/heros:boire', pour, donnees: { objet: 'gourde' } });
  const [a, b, c] = [boire('j.antor'), boire('j.lise'), boire('j.antor')];
  p.annuler(c);
  p.jouer(p.socle('remettre', { espaces: ['entite:j.lise'], repere: 'debut' }));
  assert.deepEqual(durablesDuJournal(p.seance.journal), [
    { entree: a, n: 1, participant: 'j.antor', compte: true }, { entree: b, n: 1, participant: 'j.lise', compte: false }, { entree: c, n: 1, participant: 'j.antor', compte: false },
  ]);
});

test('une entrée d\'un autre module, d\'une autre forme, vide, ou qui nomme elle-même sa cible est une faute', () => {
  faute(duelQui(() => entree({ sorte: 'essai/heros:vie' })), 'decision_invalide');
  faute(duelQui(() => entree({ regles: 2 })), 'decision_invalide');
  faute(duelQui(() => entree({ donnees: { plus: 1 } })), 'decision_invalide');
  faute(duelQui(() => entree({ cible: 'srv.2' })), 'decision_invalide');
  faute(duelQui(() => entree({ remplace: 'srv.2' })), 'decision_invalide');
  faute(duelQui(() => entree({ inconnu: 1 })), 'decision_invalide');
  faute(duelQui(() => ({ entrees: [] })), 'decision_invalide');
  faute(duelQui(() => ({ ...entree({}), suites: [{ sorte: `${MODULE_SOCLE}:annuler`, forme: 1, donnees: { cible: 'srv.2' } }] } as Decision)), 'decision_invalide');
});

test('les valeurs imposées d\'« annulable » sont celles des entrées du socle, et un décideur du socle ne peut pas en écrire d\'autres', () => {
  const p = Partie.enDuel();
  const imposees = ANNULABLES_IMPOSES as Record<string, string>;
  const id = p.jouer(suivant);
  p.retablir(p.annuler(id));
  p.jouer(p.socle('remettre', { espaces: [QUAI], repere: 'debut' }));
  p.jouer(p.socle('episode_clore', { cle: 'quai' }));
  const vues = new Set<string>();
  for (const { entree: e } of p.seance.journal as LigneLue[]) {
    const nom = e.sorte.startsWith(`${MODULE_SOCLE}:`) ? e.sorte.split(':')[1]! : '';
    if (imposees[nom]) { vues.add(nom); assert.equal(e.annulable, imposees[nom], nom); }
  }
  assert.deepEqual([...vues].sort(), ['annuler', 'episode_clore', 'ouvrir', 'remettre', 'retablir']);
  const { socle } = p.regles;
  const menteur = { ...p.regles, socle: { decider: (...a: Parameters<NonNullable<typeof socle>['decider']>): Decision => {
    const d = socle!.decider(...a);
    return 'refus' in d ? d : { entrees: d.entrees.map((e) => ({ ...e, annulable: 'dernier' as const })) };
  } } };
  const q = Partie.enDuel();
  assert.throws(() => appliquer(q.seance, menteur, { compte: 1, role: 'mj', porte: 'ecran' }, { ...q.socle('episode_clore', { cle: 'quai' }), forme: 1 },
    { plume: 'srv', dernierN: q.n, le: '2030-01-09T21:00:00Z', hasard: q.hasard }), FauteModule);
});

// ---- The public parts.

test('la part publique est rangée à part, sous un nom tiré ; chacun lit la sienne ou celle de la table, jamais celle d\'un autre', () => {
  const p = Partie.enDuel();
  const { coup, force } = p.frapper();
  const l = p.ligne(p.jouer(regler(coup, 'j.lise')));
  const part = l.public as Extract<PartPublique, { table: unknown }>;
  const pid = p.pid('j.lise');
  assert.equal(l.entree.cles, undefined, 'le nom public ne se lit pas dans l\'entrée du MJ');
  assert.ok(!JSON.stringify(l.entree).includes(part.ref));
  const lire = (...tenus: string[]): unknown[] => partsRecues(part, tenus.map((cle) => ({ cle, pid: p.pid(cle) })), () => null);
  const table = { modele: 'essai.duel.touche', donnees: { sur: pid } };
  const sienne = { modele: 'essai.duel.touche', donnees: { sur: pid, perdu: Math.min(6, force) } };
  assert.deepEqual(lire('j.antor'), [{ v: 1, ref: part.ref, part: table }]);
  assert.deepEqual(lire(), [{ v: 1, ref: part.ref, part: table }]);
  assert.deepEqual(lire('j.lise', 'j.antor'), [{ v: 1, ref: part.ref, part: sienne }]);
  assert.ok(!JSON.stringify(lire('j.lise')).includes('j.lise'));
  const deux: PartPublique = { ...part, table: null, soi: { 'j.lise': sienne, 'j.antor': table } };
  assert.deepEqual(partsRecues(deux, [], () => null), [], 'rien pour lui : rien ne dit que l\'entrée existe');
  assert.deepEqual(partsRecues(deux, [{ cle: 'j.lise', pid: 'a' }, { cle: 'j.antor', pid: 'b' }], () => null).map((x) => 'pour' in x && x.pour), ['a', 'b']);
});

test('annuler écrit une entrée, dont la part reprend celles de l\'entrée et de ses filles, et seul celui qui les avait lues l\'apprend', () => {
  const p = Partie.enDuel();
  const un = p.frapper();
  const premier = p.jouer(regler(un.coup, 'j.lise', { cause: un.id }));
  const deux = p.jouer({ sorte: 'essai/duel:frapper', espace: QUAI, cause: un.id });
  const second = p.jouer(regler(`c-${p.ligne(deux).entree.cles![0]!}`, 'j.antor', { cause: deux }));
  const refs = [premier, second].map((id) => p.ligne(id).public!.ref);
  const r = passe(p, p.socle('annuler', { cible: un.id }));
  const undo = r.lignes[0]!.public!;
  assert.equal(r.lignes.length, 1);
  assert.deepEqual(undo, { v: 1, ref: undo.ref, annule: refs });
  assert.deepEqual(partsRecues(undo, [], parRef(p)), [undo]);
  const cachee: PartPublique = { ...partDe(p, premier), table: null };
  const avecCachee = (ref: string): PartPublique | null => (ref === refs[0] ? cachee : parRef(p)(ref));
  assert.deepEqual(partsRecues(undo, [], avecCachee), [{ v: 1, ref: undo.ref, annule: [refs[1]] }], 'celle qu\'il n\'a pas reçue ne se nomme pas');
  assert.deepEqual(partsRecues(undo, [{ cle: 'j.lise', pid: 'x' }], avecCachee), [undo]);
  assert.deepEqual(partsRecues(undo, [], () => null), [], 'rien reçu : rien ne dit qu\'une annulation existe');
  const redo = passe(p, p.socle('retablir', { cible: r.lignes[0]!.entree.id })).lignes[0]!.public!;
  assert.deepEqual(redo, { v: 1, ref: redo.ref, annule: [undo.ref] });
  assert.deepEqual(partsRecues(redo, [], parRef(p)), [redo]);
  assert.deepEqual(partsRecues(redo, [], () => null), []);
});

test('annuler ce que personne n\'avait lu n\'écrit aucune part', () => {
  const p = Partie.enDuel();
  const { id } = p.frapper();
  assert.equal(passe(p, p.socle('annuler', { cible: id })).lignes[0]!.public, null);
});

test('un règlement changé reprend l\'ancien dans sa propre part ; annuler le changement rend l\'ancien au lecteur', () => {
  const p = Partie.enDuel();
  const { coup } = p.frapper();
  const premier = p.jouer(regler(coup, 'j.lise'));
  const second = p.jouer(regler(coup, 'j.antor', { remplace: premier }));
  const part = partDe(p, second);
  assert.deepEqual(part.annule, [partDe(p, premier).ref]);
  assert.deepEqual(partsRecues(part, [], parRef(p)), [{ v: 1, ref: part.ref, part: part.table, annule: part.annule }]);
  assert.deepEqual(montre(p), [part.ref]);
  const troisieme = p.jouer(regler(coup, 'j.lise', { remplace: second }));
  assert.deepEqual(montre(p), [partDe(p, troisieme).ref], 'changer deux fois ne rend pas le premier');
  p.annuler(troisieme);
  assert.deepEqual(montre(p), [part.ref]);
  p.annuler(premier);
  assert.deepEqual(montre(p), [], 'annuler le premier emporte son changement');
});

test('un changement que la table ne voit pas retire quand même l\'ancien règlement à ceux qui l\'avaient lu', () => {
  const muet = { decider: (...a: Parameters<ModuleSeance['decider']>): Decision => {
    const d = MODULES_ESSAI.duel.decider(...a);
    return 'refus' in d || a[1].remplace === undefined ? d : { ...d, entrees: d.entrees.map(({ public: _tue, ...e }) => e) };
  } };
  const p = Partie.enDuel(reglesEssai({ duel: muet }));
  const { coup } = p.frapper();
  const premier = p.jouer(regler(coup, 'j.lise'));
  const { public: part } = p.ligne(p.jouer(regler(coup, 'j.antor', { remplace: premier })));
  assert.deepEqual(part, { v: 1, ref: part!.ref, annule: [partDe(p, premier).ref] });
});

test('une remise retire aux lecteurs ce qu\'elle ôte en entier, et l\'annuler le leur rend', () => {
  const p = Partie.enDuel();
  const [a, b] = [p.frapper(), p.frapper()];
  const [un, deux] = [p.jouer(regler(a.coup, 'j.antor')), p.jouer(regler(b.coup, 'j.lise'))];
  const refs = [un, deux].map((id) => partDe(p, id).ref);
  const id = p.jouer(p.socle('remettre', { espaces: [QUAI, 'entite:j.antor'], repere: 'debut' }));
  assert.deepEqual(montre(p), [refs[1]], 'le second garde ce qu\'il a fait à Lise, qui n\'est pas remise');
  p.annuler(id);
  assert.deepEqual(montre(p), refs);
});

test('la première forme d\'une annulation, un seul nom, se lit comme une liste d\'un nom', () => {
  const texte: PartPublique = { v: 1, ref: 'a1a1a1a1', table: { modele: 'm', donnees: {} } };
  const undo: PartPublique = { v: 1, ref: 'b2b2b2b2', annule: 'a1a1a1a1' };
  assert.deepEqual(partsRecues(undo, [], () => texte), [{ v: 1, ref: 'b2b2b2b2', annule: ['a1a1a1a1'] }]);
  assert.deepEqual([...refsMortes([texte, undo])], ['a1a1a1a1']);
  assert.deepEqual([...refsMortes([texte, undo, { ref: 'c3c3c3c3', annule: ['b2b2b2b2'] }])], ['b2b2b2b2'], 'l\'annulation annulée rend la part');
  const noeud: Record<string, PartPublique> = { d4d4d4d4: { v: 1, ref: 'd4d4d4d4', annule: ['e5e5e5e5'] }, e5e5e5e5: { v: 1, ref: 'e5e5e5e5', annule: ['d4d4d4d4'] } };
  assert.deepEqual(partsRecues(noeud.d4d4d4d4, [], (r) => noeud[r]), [], 'un nœud de noms ne bloque pas la lecture');
  assert.deepEqual([...refsMortes(Object.values(noeud))], ['d4d4d4d4'], 'on ne reprend que ce qui vient avant');
});

test('rétablir l\'annulation d\'un changement n\'annule pas l\'entrée changée', () => {
  const p = Partie.enDuel();
  const { coup, force } = p.frapper();
  const premier = p.jouer(regler(coup, 'j.lise'));
  const second = p.jouer(regler(coup, 'j.antor', { remplace: premier }));
  p.retablir(p.annuler(second));
  assert.equal(vie(p, 'j.antor'), 10 - force);
  assert.deepEqual(projections(p.seance.journal).annulations.find((a) => a.cible === premier)?.motif, 'remplacee');
});

test('une part publique ne laisse sortir ni clé, ni espace, ni identifiant d\'entrée, ni champ non déclaré', () => {
  const part = z.strictObject({ modele: z.literal('m'), donnees: z.strictObject({ nom: z.string() }) });
  const commandes = { ...MODULES_ESSAI.duel.commandes, suivant: { forme: 1, schema: z.strictObject({}), public: { table: part } } };
  const avec = (publique: object): Partie => duelQui(() => entree({ public: publique }), { commandes });
  const table = (donnees: object): object => ({ table: { modele: 'm', donnees } });
  passe(avec(table({ nom: 'Lise' })), suivant);
  for (const nom of ['j.lise', 'entite:j.lise', 'quai.vigiles', 'srv.2']) faute(avec(table({ nom })), 'public_invalide');
  faute(avec(table({ nom: 'Lise', vie: 3 })), 'public_invalide');
  faute(avec({ soi: { 'j.lise': { modele: 'm', donnees: { nom: 'Lise' } } } }), 'public_invalide');
  faute(duelQui(() => entree({ public: table({ nom: 'Lise' }) })), 'public_invalide');
});

// ---- The player.

test('un joueur agit pour un personnage qu\'il tient, nommé par son identifiant public, dont la clé ne sort jamais', () => {
  const p = Partie.enDuel();
  const [antor, lise] = [p.pid('j.antor'), p.pid('j.lise')];
  const id = p.jouer({ sorte: 'essai/heros:vie', pour: lise, donnees: { delta: -1 } }, joueur('j.lise'));
  assert.deepEqual(p.ligne(id).entree.acteur, { compte: 9, role: 'joueur', pour: 'j.lise', porte: 'ecran' });
  assert.equal(vie(p, 'j.lise'), 5);
  p.jouer({ sorte: 'essai/duel:defier', pour: lise, donnees: { contre: antor } }, joueur('j.lise'));
  assert.equal(p.etat<Duel>(QUAI).main, 'j.antor', 'la référence est traduite');
  const alias = p.etat<EtatFil>('fil').episodes.quai!.alias['quai.vigiles']!;
  p.jouer({ sorte: 'essai/duel:defier', pour: lise, donnees: { contre: alias } }, joueur('j.lise'));
  assert.equal(p.etat<Duel>(QUAI).main, 'quai.vigiles', 'un alias aussi');
});

test('un joueur est refusé sans jamais apprendre pourquoi', () => {
  const p = Partie.enDuel();
  const [antor, lise] = [p.pid('j.antor'), p.pid('j.lise')];
  const non = (c: object | object[], a = joueur('j.lise')): void => {
    const avant = p.seance;
    assert.deepEqual(p.essayer(c, a), { refus: { code: 'refuse', raison: '' } }, JSON.stringify(c));
    assert.equal(p.seance, avant);
  };
  const vieDe = (pour: string, plus: object = {}): object => ({ sorte: 'essai/heros:vie', pour, donnees: { delta: 1 }, ...plus });
  const defier = (contre: string): object => ({ sorte: 'essai/duel:defier', pour: lise, donnees: { contre } });
  non(vieDe(antor));
  non(vieDe('j.lise'));
  non(vieDe(lise), joueur());
  non(vieDe(lise), { compte: 9, role: 'joueur', porte: 'ecran' });
  non(vieDe(lise, { espace: 'entite:j.antor' }));
  non(vieDe(lise, { remplace: 'srv.2' }));
  non(vieDe(lise, { cause: 'srv.2' }));
  non({ sorte: 'essai/heros:vie', donnees: { delta: 1 } });
  non({ sorte: 'essai/heros:niveau', pour: lise, donnees: { vie_max: 99 } });
  non({ sorte: 'essai/heros:boire', pour: lise, donnees: { objet: 'absent' } });
  non({ sorte: 'essai/heros:boire', pour: lise, donnees: { objet: 'j.antor' } });
  non(defier('j.antor'));
  non(defier('inconnu'));
  non({ ...p.socle('annuler', { cible: 'srv.4' }), pour: lise });
  non([vieDe(lise), vieDe(antor)]);
  non(Array.from({ length: 11 }, () => vieDe(lise)));
  p.jouer(p.socle('episode_clore', { cle: 'quai' }));
  non(defier(antor));
});

test('la réaction d\'un joueur est un écart sur l\'état de l\'épisode : elle ne remplace rien, et suit le règlement auquel elle répond', () => {
  const p = Partie.enDuel();
  const { coup } = p.frapper();
  const premier = p.jouer(regler(coup, 'j.lise'));
  const blessee = vie(p, 'j.lise');
  const parer = (parade: string, plus: object = {}): object => ({ sorte: 'essai/duel:parer', pour: p.pid('j.lise'), donnees: { coup, parade }, ...plus });
  const parade = (): unknown => p.etat<Duel>(QUAI).coups[coup]!.regle?.parade;
  const id = p.jouer(parer('esquive'), joueur('j.lise'));
  const { entree: e } = p.ligne(id);
  assert.deepEqual([e.remplace, e.cause, e.acteur.role, e.acteur.pour, e.ecarts.map((x) => x.espace)], [undefined, undefined, 'joueur', 'j.lise', [QUAI]]);
  assert.equal(parade(), 'esquive');
  assert.equal(vie(p, 'j.lise'), blessee, 'le règlement compte toujours : c\'est au MJ de le changer');
  assert.equal(p.refus(parer('écran', { remplace: premier }), joueur('j.lise')), 'refuse');
  assert.equal(p.refus({ ...parer('écran'), pour: p.pid('j.antor') }, joueur('j.antor')), 'refuse', 'le coup n\'est pas sur lui');

  const undo = p.annuler(premier);
  assert.equal(parade(), undefined, 'sans règlement, la réaction n\'a plus d\'effet');
  p.retablir(undo);
  assert.equal(parade(), 'esquive', 'et revient avec lui');
  p.jouer(regler(coup, 'j.antor', { remplace: premier }));
  assert.equal(parade(), null, 'un règlement changé attend une nouvelle réponse');
  assert.equal(p.refus(parer('écran'), joueur('j.lise')), 'refuse');
});

test('une commande ouverte aux joueurs dont le module ne vérifie rien reste fermée', () => {
  const { verifierJoueur: _sans, ...reste } = MODULES_ESSAI.heros;
  const p = Partie.ouverte(reglesEssai({ heros: { ...reste, verifierJoueur: undefined } as unknown as Partial<ModuleSeance> }));
  assert.equal(p.refus({ sorte: 'essai/heros:vie', pour: p.pid('j.lise'), donnees: { delta: 1 } }, joueur('j.lise')), 'refuse');
});

// ---- Change of shape.

/** The same heroes, one shape later: a new field, `rang`. */
const herosForme2 = (): Partial<ModuleSeance> => {
  const schema = z.strictObject({ vie: z.int().min(0), derive: z.strictObject({ vie_max: z.int() }), sac: z.record(z.string(), z.unknown()), titres: z.array(z.string()), rang: z.int() });
  return {
    forme: 2,
    valider: (e) => { const r = schema.safeParse(e); return r.success ? { etat: r.data } : { erreur: { chemin: '/', raison: 'illisible' } }; },
    migrer: (e) => ({ ...(e as object), rang: 1 }),
  };
};

test('un changement de forme s\'écrit une fois, à la première commande qui touche l\'espace, et devient la base du pli', () => {
  const p = Partie.enDuel();
  const vieille = p.jouer({ sorte: 'essai/heros:vie', pour: 'j.lise', donnees: { delta: -2 } });
  const undo = p.annuler(p.jouer({ sorte: 'essai/heros:niveau', pour: 'j.lise', donnees: { vie_max: 9 } }));
  const q = new Partie(reglesEssai({ heros: herosForme2() }), 8);
  q.seance = p.seance;
  q.n = p.n;
  const r = passe(q, { sorte: 'essai/heros:vie', pour: 'j.lise', donnees: { delta: -1 } });
  assert.deepEqual(r.lignes.map((l) => l.entree.sorte), ['table/socle:migrer', 'essai/heros:vie']);
  assert.deepEqual([vie(q, 'j.lise'), q.etat('entite:j.lise').rang], [3, 1]);
  const doc = q.seance.etats['entite:j.lise']!;
  assert.deepEqual([doc.forme, doc.pli_rang, (doc.depart as { rang: number }).rang, (doc.depart as { vie: number }).vie], [2, r.lignes[0]!.rang, 1, 6]);
  assert.equal(q.seance.etats['entite:j.antor']!.forme, 1, 'un espace qu\'on ne touche pas attend');
  assert.equal(q.refus(q.socle('annuler', { cible: vieille })), 'entree_trop_ancienne');
  assert.equal(q.refus(q.socle('retablir', { cible: undo })), 'entree_trop_ancienne', 'pas un conflit : personne n\'a joué ce changement de forme');
  assert.equal(q.refus(q.socle('annuler', { cible: r.lignes[0]!.entree.id })), 'non_annulable');
  const ancienne = appliquer(q.seance, p.regles, { compte: 1, role: 'mj', porte: 'ecran' }, { ...suivant, forme: 1, donnees: {} }, { plume: 'srv', dernierN: q.n, le: '2030-01-09T21:00:00Z', hasard: q.hasard });
  assert.equal('refus' in ancienne && ancienne.refus.code, 'page_perimee', 'une page d\'avant ne joue pas sur un état d\'après');
});

// ---- Filing what was played elsewhere.

test('une entrée illisible est rangée telle quelle, une entrée qui ne se plie pas est gardée sans effet, et la suite continue', () => {
  const p = Partie.enDuel();
  const { regles } = p;
  const envoi = (n: number, texte: string, publique: string | null = null) => ({ bail: 'tab', n, texte, public: publique, recuLe: '2030-01-10T08:00:00Z' });
  const ecrite = (n: number, plus: object = {}): string => JSON.stringify({
    v: 1, id: `tab.${n}`, le: '2030-01-09T22:00:00Z', sorte: 'essai/heros:vie', forme: 1, regles: 1, acteur: { compte: 1, role: 'mj', porte: 'app' },
    donnees: { delta: -1 }, ecarts: [{ espace: 'entite:j.lise', chemin: '/vie', g: 'nombre', delta: -1, bornes: BORNES_VIE }], annulable: 'toujours', ...plus,
  });
  const vain = [{ espace: 'entite:personne', chemin: '/vie', g: 'nombre', delta: -1 }];
  let s = p.seance;
  const ranger = (...a: Parameters<typeof envoi>) => { const r = recevoir(s, regles, envoi(...a)); s = r.seance; return r; };
  const un = ranger(1, '{pas du json');
  assert.deepEqual([un.repli!.sorte, un.repli!.id, un.repli!.pliee, JSON.parse(un.repli!.entree)], [SORTE_ILLISIBLE, 'tab.1', 0, '{pas du json']);
  assert.match(ranger(2, ecrite(3)).refus!, /names itself/);
  const trois = ranger(3, ecrite(3, { ecarts: [{ espace: 'entite:j.lise', chemin: '/vie', g: 'nombre', delta: -1 }, ...vain] }));
  assert.match(trois.refus!, /personne/);
  assert.equal((trois.ligne as LigneLue).pliee, false);
  assert.equal(s.etats['entite:j.lise'], p.seance.etats['entite:j.lise'], 'rien d\'à moitié plié');
  const quatre = ranger(4, ecrite(4), '{"v":1}');
  assert.deepEqual([quatre.refus, (quatre.ligne as LigneLue).public, quatre.touches], [null, null, ['entite:j.lise']]);
  assert.match(ranger(4, ecrite(4)).refus!, /already filed/);
  const cinq = ranger(5, ecrite(5, { ecarts: [{ espace: 'entite:j.lise', chemin: '/vie', g: 'nombre', delta: -9 }] }));
  assert.equal(cinq.refus, null);
  assert.match(s.etats['entite:j.lise']!.alerte!, /vie/, 'un état refusé par son module est gardé, avec son alerte');
  assert.deepEqual(s.journal.map((l) => l.rang), Array.from({ length: 11 }, (_, i) => i + 1));

  const colonnes = s.journal.map((l) => ('illisible' in l ? { rang: l.rang, entree: '…', public: null } : { rang: l.rang, entree: l.entree, public: l.public, pliee: l.pliee }));
  assert.deepEqual(lireJournal(JSON.parse(JSON.stringify(colonnes))), s.journal);
  assert.deepEqual([...compter(lireJournal(colonnes)).sans], [...compter(s.journal).sans]);
});

test('on peut continuer après un état en alerte, et la commande qui le répare lève l\'alerte', () => {
  const p = Partie.ouverte();
  const doc = p.seance.etats['entite:j.lise']!;
  const casse = { ...(doc.etat as object), vie: -3 };
  p.seance = { ...p.seance, etats: { ...p.seance.etats, 'entite:j.lise': { ...doc, etat: casse, pli: casse, alerte: '/vie: trop bas' } } };
  p.jouer({ sorte: 'essai/heros:boire', pour: 'j.lise', donnees: { objet: 'gourde' } });
  assert.ok(p.seance.etats['entite:j.lise']!.alerte);
  p.jouer(p.socle('corriger', { espace: 'entite:j.lise', chemin: '/vie', delta: 5 }));
  assert.equal(p.seance.etats['entite:j.lise']!.alerte, null);
});

test('le départ d\'une séance se rejoue à l\'identique depuis les mêmes noms', () => {
  const p = Partie.ouverte(undefined, 3);
  const q = new Partie(undefined, 3);
  assert.deepEqual(HEROS_ESSAI.map((h) => h.cle), ['j.antor', 'j.lise']);
  const r = appliquer(SEANCE_VIDE, q.regles, { compte: 1, role: 'mj', porte: 'ecran' }, { ...q.socle('ouvrir'), forme: 1 },
    { plume: 'srv', dernierN: 0, le: p.ligne('srv.1').entree.le, hasard: hasardSeme(3), apport: HEROS_ESSAI });
  assert.ok(!('refus' in r));
  assert.deepEqual(r.seance, p.seance);
});
