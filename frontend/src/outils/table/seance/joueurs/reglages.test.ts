// What surrounds the drawing of the players' screen: the measures that follow what is shown, the store of the view, who opens the
// access of the players, and what the GM reads and sets of it. The gestures are played by the real engine, on the example session.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { SEANCE_EXEMPLE as S } from '../../../../../../src/outils/swn/seance/exemples/seance-exemple';
import { ARTEFACT_EXEMPLE, SCENES } from '../../../../../../src/outils/table/seance/exemples/seance-exemple';
import type { EtatFil, VueTable } from '../../../../../../src/outils/table/seance/types-fil';
import { retraits } from '../../../../../../src/outils/table/seance/vue';
import { ErreurApi } from '../../../../api';
import type { FenetreApp } from '../donnees/depot-pont';
import type { Reseau } from '../donnees/http';
import { ouvrirVue } from '../donnees/ouvrir-vue';
import { ErreurAcces } from '../donnees/port';
import { lireDemande } from './artefact';
import { avecFil, seanceJouable } from './essai-joueurs';
import { commandeFil, direEchec } from './gestes';
import { corpsDuTexte, hauteurBrique, mesurerFile, nombreDeBriques, rangBrique } from './mesures';
import { RETRAITS, annonceDe, champsDe, direVue, etatDeLEcran, etatPourLeMj, manifesteDe, rangees } from './reglages';
import { tenirVue } from './tenue-vue';

const tours = () => new Promise<void>((r) => setImmediate(r));
const VUES = S.vues as Record<'attente' | 'quai' | 'combat' | 'course' | 'fin' | 'suite', VueTable>;
/** The quay, as the GM set it: a picture, a gauge, a tracker. */
const AU_QUAI = avecFil(S.paquet, (fil) => {
  fil.scene = SCENES.quai;
  fil.ecran = {
    vue: { genre: 'image', image: 'plan-du-quai', titre: 'Le quai 9' }, garde: null, vus: {},
    calques: { mefiance: { genre: 'compteur', sur: 'mefiance' }, ronde: { genre: 'suivi', suivi: 'ronde' } },
  };
});
const ouvrir = (paquet = AU_QUAI) => {
  const { acces, depot } = seanceJouable({ univers: S.univers, paquet, bail: S.bail });
  const lire = async () => ({ p: await acces.lirePreparation(), fil: (await acces.lireFil()).etat as EtatFil, vue: (await acces.lireVue()).vue });
  const faire = async (...c: Parameters<typeof commandeFil>) => { await acces.commander([commandeFil(...c)]); return lire(); };
  return { acces, depot, lire, faire };
};

test('une jauge : une brique par point, de l’ambre au rouge, et la tour tient toujours dans sa place', () => {
  assert.deepEqual([nombreDeBriques(-2), nombreDeBriques(0), nombreDeBriques(6), nombreDeBriques(900)], [0, 0, 6, 60]);
  assert.deepEqual([rangBrique(0), rangBrique(9), rangBrique(30)], [0, 100, 100]);
  for (const surUnOrdre of [false, true]) for (let n = 1; n <= nombreDeBriques(900, surUnOrdre); n++) {
    const h = hauteurBrique(n, surUnOrdre);
    assert.ok(h > 0.3 && h <= 5.4 && n * (h + 0.25) <= (surUnOrdre ? 26 : 74) + 1e-9, `${n} : ${h}`);
  }
});

test('un texte long rapetisse, jamais sous le plancher de lecture', () => {
  assert.equal(corpsDuTexte('court', [[10, 9]], 5), 9);
  assert.equal(corpsDuTexte('un texte plus long', [[10, 9]], 2), 4.5);
});

test('la file des suivants tient toujours : les noms partent d’abord, les cartes rapetissent ensuite', () => {
  const tete = (nom: string, aNous = true) => ({ aNous, nom });
  assert.deepEqual(mesurerFile([], 'personnes', false), { hauteur: 12, serree: false });
  assert.deepEqual(mesurerFile([tete('Ilse'), tete('', false), tete('Dorian')], 'personnes', false), { hauteur: 12, serree: false });
  for (const forme of ['personnes', 'vaisseaux'] as const) for (let n = 1; n <= 24; n++) {
    const m = mesurerFile(Array.from({ length: n }, () => tete('Un nom bien long')), forme, false);
    const rapport = forme === 'vaisseaux' ? 1.6 : 1;
    const largeur = m.serree ? n * (m.hauteur * rapport + 1.1) + 1.5 : n * (Math.max(12 * rapport, 18) + 1.9);
    assert.ok(largeur <= (forme === 'vaisseaux' ? 82 : 113) + 0.01, `${forme} ${n} : ${largeur}`);
  }
});

