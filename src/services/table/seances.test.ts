// The sessions and what composes them: rights, versions, lease, what the play forbids.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';

process.env.NODE_ENV = 'test';
delete process.env.KANEVAS_STUB;
const { emporter, erreur, monde, poserFil } = await import('./monde-essai.js');
const S = await import('./seances.js');
const { poserElements } = await import('./elements.js');
const { schemaSeanceLue, schemaSeancesLues } = await import('../../outils/table/seance/portes.js');
const { schemaParticipantPaquet, schemaScenarioSeance } = await import('../../outils/table/seance/paquet.js');
const { scenariosDe } = await import('./gardes.js');
const { supprimerFiche } = await import('../fiches.js');
type Monde = ReturnType<typeof monde>;

const PERDU = { code: 'introuvable', detail: undefined, champ: undefined, index: undefined, message: 'Page introuvable.' };
const id = (m: Monde, cle: string) => (m.db.prepare('SELECT id FROM seance_seances WHERE cle = ?').get(cle) as { id: number }).id;
const version = (m: Monde, cle: string) => S.lireSeance(m.db, m.mj, m.u, cle).version;
/** A session that plays both scenarios, with two scenes. */
function composee(m: Monde, cle = 'soir') {
  S.poserSeance(m.db, m.mj, m.u, cle, { titre: 'Le soir' });
  S.poserScenarios(m.db, m.mj, m.u, cle, { version_lue: 1, scenarios: [{ fiche: m.balise.cle }, { fiche: m.dette.cle, prefixe: 'dette' }] });
  S.poserScenes(m.db, m.mj, m.u, cle, { version_lue: 2, scenes: [
    { cle: 'quai', titre: 'Le quai 9', fiche: m.balise.cle, section: 'le-quai' }, { cle: 'libre', titre: 'Une pause' },
    { cle: 'comptoir', titre: 'Le comptoir', fiche: m.dette.cle, section: 'le-comptoir' }] });
  return cle;
}

test('un joueur, un MJ d’un autre univers, un MJ en mode joueur et une clé inconnue reçoivent le même « introuvable »', () => {
  const m = monde();
  composee(m);
  const gestes: [string, (a: { compteId: number }, cle: string) => unknown][] = [
    ['modifier', (a, cle) => S.poserSeance(m.db, a, m.u, cle, { titre: 'x', version_lue: 1 })],
    ['scénarios', (a, cle) => S.poserScenarios(m.db, a, m.u, cle, { zut: 1 })],
    ['scènes', (a, cle) => S.poserScenes(m.db, a, m.u, cle, { zut: 1 })],
    ['participants', (a, cle) => S.poserParticipants(m.db, a, m.u, cle, { zut: 1 })],
    ['confier', (a, cle) => S.confierParticipant(m.db, a, m.u, cle, 'heros.ilse-varn', { compteId: null })],
    ['supprimer', (a, cle) => S.supprimerSeance(m.db, a, m.u, cle)],
    ['lire', (a, cle) => S.lireSeance(m.db, a, m.u, cle)],
  ];
  for (const [nom, geste] of gestes) {
    for (const [qui, acteur] of Object.entries({ joueuse: m.joueuse, etranger: m.etranger, enJoueur: m.enJoueur })) {
      assert.deepEqual(erreur(() => geste(acteur, 'soir')), PERDU, `${nom}, ${qui}`);
    }
    assert.deepEqual(erreur(() => geste(m.mj, 'inconnue')), PERDU, `${nom}, clé inconnue`);
  }
  assert.deepEqual(erreur(() => S.listerSeances(m.db, m.etranger, m.u)), PERDU);
  assert.deepEqual(erreur(() => S.poserSeance(m.db, m.joueuse, m.u, 'neuve', { titre: 'x' })), PERDU);
  assert.deepEqual(erreur(() => S.lireSeance(m.db, m.etranger, m.ailleurs, 'soir')), PERDU, 'la clé d’un autre univers');
});

