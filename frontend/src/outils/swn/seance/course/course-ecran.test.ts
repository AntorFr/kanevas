// What the screen of a race works out, on the example session PLAYED BY THE ENGINE: no state is written by hand here.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { CommandeEnvoyee } from '../../../../../../src/outils/table/seance/contrat';
import { verifierElementCourse, type ElementCourse } from '../../../../../../src/outils/swn/seance/elements-course';
import { course, type VueCourse } from '../../../../../../src/outils/swn/seance/course';
import { courseDe, etapeDe, fileCaisses, general, jetsAttendus } from '../../../../../../src/outils/swn/seance/course-regles';
import { SEANCE_EXEMPLE } from '../../../../../../src/outils/swn/seance/exemples/seance-exemple';
import { UNIVERS_EXEMPLE } from '../../../../../../src/outils/table/seance/exemples/seance-exemple';
import { journalDe } from '../../../table/seance/journal/tenue';
import type { Monde } from '../entites/lecture';
import { CONTEXTE_ESSAI, COURSE_ESSAI, COURSE_JOUEE, accesCourse } from './essai-course';
import { lancerPuis, ouvrirPreparee, surCourse } from './gestes';
import { courseMontree, coursesDe, etapesDuJournal, etatCourse, imageDe, lectureDe, nomDeCourseLibre } from './lecture';
import { aRegler, ciblesDuTir, classement, conduite, effets, enPts, equipiers, etendue, faits, jetDeCourse, phases, postesDe, principal, rappels, recours, visee, type Course, type GesteCourse } from './modele';
import { aUneCourse } from './presence';
import { rangsDe, traceDe } from './vue-joueurs-rangs';

const DORIAN = 'pj.dorian-hale';

/** An evening on the engine of the page: `jouer` a gesture of the race, `lire` what the screen reads. */
async function soiree(cle = COURSE_ESSAI) {
  const acces = accesCourse(SEANCE_EXEMPLE.paquet, SEANCE_EXEMPLE.bail, { univers: UNIVERS_EXEMPLE });
  const arreter = journalDe(acces).abonner(() => {});
  const monde = async (): Promise<Monde> => {
    const preparation = await acces.lirePreparation();
    const fil = (await acces.lireFil()).etat;
    const espaces = [...Object.keys(fil.participants).map((k) => `entite:${k}`), ...Object.keys(fil.episodes).map((k) => `episode:${k}`)];
    return { fil, preparation, etats: await acces.lireEtats(espaces), ctx: CONTEXTE_ESSAI };
  };
  const lire = async (): Promise<Course> => {
    const l = lectureDe(await monde());
    const etat = etatCourse(await monde(), cle)!;
    const d = courseDe(l, etat.element);
    return { l, etat, d, e: etapeDe(d, etat.etape) };
  };
  const jouer = async (g: GesteCourse, plus = {}) => (await acces.commander([surCourse(cle, g, plus)])).entrees.map((x) => x.entree);
  const envoyer = (c: CommandeEnvoyee) => acces.commander([c]);
  return { acces, monde, lire, jouer, envoyer, arreter };
}
const g = (nom: string, donnees: Record<string, unknown> = {}, pour?: string): GesteCourse => ({ nom, donnees, ...(pour ? { pour } : {}) });
/** Plays the key of the head until it waits for the table, or `jusque`. */
async function avancer(s: Awaited<ReturnType<typeof soiree>>, jusque: (c: Course) => boolean): Promise<Course> {
  for (let n = 0; n < 60; n += 1) {
    const c = await s.lire();
    if (jusque(c)) return c;
    const p = principal(c);
    if (p?.t === 'touche' && p.geste) { await s.jouer(p.geste); continue; }
    if (c.etat.phase === 'caisses') { await s.jouer(g('caisse', { concurrent: fileCaisses(c.etat, c.e)[0], de: 2 })); continue; }
    if (c.etat.phase === 'jets') { await s.jouer(g('jeter', { concurrent: jetsAttendus(c.etat)[0], total: 14 })); continue; }
    break;
  }
  assert.fail('la course n’avance plus');
}
/** The race of the test, opened, its ships engaged. */
async function ouverte() {
  const s = await soiree();
  const m = await s.monde();
  const c = coursesDe(m).find((x) => x.element === COURSE_ESSAI)!;
  const element = m.preparation.elements.find((e) => e.cle === COURSE_ESSAI)!.donnees as unknown as ElementCourse;
  assert.equal(verifierElementCourse(element), null);
  assert.deepEqual(await ouvrirPreparee(s.acces, c.element!, element.concurrents.map((x) => x.cle), m.fil.episodes), { episode: COURSE_ESSAI, echec: null });
  return s;
}

