// The preparation read at once, and the reserve of those who may walk in.
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { test } from 'node:test';

process.env.NODE_ENV = 'test';
delete process.env.KANEVAS_STUB;
const { emporter, erreur, monde, poserFil } = await import('./monde-essai.js');
const { lirePreparation, lireReserve } = await import('./preparation.js');
const { schemaReserveLue } = await import('../../outils/table/seance/portes.js');
const { poserElements } = await import('./elements.js');
const S = await import('./seances.js');
const { schemaPreparation, sectionEnSeance } = await import('../../outils/table/seance/portes.js');
const { contributionsActives } = await import('./gardes.js');
const { deposerSon, poserSonsDeSection } = await import('../sons.js');
const { ajouterFichier, choisirIllustration } = await import('../fichiers.js');
const { ecrireContenu } = await import('../sections.js');
const { poserActivation } = await import('../outils.js');

const PERDU = { code: 'introuvable', detail: undefined, champ: undefined, index: undefined, message: 'Page introuvable.' };
const racine = mkdtempSync(join(tmpdir(), 'kanevas-preparation-'));
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');

async function prepare() {
  const m = monde();
  const son = (n: number, nom: string, type: 'fond' | 'musique' | 'bruitage') =>
    deposerSon(m.db, m.mj, m.u, Readable.from([Buffer.concat([Buffer.from('ID3'), Buffer.alloc(40, n)])]), nom, { type, visibilite: 'mj' }, racine);
  const [foule, theme, sirene] = [await son(1, 'Foule', 'fond'), await son(2, 'Thème', 'musique'), await son(3, 'Sirène', 'bruitage')];
  const [quai, relais] = m.balise.sections;
  const image = (nom: string, cible: Parameters<typeof ajouterFichier>[5]) => ajouterFichier(m.db, m.mj, m.u, Readable.from([PNG, Buffer.from(nom)]), nom, cible, racine);
  const plan = await image('plan.png', { ou: 'section', sectionId: quai!.id, maniere: 'joint' });
  const garde = await image('garde.png', { ou: 'mediatheque' });
  poserSonsDeSection(m.db, m.mj, m.u, m.balise.id, quai!.id, [{ son: foule.cle, gainDb: -6, boucle: true }, { son: theme.cle, lecture: 'fond' }]);
  S.poserSeance(m.db, m.mj, m.u, 'soir', { titre: 'Le soir' });
  S.poserScenarios(m.db, m.mj, m.u, 'soir', { version_lue: 1, scenarios: [{ fiche: m.balise.cle }, { fiche: m.dette.cle, prefixe: 'dette' }] });
  S.poserScenes(m.db, m.mj, m.u, 'soir', { version_lue: 2, scenes: [
    { cle: 'quai', titre: 'Le quai 9', fiche: m.balise.cle, section: 'le-quai' }, { cle: 'relais', titre: 'Le relais', fiche: m.balise.cle, section: 'le-relais' },
    { cle: 'autre-quai', titre: 'L’autre quai', fiche: m.dette.cle, section: 'le-quai' }, { cle: 'pause', titre: 'Une pause' }] });
  S.poserParticipants(m.db, m.mj, m.u, 'soir', { version_lue: 3, participants: [{ genre: 'jeu/heros', source: 'ilse-varn' }] });
  poserElements(m.db, m.mj, m.u, { scenario: m.balise.cle }, { elements: [
    { cle: 'alarme', genre: 'action', section: 'le-relais', forme: 1, donnees: { libelle: 'L’alarme', effets: [
      { effet: 'son', lecture: 'bruitage', son: sirene.cle }, { effet: 'son', lecture: 'musique', son: theme.cle }, { effet: 'montrer', vue: { genre: 'image', image: String(garde.id) } }] } },
    { cle: 'ronde', genre: 'suivi', forme: 1, donnees: { titre: 'La ronde', scenes: ['quai'] } },
    { cle: 'proche', genre: 'jalon', forme: 1, donnees: { suivi: 'ronde', nom: 'Proche', image: String(garde.id), sons: ['son-absent'] } },
  ] });
  return { m, foule, theme, sirene, plan, garde, relais: relais! };
}

