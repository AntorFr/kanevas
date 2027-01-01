// What the players' screen receives (session model § 8.2), judged ON THE BYTES sent: nothing hidden, nothing of the GM.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { z } from 'zod';

import { jetonMedia, type PreparationFil } from './effets.js';
import { DORIAN, EMBUSCADE, ILSE, MINA, PLAN, VIGILES, fil, outilEssai, partieFil, preparationEssai, reglesFil } from './exemples/monde-fil.js';
import { ARTEFACT_EXEMPLE, ELEMENTS_SOCLE_EXEMPLE } from './exemples/seance-exemple.js';
import type { Partie } from './monde-noyau.js';
import { schemaVueTable, type EtatFil, type VueTable } from './types-fil.js';
import { construireVue, directDe, etatArtefact, retraits, vueTable, type EntreesVue } from './vue.js';

const P = preparationEssai();
const entrees = (p: Partie, preparation: PreparationFil = P): EntreesVue => ({ etats: p.seance.etats, regles: p.regles, preparation });
/** The view as it is sent: it must hold its own schema, and stay the same once written in JSON. */
const vue = (p: Partie, preparation?: PreparationFil): VueTable => {
  const v = vueTable(entrees(p, preparation));
  assert.deepEqual(schemaVueTable.parse(v), JSON.parse(JSON.stringify(v)));
  return v;
};
const octets = (p: Partie, preparation?: PreparationFil): string => JSON.stringify(vue(p, preparation));
const jeton = (p: Partie, cle: string): string => jetonMedia(p.etat<EtatFil>('fil').sel, cle);
const montrer = (p: Partie, v: object): string => p.jouer(fil('montrer', { vue: v }));
const calque = (p: Partie, nom: string, pose: object | null): string => p.jouer(fil('calque', { calque: nom, pose }));
const duel = (p: Partie): Partie => { p.jouer(p.socle('episode_creer', { cle: EMBUSCADE, module: 'essai/duel', element: EMBUSCADE })); return p; };
const voir = (p: Partie, qui: string, vu: string): string => p.jouer({ sorte: 'essai/duel:entrer', donnees: { qui, vue: vu } });

test('avant l\'ouverture et avant la première scène, l\'écran attend', () => {
  const attente = { v: 1, vue: { genre: 'rien' }, calques: {}, annuaire: {}, efface: [], calme: false };
  assert.deepEqual(vueTable({ etats: {}, regles: reglesFil(P), preparation: P }), attente);
  assert.deepEqual(vue(partieFil()), attente);
  assert.equal(vueTable({ ...entrees(partieFil()), calme: true }).calme, true);
});

test('une image, une jauge et un suivi : des jetons, et ni maximum, ni seuil, ni étape à venir', () => {
  const p = partieFil();
  p.jouer(fil('lancer', { scene: 'quai', mise_en_place: 'tout' }));
  calque(p, 'ronde', { genre: 'suivi', suivi: 'ronde' });
  assert.equal(vue(p).calques.ronde, undefined, 'aucune étape encore');
  p.jouer(fil('jalon', { suivi: 'ronde', jalon: 'ronde-loin' }));
  assert.deepEqual(vue(p), {
    v: 1, vue: { genre: 'image', media: jeton(p, 'plan-du-quai'), titre: 'Le quai 9' },
    calques: { mefiance: { genre: 'compteur', nom: 'Méfiance du quai', presentation: 'jauge', valeur: 0 }, ronde: { genre: 'suivi', nom: 'Au loin', media: jeton(p, 'ronde-au-loin') } },
    annuaire: {}, efface: [], calme: false,
  });
  for (const mot of ['plan-du-quai', 'ronde-au-loin', 'max', 'seuil', 'Laisser les joueurs', 'La ronde des gardes', 'On vous observe']) assert.ok(!octets(p).includes(mot), mot);
  assert.deepEqual(Object.values(construireVue(entrees(p)).medias).sort(), ['plan-du-quai', 'ronde-au-loin']);
});

