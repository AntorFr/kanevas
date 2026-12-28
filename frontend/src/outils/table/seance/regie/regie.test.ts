// The column without a browser: what it shows, worked out from the example session played by the page (the real engine on the
// store in memory), and the SOUND that comes out, tried on an output that writes down its orders. No DOM here: the screen
// itself is tried in `regie-dom.test.ts`.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { SEANCE_EXEMPLE as S } from '../../../../../../src/outils/swn/seance/exemples/seance-exemple';
import type { EtatFil } from '../../../../../../src/outils/table/seance/types-fil';
import { accesAvecEcho, ecouterGestes } from '../donnees/echo';
import { ErreurAcces, type AccesSeance, type PreparationJouee } from '../donnees/port';
import { commandeFil, commandeSocle, direEchec } from '../gestes';
import { journalDe } from '../journal/tenue';
import { accesJoue, reprendre } from '../notes/essai-notes';
import { sortieEssai } from './essai-regie';
import { commandeImage, commandeSon, enchainer } from './gestes';
import { tenirLecteur } from './lecteur';
import { SECONDES_ENCHAINER, regieDe, tenirRegie } from './memoire';
import { VUE_VIDE, direJouent, imagesOffertes, momentDe, resteOuvert, rangFait, sonsEnCours, sonsOfferts, suiteDe } from './modele';
import { FONDU_GAIN_S, FONDU_S, accorder, bruitagesDe, sonsConnus, sonsDemandes } from './sons-regles';

/** The example session at the start of its evening: everything still to be done, the first scene launched or not. */
async function table(lancee = true): Promise<{ acces: AccesSeance; p: PreparationJouee; fil: () => Promise<EtatFil> }> {
  const acces = accesAvecEcho(accesJoue(S.paquet, S.bail, { univers: 7 }));
  await reprendre(acces);
  // The evening of the example ends on the engines of the last scene: the table starts in silence.
  await acces.commander([commandeFil('sons_couper', {})]);
  if (lancee) await acces.commander([commandeFil('lancer', { scene: 'quai', mise_en_place: 'tout' })]);
  return { acces, p: await acces.lirePreparation(), fil: async () => (await acces.lireFil()).etat };
}
const cles = (l: readonly { cle: string }[]): string[] => l.map((x) => x.cle);

// ───────────────────────────────────────────────────────────── what the column shows

test('« Ensuite » : la scène d’après dans l’ordre de la séance, ce que son lancement amène, et rien après la dernière', async () => {
  const { acces, p, fil } = await table();
  const suite = suiteDe(p, await fil());
  assert.deepEqual([suite?.scene.cle, suite?.rang, suite?.details, suite?.surprise], ['relais', 'Ensuite · Scène 2', ['Image : Le relais Kestrel', 'Sons : Tension, Machines du relais'], null]);
  assert.equal(rangFait(p, 'relais'), 'C’est parti · Scène 2');
  await acces.commander([commandeFil('lancer', { scene: 'sillage', mise_en_place: 'rien' })]);
  assert.equal(suiteDe(p, await fil()), null);
  // A scene in play the preparation no longer lists has no « after ».
  assert.equal(suiteDe(p, { ...(await fil()), scene: 'disparue' }), null);
});

test('« Ensuite » d’une scène sans mise en place : son image et ses sons sont dits prêts, jamais comme s’ils partaient avec elle', async () => {
  const { p, fil } = await table();
  const image = { ...p.elements.find((e) => e.genre === 'image')!, cle: 'relais-au-loin', section: p.scenes.find((s) => s.cle === 'relais')!.section, donnees: { fichier: 'relais-kestrel', titre: 'Le relais, au loin' } };
  const sans: PreparationJouee = { ...p, elements: [...p.elements.filter((e) => !(e.genre === 'action' && e.section === image.section)), image] };
  assert.deepEqual(suiteDe(sans, await fil())?.details, ['Image prête : Le relais, au loin', 'Sons prêts : Machines du relais, Tension']);
  const cachee = { ...sans, elements: sans.elements.map((e) => (e === image ? { ...image, donnees: { ...image.donnees, surprise: true } } : e)) };
  const suite = suiteDe(cachee, await fil());
  assert.deepEqual([suite?.details[0], suite?.surprise], ['Image prête : surprise, à confirmer', null]);
});