test('créer, modifier, rejouer : la version garde l’en-tête, et le même en-tête ne la change pas', () => {
  const m = monde();
  const creee = S.poserSeance(m.db, m.mj, m.u, 'soir', { titre: 'Le soir' });
  assert.deepEqual(creee, { cle: 'soir', titre: 'Le soir', serie: '', statut: 'preparee', ouverture: 'personne', version: 1, ouverte_le: null, close_le: null, bail: null });
  schemaSeanceLue.parse(creee);
  assert.equal(erreur(() => S.poserSeance(m.db, m.mj, m.u, 'soir', { titre: 'Autre' })).detail, 'seance_existante');
  assert.equal(S.poserSeance(m.db, m.mj, m.u, 'soir', { titre: 'Le soir', version_lue: 1 }).version, 1);
  const changee = S.poserSeance(m.db, m.mj, m.u, 'soir', { titre: 'La nuit', serie: 'Les confins', version_lue: 1 });
  assert.deepEqual([changee.version, changee.titre, changee.serie], [2, 'La nuit', 'Les confins']);
  assert.equal(S.poserSeance(m.db, m.mj, m.u, 'soir', { titre: 'La nuit', ouverture: 'membres', version_lue: 2 }).serie, 'Les confins', 'un champ omis garde sa valeur');
  assert.deepEqual(erreur(() => S.poserSeance(m.db, m.mj, m.u, 'soir', { titre: 'x', version_lue: 1 })).detail, 'seance_perimee');
  assert.equal(erreur(() => S.poserSeance(m.db, m.mj, m.u, 'Le Soir', { titre: 'x' })).detail, 'cle_invalide');
  assert.deepEqual(erreur(() => S.poserSeance(m.db, m.mj, m.u, 'b', { titre: 'x', statut: 'ouverte' })), {
    code: 'invalide', detail: 'demande_invalide', champ: 'statut', index: undefined, message: '« statut » : champ inconnu.' });
});

test('la liste va par pages, la dernière créée d’abord, et ne dit pas à un joueur qu’il y en a d’autres', () => {
  const m = monde();
  for (let i = 0; i < S.PAGE_SEANCES + 2; i += 1) S.poserSeance(m.db, m.mj, m.u, `s${i}`, { titre: `Séance ${i}`, ...(i === 3 ? { ouverture: 'membres' } : {}) });
  const une = S.listerSeances(m.db, m.mj, m.u);
  schemaSeancesLues.parse(une);
  assert.deepEqual([une.seances.length, une.seances[0]!.cle, une.curseur], [S.PAGE_SEANCES, 's51', 's2']);
  const sans = { image: null, arret: null };
  assert.deepEqual(S.listerSeances(m.db, m.mj, m.u, une.curseur!), { seances: [{ ...S.lireSeance(m.db, m.mj, m.u, 's1'), ...sans }, { ...S.lireSeance(m.db, m.mj, m.u, 's0'), ...sans }], curseur: null });
  const lues = S.listerSeances(m.db, m.joueuse, m.u);
  assert.deepEqual([lues.seances.map((s) => s.cle), lues.curseur], [['s3'], null]);
  assert.equal(erreur(() => S.listerSeances(m.db, m.joueuse, m.u, 's2')).detail, 'curseur_invalide', 'une séance fermée n’est pas un curseur');
});