test('le dessin d\'un outil : ses données publiques seules, suivies en direct tant que le fil montre cette vue', () => {
  const p = partieFil();
  montrer(p, { genre: 'outil', module: PLAN, reglages: { lieu: 'cale', note: 'la trappe du passeur' } });
  assert.deepEqual(vue(p).vue, { genre: 'outil', module: PLAN, nom: 'Plan : cale', donnees: { lieu: 'cale' } });
  assert.ok(!octets(p).includes('passeur'), 'the settings of the GM stay on his side');
  const pose = (reglages: Record<string, unknown>) => directDe(p.etat<EtatFil>('fil').ecran.vue, PLAN, reglages)!;
  const suivie = (direct: EntreesVue['direct']) => construireVue({ ...entrees(p), direct });
  const nom = (direct: EntreesVue['direct']) => { const v = suivie(direct).vue.vue; return v.genre === 'outil' ? v.nom : v.genre; };
  const pont = pose({ lieu: 'pont' });
  assert.equal(nom(pont), 'Plan : pont');
  // What is not for the players leaves the last thing shown by a gesture, and the GM alone is told.
  for (const lieu of ['crypte', 'panne', 'bavard']) {
    assert.equal(nom(pose({ lieu, note: 'x' })), 'Plan : cale', lieu);
    assert.equal(suivie(pose({ lieu, note: 'x' })).fautes.length, 1, lieu);
  }
  assert.equal(directDe(p.etat<EtatFil>('fil').ecran.vue, 'essai/autre', {}), null);
  // Shown again elsewhere, or hidden: what moved before does not come back.
  montrer(p, { genre: 'outil', module: PLAN, reglages: { lieu: 'soute' } });
  assert.equal(nom(pont), 'Plan : soute');
  p.jouer(fil('masquer'));
  assert.equal(nom(pont), 'rien');
  assert.equal(directDe(p.etat<EtatFil>('fil').ecran.vue, PLAN, {}), null);
});

test('un outil retiré depuis : son dessin ne se montre plus, et le reste de l\'écran arrive', () => {
  const p = partieFil();
  p.jouer(fil('lancer', { scene: 'quai', mise_en_place: 'tout' }));
  montrer(p, { genre: 'outil', module: PLAN, reglages: { lieu: 'cale' } });
  const sans = { ...P, outils: [{ ...outilEssai(), vues: [] }] };
  assert.deepEqual(vue(p, sans).vue, { genre: 'rien' });
  assert.ok(vue(p, sans).calques.mefiance);
});

test('sur les octets : ni nom caché, ni clé, ni nombre de choses cachées', () => {
  const p = duel(partieFil());
  calque(p, 'ordre', { genre: 'episode', episode: EMBUSCADE });
  const fil0 = p.etat<EtatFil>('fil');
  const secrets = [VIGILES, EMBUSCADE, 'Vigiles', fil0.participants[VIGILES]!.pid, 'portrait-vigiles'];
  for (const s of secrets) assert.ok(!octets(p).includes(s), `silhouette : ${s}`);
  const alias = fil0.episodes[EMBUSCADE]!.alias[VIGILES]!;
  assert.deepEqual(vue(p).annuaire[alias], { nom: null, media: null });
  assert.deepEqual(vue(p).annuaire[p.pid(DORIAN)], { nom: 'Dorian Hale', media: jeton(p, 'portrait-dorian') });

  voir(p, VIGILES, 'cache');
  for (const s of [...secrets, alias]) assert.ok(!octets(p).includes(s), `caché : ${s}`);
  assert.deepEqual(Object.keys(vue(p).annuaire), [p.pid(DORIAN)]);
  // One hidden or two: the same bytes.
  const avant = octets(p);
  voir(p, MINA, 'cache');
  assert.equal(octets(p), avant);

  voir(p, VIGILES, 'portrait');
  const nom = fil0.participants[VIGILES]!.nom;
  assert.deepEqual(vue(p).annuaire[p.pid(VIGILES)], { nom, media: jeton(p, 'portrait-vigiles') }, 'un adversaire que le MJ a rendu visible a son nom');
  for (const vu of ['silhouette', 'cache']) {
    voir(p, VIGILES, vu);
    for (const s of secrets) assert.ok(!octets(p).includes(s), `redevenu ${vu} : ${s}`);
  }
});