test('tout est lu d’un coup : texte rendu, sons et fichiers avec leur adresse, éléments, participants, manques', async () => {
  const { m, foule, theme, sirene, plan, garde } = await prepare();
  const version = m.db.prepare('SELECT version FROM sections WHERE id = ?').get(m.balise.sections[0]!.id) as { version: number };
  ecrireContenu(m.db, m.mj.compteId, m.u, m.balise.id, m.balise.sections[0]!.id, 'Le quai est **vide**.', version.version);
  const p = schemaPreparation.parse(lirePreparation(m.db, m.mj, m.u, 'soir'));
  assert.deepEqual([p.seance.version, p.scenarios.map((s) => s.prefixe), p.elements.map((e) => e.cle)], [4, ['', 'dette'], ['alarme', 'ronde', 'proche']]);
  assert.deepEqual(p.participants.map((x) => [x.cle, x.nom, Object.keys(x).sort()]), [['heros.ilse-varn', 'Ilse Varn', ['cle', 'confie', 'genre', 'nom', 'pid', 'portrait', 'source']]]);
  assert.deepEqual([p.participants[0]!.source, p.participants[0]!.portrait, p.fiches], ['ilse-varn', null, {}]);
  // Who holds a participant: nobody, then the account it was handed to.
  assert.equal(p.participants[0]!.confie, null);
  S.confierParticipant(m.db, m.mj, m.u, 'soir', 'heros.ilse-varn', { compteId: m.joueuse.compteId });
  assert.equal(lirePreparation(m.db, m.mj, m.u, 'soir').participants[0]!.confie, m.joueuse.compteId);
  // The reserve comes with the rest: the same lines as its own reading.
  assert.deepEqual(p.reserve, lireReserve(m.db, m.mj, m.u, 'soir').reserve);
  assert.deepEqual(p.reserve.map((r) => r.source), ['noor-castellan']);
  const [quai, relais, autre, pause] = p.scenes;
  // The sheet a scene comes from, as the list of scenes takes it back: the second scenario is named by its own key.
  assert.deepEqual([quai!.fiche, relais!.fiche, pause!.fiche], [m.balise.cle, m.balise.cle, null]);
  assert.deepEqual(autre!.fiche, p.scenarios[1]!.fiche);
  assert.deepEqual([quai!.section, relais!.section, autre!.section, pause!.section], ['le-quai', 'le-relais', 'le-quai', null], 'la clé que `PUT …/scenes` reprend');
  assert.deepEqual(p.scenes.map((x) => sectionEnSeance(p.scenarios, x)), ['le-quai', 'le-relais', 'dette.le-quai', null], 'le nom que les éléments lui donnent : deux sections de même clé ne se confondent pas');
  assert.match(quai!.html, /<strong>vide<\/strong>/);
  const son = (cle: string) => `/api/univers/${m.u}/sons/${cle}/fichier`;
  assert.deepEqual(quai!.sons, [
    { cle: foule.cle, nom: 'Foule', adresse: son(foule.cle), lecture: 'fond', boucle: true, gain_db: -6 },
    { cle: theme.cle, nom: 'Thème', adresse: son(theme.cle), lecture: 'fond', boucle: false, gain_db: 0 },
  ]);
  const fichier = (f: { id: number; jeton: string; nom: string }) => ({ cle: String(f.id), adresse: `/api/univers/${m.u}/fichiers/${f.id}?v=${encodeURIComponent(f.jeton)}`, nom: f.nom });
  assert.deepEqual(quai!.fichiers, [fichier(plan), fichier(garde)], 'le jalon d’un suivi sert dans les scènes de ce suivi');
  assert.deepEqual(relais!.sons, [
    { cle: sirene.cle, nom: 'Sirène', adresse: son(sirene.cle), lecture: 'bruitage', boucle: false, gain_db: 0 },
    { cle: theme.cle, nom: 'Thème', adresse: son(theme.cle), lecture: 'musique', boucle: true, gain_db: 0 },
  ], 'les sons que ses éléments citent');
  assert.deepEqual(relais!.fichiers, [fichier(garde)]);
  assert.deepEqual([pause!.html, pause!.sons, pause!.fichiers], ['', [], []]);
  assert.deepEqual(p.manques, [{ quoi: 'son', cle: 'son-absent', ou: 'élément « proche »' }]);
});