test('la vue est lue quand quelqu’un regarde, relue à chaque signal, et ne change d’objet que si elle change', async () => {
  let vue: VueTable = VUES.attente;
  let lectures = 0;
  let suiveur: (() => void) | null = null;
  const t = tenirVue({
    lireVue: async () => { lectures += 1; return { vue: structuredClone(vue) }; },
    suivre: (f) => { suiveur = f; return () => { suiveur = null; }; },
  });
  assert.deepEqual([t.lire(), lectures], [{ vue: null, echec: null }, 0]);
  let dits = 0;
  const [a, b] = [t.abonner(() => { dits += 1; }), t.abonner(() => {})];
  await tours();
  assert.deepEqual([lectures, dits, t.lire().vue], [1, 1, VUES.attente]);
  const premiere = t.lire().vue;
  suiveur!();
  await tours();
  assert.deepEqual([lectures, dits], [2, 1]);
  assert.equal(t.lire().vue, premiere);
  vue = VUES.quai;
  suiveur!(); suiveur!(); suiveur!();
  await tours();
  assert.deepEqual([lectures, t.lire().vue], [4, VUES.quai]);
  a();
  assert.ok(suiveur);
  b();
  assert.equal(suiveur, null);
});

test('une lecture ratée garde la dernière vue et se retente ; une séance disparue efface l’écran', async () => {
  let echec: Error | null = null;
  let relance: (() => void) | null = null;
  let suiveur!: () => void;
  const t = tenirVue(
    { lireVue: async () => { if (echec) throw echec; return { vue: VUES.quai }; }, suivre: (f) => { suiveur = f; return () => {}; } },
    (faire) => { relance = faire; return () => { relance = null; }; },
  );
  t.abonner(() => {});
  await tours();
  echec = new ErreurAcces('indisponible');
  suiveur();
  await tours();
  assert.deepEqual(t.lire(), { vue: VUES.quai, echec: 'indisponible' });
  assert.ok(relance);
  echec = null;
  (relance as () => void)();
  await tours();
  assert.deepEqual([t.lire(), relance], [{ vue: VUES.quai, echec: null }, null]);
  echec = new ErreurAcces('introuvable');
  suiveur();
  await tours();
  assert.deepEqual([t.lire(), relance], [{ vue: null, echec: 'introuvable' }, null]);
});

test('l’écran des joueurs s’ouvre sur le site par la vue des joueurs seule, et dans l’app sans aucune demande', async () => {
  const demandes: string[] = [];
  const reponses: Record<string, unknown> = {
    '/api/univers/les-confins': { id: 7, role: 'joueur' },
    [`/api/univers/7/outils/table/seance/seances/${S.paquet.seance.cle}/vue?role=affichage`]: { vue: VUES.quai },
  };
  const reseau: Reseau = {
    async appeler<T>(methode: string, chemin: string): Promise<T> {
      demandes.push(`${methode} ${chemin}`);
      if (!Object.hasOwn(reponses, chemin)) throw new ErreurApi(404, 'Page introuvable.');
      return reponses[chemin] as T;
    },
  };
  const demande = { univers: 'les-confins', seance: S.paquet.seance.cle };
  const site = ouvrirVue(demande, null, { reseau });
  assert.throws(() => site.adresseMedia('j1'), (e: ErreurAcces) => e.code === 'indisponible');
  assert.deepEqual((await site.lireVue()).vue, VUES.quai);
  assert.deepEqual(demandes, Object.keys(reponses).map((c) => `GET ${c}`));
  assert.match(site.adresseMedia('j1'), /\/vue\/medias\/j1$/);
  site.fermer();
  await assert.rejects(ouvrirVue({ ...demande, univers: 'ailleurs' }, null, { reseau }).lireVue(), (e: ErreurAcces) => e.code === 'introuvable');
  await assert.rejects(ouvrirVue(demande, 'mj', { reseau }).lireVue(), (e: ErreurAcces) => e.code === 'introuvable');

  const avant = demandes.length;
  const fenetre = {} as FenetreApp;
  const app = ouvrirVue(demande, 'joueurs', { reseau, fenetre });
  assert.deepEqual((await app.lireVue()).vue.vue, { genre: 'rien' });
  assert.deepEqual([demandes.length, app.etat().mode], [avant, 'local']);
});