test('sur les octets : un compteur par personne ne nomme ni un caché ni une silhouette', () => {
  const p = duel(partieFil());
  p.jouer(fil('compteur', { sur: 'air', valeur: 5, participant: DORIAN }));
  p.jouer(fil('compteur', { sur: 'air', valeur: 4, participant: VIGILES }));
  calque(p, 'air', { genre: 'compteur', sur: 'air' });
  const par = () => (vue(p).calques.air as { par: Record<string, number> }).par;
  assert.equal(par()[p.pid(DORIAN)], 5);
  assert.equal(Object.keys(par()).length, 4);
  voir(p, ILSE, 'cache');
  assert.equal(Object.keys(par()).length, 3);
  assert.ok(!octets(p).includes(p.pid(ILSE)) && !octets(p).includes('Ilse'));
});

test('un compteur devenu réservé au MJ disparaît de l\'écran', () => {
  const p = partieFil();
  calque(p, 'mefiance', { genre: 'compteur', sur: 'mefiance' });
  montrer(p, { genre: 'compteur', sur: 'mefiance' });
  assert.equal(vue(p).vue.genre, 'compteur');
  const change = { ...P, elements: ELEMENTS_SOCLE_EXEMPLE.map((e) => (e.cle === 'mefiance' ? { ...e, donnees: { ...e.donnees, aux_joueurs: false } } : e)) };
  assert.deepEqual([vue(p, change).vue, vue(p, change).calques], [{ genre: 'rien' }, {}]);
});

test('un module qui laisse passer un secret perd sa pièce entière, et le MJ le sait', () => {
  const p0 = partieFil();
  const secrets: Record<string, (p: Partie) => unknown> = {
    'une clé': () => ({ liste: [{ qui: VIGILES }] }),
    'un nom dans une phrase': () => ({ texte: 'Les Vigiles arrivent' }),
    'un espace en clé': () => ({ [`entite:${VIGILES}`]: 1 }),
    'l\'identifiant public d\'une silhouette': (p) => ({ qui: p.pid(VIGILES) }),
    'une panne': () => { throw new Error('panne'); },
  };
  for (const [nom, donnees] of Object.entries(secrets)) {
    const outil = outilEssai({ duel: { vue: () => donnees(p), schemaVue: z.unknown() } });
    const prep = { ...P, outils: [outil] };
    const p: Partie = duel(partieFil(prep));
    // As a layer, then as the whole view: one episode at a time is on their screen.
    for (const poser of [() => calque(p, 'ordre', { genre: 'episode', episode: EMBUSCADE }), () => montrer(p, { genre: 'episode', episode: EMBUSCADE })]) {
      poser();
      const v = construireVue(entrees(p, prep));
      assert.deepEqual([v.vue.vue, v.vue.calques], [{ genre: 'rien' }, {}], nom);
      assert.equal(v.fautes.length, 1, nom);
    }
  }
  assert.deepEqual(construireVue(entrees(p0)).fautes, []);
});

test('la pièce d\'un épisode passe par le schéma que son module publie : sans schéma ou hors de lui, elle est écartée et le MJ le sait', () => {
  const montre = (plus: Parameters<typeof outilEssai>[0]) => {
    const prep = { ...P, outils: [outilEssai(plus)] };
    const p = duel(partieFil(prep));
    voir(p, DORIAN, 'portrait');
    montrer(p, { genre: 'episode', episode: EMBUSCADE });
    return { v: construireVue(entrees(p, prep)), p };
  };
  const bon = montre({});
  assert.deepEqual(bon.v.fautes, []);
  assert.equal(bon.v.vue.vue.genre, 'episode');
  assert.ok(JSON.stringify(bon.v.vue.vue).includes(`{"qui":"${bon.p.pid(DORIAN)}"}`));
  const sans = montre({ duel: { schemaVue: undefined } });
  assert.deepEqual(sans.v.vue.vue, { genre: 'rien' });
  assert.match(sans.v.fautes.join(' '), /publishes no schema of what it shows/);
  const hors = montre({ duel: { schemaVue: z.strictObject({ liste: z.array(z.strictObject({ nom: z.string() })) }) } });
  assert.deepEqual(hors.v.vue.vue, { genre: 'rien' });
  assert.match(hors.v.fautes.join(' '), /shows what its schema does not hold/);
  // A module that shows nothing needs no schema: its piece is empty, not a fault.
  const rien = montre({ duel: { schemaVue: undefined, vue: () => null } });
  assert.deepEqual([rien.v.vue.vue, rien.v.fautes], [{ genre: 'episode', module: 'essai/duel', donnees: null }, []]);
});