test('la liste montre au MJ l’image et la dernière scène jouée : jamais une surprise, l’image du scénario à défaut ; un joueur n’en reçoit rien', () => {
  const m = monde();
  composee(m);
  const image = (cle: string): number => Number(m.db.prepare(`INSERT INTO fichiers (univers_id, nom, type, taille, disque, cle_origine, ajoute_par, ajoute_le)
    VALUES (?, ?, 'image/png', 1, ?, ?, ?, '2031-01-01T00:00:00.000Z')`).run(m.u, `${cle}.png`, `disque-${cle}`, cle, m.mj.compteId).lastInsertRowid);
  const adresse = (id: number, cle: string): string => `/api/univers/${m.u}/fichiers/${id}?v=disque-${cle}`;
  const joindre = (id: number, section: number): unknown => m.db.prepare('INSERT INTO fichiers_sections (fichier_id, section_id, joint) VALUES (?, ?, 1)').run(id, section);
  const lue = () => { const l = S.listerSeances(m.db, m.mj, m.u); schemaSeancesLues.parse(l); return l.seances[0]!; };
  assert.deepEqual([lue().image, lue().arret], [null, null]);
  const vue = image('vue-du-relais');
  m.db.prepare('UPDATE fiches SET illustration_fichier_id = ? WHERE id = ?').run(vue, m.balise.id);
  assert.equal(lue().image, adresse(vue, 'vue-du-relais'), 'the scenario stands for a session without a picture');
  const monstre = image('le-monstre');
  joindre(monstre, m.balise.sections[0]!.id);
  assert.equal(lue().image, adresse(monstre, 'le-monstre'));
  poserElements(m.db, m.mj, m.u, { scenario: m.balise.cle }, { elements: [{ cle: 'le-monstre', genre: 'image', forme: 1, section: 'le-quai', donnees: { titre: 'Le monstre', fichier: 'le-monstre', surprise: true } }] });
  assert.equal(lue().image, adresse(vue, 'vue-du-relais'), 'a surprise never shows');
  const quai = image('le-quai-la-nuit');
  joindre(quai, m.balise.sections[0]!.id);
  const comptoir = image('le-comptoir');
  joindre(comptoir, m.dette.sections[0]!.id);
  assert.equal(lue().image, adresse(quai, 'le-quai-la-nuit'));
  poserFil(m, 'soir', { scene: 'comptoir' });
  assert.deepEqual([lue().image, lue().arret], [adresse(comptoir, 'le-comptoir'), { rang: 3, titre: 'Le comptoir' }], 'the scene reached comes first');
  m.db.prepare("UPDATE seance_seances SET ouverture = 'membres'").run();
  const joueuse = S.listerSeances(m.db, m.joueuse, m.u).seances[0]!;
  assert.deepEqual(['image' in joueuse, 'arret' in joueuse], [false, false]);
});

test('l’ouverture dit quel joueur lit : personne, ceux qui tiennent un participant, tous les membres', () => {
  const m = monde();
  S.poserSeance(m.db, m.mj, m.u, 'soir', { titre: 'Le soir', ouverture: 'participants' });
  const lit = () => { try { return S.lireSeance(m.db, m.joueuse, m.u, 'soir').cle; } catch { return null; } };
  assert.equal(lit(), null, 'elle ne tient personne');
  S.poserParticipants(m.db, m.mj, m.u, 'soir', { version_lue: 1, participants: [{ genre: 'jeu/heros', source: 'ilse-varn' }] });
  assert.equal(lit(), 'soir', 'liée par l’outil');
  S.poserParticipants(m.db, m.mj, m.u, 'soir', { version_lue: 2, participants: [{ genre: 'jeu/heros', source: 'noor-castellan' }] });
  assert.equal(lit(), null);
  S.confierParticipant(m.db, m.mj, m.u, 'soir', 'heros.noor-castellan', { compteId: m.lea });
  assert.equal(lit(), 'soir', 'confié par le MJ');
  assert.deepEqual(S.participantsTenus(m.db, m.u, id(m, 'soir'), m.lea), ['heros.noor-castellan']);
  emporter(m, 'soir');
  assert.equal(S.lireSeance(m.db, m.joueuse, m.u, 'soir').bail, null, 'le nom de l’appareil est affaire de MJ');
  assert.equal(S.lireSeance(m.db, m.mj, m.u, 'soir').bail?.appareil, 'Tablette');
});

test('les scénarios : le premier sans préfixe, les autres chacun le sien, des fiches d’aventure', () => {
  const m = monde();
  S.poserSeance(m.db, m.mj, m.u, 'soir', { titre: 'Le soir' });
  const refus = (scenarios: unknown) => { const e = erreur(() => S.poserScenarios(m.db, m.mj, m.u, 'soir', { version_lue: 1, scenarios })); return [e.code, e.detail, e.champ]; };
  assert.deepEqual(refus([{ fiche: m.balise.cle, prefixe: 'a' }]), ['invalide', 'prefixe_invalide', 'scenarios[0].prefixe']);
  assert.deepEqual(refus([{ fiche: m.balise.cle }, { fiche: m.dette.cle }]), ['invalide', 'prefixe_invalide', 'scenarios[1].prefixe']);
  assert.deepEqual(refus([{ fiche: m.lieu.cle }]), ['invalide', 'scenario_inconnu', 'scenarios[0].fiche']);
  assert.deepEqual(refus([{ fiche: 'rien' }]), ['invalide', 'scenario_inconnu', 'scenarios[0].fiche']);
  assert.deepEqual(refus([{ fiche: m.balise.cle }, { fiche: String(m.balise.id), prefixe: 'b' }]), ['invalide', 'scenario_double', 'scenarios[1].fiche']);
  assert.equal(version(m, 'soir'), 1, 'aucun refus n’a rien écrit');
  const pose = { scenarios: [{ fiche: m.balise.cle }, { fiche: m.dette.cle, prefixe: 'dette' }] };
  assert.equal(S.poserScenarios(m.db, m.mj, m.u, 'soir', { version_lue: 1, ...pose }).version, 2);
  assert.equal(S.poserScenarios(m.db, m.mj, m.u, 'soir', { version_lue: 2, ...pose }).version, 2, 'rejoué, rien ne change');
  const lus = S.scenariosLus(m.db, m.u, scenariosDe(m.db, id(m, 'soir')));
  assert.deepEqual(lus, [{ position: 0, fiche: m.balise.cle, prefixe: '' }, { position: 1, fiche: m.dette.cle, prefixe: 'dette' }]);
  lus.forEach((s) => schemaScenarioSeance.parse(s));
  assert.equal(erreur(() => S.poserScenarios(m.db, m.mj, m.u, 'soir', { version_lue: 1, ...pose })).detail, 'seance_perimee');
});

