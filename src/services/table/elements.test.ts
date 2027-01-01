// The elements of preparation: rights, schemas, batches, versions, what the play forbids.
import assert from 'node:assert/strict';
import { test } from 'node:test';

process.env.NODE_ENV = 'test';
delete process.env.KANEVAS_STUB;
const { emporter, erreur, monde, outilSeance, poserFil } = await import('./monde-essai.js');
const E = await import('./elements.js');
const S = await import('./seances.js');
const { contributionsActives, ligneSeance, scenariosDe } = await import('./gardes.js');
const { schemaElementsLus, schemaRapportElements } = await import('../../outils/table/seance/portes.js');
const { genresElementSocle } = await import('../../outils/table/seance/elements.js');
const { ELEMENTS_SOCLE_EXEMPLE } = await import('../../outils/table/seance/exemples/seance-exemple.js');
const { poserActivation } = await import('../outils.js');
const { creerJeton } = await import('../jetons.js');
const { cloreLot, lireLot, ouvrirLot } = await import('../lots.js');
type Monde = ReturnType<typeof monde>;
type Porteur = Parameters<typeof E.lireElements>[3];

const PERDU = { code: 'introuvable', detail: undefined, champ: undefined, index: undefined, message: 'Page introuvable.' };
const compteur = (cle: string, plus: Record<string, unknown> = {}, donnees: Record<string, unknown> = {}) =>
  ({ cle, genre: 'compteur', forme: 1, donnees: { nom: 'Vigilance', presentation: 'jauge', etendue: 'seance', pour: 'tous', aux_joueurs: false, ...donnees }, ...plus });
const depart = (cle: string, section: string, mise_en_place = true) =>
  ({ cle, genre: 'action', section, forme: 1, donnees: { libelle: 'Départ', effets: [{ effet: 'sons_couper' }], mise_en_place } });
const duel = (cle: string, lignes: { cle: string; profil: string }[] = [], forme = 2, titre: Record<string, unknown> = { titre: 'Le duel' }) =>
  ({ cle, genre: 'jeu/duel', forme, donnees: { ...titre, lignes } });
const lire = (m: Monde, p: Porteur) => E.lireElements(m.db, m.mj, m.u, p);
const poser = (m: Monde, p: Porteur, elements: unknown[], plus: Record<string, unknown> = {}) => E.poserElements(m.db, m.mj, m.u, p, { elements, ...plus });
/** A session that plays both scenarios, the second one behind the prefix `dette`. */
function avecSeance() {
  const m = monde();
  S.poserSeance(m.db, m.mj, m.u, 'soir', { titre: 'Le soir' });
  S.poserScenarios(m.db, m.mj, m.u, 'soir', { version_lue: 1, scenarios: [{ fiche: m.balise.cle }, { fiche: m.dette.cle, prefixe: 'dette' }] });
  return { ...m, scenario: { scenario: m.balise.cle }, annexe: { scenario: m.dette.cle }, seance: { seance: 'soir' } };
}
const joues = (m: Monde) => {
  const l = ligneSeance(m.db, m.u, 'soir');
  const scenarios = scenariosDe(m.db, l.id);
  return E.elementsDeSeance(m.db, l, scenarios, E.sectionsDeSeance(m.db, m.mj, m.u, scenarios), E.genresConnus(contributionsActives(m.db, m.u)));
};

test('un joueur, un MJ d’un autre univers, un MJ en mode joueur et une clé inconnue reçoivent le même « introuvable »', () => {
  const m = avecSeance();
  poser(m, m.scenario, [compteur('vigilance')]);
  for (const p of [m.scenario, m.seance] as Porteur[]) {
    for (const acteur of [m.joueuse, m.etranger, m.enJoueur]) {
      assert.deepEqual(erreur(() => E.lireElements(m.db, acteur, m.u, p)), PERDU);
      assert.deepEqual(erreur(() => E.poserElements(m.db, acteur, m.u, p, { zut: 1 })), PERDU, 'avant toute lecture du corps');
      assert.deepEqual(erreur(() => E.retirerElement(m.db, acteur, m.u, p, 'vigilance')), PERDU);
    }
    assert.deepEqual(erreur(() => E.retirerElement(m.db, m.mj, m.u, p, 'inconnu')), PERDU);
  }
  for (const p of [{ scenario: 'inconnu' }, { scenario: m.lieu.cle }, { seance: 'inconnue' }] as Porteur[]) {
    assert.deepEqual(erreur(() => lire(m, p)), PERDU, 'une fiche qui n’est pas un scénario n’en est pas un');
    assert.deepEqual(erreur(() => poser(m, p, [])), PERDU);
  }
});