test('un nom à trait d\'union ou à parenthèses se reconnaît aussi', () => {
  const prep = { ...P, outils: [outilEssai({ duel: { vue: () => ({ texte: 'Voici Jean-Luc (dit [X]).' }), schemaVue: z.strictObject({ texte: z.string() }) } })] };
  const p = duel(partieFil(prep));
  calque(p, 'ordre', { genre: 'episode', episode: EMBUSCADE });
  assert.equal(vue(p, prep).calques.ordre?.genre, 'episode');
  p.jouer(p.socle('corriger', { espace: 'fil', chemin: `/participants/${VIGILES}/nom`, valeur: 'Jean-Luc (dit [X])' }));
  assert.deepEqual(vue(p, prep).calques, {});
});

test('sur un portrait, l\'alerte seule reste, même quand son image manque', () => {
  const p = duel(partieFil());
  p.jouer(fil('lancer', { scene: 'quai', mise_en_place: 'tout' }));
  const alerte = { genre: 'alerte', teinte: 'rouge' };
  calque(p, 'mefiance', { genre: 'compteur', sur: 'mefiance' });
  calque(p, 'alerte', alerte);
  montrer(p, { genre: 'portrait', fiche: 'osric-tallow' });
  assert.deepEqual(vue(p), { v: 1, vue: { genre: 'portrait', media: jeton(p, 'portrait-osric-tallow') }, calques: { alerte }, annuaire: {}, efface: [], calme: false });
  montrer(p, { genre: 'portrait', fiche: 'sans-image' });
  assert.deepEqual([vue(p).vue, vue(p).calques], [{ genre: 'rien' }, { alerte }]);
  montrer(p, { genre: 'portrait', participant: VIGILES });
  assert.ok(!octets(p).includes('Vigiles') && !octets(p).includes(VIGILES));
  // Rung while the portrait is there, or ended there: the same.
  calque(p, 'alerte', null);
  assert.deepEqual(vue(p).calques, {});
  calque(p, 'alerte', alerte);
  assert.deepEqual(vue(p).calques, { alerte });
});

test('un affichage reçoit ses branchements, jamais ce qui est réservé au MJ', () => {
  const p = duel(partieFil());
  p.jouer(fil('artefact', { artefact: ARTEFACT_EXEMPLE, etat: { tour: 1, note_mj: 'La Mante triche.' }, branches: { classement: { episode: EMBUSCADE, donnee: 'classement' } } }));
  calque(p, 'mefiance', { genre: 'compteur', sur: 'mefiance' });
  montrer(p, { genre: 'artefact', artefact: ARTEFACT_EXEMPLE, reglages: { titre: 'La course' } });
  assert.deepEqual(vue(p).vue, { genre: 'artefact', artefact: ARTEFACT_EXEMPLE, reglages: { titre: 'La course' }, etat: { classement: [{ nom: 'Premiers', points: 0 }], tour: 1 } });
  assert.deepEqual(vue(p).calques, {});
  assert.ok(!octets(p).includes('triche') && !octets(p).includes('note_mj'));
  assert.equal(etatArtefact(entrees(p), ARTEFACT_EXEMPLE, 'mj')!.etat.note_mj, 'La Mante triche.');
  p.jouer({ sorte: 'essai/duel:debuter' });
  assert.deepEqual((vue(p).vue as { etat: { classement: unknown } }).etat.classement, [{ nom: 'Premiers', points: 1 }], 'il suit l\'épisode sans aucun geste');
});