test('« Ensuite » avant tout lancement propose la première scène ; une surprise jamais vue est signalée', async () => {
  const { p, fil } = await table();
  const avant = suiteDe(p, { ...(await fil()), scene: null });
  assert.deepEqual([avant?.scene.cle, avant?.rang], ['quai', 'Pour commencer · Scène 1']);
  // The scene that follows shows a surprise the players have not seen: the launch must ask first.
  const surprise: PreparationJouee = { ...p, elements: p.elements.map((e) => (e.genre === 'image' && e.donnees.fichier === 'relais-kestrel' ? { ...e, donnees: { ...e.donnees, surprise: true } } : e)) };
  const suite = suiteDe(surprise, await fil());
  if (p.elements.some((e) => e.genre === 'image' && e.donnees.fichier === 'relais-kestrel')) {
    assert.equal(suite?.surprise?.fichier, 'relais-kestrel');
    assert.deepEqual(suite?.details[0], 'Image : surprise, à confirmer');
  }
});

test('le bloc du moment : l’ordre de l’épisode en cours et l’alerte ; hors combat, le suivi et le compteur de la scène ; l’alerte tant qu’elle sonne', async () => {
  const { acces, p, fil } = await table();
  const f = await fil();
  // The race of the example belongs to another scene: it does not hide what the scene in play follows, but on its own tab.
  const calmeIci = momentDe(p, f, VUE_VIDE);
  assert.deepEqual([calmeIci.initiative, calmeIci.suivi?.suivi, calmeIci.compteur?.sur, calmeIci.alerte?.pose], [undefined, 'ronde', 'mefiance', false]);
  await acces.commander([commandeFil('jalon', { suivi: 'ronde', jalon: calmeIci.suivi!.jalons[0]!.cle })]);
  const range = momentDe(p, await fil(), VUE_VIDE).suivi!;
  assert.deepEqual([range.rang, range.image], [0, 'ronde-au-loin']);
  const m = momentDe(p, f, VUE_VIDE, true);
  assert.deepEqual([m.initiative?.cle, m.initiative?.pose, m.initiative?.titre, m.alerte?.pose], ['ordre', false, 'La course des épaves', false]);
  // The layer the key lays is the one the players' screen knows.
  await acces.commander([commandeFil('calque', { calque: m.initiative!.cle, pose: m.initiative!.calque })]);
  assert.equal(momentDe(p, await fil(), VUE_VIDE, true).initiative?.pose, true);
  // An episode of the scene in play comes before what it follows.
  const ici: EtatFil = { ...f, episodes: Object.fromEntries(Object.entries(f.episodes).map(([k, e]) => [k, { ...e, scene: f.scene }])) };
  assert.deepEqual(Object.keys(momentDe(p, ici, VUE_VIDE)), ['initiative', 'alerte']);
  const calme: EtatFil = { ...f, episodes: {}, scene: null, ecran: { ...f.ecran, calques: {} } };
  // A counter of no scene is offered in all of them; without one, nothing is.
  assert.deepEqual(Object.keys(momentDe(p, calme, VUE_VIDE)), ['compteur', 'alerte']);
  const sans = { ...p, elements: p.elements.filter((e) => e.genre !== 'compteur') };
  assert.deepEqual(momentDe(sans, calme, VUE_VIDE), {});
  const sonne: EtatFil = { ...calme, ecran: { ...calme.ecran, calques: { alerte: { genre: 'alerte', teinte: 'rouge' } } } };
  assert.deepEqual(momentDe(sans, sonne, VUE_VIDE), { alerte: { cle: 'alerte', calque: { genre: 'alerte', teinte: 'rouge' }, pose: true } });
});

test('le panneau des images : les écrans animés, les images de la scène avec ce qui est à l’écran, puis ses autres fichiers', async () => {
  const { acces, p, fil } = await table();
  const o = imagesOffertes(p, await fil());
  assert.equal(o.scene?.cle, 'quai');
  assert.deepEqual(o.animes, [{ cle: 'tableau-de-course', nom: 'Tableau de course', montre: false }]);
  assert.deepEqual(o.images.map((i) => [i.fichier, i.montree, i.surprise]), [['plan-du-quai', true, false], ['salle-des-machines', false, true]]);
  assert.deepEqual(o.autres.map((i) => i.fichier), ['portrait-osric-tallow', 'ronde-au-loin']);
  // Showing a picture is the command of the players' screen; the panel then says it is on the screen.
  await acces.commander([commandeImage(o.autres[1]!)]);
  const apres = imagesOffertes(p, await fil());
  assert.deepEqual([apres.images[0]!.montree, apres.autres[1]!.montree], [false, true]);
  await acces.commander([commandeFil('montrer', { vue: { genre: 'artefact', artefact: 'tableau-de-course', reglages: {} } })]);
  assert.equal(imagesOffertes(p, await fil()).animes[0]!.montre, true);
});