test('l’onglet n’existe que si la séance a une course, préparée ou ouverte', () => {
  const seance = (elements: unknown[], episodes: Record<string, unknown>) => aUneCourse({ preparation: { elements }, fil: { etat: { episodes } } } as never);
  assert.equal(seance([], {}), false);
  assert.equal(seance([{ genre: 'swn/rencontre' }], { a: { module: 'swn/sol' } }), false);
  assert.equal(seance([{ genre: 'swn/course' }], {}), true);
  assert.equal(seance([], { a: { module: 'swn/course' } }), true);
});

test('les courses de la scène en cours d’abord ; une course se rouvre sous une clé neuve ; on ouvre celle qui est en cours', async () => {
  const s = await soiree();
  await s.envoyer({ sorte: 'table/fil:lancer', forme: 1, donnees: { scene: 'sillage', mise_en_place: 'tout' } }).catch(() => undefined);
  const m = await s.monde();
  const scene = m.preparation.scenes.find((x) => x.section === 'le-sillage')!.cle;
  const ici = coursesDe({ ...m, fil: { ...m.fil, scene } });
  assert.deepEqual(ici.map((c) => [c.cle, c.statut, c.ici, c.etape, c.sur]), [[COURSE_JOUEE, m.fil.episodes[COURSE_JOUEE]!.statut, true, 1, 2], [COURSE_ESSAI, 'a_ouvrir', true, 0, 4]]);
  assert.deepEqual(ici[1]!.concurrents, ['Le Colibri', 'La Mante', 'Le Butor', 'Le Héron', 'La Luciole']);
  const ailleurs = coursesDe({ ...m, fil: { ...m.fil, scene: null } });
  assert.deepEqual(ailleurs.map((c) => c.ici), [false, false]);
  assert.equal(nomDeCourseLibre('a', {}), 'a');
  assert.equal(nomDeCourseLibre('a', { a: 1, 'a-2': 1 }), 'a-3');
  const enCours = ici.map((c) => (c.episode ? { ...c, statut: 'en_cours' as const } : c));
  assert.equal(courseMontree(enCours, { liste: false, ouverte: null })?.cle, COURSE_JOUEE);
  assert.equal(courseMontree(enCours, { liste: true, ouverte: null }), null, 'la liste demandée reste');
  assert.equal(courseMontree(ici.map((c) => (c.episode ? { ...c, statut: 'fini' as const } : c)), { liste: false, ouverte: null }), null, 'rien en cours : la liste');
  const illisible = coursesDe({ ...m, preparation: { ...m.preparation, elements: m.preparation.elements.map((e) => (e.cle === COURSE_ESSAI ? { ...e, donnees: { titre: 'Cassée' } } : e)) } });
  assert.equal(illisible.find((c) => c.cle === COURSE_ESSAI)?.illisible, true);
  assert.equal(illisible.find((c) => c.cle === COURSE_ESSAI)?.titre, 'Cassée');
  s.arreter();
});

test('ouvrir depuis l’écran : l’épisode, puis tout le monde ; un engagement refusé laisse la course ouverte et le dit', async () => {
  const s = await ouverte();
  const c = await s.lire();
  assert.deepEqual(general(c.etat, null).sort(), ['butor', 'colibri', 'heron', 'luciole', 'mante']);
  const m = await s.monde();
  const image = (cle: string) => imageDe(m, { ...c.etat.v[cle]!, cle }, c.d);
  assert.ok(image('colibri'), 'l’image du vaisseau de la séance');
  assert.ok(image('mante'), 'celle d’un fichier à son nom');
  assert.equal(image('luciole'), image('mante'), 'celle que nomme sa fiche de combat, sous un autre nom');
  assert.equal(image('butor'), null, 'une fiche sans image');
  const r = await ouvrirPreparee(s.acces, COURSE_ESSAI, ['colibri', 'inconnu'], m.fil.episodes);
  assert.equal(r.episode, `${COURSE_ESSAI}-2`);
  assert.match(r.echec!, /^La course est ouverte, sans concurrent\. /);
  assert.equal(coursesDe(await s.monde()).filter((x) => x.element === COURSE_ESSAI).length, 2);
  s.arreter();
});