test('ce qui est lu se réécrit tel quel : les scènes et les participants, sans que rien ne change', async () => {
  const { m } = await prepare();
  const p = lirePreparation(m.db, m.mj, m.u, 'soir');
  const scenes = p.scenes.map(({ cle, titre, fiche, section }) => ({ cle, titre, ...(fiche !== null && section !== null ? { fiche, section } : {}) }));
  assert.equal(S.poserScenes(m.db, m.mj, m.u, 'soir', { version_lue: 4, scenes }).version, 4);
  const participants = p.participants.map(({ genre, source, nom }) => ({ genre, source: source!, nom }));
  assert.equal(S.poserParticipants(m.db, m.mj, m.u, 'soir', { version_lue: 4, participants }).version, 4);
});

test('la fiche d’une scène est la clé d’aujourd’hui, comme celle de son scénario', async () => {
  const { m } = await prepare();
  m.db.prepare("UPDATE seance_scenarios SET fiche_cle = 'aventure:ancienne-cle'").run();
  const p = lirePreparation(m.db, m.mj, m.u, 'soir');
  assert.deepEqual(p.scenarios.map((s) => s.fiche), [m.balise.cle, m.dette.cle]);
  assert.deepEqual(p.scenes.map((s) => s.fiche), [m.balise.cle, m.balise.cle, m.dette.cle, null]);
});

test('le portrait d’un participant : son état s’il joue, sinon le départ que lit son outil, sinon ce que l’outil apporte pour lui', async () => {
  const { m, plan, garde } = await prepare();
  const adresse = (f: { id: number; jeton: string }) => `/api/univers/${m.u}/fichiers/${f.id}?v=${encodeURIComponent(f.jeton)}`;
  const lu = () => schemaPreparation.parse(lirePreparation(m.db, m.mj, m.u, 'soir')).participants[0]!.portrait;
  const outil = contributionsActives(m.db, m.u)[0]!.seance;
  const { amorcer, descendre } = outil;
  try {
    outil.descendre = () => ({ jets: [], gens: { 'ilse-varn': { portrait: garde.id }, autre: { portrait: plan.id } } });
    assert.equal(lu(), adresse(garde), 'la part de l’outil, sous le nom de sa source seulement');
    choisirIllustration(m.db, m.mj, m.u, m.lieu.id, plan.id);
    outil.amorcer = () => ({ histoire: { fiche: m.lieu.cle } });
    assert.equal(lu(), adresse(plan), 'l’illustration de la fiche que nomme son départ');
    outil.amorcer = () => ({ portrait: 'jamais-deposee', fiche: m.lieu.cle });
    assert.equal(lu(), adresse(plan), 'un fichier disparu ne cache pas la fiche');
    m.db.prepare("INSERT INTO seance_etats (seance_id, espace, module, forme, etat, pli, depart, modifie_le) SELECT id, 'entite:heros.ilse-varn', 'jeu/heros', 1, ?, '{}', '{}', '2031-01-01T00:00:00.000Z' FROM seance_seances WHERE cle = 'soir'")
      .run(JSON.stringify({ portrait: String(garde.id) }));
    assert.equal(lu(), adresse(garde), 'l’état de la partie passe devant');
    m.db.prepare("DELETE FROM seance_etats WHERE espace LIKE 'entite:%'").run();
    outil.descendre = descendre;
    outil.amorcer = () => amorcer(m.db, m.mj, m.u, { genre: 'jeu/heros', source: 'personne-ici' });
    assert.equal(lu(), null, 'une fiche qui ne se lit plus : pas de portrait, et la préparation se lit');
  } finally { outil.amorcer = amorcer; outil.descendre = descendre; }
});