test('une surprise que les joueurs n’ont pas vue demande avant d’être montrée ; vue une fois, elle ne demande plus', async () => {
  const { p, fil } = await table();
  const f = await fil();
  const jamaisVue: EtatFil = { ...f, ecran: { ...f.ecran, vus: {} } };
  assert.equal(imagesOffertes(p, jamaisVue).images.find((i) => i.fichier === 'salle-des-machines')?.aConfirmer, true);
  const vue: EtatFil = { ...f, ecran: { ...f.ecran, vus: { 'salle-des-machines': true } } };
  assert.equal(imagesOffertes(p, vue).images.find((i) => i.fichier === 'salle-des-machines')?.aConfirmer, false);
});

test('les sons de la scène : rangés par façon de jouer, les favoris sous la main, et à part ce qui joue d’une autre scène', async () => {
  const { acces, p, fil } = await table();
  const connus = sonsConnus(p);
  let o = sonsOfferts(p, await fil(), connus);
  assert.deepEqual([cles(o.fonds), cles(o.musiques), cles(o.bruitages)], [['ambiance-du-quai'], ['theme-des-confins'], ['alarme']]);
  // The favourite the scene marks: a one-shot sound, which is never « playing ».
  assert.deepEqual(o.favoris.map((s) => [s.cle, s.lecture, s.joue]), [['alarme', 'bruitage', false], ['theme-des-confins', 'musique', true], ['ambiance-du-quai', 'fond', true]], 'the marked one, then the others, up to four');
  assert.deepEqual(o.fonds.map((s) => s.joue).concat(o.musiques.map((s) => s.joue)), [true, true]);
  // A background of another scene plays: it is offered apart, so that a touch stops it.
  await acces.commander([commandeFil('son', { lecture: 'fond', son: 'machines-du-relais', gain_db: -12 })]);
  o = sonsOfferts(p, await fil(), connus);
  assert.deepEqual(o.ailleurs.map((s) => [s.cle, s.lecture, s.joue]), [['machines-du-relais', 'fond', true]]);
  assert.deepEqual(sonsEnCours(await fil(), connus), ['Theme des confins', 'Ambiance du quai', 'Machines du relais']);
  assert.deepEqual([direJouent(['A', 'B']), direJouent(['A', 'B', 'C'])], [['A', 'B'], ['A', 'et 2 autres']]);
  // The other scenes of the session follow, in their order, each with its own way of playing.
  assert.deepEqual(o.autres.map((a) => [a.scene.cle, cles(a.sons)]), p.scenes.filter((s) => s.cle !== 'quai' && s.sons.length > 0).map((s) => [s.cle, ['fond', 'musique', 'bruitage'].flatMap((l) => s.sons.filter((x) => x.lecture === l).map((x) => x.cle))]));
  assert.equal(o.autres[0]!.sons.find((s) => s.cle === 'machines-du-relais')?.joue, true);
  await acces.commander([commandeSon(o.ailleurs[0]!)]);
  assert.deepEqual(cles(sonsOfferts(p, await fil(), connus).ailleurs), []);
  // A music that plays stops at a touch; a one-shot sound leaves no state.
  await acces.commander([commandeSon(o.musiques[0]!)]);
  await acces.commander([commandeSon(o.bruitages[0]!)]);
  assert.deepEqual(sonsDemandes((await fil()).son).map((s) => s.cle), ['ambiance-du-quai']);
});

test('ce qui joue se dit avec ce que l’appareil n’a pas pu jouer', async () => {
  const { p, fil } = await table();
  const connus = sonsConnus(p);
  assert.deepEqual(sonsEnCours(await fil(), connus, { 'theme-des-confins': 'media_absent', 'ambiance-du-quai': 'son_illisible' }), ['Theme des confins (pas sur cet appareil)', 'Ambiance du quai (illisible)']);
  const f = await fil();
  assert.deepEqual(sonsEnCours({ ...f, son: { musique: { son: 'nulle-part', gain_db: 0 }, fonds: {} } }, connus, {}, ['nulle-part']), ['Nulle part (introuvable)']);
});