test('la touche principale mène du départ au podium, une étape à la fois, et attend la table', async () => {
  const s = await ouverte();
  let c = await s.lire();
  assert.deepEqual(principal(c), { t: 'touche', quoi: 'partir', libelle: 'Partir : Rade', geste: g('partir'), precision: 'sans l’initiative du Colibri' });
  await s.jouer(g('initiative', { concurrent: 'colibri', de: 5 }));
  c = await s.lire();
  assert.equal((principal(c) as { precision?: string }).precision, undefined);
  c = await avancer(s, (x) => x.etat.phase === 'actions');
  assert.match((principal(c) as { libelle: string }).libelle, /^Tour suivant : /);
  c = await avancer(s, (x) => x.etat.phase === 'jets');
  assert.deepEqual(principal(c), { t: 'attend', texte: 'Il manque Colibri' });
  assert.deepEqual(phases(c).map((p) => [p.valeur, p.desactive]), [['actions', false], ['jets', false], ['classement', true]]);
  c = await avancer(s, (x) => x.etat.phase === 'classement');
  assert.equal((principal(c) as { libelle: string }).libelle, 'Valider les points');
  const avant = classement(c);
  c = await avancer(s, (x) => x.etat.valide);
  assert.deepEqual(classement(c).map((x) => x.apres), avant.map((x) => x.apres), 'les points annoncés sont ceux qui sont comptés');
  assert.equal((principal(c) as { libelle: string }).libelle, 'Partir : étape 2, Portes');
  assert.ok(phases(c).every((p) => p.valeur === 'classement' || p.desactive), 'validée, l’étape ne se rouvre pas d’ici');
  c = await avancer(s, (x) => x.etat.phase === 'caisses');
  assert.equal(c.etat.etape, 3);
  // The last of the race rolls first: put there by hand, or the dice of the others may leave no crate.
  for (const cle of Object.keys(c.etat.v)) await s.jouer(g('regler', { concurrent: cle, champ: 'points', valeur: cle === 'colibri' ? 0 : 5 }));
  assert.equal((await avancer(s, (x) => { const p = principal(x); return p?.t === 'attend'; })).etat.phase, 'caisses');
  assert.deepEqual(principal(await s.lire()), { t: 'attend', texte: 'Le dé du Colibri' });
  c = await avancer(s, (x) => x.etat.phase === 'fin');
  assert.deepEqual(principal(c), { t: 'touche', quoi: 'clore', libelle: 'Finir la course', geste: null });
  await s.envoyer({ sorte: 'table/socle:episode_clore', forme: 1, donnees: { cle: COURSE_ESSAI } });
  assert.equal(coursesDe(await s.monde()).find((x) => x.cle === COURSE_ESSAI)?.statut, 'fini');
  s.arreter();
});

test('les actions par poste disent leur prix, leur jet, et pourquoi elles sont fermées', async () => {
  const s = await ouverte();
  let c = await avancer(s, (x) => x.etat.actif === 'colibri' && x.etat.etape === 1);
  const v = c.etat.v.colibri!;
  assert.ok(equipiers(v).includes(DORIAN));
  const postes = postesDe(c, 'colibri', DORIAN);
  assert.deepEqual(postes.map((p) => p.cle), ['artillerie', 'general']);
  const tir = postes[0]!.actions[0]!;
  assert.match(tir.cle, /^tir\./);
  assert.equal(tir.prix, '2 PC');
  assert.match(tir.jet!, /^1d20 \+\d+ · /);
  assert.equal(tir.raison, undefined);
  assert.match(postes[0]!.actions.find((a) => a.cle.startsWith('vise.'))!.jet!, /^1d20 /);
  // Every closed action is refused by the module with the same words, and an open one passes.
  await s.jouer(tir.geste);
  c = await s.lire();
  for (const a of postesDe(c, 'colibri', DORIAN).flatMap((p) => p.actions)) {
    assert.ok(a.raison, a.nom);
    await assert.rejects(s.jouer(a.geste), (e: { refus?: { raison: string } }) => e.refus?.raison === a.raison, a.nom);
  }
  assert.deepEqual(faits(c.etat.v.colibri!, 'colibri').map((f) => [f.nom, f.par]), [['Tir', DORIAN]]);
  await s.jouer(faits(c.etat.v.colibri!, 'colibri')[0]!.oter);
  c = await s.lire();
  assert.equal(postesDe(c, 'colibri', DORIAN).at(-1)!.actions[0]!.raison, undefined, 'l’action rendue se rejoue');
  // A crew of the GM: every post but the captain's.
  assert.deepEqual(postesDe(c, 'mante', null).map((p) => p.cle), ['artillerie', 'passerelle', 'ingenierie', 'comms', 'general']);
  s.arreter();
});