test('écrire par clé, rejouer, ne rien supprimer par omission', () => {
  const m = avecSeance();
  const lot = [compteur('vigilance', { section: 'le-quai' }), depart('depart', 'le-quai'), duel('bagarre', [{ cle: 'a', profil: 'vigile' }])];
  const un = poser(m, m.scenario, lot);
  schemaRapportElements.parse(un);
  assert.deepEqual(un, { creees: 3, mises_a_jour: 0, inchangees: 0, refusees: 0, refus: [] });
  const lu = lire(m, m.scenario);
  schemaElementsLus.parse(lu);
  assert.deepEqual(lu.elements.map((e) => [e.cle, e.section, e.position, e.version, e.forme]), [['vigilance', 'le-quai', 0, 1, 1], ['depart', 'le-quai', 1, 1, 1], ['bagarre', null, 2, 1, 2]]);
  assert.equal(poser(m, m.scenario, lot).inchangees, 3);
  assert.deepEqual(lire(m, m.scenario), lu, 'rejoué : ni version ni empreinte ne bougent');
  assert.deepEqual(poser(m, m.scenario, [compteur('vigilance', { section: 'le-relais', position: 9 }), compteur('nouveau')]), { creees: 1, mises_a_jour: 1, inchangees: 0, refusees: 0, refus: [] });
  const apres = lire(m, m.scenario);
  assert.deepEqual(apres.elements.map((e) => [e.cle, e.section, e.position, e.version]), [['depart', 'le-quai', 1, 1], ['bagarre', null, 2, 1], ['nouveau', null, 3, 1], ['vigilance', 'le-relais', 9, 2]]);
  assert.notEqual(apres.empreinte, lu.empreinte);
});

test('tous les éléments du socle de la séance d’exemple s’écrivent et se relisent tels quels', () => {
  const m = avecSeance();
  const elements = ELEMENTS_SOCLE_EXEMPLE.filter((e) => !e.cle.includes('.')).map(({ version: _v, section: _s, ...e }) => e);
  assert.deepEqual(new Set(elements.map((e) => e.genre)), new Set(genresElementSocle.map((g) => g.genre)), 'les douze genres y sont');
  assert.equal(poser(m, m.scenario, elements).creees, elements.length);
  assert.deepEqual(lire(m, m.scenario).elements.map(({ version: _v, section: _s, ...e }) => e), elements);
});