test('le portrait de qui n’est pas encore entré arrive avec la préparation ; un fichier disparu n’y est pas', async () => {
  const { m, garde } = await prepare();
  const outil = contributionsActives(m.db, m.u)[0]!.seance;
  const { reserve } = outil;
  try {
    outil.reserve = () => [
      { genre: 'jeu/heros', source: 'noor-castellan', nom: 'Noor Castellan', amorce: { combat: { portrait: String(garde.id) } } },
      { genre: 'jeu/heros', source: 'pol-brevin', nom: 'Pol Brevin', amorce: { combat: { portrait: 'jamais-deposee' } } },
    ];
    const p = schemaPreparation.parse(lirePreparation(m.db, m.mj, m.u, 'soir'));
    assert.deepEqual(p.fichiers, [{ cle: String(garde.id), nom: garde.nom, adresse: `/api/univers/${m.u}/fichiers/${garde.id}?v=${encodeURIComponent(garde.jeton)}` }]);
  } finally { outil.reserve = reserve; }
});

test('une fiche citée par un élément donne son nom et son portrait, sous la clé citée ; une fiche inconnue est dans les manques', async () => {
  const { m, plan } = await prepare();
  const lire = () => schemaPreparation.parse(lirePreparation(m.db, m.mj, m.u, 'soir'));
  poserElements(m.db, m.mj, m.u, { seance: 'soir' }, { elements: [
    { cle: 'maitre', genre: 'hote', forme: 1, donnees: { fiche: m.lieu.cle } }, { cle: 'absent', genre: 'hote', forme: 1, donnees: { fiche: 'personne-connue' } }] });
  assert.deepEqual(lire().fiches, { [m.lieu.cle]: { nom: 'Le quai 9', portrait: null } });
  choisirIllustration(m.db, m.mj, m.u, m.lieu.id, plan.id);
  assert.deepEqual(lire().fiches, { [m.lieu.cle]: { nom: 'Le quai 9', portrait: `/api/univers/${m.u}/fichiers/${plan.id}?v=${encodeURIComponent(plan.jeton)}` } });
  assert.ok(lire().manques.some((x) => x.quoi === 'fiche' && x.cle === 'personne-connue'));
});

test('lire la préparation et la réserve n’écrit rien', async () => {
  const { m } = await prepare();
  const total = () => (m.db.prepare('SELECT total_changes() AS n').get() as { n: number }).n;
  const avant = total();
  lirePreparation(m.db, m.mj, m.u, 'soir');
  lireReserve(m.db, m.mj, m.u, 'soir');
  assert.equal(total(), avant);
});

test('la préparation et la réserve n’existent que pour un MJ hors mode joueur', async () => {
  const { m } = await prepare();
  S.poserSeance(m.db, m.mj, m.u, 'soir', { titre: 'Le soir', ouverture: 'membres', version_lue: 4 });
  for (const lire of [lirePreparation, lireReserve]) {
    for (const a of [m.joueuse, m.etranger, m.enJoueur]) assert.deepEqual(erreur(() => lire(m.db, a, m.u, 'soir')), PERDU, 'même ouverte à tous les membres');
    assert.deepEqual(erreur(() => lire(m.db, m.mj, m.u, 'inconnue')), PERDU);
  }
});

test('la réserve : un départ prêt pour chacun, sauf ceux qui sont déjà là', async () => {
  const { m } = await prepare();
  const lue = () => schemaReserveLue.parse(lireReserve(m.db, m.mj, m.u, 'soir')).reserve;
  const noor = { genre: 'jeu/heros', source: 'noor-castellan', nom: 'Noor Castellan', amorce: { source: 'noor-castellan' } };
  assert.deepEqual(lue(), [noor], 'Ilse est attendue');
  poserFil(m, 'soir', {});
  emporter(m, 'soir');
  assert.deepEqual(lue(), [noor], 'séance ouverte et emportée : elle se lit encore');
  m.db.prepare('UPDATE seance_participants SET retire = 1').run();
  assert.deepEqual(lue().map((r) => r.source), ['ilse-varn', 'noor-castellan'], 'une personne retirée peut revenir');
  poserActivation(m.db, m.mj.compteId, { niveau: 'univers', id: m.u }, 'jeu/regles', false);
  assert.deepEqual(lue(), []);
});
