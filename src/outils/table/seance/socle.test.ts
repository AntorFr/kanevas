// The eleven kinds of the core decided on the thread (session model § 3.7, § 4), through the real cycle.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { lecture } from './appliquer.js';
import type { Ecart } from './ecarts.js';
import type { Entree } from './entree.js';
import { DORIAN, EMBUSCADE, ILSE, MINA, VENUS, VIGILES, fil, partieFil, preparationEssai, reglesFil } from './exemples/monde-fil.js';
import { Partie } from './monde-noyau.js';
import { ecartsRafraichir } from './socle.js';
import type { EtatFil } from './types-fil.js';

const etat = (p: Partie): EtatFil => p.etat<EtatFil>('fil');
const joue = (p: Partie, nom: string, donnees: object = {}, apport?: unknown): Entree => p.ligne(p.jouer(p.socle(nom, donnees), {}, { apport })).entree;
const refus = (p: Partie, nom: string, donnees: object = {}): string => p.refus(p.socle(nom, donnees));
const duel = (p: Partie): Partie => { p.jouer(p.socle('episode_creer', { cle: EMBUSCADE, module: 'essai/duel', element: EMBUSCADE })); return p; };

test('ouvrir : le fil et les participants en une entrée, jamais annulable', () => {
  const p = partieFil();
  const e = p.ligne('srv.1').entree;
  assert.equal(p.seance.journal.length, 1);
  assert.deepEqual([e.sorte, e.annulable, e.cles!.length], ['table/socle:ouvrir', 'jamais', 5]);
  assert.equal(etat(p).sel, e.cles![0]);
  assert.deepEqual(Object.keys(etat(p).participants), VENUS.map((v) => v.cle));
  assert.deepEqual(p.etat(`entite:${ILSE}`), { vie: 10, derive: { vie_max: 10 }, sac: { gourde: { reste: 2 } }, titres: [] });
  assert.equal(refus(p, 'ouvrir'), 'seance_deja_ouverte');
  assert.equal(refus(p, 'annuler', { cible: 'srv.1' }), 'non_annulable');
});

test('ouvrir : un apport mal fait est une faute de l\'appelant, pas un refus de jeu', () => {
  const regles = reglesFil(preparationEssai());
  const ouvrir = (apport: unknown) => () => new Partie(regles).essayer({ sorte: 'table/socle:ouvrir' }, {}, { apport });
  assert.throws(ouvrir(undefined), /needs what its caller read/);
  assert.throws(ouvrir([VENUS[0], VENUS[0]]), /is there twice/);
  assert.throws(ouvrir([{ ...VENUS[0], portee: 'episode', episode: 'x' }]), /belongs to an episode/);
  const foule = Array.from({ length: 64 }, (_, i) => ({ ...VENUS[0], cle: `pj.n${i}` }));
  const r = new Partie(regles).essayer({ sorte: 'table/socle:ouvrir' }, {}, { apport: foule });
  assert.ok('refus' in r && r.refus.code === 'trop_de_participants');
  assert.ok(!('refus' in new Partie(regles).essayer({ sorte: 'table/socle:ouvrir' }, {}, { apport: foule.slice(1) })));
});

test('une soirée à la fois ; la clôture ferme celle qui est ouverte', () => {
  const p = partieFil();
  assert.equal(refus(p, 'soiree_fermer'), 'aucune_soiree');
  const un = joue(p, 'soiree_ouvrir');
  assert.equal(un.ou?.soiree, 1);
  assert.deepEqual(etat(p).soirees, { 1: { ouverte_le: un.le, fermee_le: null } });
  assert.equal(refus(p, 'soiree_ouvrir'), 'soiree_deja_ouverte');
  const fin = joue(p, 'soiree_fermer');
  assert.equal(etat(p).soirees['1']!.fermee_le, fin.le);
  joue(p, 'soiree_ouvrir');
  const clore = joue(p, 'clore');
  assert.deepEqual([etat(p).soirees['2']!.fermee_le, clore.annulable, clore.dit!.donnees], [clore.le, 'jamais', { soiree: 2 }]);
  assert.deepEqual(joue(p, 'clore').ecarts, []);
  assert.deepEqual(joue(p, 'rouvrir').ecarts, []);
});