// ───────────────────────────────────────────────────────────── the sound that comes out

test('la page décide, la sortie exécute : ce qui s’arrête part d’abord, puis ce qui manque démarre au gain demandé', async () => {
  const { p } = await table();
  const connus = sonsConnus(p);
  const demande = { musique: { son: 'tension', gain_db: -4 }, fonds: { 'machines-du-relais': { gain_db: -12 } } };
  const enSortie = [
    { id: 'theme-des-confins', nom: 'x', lecture: 'musique' as const, boucle: true, gainDb: -6, statut: 'joue' as const },
    { id: 'machines-du-relais', nom: 'x', lecture: 'fond' as const, boucle: true, gainDb: -20, statut: 'joue' as const },
    { id: 'alarme', nom: 'x', lecture: 'bruitage' as const, boucle: false, gainDb: 0, statut: 'joue' as const },
  ];
  const { ordres, inconnus } = accorder(demande, connus, enSortie);
  assert.deepEqual(inconnus, []);
  assert.deepEqual(ordres.map((o) => (o.ordre === 'demarrer' ? `demarrer ${o.son.id} ${o.son.lecture} ${o.son.gainDb} ${o.son.fonduS}` : o.ordre === 'arreter' ? `arreter ${o.id} ${o.fonduS}` : `gain ${o.id} ${o.gainDb} ${o.fonduS}`)), [
    `arreter theme-des-confins ${FONDU_S}`, `demarrer tension musique -4 ${FONDU_S}`, `gain machines-du-relais -12 ${FONDU_GAIN_S}`,
  ]);
  // What already plays as asked gets no order; the one-shot sound that still rings is never touched.
  assert.deepEqual(accorder({ musique: null, fonds: { 'machines-du-relais': { gain_db: -20 } } }, connus, enSortie.slice(1)).ordres, []);
});

test('un son demandé qu’aucune scène ne connaît n’est pas ordonné ; un son que l’appareil a refusé n’est pas redemandé ; un son interrompu repart', async () => {
  const { p } = await table();
  const connus = sonsConnus(p);
  assert.deepEqual(accorder({ musique: { son: 'nulle-part', gain_db: 0 }, fonds: {} }, connus, []), { ordres: [], inconnus: ['nulle-part'] });
  assert.deepEqual(accorder({ musique: { son: 'tension', gain_db: -4 }, fonds: {} }, connus, [], new Set(['tension'])).ordres, []);
  const interrompu = [{ id: 'tension', nom: 'Tension', lecture: 'musique' as const, boucle: true, gainDb: -4, statut: 'interrompue' as const }];
  assert.deepEqual(accorder({ musique: { son: 'tension', gain_db: -4 }, fonds: {} }, connus, interrompu).ordres.map((o) => o.ordre), ['demarrer']);
});

test('les bruitages d’un geste : ce que ses entrées ordonnent, au gain préparé, une fois', async () => {
  const { acces, p } = await table();
  const connus = sonsConnus(p);
  const r = await acces.commander([commandeFil('son', { lecture: 'bruitage', son: 'alarme' })]);
  assert.deepEqual(bruitagesDe(r.entrees.map((e) => e.entree), connus), [
    { id: 'alarme', media: connus.get('alarme')!.media, nom: 'Alarme', lecture: 'bruitage', boucle: false, gainDb: 0, fonduS: 0 },
  ]);
  // A gesture that orders nothing, and an order for a sound no scene lists, play nothing.
  const muet = await acces.commander([commandeFil('masquer', {})]);
  assert.deepEqual(bruitagesDe(muet.entrees.map((e) => e.entree), connus), []);
  assert.deepEqual(bruitagesDe([{ ordres: [{ genre: 'son', donnees: { son: 'nulle-part' } }] }], connus), []);
});