test('un lot est tout ou rien : un élément refusé, et rien n’est écrit', () => {
  const m = avecSeance();
  poser(m, m.scenario, [compteur('vigilance')]);
  const avant = lire(m, m.scenario);
  const obstacle = { cle: 'grille', genre: 'obstacle', forme: 1, donnees: { titre: 'La grille', approches: [{ cle: 'a', libelle: 'Forcer', jet: { cle: 'adresse', seuil: 'huit' } }] } };
  const cas: [string, Record<string, unknown>, string, string][] = [
    ['un nombre attendu', obstacle, 'element_invalide', 'approches[0].jet.seuil'],
    ['un champ inconnu', compteur('b', {}, { couleur: 'rouge' }), 'element_invalide', 'couleur'],
    ['un champ manquant', { ...compteur('b'), donnees: {} }, 'element_invalide', 'nom'],
    ['un genre inconnu', { ...compteur('b'), genre: 'jeu/monstre' }, 'genre_inconnu', 'genre'],
    ['une forme à venir', { ...compteur('b'), forme: 2 }, 'forme_inconnue', 'forme'],
    ['une section inconnue', compteur('b', { section: 'le-comptoir' }), 'section_inconnue', 'section'],
    ['une clé en double', compteur('vigilance'), 'cle_double', 'cle'],
    ['un effet inconnu', { cle: 'b', genre: 'action', forme: 1, donnees: { libelle: 'B', effets: [{ effet: 'jeu/fumee' }] } }, 'element_invalide', 'effets[0].effet'],
    ['un vieux format illisible', { ...duel('b', [], 1), donnees: { titre: 'x', zut: 1 } }, 'element_invalide', 'zut'],
  ];
  for (const [nom, mauvais, detail, champ] of cas) {
    const e = erreur(() => poser(m, m.scenario, [compteur('vigilance', {}, { max: 5 }), mauvais]));
    assert.deepEqual([e.code, e.detail, e.champ, e.index], ['invalide', detail, champ, 1], nom);
    assert.deepEqual(lire(m, m.scenario), avant, `${nom} : rien n’a bougé`);
  }
  assert.equal(erreur(() => poser(m, m.scenario, [{ ...compteur('a.b') }])).champ, 'elements[0].cle', 'un point joint le préfixe d’un scénario : jamais dans une clé');
});

test('une version périmée refuse son élément seul ; une empreinte périmée refuse tout le lot', () => {
  const m = avecSeance();
  poser(m, m.scenario, [compteur('a'), compteur('b')]);
  const { empreinte } = lire(m, m.scenario);
  poser(m, m.scenario, [compteur('a', {}, { max: 3 })]);
  const r = poser(m, m.scenario, [compteur('a', { version_lue: 1 }, { max: 9 }), compteur('b', { version_lue: 1 }, { max: 9 }), compteur('c', { version_lue: 4 })]);
  assert.deepEqual([r.creees, r.mises_a_jour, r.refusees], [0, 1, 2]);
  assert.deepEqual(r.refus.map((x) => [x.cle, x.code, x.champ]), [['a', 'element_perime', 'version_lue'], ['c', 'element_perime', 'version_lue']]);
  assert.deepEqual(lire(m, m.scenario).elements.map((e) => [e.cle, e.donnees.max, e.version]), [['a', 3, 2], ['b', 9, 2]]);
  const e = erreur(() => poser(m, m.scenario, [compteur('d')], { empreinte }));
  assert.deepEqual([e.code, e.detail], ['conflit', 'elements_perimes']);
  assert.equal(lire(m, m.scenario).elements.length, 2);
  assert.equal(poser(m, m.scenario, [compteur('d')], { empreinte: lire(m, m.scenario).empreinte }).creees, 1);
});

test('un élément d’une forme passée est migré à la lecture, et rangé dans sa forme neuve à l’écriture', () => {
  const m = avecSeance();
  poser(m, m.scenario, [duel('bagarre', [], 1, { nom: 'Vieux titre' })]);
  assert.deepEqual(lire(m, m.scenario).elements[0]!.donnees, { titre: 'Vieux titre', lignes: [] });
  m.db.prepare(`UPDATE seance_elements SET forme = 1, donnees = '{"nom":"Rangé jadis","lignes":[]}'`).run();
  const [e] = lire(m, m.scenario).elements;
  assert.deepEqual([e!.forme, e!.version, e!.donnees.titre], [2, 1, 'Rangé jadis'], 'lire n’écrit rien');
  assert.deepEqual(m.db.prepare('SELECT forme FROM seance_elements').get(), { forme: 1 });
  assert.equal(poser(m, m.scenario, [duel('bagarre', [], 2, { titre: 'Rangé jadis' })]).mises_a_jour, 1);
  assert.deepEqual(m.db.prepare('SELECT forme FROM seance_elements').get(), { forme: 2 });
  m.db.prepare('UPDATE seance_elements SET forme = 1').run();
  assert.equal(poser(m, m.scenario, [duel('bagarre', [], 2, { titre: 'Rangé jadis' })]).mises_a_jour, 1, 'les mêmes données sous une vieille forme se rangent aussi');
});