test('un scénario dont la fiche est supprimée garde sa place quand sa clé est rendue', () => {
  const m = monde();
  S.poserSeance(m.db, m.mj, m.u, 'soir', { titre: 'Le soir' });
  const pose = { scenarios: [{ fiche: m.balise.cle }, { fiche: m.dette.cle, prefixe: 'dette' }] };
  S.poserScenarios(m.db, m.mj, m.u, 'soir', { version_lue: 1, ...pose });
  supprimerFiche(m.db, m.mj, m.u, m.dette.id);
  assert.deepEqual(S.scenariosLus(m.db, m.u, scenariosDe(m.db, id(m, 'soir')))[1], { position: 1, fiche: null, prefixe: 'dette' });
  assert.equal(S.poserScenarios(m.db, m.mj, m.u, 'soir', { version_lue: 2, ...pose }).version, 2);
});

test('un scénario ne part ni sous une scène de la séance, ni quand le jeu a touché un de ses éléments', () => {
  const m = monde();
  composee(m);
  const seul = { scenarios: [{ fiche: m.balise.cle }] };
  assert.equal(erreur(() => S.poserScenarios(m.db, m.mj, m.u, 'soir', { version_lue: 3, ...seul })).detail, 'scenario_cite');
  S.poserScenes(m.db, m.mj, m.u, 'soir', { version_lue: 3, scenes: [] });
  poserElements(m.db, m.mj, m.u, { scenario: m.dette.cle }, { elements: [{ cle: 'echeance', genre: 'compteur', forme: 1, donnees: COMPTEUR }] });
  poserFil(m, 'soir', { compteurs: { 'dette.echeance': { valeur: 2, par: {} } } });
  assert.equal(erreur(() => S.poserScenarios(m.db, m.mj, m.u, 'soir', { version_lue: 4, ...seul })).detail, 'scenario_joue');
  assert.equal(erreur(() => S.poserScenarios(m.db, m.mj, m.u, 'soir', { version_lue: 4, scenarios: [{ fiche: m.balise.cle }, { fiche: m.dette.cle, prefixe: 'autre' }] })).detail, 'scenario_joue', 'changer son préfixe aussi');
  poserFil(m, 'soir', { compteurs: { 'dette.echeance': { valeur: 0, par: {} } } });
  assert.equal(S.poserScenarios(m.db, m.mj, m.u, 'soir', { version_lue: 4, ...seul }).version, 5, 'un compteur resté à zéro n’a pas servi');
});
const COMPTEUR = { nom: 'Échéance', presentation: 'case', etendue: 'seance', pour: 'tous', aux_joueurs: false };