test('un branchement qui ne donne rien de lisible laisse la dernière valeur écrite', () => {
  const p = duel(partieFil());
  p.jouer(fil('artefact', { artefact: ARTEFACT_EXEMPLE, etat: { classement: [{ nom: 'A', points: 2 }] } }));
  p.jouer(fil('artefact', { artefact: ARTEFACT_EXEMPLE, branches: { classement: { episode: EMBUSCADE, donnee: 'texte' } } }));
  const lu = etatArtefact(entrees(p), ARTEFACT_EXEMPLE, 'table')!;
  assert.deepEqual(lu.etat.classement, [{ nom: 'A', points: 2 }]);
  assert.equal(lu.fautes.length, 1);
  assert.equal(etatArtefact(entrees(p), 'absent', 'table'), null);
});

test('une image retirée de la médiathèque laisse l\'écran d\'attente', () => {
  const p = partieFil();
  montrer(p, { genre: 'image', image: 'plan-du-quai' });
  assert.deepEqual(vue(p, { ...P, fichiers: {} }).vue, { genre: 'rien' });
});

test('retraits : une alerte efface un suivi, et les compteurs seulement pendant un épisode', () => {
  const c = { a: { genre: 'alerte' }, s: { genre: 'suivi' }, j: { genre: 'compteur' }, e: { genre: 'episode' }, t: { genre: 'annonce' } } as const;
  assert.deepEqual(retraits({ s: c.s, j: c.j, e: c.e }), {});
  assert.deepEqual(Object.keys(retraits({ a: c.a, s: c.s, j: c.j })), ['s']);
  assert.deepEqual(Object.keys(retraits(c)), ['s', 'j']);
  const p = partieFil();
  p.jouer(fil('jalon', { suivi: 'ronde', jalon: 'ronde-loin' }));
  calque(p, 'ronde', { genre: 'suivi', suivi: 'ronde' });
  calque(p, 'alerte', { genre: 'alerte', teinte: 'rouge' });
  assert.deepEqual(vue(p).efface, ['ronde']);
  assert.ok(vue(p).calques.ronde, 'il reste dans la vue, l\'écran le fait disparaître');
  assert.ok(!octets(p).includes('alerte.'), 'la raison n\'est que pour le MJ');
  assert.equal(construireVue(entrees(p)).raisons.ronde, 'S’efface pendant l’alerte.');
});

test('annuler « montrer » rend l\'écran d\'avant, sur les octets de la vue', () => {
  const p = partieFil();
  p.jouer(fil('lancer', { scene: 'quai', mise_en_place: 'tout' }));
  const avant = octets(p);
  for (const v of [{ genre: 'portrait', fiche: 'osric-tallow' }, { genre: 'image', image: 'salle-des-machines' }, { genre: 'rien' }, { genre: 'artefact', artefact: ARTEFACT_EXEMPLE, reglages: {} }]) {
    const id = montrer(p, v);
    assert.notEqual(octets(p), avant);
    p.annuler(id);
    assert.equal(octets(p), avant, v.genre);
  }
});

test('l\'écran d\'attente dit l\'univers et la séance, sur l\'image choisie ; ses mots s\'effacent sous ce qu\'on pose, jamais sous l\'alerte', () => {
  const nommee: PreparationFil = { ...P, attente: { univers: 'Les Marches', seance: 'La nuit des balises' } };
  const p = partieFil();
  assert.deepEqual(vue(p, nommee).vue, { genre: 'rien', attente: { titre: 'Les Marches', sous_titre: 'La nuit des balises', media: null } });
  assert.deepEqual(vue(p, { ...nommee, attente: { univers: null, seance: 'La nuit des balises' } }).vue, { genre: 'rien', attente: { titre: 'La nuit des balises', sous_titre: null, media: null } });
  // Before the opening, nothing is known of who hides: no word.
  assert.deepEqual(vueTable({ etats: {}, regles: reglesFil(nommee), preparation: nommee }).vue, { genre: 'rien' });

  const image = ELEMENTS_SOCLE_EXEMPLE.find((e) => e.genre === 'image' && e.donnees.surprise === false)!;
  const illustree = { ...nommee, elements: ELEMENTS_SOCLE_EXEMPLE.map((e) => (e === image ? { ...e, donnees: { ...e.donnees, attente: true } } : e)) };
  const media = jeton(p, image.donnees.fichier as string);
  const mots = { titre: 'Les Marches', sous_titre: 'La nuit des balises', media };
  assert.deepEqual(vue(p, illustree).vue, { genre: 'rien', attente: mots });
  assert.equal(construireVue(entrees(p, illustree)).medias[media], image.donnees.fichier);
  const surprise = { ...illustree, elements: illustree.elements.map((e) => (e.cle === image.cle ? { ...e, donnees: { ...e.donnees, surprise: true } } : e)) };
  assert.deepEqual(vue(p, surprise).vue, { genre: 'rien', attente: { ...mots, media: null } });
  calque(p, 'alerte', { genre: 'alerte', teinte: 'rouge' });
  assert.deepEqual(vue(p, illustree).vue, { genre: 'rien', attente: mots });
  calque(p, 'mefiance', { genre: 'compteur', sur: 'mefiance' });
  assert.deepEqual(vue(p, illustree).vue, { genre: 'rien', attente: { titre: null, sous_titre: null, media } });
});