test('retirer, sortir : l\'état reste lisible, et l\'annulation le rend', () => {
  const p = partieFil();
  const e = joue(p, 'participant_sortir', { cle: MINA, motif: 'parti' });
  assert.deepEqual(etat(p).participants[MINA]!.sorti, { motif: 'parti' });
  assert.equal(refus(p, 'participant_sortir', { cle: MINA, motif: 'parti' }), 'deja_sorti');
  p.annuler(e.id);
  assert.equal(etat(p).participants[MINA]!.sorti, null);
  joue(p, 'participant_retirer', { cle: MINA });
  assert.equal(etat(p).participants[MINA]!.retire, true);
  assert.equal(refus(p, 'participant_retirer', { cle: MINA }), 'deja_retire');
  assert.equal(refus(p, 'participant_sortir', { cle: MINA, motif: 'mort' }), 'deja_retire');
  assert.equal(refus(p, 'participant_retirer', { cle: 'pj.personne' }), 'participant_inconnu');
});

test('garder : un participant d\'épisode passe à la séance, un membre d\'escouade devient quelqu\'un', () => {
  const p = duel(partieFil());
  assert.equal(refus(p, 'participant_garder', { cle: DORIAN }), 'deja_garde');
  const e = joue(p, 'participant_garder', { cle: VIGILES, membre: 'm2' });
  const nouveau = `${VIGILES}.m2`;
  assert.deepEqual({ ...etat(p).participants[nouveau], pid: '' }, { nom: 'Vigiles (m2)', genre: 'essai/figurant', pid: '', portee: 'seance', episode: null, source: null, retire: false, sorti: null });
  assert.deepEqual(p.etat(`entite:${nouveau}`), { nombre: 1 });
  assert.equal(e.annulable, 'dernier');
  assert.equal(refus(p, 'participant_garder', { cle: VIGILES, membre: 'm2' }), 'participant_existe');
  assert.equal(refus(p, 'participant_garder', { cle: VIGILES, membre: 'M 2' }), 'membre_invalide');
  assert.equal(refus(p, 'participant_garder', { cle: VIGILES, membre: 'm'.repeat(60) }), 'cle_trop_longue');
  joue(p, 'participant_garder', { cle: VIGILES });
  assert.deepEqual([etat(p).participants[VIGILES]!.portee, etat(p).participants[VIGILES]!.episode], ['seance', null]);
});

test('clore un épisode retire son ordre de l’écran des joueurs, et de l’écran gardé ; l’annuler le remet', () => {
  const p = duel(partieFil());
  p.jouer(fil('calque', { calque: 'ordre', pose: { genre: 'episode', episode: EMBUSCADE } }));
  p.jouer(fil('calque', { calque: 'alerte', pose: { genre: 'alerte', teinte: 'rouge' } }));
  p.jouer(fil('montrer', { vue: { genre: 'portrait', participant: DORIAN } }));
  const avant = structuredClone(etat(p).ecran);
  assert.deepEqual([Object.keys(avant.calques), Object.keys(avant.garde!.calques)], [['ordre', 'alerte'], ['ordre', 'alerte']]);
  const e = joue(p, 'episode_clore', { cle: EMBUSCADE });
  assert.deepEqual([Object.keys(etat(p).ecran.calques), Object.keys(etat(p).ecran.garde!.calques)], [['alerte'], ['alerte']]);
  p.annuler(e.id);
  assert.deepEqual(etat(p).ecran, avant);
  // The screen has moved on since the end: opening the fight again still works.
  const encore = joue(p, 'episode_clore', { cle: EMBUSCADE });
  p.jouer(fil('montrer', { vue: { genre: 'titre', texte: 'Plus tard' } }));
  assert.equal(etat(p).ecran.garde, null);
  p.annuler(encore.id);
  assert.equal(etat(p).episodes[EMBUSCADE]!.statut, 'en_cours');
  // Shown as the whole view, it stays: it is the result.
  p.jouer(fil('montrer', { vue: { genre: 'episode', episode: EMBUSCADE } }));
  joue(p, 'episode_clore', { cle: EMBUSCADE });
  assert.deepEqual(etat(p).ecran.vue, { genre: 'episode', episode: EMBUSCADE });
});