test('les genres et les effets d’un outil n’existent que tant qu’il est actif dans l’univers', () => {
  const m = avecSeance();
  const lumiere = { cle: 'noir', genre: 'action', forme: 1, donnees: { libelle: 'Noir', effets: [{ effet: 'jeu/lumiere', force: 0 }] } };
  assert.equal(poser(m, m.scenario, [duel('bagarre'), lumiere]).creees, 2);
  poserActivation(m.db, m.mj.compteId, { niveau: 'univers', id: m.u }, 'jeu/regles', false);
  assert.equal(lire(m, m.scenario).elements.length, 2, 'rien n’est perdu : ils se relisent tels que rangés');
  assert.equal(erreur(() => poser(m, m.scenario, [duel('autre')])).detail, 'genre_inconnu');
  assert.equal(erreur(() => poser(m, m.scenario, [lumiere])).champ, 'effets[0].effet');
});

test('une mise en place au plus par scène, jugée sur ce que le lot laisse', () => {
  const m = avecSeance();
  poser(m, m.scenario, [depart('un', 'le-quai'), depart('deux', 'le-relais'), depart('bouton', 'le-quai', false)]);
  const e = erreur(() => poser(m, m.scenario, [depart('trois', 'le-quai')]));
  assert.deepEqual([e.code, e.detail, lire(m, m.scenario).elements.length], ['invalide', 'mise_en_place_double', 3]);
  assert.equal(poser(m, m.scenario, [depart('trois', 'le-quai'), depart('un', 'le-quai', false)]).creees, 1, 'un lot peut la déplacer');
  assert.equal(erreur(() => poser(m, m.seance, [depart('quatre', 'le-quai')])).detail, 'mise_en_place_double', 'la séance ajoute la sienne à celle du scénario');
  assert.equal(poser(m, m.seance, [depart('trois', 'le-quai')]).creees, 1, 'à clé égale, elle la remplace');
});

test('une clé trop longue pour un épisode est refusée à l’écriture de l’élément et à la pose du préfixe', () => {
  const m = avecSeance();
  const longue = (n: number) => 'a'.repeat(n);
  assert.equal(erreur(() => poser(m, m.scenario, [duel(longue(62))])).detail, 'cle_trop_longue');
  assert.equal(erreur(() => poser(m, m.scenario, [duel(longue(50), [{ cle: longue(11), profil: 'vigile' }])])).detail, 'cle_trop_longue', 'la clé d’une ligne compte');
  assert.equal(poser(m, m.scenario, [duel(longue(61)), compteur(longue(64))]).creees, 2, 'un élément qui n’ouvre pas d’épisode n’est pas borné');
  assert.equal(erreur(() => poser(m, m.annexe, [duel(longue(56))])).detail, 'cle_trop_longue', 'le préfixe de son scénario compte');
  poser(m, m.annexe, [duel(longue(50))]);
  const e = erreur(() => S.poserScenarios(m.db, m.mj, m.u, 'soir', { version_lue: 2, scenarios: [{ fiche: m.balise.cle }, { fiche: m.dette.cle, prefixe: 'une-dette-ancienne' }] }));
  assert.deepEqual([e.code, e.detail, e.champ], ['invalide', 'cle_trop_longue', 'scenarios[1].prefixe']);
});