test('le titre de la séance qui nomme quelqu\'un de caché ne se montre pas, et le MJ le sait', () => {
  const p = duel(partieFil());
  voir(p, VIGILES, 'cache');
  const v = construireVue(entrees(p, { ...P, attente: { univers: 'Les Marches', seance: 'Le retour des Vigiles' } }));
  assert.deepEqual(v.vue.vue, { genre: 'rien', attente: { titre: 'Les Marches', sous_titre: null, media: null } });
  assert.match(v.fautes.join(' '), /the waiting screen would show/);
});

test('les images d\'un épisode : la première qui mène à un fichier, un jeton chacune ; ni caché, ni silhouette, ni surprise', () => {
  const surprise = ELEMENTS_SOCLE_EXEMPLE.find((e) => e.genre === 'image' && e.donnees.surprise === true)?.donnees.fichier as string;
  assert.ok(surprise, 'the example has a surprise picture');
  const mise = ELEMENTS_SOCLE_EXEMPLE.find((e) => e.genre === 'action' && e.donnees.mise_en_place === true && JSON.stringify(e.donnees.effets).includes('"genre":"image"'))!;
  const scene = P.scenes.find((s) => s.section === mise.section)!;
  const montree = (mise.donnees.effets as { vue?: { genre: string; image: string } }[]).find((e) => e.vue?.genre === 'image')!.vue!.image;
  const images = () => ({
    absente: [{ fichier: 'nulle-part' }, { fiche: 'osric-tallow' }], rien: [{ fichier: 'nulle-part' }], cache: [{ participant: VIGILES }], vu: [{ participant: DORIAN }],
    fond: [{ scene: scene.cle }], ici: [{ scene: null }],
  });
  const portrait = () => 'portrait-osric-tallow';
  const prep = { ...P, portrait, outils: [outilEssai({ duel: { images } })] };
  const p = duel(partieFil(prep));
  const montrees = (pr: PreparationFil = prep) => { const v = vue(p, pr).vue; return v.genre === 'episode' ? v.images : null; };
  voir(p, DORIAN, 'portrait');
  montrer(p, { genre: 'episode', episode: EMBUSCADE });
  const osric = jeton(p, 'portrait-osric-tallow');
  const fond = jeton(p, montree);
  assert.deepEqual(montrees(), { absente: osric, vu: osric, fond });
  // The setting shows a surprise: it stays one until the GM showed it.
  const enSurprise = { ...prep, elements: prep.elements.map((e) => (e === mise ? { ...e, donnees: { ...e.donnees, effets: [{ effet: 'montrer', vue: { genre: 'image', image: surprise } }] } } : e)) };
  assert.equal(montrees(enSurprise)?.fond, undefined);
  montrer(p, { genre: 'image', image: surprise });
  montrer(p, { genre: 'episode', episode: EMBUSCADE });
  assert.equal(montrees(enSurprise)?.fond, jeton(p, surprise));
  // The name of a picture is public: one that tells a secret takes the whole piece away.
  const bavarde = { ...P, outils: [outilEssai({ duel: { images: () => ({ [VIGILES]: [] }) } })] };
  const q = duel(partieFil(bavarde));
  montrer(q, { genre: 'episode', episode: EMBUSCADE });
  assert.deepEqual(vue(q, bavarde).vue, { genre: 'rien' });
});