test('le lecteur accorde la sortie à chaque changement de la séance, sans rien rejouer de ce qui joue déjà', async () => {
  const { acces, p, fil } = await table();
  const connus = sonsConnus(p);
  const sortie = sortieEssai();
  const lecteur = tenirLecteur({ sortie, survit: false, pret: Promise.resolve() });
  lecteur.accorder((await fil()).son, connus);
  await lecteur.repos();
  assert.deepEqual(sortie.ordres, ['demarrer theme-des-confins musique -6 dB en boucle', 'demarrer ambiance-du-quai fond -10 dB en boucle']);
  // The same ask again: nothing is ordered.
  lecteur.accorder((await fil()).son, connus);
  await lecteur.repos();
  assert.equal(sortie.ordres.length, 2);
  // The next scene: its music takes the place of the first, its background is added, the background of the quay stops.
  await acces.commander([commandeFil('lancer', { scene: 'relais', mise_en_place: 'tout' })]);
  sortie.ordres.length = 0;
  lecteur.accorder((await fil()).son, connus);
  await lecteur.repos();
  assert.deepEqual([...sortie.ordres].sort(), [
    `arreter ambiance-du-quai en ${FONDU_S} s`, `arreter theme-des-confins en ${FONDU_S} s`, 'demarrer machines-du-relais fond -12 dB en boucle', 'demarrer tension musique -4 dB en boucle',
  ].sort());
  assert.ok(sortie.ordres.findIndex((o) => o.startsWith('arreter')) < sortie.ordres.findIndex((o) => o.startsWith('demarrer')), 'what stops goes first');
  // « Tout couper » of the session: every background and the music stop.
  await acces.commander([commandeFil('sons_couper', {})]);
  sortie.ordres.length = 0;
  lecteur.accorder((await fil()).son, connus);
  await lecteur.repos();
  assert.deepEqual([...sortie.ordres].sort(), [`arreter machines-du-relais en ${FONDU_S} s`, `arreter tension en ${FONDU_S} s`]);
  assert.deepEqual(sortie.etat().sons, []);
});

test('le lecteur retient ce que l’appareil n’a pas pu jouer, ne le redemande pas, et l’oublie quand la séance ne le demande plus', async () => {
  const { p } = await table();
  const connus = sonsConnus(p);
  const sortie = sortieEssai();
  sortie.refuser('tension', 'media_absent');
  const lecteur = tenirLecteur({ sortie, survit: false, pret: Promise.resolve() });
  let changements = 0;
  lecteur.abonner(() => { changements += 1; });
  const demande = { musique: { son: 'tension', gain_db: -4 }, fonds: { 'nulle-part': { gain_db: 0 } } };
  lecteur.accorder(demande, connus);
  await lecteur.repos();
  assert.deepEqual(lecteur.lire(), { refuses: { tension: 'media_absent' }, inconnus: ['nulle-part'] });
  assert.ok(changements >= 1);
  lecteur.accorder({ ...demande }, connus);
  await lecteur.repos();
  assert.deepEqual(sortie.ordres, ['demarrer tension musique -4 dB en boucle'], 'a refused sound is not asked twice');
  // The session asks for something else, then for the same sound again: the device is asked again.
  lecteur.accorder({ musique: null, fonds: {} }, connus);
  await lecteur.repos();
  assert.deepEqual(lecteur.lire(), { refuses: {}, inconnus: [] });
  sortie.refuser('tension', null);
  lecteur.accorder({ musique: { son: 'tension', gain_db: -4 }, fonds: {} }, connus);
  await lecteur.repos();
  assert.deepEqual(sortie.etat().sons.map((s) => s.id), ['tension']);
});

test('un bruitage sort une fois, sur l’appareil qui a envoyé le geste ; relire le journal ne rejoue rien', async () => {
  const { acces, p } = await table();
  const connus = sonsConnus(p);
  const sortie = sortieEssai();
  const lecteur = tenirLecteur({ sortie, survit: false, pret: Promise.resolve() });
  const arreter = ecouterGestes(acces, (r) => lecteur.jouer(bruitagesDe(r.entrees.map((e) => e.entree), connus)));
  await acces.commander([commandeFil('son', { lecture: 'bruitage', son: 'alarme' })]);
  await lecteur.repos();
  assert.deepEqual(sortie.ordres, ['demarrer alarme bruitage 0 dB']);
  await acces.lireJournal();
  await acces.lireFil();
  await lecteur.repos();
  assert.equal(sortie.ordres.length, 1);
  // Another screen on the same session (an access without this echo) hears nothing of it.
  const autre = sortieEssai();
  const ailleurs = tenirLecteur({ sortie: autre, survit: false, pret: Promise.resolve() });
  const sourd = ecouterGestes(accesJoue(S.paquet, S.bail), (r) => ailleurs.jouer(bruitagesDe(r.entrees.map((e) => e.entree), connus)));
  await acces.commander([commandeFil('son', { lecture: 'bruitage', son: 'alarme' })]);
  await ailleurs.repos();
  assert.deepEqual(autre.ordres, []);
  // Once the listener stops, nothing more is played.
  arreter();
  sourd();
  await acces.commander([commandeFil('son', { lecture: 'bruitage', son: 'alarme' })]);
  await lecteur.repos();
  assert.equal(sortie.ordres.length, 2);
});