test('les scènes : une section d’un scénario de la séance, ou aucune', () => {
  const m = monde();
  composee(m);
  const refus = (s: Record<string, unknown>) => { const e = erreur(() => S.poserScenes(m.db, m.mj, m.u, 'soir', { version_lue: 3, scenes: [{ cle: 'a', titre: 'A', ...s }] })); return [e.detail, e.champ]; };
  assert.deepEqual(refus({ fiche: m.lieu.cle, section: 'description' }), ['scenario_inconnu', 'scenes[0].fiche']);
  assert.deepEqual(refus({ fiche: m.balise.cle, section: 'le-comptoir' }), ['section_inconnue', 'scenes[0].section']);
  assert.deepEqual(refus({ fiche: m.balise.cle }), ['demande_invalide', 'scenes[0]']);
  assert.equal(erreur(() => S.poserScenes(m.db, m.mj, m.u, 'soir', { version_lue: 3, scenes: [{ cle: 'a', titre: 'A' }, { cle: 'a', titre: 'B' }] })).detail, 'cle_double');
  assert.deepEqual(S.scenesDe(m.db, id(m, 'soir')).map((s) => [s.cle, s.position, s.section_id]), [['quai', 0, m.balise.sections[0]!.id], ['libre', 1, null], ['comptoir', 2, m.dette.sections[0]!.id]]);
  // The section goes: the scene stays, and remembers its key when it is written again without one.
  m.db.prepare('DELETE FROM sections WHERE id = ?').run(m.balise.sections[0]!.id);
  S.poserScenes(m.db, m.mj, m.u, 'soir', { version_lue: 3, scenes: [{ cle: 'quai', titre: 'Le vieux quai' }] });
  assert.deepEqual(S.scenesDe(m.db, id(m, 'soir')), [{ cle: 'quai', position: 0, titre: 'Le vieux quai', section_id: null, section_cle: 'le-quai' }]);
});

test('une scène que le jeu cite ne se retire pas : en cours, lancée, d’un épisode, d’une note', () => {
  for (const fil of [{ scene: 'libre' }, { scenes_lancees: ['libre'] }, { episodes: { e1: { scene: 'libre' } } }, { notes: { n1: { scene: 'libre' } } }]) {
    const m = monde();
    composee(m);
    poserFil(m, 'soir', fil);
    const sans = [{ cle: 'quai', titre: 'Le quai 9', fiche: m.balise.cle, section: 'le-quai' }];
    const e = erreur(() => S.poserScenes(m.db, m.mj, m.u, 'soir', { version_lue: 3, scenes: sans }));
    assert.deepEqual([e.code, e.detail], ['conflit', 'scene_citee'], JSON.stringify(fil));
    assert.match(e.message, /Une pause/);
    assert.equal(S.poserScenes(m.db, m.mj, m.u, 'soir', { version_lue: 3, scenes: [...sans, { cle: 'libre', titre: 'Autre nom' }] }).version, 4, 'elle se renomme et se déplace');
  }
});

test('les participants attendus : clé courte, identifiant public tiré, et ceux qui restent gardent les leurs', () => {
  const m = monde();
  S.poserSeance(m.db, m.mj, m.u, 'soir', { titre: 'Le soir' });
  const poser = (version_lue: number, participants: unknown) => S.poserParticipants(m.db, m.mj, m.u, 'soir', { version_lue, participants });
  const heros = (source: string, nom?: string) => ({ genre: 'jeu/heros', source, ...(nom ? { nom } : {}) });
  poser(1, [heros('ilse-varn'), heros('fiche:Été'), heros('été', 'Un autre'), heros('x'.repeat(200))]);
  const lus = S.participantsDe(m.db, id(m, 'soir'));
  lus.forEach(({ source: _s, confie, ...p }) => { schemaParticipantPaquet.parse(p); assert.equal(confie, null, 'confié à personne'); });
  assert.deepEqual(lus.map((p) => [p.cle, p.nom]).slice(0, 3), [['heros.ilse-varn', 'Ilse Varn'], ['heros.ete', 'fiche:Été'], ['heros.ete-2', 'Un autre']]);
  assert.equal(new Set(lus.map((p) => p.pid)).size, 4);
  S.confierParticipant(m.db, m.mj, m.u, 'soir', 'heros.ilse-varn', { compteId: m.lea });
  assert.equal(version(m, 'soir'), 2, 'confier ne change pas la version de l’en-tête');
  assert.equal(poser(2, [heros('noor-castellan'), heros('ilse-varn', 'Ilse')]).version, 3);
  const apres = S.participantsDe(m.db, id(m, 'soir'));
  assert.deepEqual(apres.map((p) => [p.cle, p.nom]), [['heros.noor-castellan', 'Noor Castellan'], ['heros.ilse-varn', 'Ilse']]);
  assert.equal(apres[1]!.pid, lus[0]!.pid);
  assert.deepEqual(S.participantsTenus(m.db, m.u, id(m, 'soir'), m.lea), ['heros.ilse-varn']);
  assert.equal(erreur(() => poser(3, [{ genre: 'jeu/monstre', source: 'x' }])).detail, 'genre_inconnu');
  assert.equal(erreur(() => poser(3, [heros('a'), heros('a')])).detail, 'participant_double');
  poserFil(m, 'soir', {});
  assert.equal(erreur(() => poser(3, [])).detail, 'seance_commencee');
});