test('un tir se règle à la main : total, dégâts, qui est touché ; puis une crise à la place, et le coup repris', async () => {
  const s = await ouverte();
  let c = await avancer(s, (x) => x.etat.actif === 'colibri' && x.etat.etape === 1);
  await s.jouer(postesDe(c, 'colibri', DORIAN)[0]!.actions[0]!.geste);
  c = await s.lire();
  let [x] = aRegler(c);
  assert.ok(x?.t === 'tir' && x.manque === 'total');
  const tir = x.nom;
  // The die of the app: a free roll in the journal, then its total.
  assert.equal(await lancerPuis(s.acces, journalDe(s.acces), COURSE_ESSAI, '1d20+4', (total) => g('tir_total', { tir, total })), null);
  c = await s.lire();
  [x] = aRegler(c);
  assert.ok(x?.t === 'tir' && x.manque === 'degats');
  assert.deepEqual(etendue('3d6', 2), [5, 20]);
  await s.jouer(g('tir_degats', { tir, total: 30 }));
  c = await s.lire();
  [x] = aRegler(c);
  assert.ok(x?.t === 'tir' && x.manque === 'cible');
  const cibles = ciblesDuTir(c, x.tir);
  assert.ok(cibles.length >= 4 && cibles.every((k) => k.cle !== 'colibri' && typeof k.ca === 'number'));
  assert.ok(cibles.some((k) => k.cle === visee(c, (x as { tir: never }).tir)));
  const [touche] = await s.jouer(g('toucher', { tir, cible: 'mante' }));
  c = await s.lire();
  assert.deepEqual(aRegler(c), []);
  const [coup] = Object.keys(c.etat.coups);
  assert.deepEqual(recours(c, coup!), { crise: true, tenezBon: false, prise: null });
  await s.jouer(g('crise_a_la_place', { coup, crise: 6 }));
  c = await s.lire();
  const prise = recours(c, coup!)!.prise;
  assert.ok(prise);
  assert.ok(effets(c, 'mante').some((f) => f.cle === prise && f.sens === 'mauvais'));
  await s.jouer(g('sans_crise', { crise: prise }));
  // « Changer »: the same command in the place of the first.
  await s.jouer(g('toucher', { tir, cible: 'butor' }), { remplace: touche!.id });
  c = await s.lire();
  assert.equal(c.etat.tirs[tir]!.res!.sur, 'butor');
  assert.equal(c.etat.v.mante!.pv, c.etat.v.mante!.pv_max, 'la première cible est rendue');
  s.arreter();
});

test('un jet de la course : ce que l’étape ajoute, et sous quel total il y a un choc', async () => {
  const s = await ouverte();
  await avancer(s, (x) => x.etat.phase === 'actions' && x.etat.etape === 2);
  await s.jouer(g('route', { concurrent: 'colibri', route: 'entre' }));
  const c = await avancer(s, (x) => x.etat.phase === 'jets');
  const j = jetDeCourse(c, c.etat.v.colibri!);
  assert.equal(j.seuil, 12);
  assert.equal(j.route, 'Entre les portes');
  assert.ok(j.mods.some((m) => m.n === 2));
  assert.ok(j.base !== null);
  await s.jouer(g('jeter', { concurrent: 'colibri', total: 12 - j.somme }));
  assert.equal((await s.lire()).etat.v.colibri!.choc, null, 'au seuil, on passe');
  assert.ok(rappels(await s.lire()).length > 0);
  s.arreter();
});