test('quand l’écran de jeu s’en va : dans un navigateur tout est coupé, dans l’app le son continue ; rien n’est ordonné avant que la sortie soit prête', async () => {
  const { p, fil } = await table();
  const connus = sonsConnus(p);
  const web = sortieEssai();
  const duNavigateur = tenirLecteur({ sortie: web, survit: false, pret: Promise.resolve() });
  duNavigateur.accorder((await fil()).son, connus);
  duNavigateur.fermer();
  await duNavigateur.repos();
  assert.equal(web.ordres.at(-1), 'tout couper en 0 s');
  assert.deepEqual(web.etat().sons, []);
  // The screen comes back on the same access: the player orders again.
  duNavigateur.accorder((await fil()).son, connus);
  await duNavigateur.repos();
  assert.deepEqual(web.etat().sons.map((s) => s.id), ['theme-des-confins', 'ambiance-du-quai']);

  // In the app what already plays is known first: the music that went on is not started again.
  const dejaLa = { id: 'theme-des-confins', media: connus.get('theme-des-confins')!.media, nom: 'Theme des confins', lecture: 'musique' as const, boucle: true, gainDb: -6, fonduS: 0 };
  const app = sortieEssai();
  let dire: () => void = () => {};
  const pret = new Promise<void>((r) => { dire = r; });
  const deLApp = tenirLecteur({ sortie: app, survit: true, pret });
  deLApp.accorder((await fil()).son, connus);
  await Promise.resolve();
  assert.deepEqual(app.ordres, [], 'nothing before the output said what it plays');
  await app.demarrer(dejaLa);
  app.ordres.length = 0;
  dire();
  await deLApp.repos();
  assert.deepEqual(app.ordres, ['demarrer ambiance-du-quai fond -10 dB en boucle']);
  deLApp.fermer();
  await deLApp.repos();
  assert.deepEqual(app.ordres.filter((o) => o.startsWith('tout couper')), []);
});

// ───────────────────────────────────────────────────────────── the gestures

test('« Enchaîner » est UN geste, que le bloc reprend pendant quelques secondes : le bandeau du journal n’en dit rien', async () => {
  const { acces, p, fil } = await table();
  const journal = journalDe(acces);
  const arreter = journal.abonner(() => {});
  const memoire = regieDe(acces);
  const suite = suiteDe(p, await fil())!;
  assert.equal(await enchainer(acces, suite.scene, 'tout'), true);
  assert.equal((await fil()).scene, 'relais');
  const { enchainee } = memoire.lire();
  assert.equal(enchainee?.scene, 'relais');
  assert.equal(journal.lire().bandeau, null, 'one way back per gesture: the block has it');
  // The way back of the block: the launch and everything it set are taken back at once.
  assert.equal(await journal.annuler(enchainee!.entree), true);
  const f = await fil();
  assert.deepEqual([f.scene, f.son.musique?.son], ['quai', 'theme-des-confins']);
  arreter();
});

test('la mémoire de la colonne : l’annulation de l’enchaînement s’efface au bout de ses secondes, et un nouvel enchaînement repart de zéro', () => {
  const minuteurs: { f: () => void; ms: number; annule: boolean }[] = [];
  const tenue = tenirRegie((f, ms) => { const m = { f, ms, annule: false }; minuteurs.push(m); return () => { m.annule = true; }; });
  let changements = 0;
  tenue.abonner(() => { changements += 1; });
  tenue.noterEnchainee('e1', 'relais');
  assert.deepEqual([tenue.lire().enchainee, minuteurs[0]!.ms], [{ entree: 'e1', scene: 'relais' }, SECONDES_ENCHAINER * 1000]);
  tenue.noterEnchainee('e2', 'sillage');
  assert.equal(minuteurs[0]!.annule, true);
  // The first clock fires late: it does not take away the way back of the second launch.
  minuteurs[0]!.f();
  assert.equal(tenue.lire().enchainee?.entree, 'e2');
  minuteurs[1]!.f();
  assert.equal(tenue.lire().enchainee, null);
  tenue.demander('relais');
  assert.equal(tenue.lire().question, 'relais');
  tenue.oublierEnchainee();
  assert.ok(changements >= 4);
});