test('la séance lit tous ses scénarios puis les siens : préfixe des clés, des sections et des citations, la séance l’emporte', () => {
  const m = avecSeance();
  const jalon = { cle: 'proche', genre: 'jalon', forme: 1, donnees: { suivi: 'ronde', nom: 'Proche', par_participant: { sur: 'vigilance', delta: 1 } } };
  const suivi = { cle: 'ronde', genre: 'suivi', forme: 1, donnees: { titre: 'La ronde', jauge: 'alerte' } };
  poser(m, m.scenario, [compteur('vigilance', { section: 'le-quai' }), compteur('alerte')]);
  poser(m, m.annexe, [compteur('vigilance', { section: 'le-quai' }), suivi, jalon]);
  poser(m, m.seance, [compteur('alerte', { section: 'dette.le-quai' }, { max: 2 }), compteur('ajout', { section: 'le-quai' })]);
  const lus = joues(m);
  assert.deepEqual(lus.map((e) => [e.cle, e.section]), [['vigilance', 'le-quai'], ['alerte', 'dette.le-quai'], ['dette.vigilance', 'dette.le-quai'], ['dette.ronde', null], ['dette.proche', null], ['ajout', 'le-quai']]);
  assert.equal(lus[1]!.donnees.max, 2, 'l’élément de la séance l’emporte');
  assert.deepEqual(lus[4]!.donnees, { suivi: 'dette.ronde', nom: 'Proche', par_participant: { sur: 'dette.vigilance', delta: 1 } });
  assert.equal(lus[3]!.donnees.jauge, 'alerte', 'une clé que son scénario n’a pas désigne le principal');
  assert.equal(lire(m, m.annexe).elements.find((e) => e.cle === 'proche')!.donnees.suivi, 'ronde', 'chez son scénario, rien n’est réécrit');
  assert.deepEqual(lire(m, m.seance).elements.map((e) => [e.cle, e.section]), [['alerte', 'dette.le-quai'], ['ajout', 'le-quai']]);
});

test('une section supprimée laisse l’élément sans scène et garde la mémoire de sa clé', () => {
  const m = avecSeance();
  poser(m, m.scenario, [compteur('vigilance', { section: 'le-quai' })]);
  m.db.prepare('DELETE FROM sections WHERE id = ?').run(m.balise.sections[0]!.id);
  assert.equal(lire(m, m.scenario).elements[0]!.section, null);
  poser(m, m.scenario, [compteur('vigilance', {}, { max: 4 })]);
  assert.deepEqual(m.db.prepare('SELECT section_id, section_cle FROM seance_elements').get(), { section_id: null, section_cle: 'le-quai' });
});

test('sous bail : les éléments de la séance sont fermés, ceux des scénarios restent ouverts', () => {
  const m = avecSeance();
  poser(m, m.seance, [compteur('ajout')]);
  emporter(m, 'soir');
  assert.equal(erreur(() => poser(m, m.seance, [compteur('autre')])).detail, 'seance_emportee');
  assert.equal(erreur(() => E.retirerElement(m.db, m.mj, m.u, m.seance, 'ajout')).detail, 'seance_emportee');
  assert.equal(poser(m, m.scenario, [compteur('vigilance')]).creees, 1);
  assert.equal(lire(m, m.seance).elements.length, 1);
});

test('un élément que le jeu a touché ne se supprime plus et ne change plus de genre', () => {
  const cas: [string, Record<string, unknown>][] = [
    ['un compteur avancé', { compteurs: { 'dette.x': { valeur: 1, par: {} } } }], ['un compteur par participant', { compteurs: { 'dette.x': { valeur: 0, par: { 'heros.a': 0, 'heros.b': 1 } } } }],
    ['un épisode', { episodes: { e1: { element: 'dette.x' } } }], ['un suivi', { suivis: { 'dette.x': { jalon: 'z' } } }], ['un jalon', { suivis: { z: { jalon: 'dette.x' } } }],
    ['une marque', { marques: { 'dette.x': { a: 'reussi' } } }], ['une trouvaille', { trouvailles: { 'dette.x': { par: null } } }],
    ['l’écran', { ecran: { vue: { genre: 'compteur', sur: 'dette.x' }, calques: {} } }], ['un calque', { ecran: { vue: { genre: 'rien' }, calques: { a: { genre: 'suivi', suivi: 'dette.x' } } } }],
    ['un branchement', { artefacts: { a: { etat: {}, branches: { v: { compteur: 'dette.x' } } } } }],
  ];
  for (const [nom, fil] of cas) {
    const m = avecSeance();
    poser(m, m.annexe, [compteur('x')]);
    poser(m, m.scenario, [compteur('x')]);
    poserFil(m, 'soir', fil);
    const e = erreur(() => E.retirerElement(m.db, m.mj, m.u, m.annexe, 'x'));
    assert.deepEqual([e.code, e.detail], ['conflit', 'element_joue'], nom);
    assert.equal(erreur(() => poser(m, m.annexe, [{ ...duel('x') }])).detail, 'element_joue', nom);
    assert.equal(poser(m, m.annexe, [compteur('x', {}, { max: 7 })]).mises_a_jour, 1, `${nom} : il se corrige`);
    E.retirerElement(m.db, m.mj, m.u, m.scenario, 'x');
    assert.equal(lire(m, m.scenario).elements.length, 0, `${nom} : celui du scénario principal n’a pas servi`);
  }
});