test('ce qu’ils voient se dit en mots, sans ce qui est en retrait', async () => {
  const s = ouvrir();
  let e = await s.lire();
  assert.equal(direVue(e.p, e.fil, e.vue), 'Le quai 9 + Méfiance du quai + Ici');
  assert.equal(etatDeLEcran(e.vue), 'montre');
  assert.equal(etatDeLEcran(e.vue, false), 'debranche');
  e = await s.faire('calque', { calque: 'alerte', pose: { genre: 'alerte', teinte: 'rouge' } });
  assert.equal(direVue(e.p, e.fil, e.vue), 'Le quai 9 + Méfiance du quai + l’alerte');
  assert.equal(etatDeLEcran(e.vue), 'alerte');
  e = await s.faire('masquer', {});
  assert.deepEqual([direVue(e.p, e.fil, e.vue), etatDeLEcran(e.vue), e.fil.ecran.garde !== null], [null, 'rien', true]);
  e = await s.faire('remettre_ecran', {});
  assert.equal(direVue(e.p, e.fil, e.vue), 'Le quai 9 + Méfiance du quai + l’alerte');
  e = await s.faire('montrer', { vue: { genre: 'titre', texte: 'Trois jours plus tard' } });
  assert.match(direVue(e.p, e.fil, e.vue)!, /^« Trois jours plus tard »/);
  e = await s.faire('montrer', { vue: { genre: 'carte', carte: 'plan-du-relais' } });
  assert.match(direVue(e.p, e.fil, e.vue)!, /la carte ne se montre pas encore ici/);
  e = await s.faire('montrer', { vue: { genre: 'artefact', artefact: ARTEFACT_EXEMPLE, reglages: { titre: 'Course' } } });
  assert.equal(direVue(e.p, e.fil, e.vue), 'Tableau de course');
});

test('une rangée par calque : ce qui sert à la scène, ce qui est déjà posé, l’alerte ; chaque geste a son contraire', async () => {
  const s = ouvrir();
  let e = await s.lire();
  const noms = () => rangees(e.p, e.fil, e.vue).map((r) => [r.genre, r.nom, r.pose]);
  // The reserve of air belongs to another scene, and the debt is not for the players.
  assert.deepEqual(noms(), [['suivi', 'La ronde des gardes', true], ['compteur', 'Méfiance du quai', true], ['episode', 'La course des épaves', false], ['alerte', 'Alerte', false]]);
  const suivi = () => rangees(e.p, e.fil, e.vue).find((r) => r.genre === 'suivi')!;
  const depart = suivi();
  assert.deepEqual([depart.jalons.map((j) => j.nom), depart.rang], [['Au loin', 'Proche', 'Ici'], 2]);
  e = await s.faire('jalon', { suivi: depart.suivi, jalon: depart.jalons[1]!.cle });
  assert.deepEqual([suivi().rang, Object.values(e.vue.calques).find((c) => c.genre === 'suivi')?.nom], [1, 'Proche']);
  e = await s.faire('jalon', { suivi: depart.suivi, jalon: depart.jalons[2]!.cle });
  assert.deepEqual(suivi(), depart);
  // Taken off, it keeps its row, and the same command lays it again.
  e = await s.faire('calque', { calque: depart.cle, pose: null });
  assert.equal(suivi().pose, false);
  e = await s.faire('calque', { calque: suivi().cle, pose: suivi().calque });
  assert.deepEqual(suivi(), depart);
  // The alert: what steps back says why, in the words of the core.
  e = await s.faire('calque', { calque: 'alerte', pose: { genre: 'alerte', teinte: 'rouge' } });
  assert.deepEqual([suivi().pose, suivi().retrait], [true, RETRAITS.suivi]);
  assert.deepEqual(retraits({ a: { genre: 'alerte' }, s: { genre: 'suivi' }, c: { genre: 'compteur' }, e: { genre: 'episode' } }), { s: RETRAITS.suivi, c: RETRAITS.compteur });
  assert.equal(annonceDe(e.fil), null);
  e = await s.faire('calque', { calque: 'annonce', pose: { genre: 'annonce', texte: 'Le quai ferme.' } });
  assert.deepEqual(annonceDe(e.fil), { cle: 'annonce', texte: 'Le quai ferme.' });
});