test('la conduite d’un vaisseau du MJ se dit avant de se jouer', async () => {
  const s = await ouverte();
  const c = await avancer(s, (x) => x.etat.phase === 'actions' && x.etat.etape === 2 && x.etat.actif !== null && x.etat.v[x.etat.actif]?.joueurs === false && conduite(x, x.etat.actif) !== null);
  const cle = c.etat.actif!;
  const plan = conduite(c, cle)!;
  assert.ok(plan.jouable && plan.dit.length > 0);
  await s.jouer(g('conduire', { concurrent: cle }));
  assert.equal(conduite(await s.lire(), cle)?.jouable ?? false, false, 'une fois joué, il ne se rejoue pas');
  s.arreter();
});

test('le journal se range par étape', async () => {
  const s = await ouverte();
  await avancer(s, (x) => x.etat.etape === 2);
  const { lignes } = await s.acces.lireJournal({});
  const par = etapesDuJournal(lignes, COURSE_ESSAI, (n) => `Étape ${n}`);
  assert.deepEqual([...new Set(par.values())], ['Avant le départ', 'Étape 1', 'Étape 2']);
  s.arreter();
});

test('l’écran des joueurs : la place, le nom, les points ; aucun PV, aucun jet, aucune carte', async () => {
  const s = await ouverte();
  let c = await avancer(s, (x) => x.etat.phase === 'jets' && x.etat.etape === 2);
  let vue = course.vue(c.etat, c.l) as VueCourse;
  assert.equal(rangsDe(vue).titre, 'Classement');
  assert.deepEqual(Object.keys(rangsDe(vue).rangs[0]!).sort(), ['aNous', 'cle', 'couleur', 'gain', 'nom', 'place', 'points']);
  c = await avancer(s, (x) => x.etat.phase === 'classement');
  vue = course.vue(c.etat, c.l) as VueCourse;
  assert.equal(rangsDe(vue).titre, 'Arrivée');
  assert.deepEqual(rangsDe(vue).rangs.map((r) => r.gain), [6, 4, 3, 2, 1]);
  assert.deepEqual(rangsDe(vue).rangs.map((r) => r.cle), classement(c).map((r) => r.cle));
  s.arreter();
});

test('les images de la course : le fond et les vaisseaux arrivent en jetons, hors ligne, depuis le paquet', async () => {
  const s = await ouverte();
  await s.acces.commander([{ sorte: 'table/fil:montrer', forme: 1, donnees: { vue: { genre: 'episode', episode: COURSE_ESSAI } } }]);
  const { vue } = await s.acces.lireVue();
  assert.equal(vue.vue.genre, 'episode');
  const { images = {} } = vue.vue as { images?: Record<string, string> };
  assert.deepEqual(Object.keys(images).sort(), ['fond', 'v.butor', 'v.colibri', 'v.heron', 'v.luciole', 'v.mante'].filter((x) => Object.hasOwn(images, x)));
  for (const nom of ['fond', 'v.colibri', 'v.mante', 'v.luciole']) assert.ok(images[nom], nom);
  assert.equal(images['v.mante'], images['v.luciole'], 'deux vaisseaux de la même fiche ont la même image');
  for (const jeton of Object.values(images)) assert.match(s.acces.adresseMediaVue(jeton), /[0-9a-f]{64}/, 'le jeton ouvre un fichier du paquet');
  assert.ok(!JSON.stringify(vue).includes('portrait-'), 'aucune clé de fichier ne part');
  s.arreter();
});

test('le tracé : une marque par étape, la bonne en cours, rien de couru avant le départ', () => {
  assert.deepEqual(traceDe(3, 5).marques.map((m) => m.ou), ['courue', 'courue', 'ici', 'devant', 'devant']);
  assert.equal(traceDe(0, 4).couru, null);
  assert.ok(traceDe(0, 4).marques.every((m) => m.ou === 'devant'));
  for (const n of [1, 8, 40]) for (const m of traceDe(1, n).marques) assert.ok(m.x > 30 && m.x < 890 && m.y >= 78 && m.y <= 170, `${n}`);
});

test('les points d’une case s’accordent', () => {
  assert.deepEqual([0, 1, 5, -1, -2].map(enPts), ['0 pt', '1 pt', '5 pts', '-1 pt', '-2 pts']);
});