test('ce que l’ouverture pose d’avance (compteurs à zéro, marques vides) ne compte pas comme joué', () => {
  for (const fil of [{ compteurs: { 'dette.x': { valeur: 0, par: { 'heros.a': 0, 'heros.b': 0 } } } }, { marques: { 'dette.x': {} } }]) {
    const m = avecSeance();
    poser(m, m.annexe, [compteur('x')]);
    poserFil(m, 'soir', fil);
    E.retirerElement(m.db, m.mj, m.u, m.annexe, 'x');
    assert.equal(lire(m, m.annexe).elements.length, 0, JSON.stringify(fil));
  }
});

test('le lot de l’import compte les éléments, dès que l’outil de la séance déclare leur nature', () => {
  const m = avecSeance();
  const { jeton: brut } = creerJeton(m.db, m.mj.compteId, m.u, { nom: 'Agent', dureeJours: 30, outils: [outilSeance.cle] });
  const jeton = { ...brut, universId: m.u };
  const poserEnLot = (elements: unknown[], lotId: number) => E.poserElements(m.db, m.mj, m.u, m.scenario, { elements }, { jeton, lotId });
  const sans = ouvrirLot(m.db, jeton, undefined, outilSeance.cle).lot.lotId;
  // The tool declares the nature (`src/outils/table/index.ts`): taken away for one call, the batch refuses the elements.
  const declaree = outilSeance.importation!;
  assert.deepEqual(declaree.natures.map((n) => n.nom), [E.NATURE_LOT_ELEMENTS]);
  delete outilSeance.importation;
  try {
    assert.deepEqual([erreur(() => poserEnLot([compteur('a')], sans)).detail, lire(m, m.scenario).elements.length], ['lot_autre_outil', 0]);
  } finally {
    outilSeance.importation = declaree;
  }
  poserEnLot([compteur('a'), compteur('b')], sans);
  poserEnLot([compteur('a'), compteur('b', { version_lue: 7 })], sans);
  const lot = lireLot(m.db, jeton, sans);
  assert.deepEqual((lot.compteurs as unknown as Record<string, unknown>)[E.NATURE_LOT_ELEMENTS], { creees: 2, mises_a_jour: 0, inchangees: 1, refusees: 1 });
  assert.deepEqual(lot.rapport.map((r) => [r.cle, r.code]), [['b', 'element_perime']]);
  cloreLot(m.db, jeton, sans);
  assert.equal(erreur(() => poserEnLot([compteur('c')], sans)).detail, 'lot_clos');
});

test('l’élément d’un outil ne cite que ses images, à toute profondeur, pour qu’elles partent dans le paquet', () => {
  const donnees = { titre: 'Une traversée', image: 'la-carte', etapes: [{ cle: 'a', image: 'le-chenal' }, { cle: 'b', scene: 'quai' }], son: 'cloche' };
  const cites = E.citations('jeu/traversee', donnees);
  assert.deepEqual(cites.map((c) => [c.nature, c.cle]), [['fichier', 'la-carte'], ['fichier', 'le-chenal']]);
  cites[1]!.remplacer('autre');
  assert.equal(donnees.etapes[0]!.image, 'autre');
});