test('qui tient un participant tient aussi le vaisseau où il est à bord : la règle du jeu, demandée par la préparation', () => {
  const m = monde();
  S.poserSeance(m.db, m.mj, m.u, 'soir', { titre: 'Le soir', ouverture: 'participants' });
  S.poserParticipants(m.db, m.mj, m.u, 'soir', { version_lue: 1, participants: [
    { genre: 'jeu/heros', source: 'ilse-varn' }, { genre: 'jeu/heros', source: 'noor-castellan' }, { genre: 'jeu/barque', source: 'la-barque' }] });
  const tenus = () => S.participantsTenus(m.db, m.u, id(m, 'soir'), m.lea);
  assert.deepEqual(tenus(), ['heros.ilse-varn'], 'personne à bord : seulement celle que l’outil lui lie');
  const embarquer = (aBord: string[]) => m.db.prepare(`INSERT OR REPLACE INTO seance_etats (seance_id, espace, module, forme, etat, pli, depart, modifie_le)
    VALUES (?, 'entite:barque.la-barque', 'jeu/barque', 1, ?, '{}', '{}', '2031-01-01T00:00:00.000Z')`).run(id(m, 'soir'), JSON.stringify({ a_bord: aBord }));
  embarquer(['heros.noor-castellan']);
  assert.deepEqual(tenus(), ['heros.ilse-varn'], 'une autre est à bord : la barque n’est pas à elle');
  embarquer(['heros.noor-castellan', 'heros.ilse-varn']);
  assert.deepEqual(tenus(), ['barque.la-barque', 'heros.ilse-varn']);
  assert.deepEqual(S.participantsTenus(m.db, m.u, id(m, 'soir'), m.mj.compteId), [], 'le MJ ne tient personne par ses droits');
});

test('confier : un membre de l’univers seulement, et reprendre', () => {
  const m = monde();
  S.poserSeance(m.db, m.mj, m.u, 'soir', { titre: 'Le soir' });
  S.poserParticipants(m.db, m.mj, m.u, 'soir', { version_lue: 1, participants: [{ genre: 'jeu/heros', source: 'noor-castellan' }] });
  const confier = (participant: string, compteId: number | null) => S.confierParticipant(m.db, m.mj, m.u, 'soir', participant, { compteId });
  assert.deepEqual([erreur(() => confier('heros.noor-castellan', m.etranger.compteId)).detail, erreur(() => confier('heros.noor-castellan', 999)).detail], ['membre_inconnu', 'membre_inconnu']);
  assert.deepEqual(erreur(() => confier('heros.personne', m.lea)), PERDU);
  confier('heros.noor-castellan', m.lea);
  confier('heros.noor-castellan', null);
  assert.deepEqual(S.participantsTenus(m.db, m.u, id(m, 'soir'), m.lea), []);
});

test('sous bail, tout est refusé sauf confier un participant', () => {
  const m = monde();
  composee(m);
  S.poserParticipants(m.db, m.mj, m.u, 'soir', { version_lue: 3, participants: [{ genre: 'jeu/heros', source: 'noor-castellan' }] });
  emporter(m, 'soir');
  const gestes = [
    () => S.poserSeance(m.db, m.mj, m.u, 'soir', { titre: 'x', version_lue: 4 }),
    () => S.poserScenarios(m.db, m.mj, m.u, 'soir', { version_lue: 4, scenarios: [] }),
    () => S.poserScenes(m.db, m.mj, m.u, 'soir', { version_lue: 4, scenes: [] }),
    () => S.poserParticipants(m.db, m.mj, m.u, 'soir', { version_lue: 4, participants: [] }),
    () => S.supprimerSeance(m.db, m.mj, m.u, 'soir'),
  ];
  for (const g of gestes) assert.deepEqual([erreur(g).code, erreur(g).detail], ['conflit', 'seance_emportee']);
  S.confierParticipant(m.db, m.mj, m.u, 'soir', 'heros.noor-castellan', { compteId: m.lea });
});