test('clore un épisode, puis annuler sa clôture le reprend', () => {
  const p = duel(partieFil());
  const e = joue(p, 'episode_clore', { cle: EMBUSCADE });
  assert.deepEqual([etat(p).episodes[EMBUSCADE]!.statut, e.annulable, e.ou?.episode], ['fini', 'toujours', EMBUSCADE]);
  assert.equal(refus(p, 'episode_clore', { cle: EMBUSCADE }), 'episode_fini');
  p.jouer(fil('noter', { texte: 'après' }));
  p.annuler(e.id);
  assert.equal(etat(p).episodes[EMBUSCADE]!.statut, 'en_cours');
});

test('rafraîchir et reporter écrivent ce que l\'appelant a lu, pour les seuls participants nommés', () => {
  const p = partieFil();
  const vie = (cle: string, delta: number) => ({ espace: `entite:${cle}`, chemin: '/vie', g: 'nombre', delta });
  assert.deepEqual(joue(p, 'rafraichir', { participants: [ILSE, ILSE] }, [vie(ILSE, -2)]).dit!.donnees, { participants: [ILSE] });
  assert.equal(p.etat<{ vie: number }>(`entite:${ILSE}`).vie, 8);
  const vide = p.essayer(p.socle('rafraichir', { participants: [ILSE] }), {}, { apport: [] });
  assert.ok('refus' in vide && vide.refus.code === 'rien_de_neuf');
  assert.throws(() => joue(p, 'rafraichir', { participants: [ILSE] }, [vie(MINA, -2)]), /ecart_interdit/);
  const r = joue(p, 'reporter', { participant: ILSE, choix: [] }, { ecarts: [vie(ILSE, 1)], durables: [] });
  assert.equal(r.annulable, 'jamais');
  assert.throws(() => joue(p, 'reporter', { participant: ILSE, choix: [] }), /needs what its caller read/);
});

test('rafraîchir : chaque outil tourne en écarts la fiche relue de son participant, et ce qui ne change rien ne s\'écrit pas', () => {
  const p = partieFil();
  const l = lecture(p.seance.etats, p.regles, 'table/socle');
  const vus: unknown[] = [];
  const outil = {
    genresParticipant: [{ genre: 'essai/heros', module: 'essai/heros' }],
    rafraichir: (q: { cle: string; genre: string; espace: string; etat: unknown; amorce: unknown }, contexte: unknown): Ecart[] => {
      vus.push([q.cle, q.genre, contexte]);
      const { vie } = q.amorce as { vie: number };
      return [
        { espace: q.espace, chemin: '/derive/vie_max', g: 'nombre', delta: vie - (q.etat as { derive: { vie_max: number } }).derive.vie_max },
        { espace: q.espace, chemin: '/titres', g: 'valeur', apres: [] },
      ];
    },
  };
  const fraiches = { [ILSE]: { vie: 12 }, [MINA]: { vie: 10 }, 'pj.personne': { vie: 3 } };
  const ecarts = ecartsRafraichir(l, [outil], (genre) => `contexte de ${genre}`, fraiches);
  assert.deepEqual(ecarts, [{ espace: `entite:${ILSE}`, chemin: '/derive/vie_max', g: 'nombre', delta: 2 }]);
  assert.deepEqual(vus, [[ILSE, 'essai/heros', 'contexte de essai/heros'], [MINA, 'essai/heros', 'contexte de essai/heros']], 'un inconnu n\'est pas demandé');
  // The list goes as it is into the command, and sheets that did not move refuse it.
  assert.deepEqual(joue(p, 'rafraichir', { participants: [ILSE, MINA] }, ecarts).ecarts, ecarts);
  const rien = ecartsRafraichir(lecture(p.seance.etats, p.regles, 'table/socle'), [outil], () => null, { [ILSE]: { vie: 12 } });
  assert.deepEqual(rien, []);
  const refuse = p.essayer(p.socle('rafraichir', { participants: [ILSE] }), {}, { apport: rien });
  assert.ok('refus' in refuse && refuse.refus.code === 'rien_de_neuf');
  // A tool that provides no such function reads nothing again.
  assert.deepEqual(ecartsRafraichir(l, [{ genresParticipant: outil.genresParticipant }], () => null, fraiches), []);
});