test('un écran animé : son état change par la commande de l’artefact, un champ suit un compteur, la réserve du MJ ne part jamais', async () => {
  const s = ouvrir(S.paquet);
  let e = await s.lire();
  assert.equal(e.vue.vue.genre, 'artefact');
  const champs = () => champsDe(e.p, e.fil, ARTEFACT_EXEMPLE, e.vue.vue);
  const m = manifesteDe(e.p, ARTEFACT_EXEMPLE)!;
  assert.deepEqual(champs().map((c) => [c.champ, c.nom, c.forme.genre, c.reserve]), [['classement', 'Classement', 'lu', false], ['tour', 'Tour', 'nombre', false], ['note_mj', 'Note mj', 'texte', true]]);
  // The ranking follows a datum of the race; the counters are not offered to a list.
  assert.deepEqual([champs()[0]!.suit?.nom, champs()[0]!.sources], ['La course des épaves (Classement)', []]);
  e = await s.faire('artefact', { artefact: ARTEFACT_EXEMPLE, etat: { tour: 2 } });
  assert.equal(e.vue.vue.genre === 'artefact' && e.vue.vue.etat.tour, 2);
  e = await s.faire('artefact', { artefact: ARTEFACT_EXEMPLE, branches: { classement: null } });
  assert.equal(champs()[0]!.suit, null);
  const range = e.fil.artefacts[ARTEFACT_EXEMPLE]!;
  const duMj = etatPourLeMj(m, range, e.vue.vue);
  assert.equal(duMj.note_mj, range.etat.note_mj);
  assert.ok(typeof duMj.note_mj === 'string' && duMj.note_mj.length > 5);
  assert.ok(!JSON.stringify(e.vue).includes('note_mj') && !JSON.stringify(e.vue).includes(duMj.note_mj));
});

test('un champ qui prend un nombre peut suivre un compteur montré aux joueurs ; suivi, il ne se règle plus à la main', async () => {
  const paquet = structuredClone(S.paquet);
  (paquet.artefacts[0]!.manifeste as { branchables: string[] }).branchables = ['classement', 'tour'];
  const s = ouvrir(paquet);
  let e = await s.lire();
  const tour = () => champsDe(e.p, e.fil, ARTEFACT_EXEMPLE, e.vue.vue).find((c) => c.champ === 'tour')!;
  assert.deepEqual(tour().sources, [{ branche: { compteur: 'mefiance' }, nom: 'Méfiance du quai' }]);
  e = await s.faire('artefact', { artefact: ARTEFACT_EXEMPLE, branches: { tour: { compteur: 'mefiance' } } });
  assert.deepEqual([tour().suit?.nom, tour().valeur], ['Méfiance du quai', 2]);
  e = await s.faire('compteur', { sur: 'mefiance', delta: 1 });
  assert.deepEqual([tour().valeur, e.vue.vue.genre === 'artefact' && e.vue.vue.etat.tour], [3, 3]);
});

test('la copie du MJ ne peut demander qu’un changement d’état ; un échec se dit en français', () => {
  assert.deepEqual(lireDemande({ type: 'kanevas.artefact.demande', etat: { tour: 3 } }), { type: 'kanevas.artefact.demande', etat: { tour: 3 } });
  for (const autre of [null, 'x', { type: 'kanevas.artefact', etat: {} }, { type: 'kanevas.artefact.demande', etat: [1] }, { type: 'kanevas.artefact.demande', etat: {}, commande: 'table/fil:masquer' }]) assert.equal(lireDemande(autre), null);
  assert.equal(direEchec(new ErreurAcces('refuse', 'x', { code: 'c', raison: 'Il n’y a rien à remettre.' })), 'Il n’y a rien à remettre.');
  assert.match(direEchec(new Error('x')), /Rien n’a été écrit/);
});