test('supprimer : refusé tant qu’une branche n’est pas réglée ; le journal part entier, la branche réglée reste', () => {
  const m = monde();
  composee(m);
  const s = id(m, 'soir');
  const journal = (genre: string, origine: string) => Number(m.db.prepare("INSERT INTO seance_journaux (univers_id, genre, seance_id, origine, cree_le) VALUES (?, ?, ?, ?, 'x')").run(m.u, genre, s, origine).lastInsertRowid);
  const principal = journal('seance', '');
  const branche = journal('branche', 'soir:b1:0');
  m.db.prepare("INSERT INTO seance_entrees (journal_id, rang, id, plume, sorte, entree, le, recu_le) VALUES (?, 1, 's1.1', 's1', 'table/fil:noter', '{}', 'x', 'x')").run(principal);
  assert.equal(erreur(() => S.supprimerSeance(m.db, m.mj, m.u, 'soir')).detail, 'branche_non_reglee');
  m.db.prepare("UPDATE seance_journaux SET regle_le = 'x' WHERE id = ?").run(branche);
  S.supprimerSeance(m.db, m.mj, m.u, 'soir');
  assert.deepEqual(m.db.prepare('SELECT id, seance_id FROM seance_journaux').all(), [{ id: branche, seance_id: null }]);
  for (const t of ['seance_seances', 'seance_scenarios', 'seance_scenes', 'seance_participants', 'seance_entrees']) {
    assert.equal((m.db.prepare(`SELECT COUNT(*) AS n FROM ${t}`).get() as { n: number }).n, 0, t);
  }
});

test('aucune écriture de la préparation n’entre dans l’historique de l’univers', () => {
  const m = monde();
  const compte = () => (m.db.prepare('SELECT COUNT(*) AS n FROM historique').get() as { n: number }).n;
  const avant = compte();
  composee(m);
  poserElements(m.db, m.mj, m.u, { scenario: m.balise.cle }, { elements: [{ cle: 'x', genre: 'compteur', forme: 1, donnees: COMPTEUR }] });
  assert.equal(compte(), avant);
});

test('un seul fichier écrit chaque table de la préparation, et aucun de ces services ne lit une autre table que seance_*', () => {
  const dossier = 'src/services/table';
  const sources = Object.fromEntries(readdirSync(dossier).filter((f) => f.endsWith('.ts') && !f.endsWith('.test.ts') && f !== 'monde-essai.ts')
    .map((f) => [f, readFileSync(`${dossier}/${f}`, 'utf8')]));
  const ecrivains = (t: string) => Object.entries(sources).filter(([, s]) => new RegExp(`\\b(INSERT INTO|UPDATE|DELETE FROM)\\s+${t}\\b`).test(s)).map(([f]) => f);
  // The hook of the tool's data erases them with the whole universe; no other file writes one.
  assert.deepEqual(ecrivains('seance_elements').filter((f) => f !== 'donnees.ts'), ['elements.ts']);
  assert.deepEqual(ecrivains('seance_scenarios'), ['seances.ts']);
  assert.deepEqual(ecrivains('seance_scenes'), ['seances.ts']);
  assert.ok(ecrivains('seance_seances').includes('seances.ts'));
  for (const f of ['gardes.ts', 'manques.ts', 'preparation.ts']) {
    assert.doesNotMatch(sources[f]!, /\b(INSERT|UPDATE|DELETE FROM)\s/, `${f} lit seulement`);
  }
  for (const f of ['gardes.ts', 'seances.ts', 'elements.ts', 'manques.ts', 'preparation.ts']) {
    const tables = [...sources[f]!.matchAll(/\b(?:FROM|JOIN|INTO|UPDATE)\s+([a-z_]+)/g)].map((x) => x[1]!).filter((t) => t.includes('_') || ['fiches', 'sections', 'fichiers', 'sons', 'membres', 'comptes'].includes(t));
    assert.deepEqual(tables.filter((t) => !t.startsWith('seance_')), [], f);
  }
});