test('un geste refusé se dit par le bandeau du journal, et rien n’est noté dans la colonne', async () => {
  const { acces } = await table();
  const journal = journalDe(acces);
  const arreter = journal.abonner(() => {});
  assert.equal(await enchainer(acces, { cle: 'nulle-part' }, 'tout'), false);
  assert.equal(journal.lire().bandeau?.genre, 'echec');
  assert.equal(regieDe(acces).lire().enchainee, null);
  arreter();
});

test('clore une séance ne s’annule pas : on la rouvre, et elle se rejoue', async () => {
  const { acces, fil } = await table();
  const clos = await acces.commander([commandeSocle('clore')]);
  assert.deepEqual([clos.entrees[0]!.entree.annulable, (await acces.lireSeance()).entete.statut], ['jamais', 'close']);
  await assert.rejects(acces.commander([commandeFil('masquer', {})]), (e) => e instanceof ErreurAcces && e.code === 'refuse');
  await acces.commander([commandeSocle('rouvrir')]);
  assert.equal((await acces.lireSeance()).entete.statut, 'ouverte');
  await acces.commander([commandeFil('masquer', {})]);
  assert.notEqual((await fil()).ecran.garde, null);
});

test('clore dit ce qui reste ouvert : les épisodes en cours, les jets qui attendent, ce que voient les joueurs', async () => {
  const { p, fil } = await table();
  const f = await fil();
  assert.deepEqual(resteOuvert(p, { ...f, episodes: {}, jets_attente: {} }, null), []);
  const dits = resteOuvert(p, { ...f, jets_attente: { p4m8x2k7: {} as EtatFil['jets_attente'][string] } }, { ...VUE_VIDE, vue: { genre: 'image', media: 'j', titre: null } });
  assert.deepEqual(dits, ['« La course des épaves » n’est pas terminé.', 'Un jet attend son total.', 'Les joueurs voient encore : Le quai 9.']);
});

test('clore fait taire un bruitage encore en cours, et lui seul', async () => {
  const sortie = sortieEssai([{ id: 'alarme', media: 'm', nom: 'Alarme', lecture: 'bruitage', boucle: false, gainDb: 0, fonduS: 0 }]);
  const lecteur = tenirLecteur({ sortie, survit: true, pret: Promise.resolve() });
  lecteur.taireBruitages();
  await lecteur.repos();
  assert.deepEqual([sortie.ordres, sortie.etat().sons], [[`tout couper en ${FONDU_S} s (bruitage)`], []]);
});

test('un échec se dit d’une seule façon sur tout l’écran : les parties importent la même fonction', async () => {
  const notes = await import('../notes/gestes');
  const joueurs = await import('../joueurs/gestes');
  const journal = await import('../journal/echecs');
  assert.ok(notes.direEchec === direEchec && joueurs.direEchec === direEchec && journal.direEchec === direEchec);
  assert.ok(notes.commandeFil === commandeFil && joueurs.commandeFil === commandeFil);
  assert.equal(direEchec(new ErreurAcces('refuse', 'x', { code: 'c', raison: 'La scène n’existe pas.' })), 'La scène n’existe pas.');
  assert.equal(direEchec(new ErreurAcces('refuse', 'x')), 'Ce geste est refusé.');
  for (const code of ['seance_perimee', 'seance_emportee', 'invalide', 'indisponible'] as const) assert.match(direEchec(new ErreurAcces(code, 'x')), /Rien n’a été écrit/);
  assert.match(direEchec(new Error('x')), /Rien n’a été écrit/);
  assert.deepEqual(commandeSocle('annuler', { cible: 'e1' }), { sorte: 'table/socle:annuler', forme: 1, donnees: { cible: 'e1' } });
});
