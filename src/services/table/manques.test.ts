// What would keep a session from being played: one case per thing missing, and nothing told that is not missing.
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { test } from 'node:test';

process.env.NODE_ENV = 'test';
delete process.env.KANEVAS_STUB;
const { erreur, monde, poserFil } = await import('./monde-essai.js');
const { lireManques, QUOI_MANQUE } = await import('./manques.js');
const { poserElements } = await import('./elements.js');
const S = await import('./seances.js');
const { schemaManquesLus } = await import('../../outils/table/seance/portes.js');
const { deposerSon, poserSonsDeSection } = await import('../sons.js');
const { ajouterFichier } = await import('../fichiers.js');
const { supprimerFiche } = await import('../fiches.js');
const { poserActivation } = await import('../outils.js');
type Monde = ReturnType<typeof monde>;

const PERDU = { code: 'introuvable', detail: undefined, champ: undefined, index: undefined, message: 'Page introuvable.' };
const racine = mkdtempSync(join(tmpdir(), 'kanevas-manques-'));
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');

/** A session on the first scenario, with its two scenes. */
function soir(): Monde {
  const m = monde();
  S.poserSeance(m.db, m.mj, m.u, 'soir', { titre: 'Le soir' });
  S.poserScenarios(m.db, m.mj, m.u, 'soir', { version_lue: 1, scenarios: [{ fiche: m.balise.cle }] });
  S.poserScenes(m.db, m.mj, m.u, 'soir', { version_lue: 2, scenes: [
    { cle: 'quai', titre: 'Le quai 9', fiche: m.balise.cle, section: 'le-quai' }, { cle: 'relais', titre: 'Le relais', fiche: m.balise.cle, section: 'le-relais' }] });
  return m;
}
const manques = (m: Monde) => schemaManquesLus.parse(lireManques(m.db, m.mj, m.u, 'soir')).manques;
const quoi = (m: Monde) => manques(m).map((x) => [x.quoi, x.cle]);
const poser = (m: Monde, elements: { cle: string; genre: string; donnees: Record<string, unknown>; section?: string; forme?: number }[]) =>
  poserElements(m.db, m.mj, m.u, { scenario: m.balise.cle }, { elements: elements.map((e) => ({ forme: 1, ...e })) });
const action = (cle: string, effets: unknown[], section = 'le-quai') => ({ cle, genre: 'action', section, donnees: { libelle: 'Bouton', effets } });

test('un joueur, un MJ d’un autre univers, un MJ en mode joueur et une clé inconnue reçoivent le même « introuvable »', () => {
  const m = soir();
  for (const a of [m.joueuse, m.etranger, m.enJoueur]) assert.deepEqual(erreur(() => lireManques(m.db, a, m.u, 'soir')), PERDU);
  assert.deepEqual(erreur(() => lireManques(m.db, m.mj, m.u, 'inconnue')), PERDU);
});

test('une séance dont tout existe ne manque de rien', async () => {
  const m = soir();
  const son = await deposerSon(m.db, m.mj, m.u, Readable.from([Buffer.concat([Buffer.from('ID3'), Buffer.alloc(40, 1)])]), 'Sirène', { type: 'fond', visibilite: 'mj' }, racine);
  const image = await ajouterFichier(m.db, m.mj, m.u, Readable.from([PNG]), 'plan.png', { ou: 'mediatheque' }, racine);
  S.poserParticipants(m.db, m.mj, m.u, 'soir', { version_lue: 3, participants: [{ genre: 'jeu/heros', source: 'ilse-varn' }] });
  poser(m, [
    { cle: 'arrivee', genre: 'moment', donnees: { titre: 'Arrivée', presentation: 'texte', image: String(image.id), sons: [son.cle], affichages: ['plan'] } },
    { cle: 'plan', genre: 'image', donnees: { fichier: String(image.id), titre: 'Plan', surprise: false } },
    { cle: 'vigilance', genre: 'compteur', donnees: { nom: 'Vigilance', presentation: 'jauge', etendue: 'seance', pour: 'tous', aux_joueurs: true } },
    { cle: 'badge', genre: 'trouvaille', donnees: { nom: 'Badge', sert: 'Ouvre.' } },
    { cle: 'grille', genre: 'obstacle', donnees: { titre: 'Grille', moment: 'arrivee', approches: [{ cle: 'a', libelle: 'A', jet: { cle: 'adresse', seuil: 8 }, ouverte_par: ['badge'], rate: { effets: [{ sur: 'vigilance', delta: 1 }] } }] } },
    { cle: 'chef', genre: 'hote', donnees: { fiche: m.lieu.cle, mene: [{ quoi: 'Là-bas.', vers: 'relais' }, { quoi: 'Ici.', vers: 'grille' }] } },
    { cle: 'suite', genre: 'issue', donnees: { titre: 'Suite', texte: 'Partir.', vers_scene: 'relais' } },
    { cle: 'rappel', genre: 'rappel', donnees: { participant: 'heros.ilse-varn', titre: 'Elle sait', texte: 'Un nom.' } },
    { cle: 'bagarre', genre: 'jeu/duel', forme: 2, donnees: { titre: 'Bagarre', lignes: [{ cle: 'v', profil: 'vigile' }] } },
    { cle: 'rappel-v', genre: 'rappel', donnees: { participant: 'bagarre.v', titre: 'Lui', texte: 'Né de l’épisode.' } },
    action('go', [{ effet: 'montrer', vue: { genre: 'episode', episode: 'bagarre' } }, { effet: 'jeu/lumiere', force: 1 }]),
  ]);
  assert.deepEqual(manques(m), []);
});

test('chaque clé citée et inconnue est dite une fois, avec l’endroit qui la cite', () => {
  const m = soir();
  S.poserParticipants(m.db, m.mj, m.u, 'soir', { version_lue: 3, participants: [{ genre: 'jeu/heros', source: 'ilse-varn' }] });
  poser(m, [
    { cle: 'arrivee', genre: 'moment', section: 'le-relais', donnees: { titre: 'Arrivée', presentation: 'texte', image: 'i1', sons: ['s1', 's1'], affichages: ['x1'] } },
    { cle: 'grille', genre: 'obstacle', donnees: { titre: 'Grille', moment: 'm1', approches: [{ cle: 'a', libelle: 'A', jet: { cle: 'magie', seuil: 8 }, ouverte_par: ['t1'], a_jalon: ['j1'], rate: { effets: [{ sur: 'c1', delta: 1 }] } }] } },
    { cle: 'chef', genre: 'hote', donnees: { fiche: 'f1', mene: [{ quoi: 'Là-bas.', vers: 'l1' }] } },
    { cle: 'suite', genre: 'issue', donnees: { titre: 'Suite', texte: 'Partir.', vers_scene: 'sc1' } },
    { cle: 'rappel', genre: 'rappel', donnees: { participant: 'heros.inconnu', titre: 'Elle sait', texte: 'Un nom.' } },
    { cle: 'autre', genre: 'rappel', donnees: { participant: 'pnj.plus-tard', titre: 'Lui', texte: 'Il entre pendant la partie.' } },
    { cle: 'bagarre', genre: 'jeu/duel', forme: 2, donnees: { titre: 'Bagarre', lignes: [] } },
    action('go', [
      { effet: 'montrer', vue: { genre: 'carte', carte: '77' } }, { effet: 'jalon', suivi: 'su1', jalon: 'j2' },
      { effet: 'artefact', artefact: 'a1', branches: { a: { episode: 'e1', donnee: 'classement' }, b: { episode: 'bagarre', donnee: 'classement' }, c: { episode: 'bagarre', donnee: 'secret' } } },
    ]),
  ]);
  assert.deepEqual(quoi(m), [
    ['image', 'i1'], ['son', 's1'], ['affichage', 'x1'], ['moment', 'm1'], ['jet', 'magie'], ['trouvaille', 't1'], ['jalon', 'j1'], ['compteur', 'c1'], ['fiche', 'f1'],
    ['lieu', 'l1'], ['scene', 'sc1'], ['participant', 'heros.inconnu'], ['carte', '77'], ['suivi', 'su1'], ['jalon', 'j2'], ['artefact', 'a1'], ['episode', 'e1'], ['donnee', 'secret'],
  ]);
  assert.equal(manques(m)[0]!.ou, 'scène « Le relais », élément « arrivee »');
  assert.equal(manques(m)[3]!.ou, 'élément « grille »');
  for (const [q] of quoi(m)) assert.ok((QUOI_MANQUE as readonly string[]).includes(q!), q);
});

test('un élément du mauvais genre ne remplace pas celui qu’on cite', () => {
  const m = soir();
  poser(m, [{ cle: 'badge', genre: 'trouvaille', donnees: { nom: 'Badge', sert: 'Ouvre.' } }, action('go', [{ effet: 'compteur', sur: 'badge', delta: 1 }])]);
  assert.deepEqual(quoi(m), [['compteur', 'badge']]);
});

test('le son manquant d’une section, la section supprimée et la fiche du scénario supprimée', () => {
  const m = soir();
  const [quai, relais] = m.balise.sections;
  poserSonsDeSection(m.db, m.mj, m.u, m.balise.id, relais!.id, [{ manquant: { nom: 'Sirène du relais' } }]);
  assert.deepEqual(manques(m), [{ quoi: 'son', cle: 'Sirène du relais', ou: 'scène « Le relais »' }]);
  m.db.prepare('DELETE FROM sections WHERE id = ?').run(quai!.id);
  assert.deepEqual(manques(m)[0], { quoi: 'section', cle: 'le-quai', ou: 'scène « Le quai 9 »' });
  supprimerFiche(m.db, m.mj, m.u, m.balise.id);
  assert.deepEqual(manques(m), [
    { quoi: 'scenario', cle: m.balise.cle, ou: 'scénarios de la séance' },
    { quoi: 'section', cle: 'le-quai', ou: 'scène « Le quai 9 »' }, { quoi: 'section', cle: 'le-relais', ou: 'scène « Le relais »' },
  ]);
});

test('les liens « jet: » et « action: » du texte d’une scène : une clé inconnue et une adresse illisible sont dites, une bonne ne l’est pas', () => {
  const m = soir();
  const [quai] = m.balise.sections;
  const ecrire = (texte: string) => m.db.prepare('UPDATE sections SET contenu = ? WHERE id = ?').run(texte, quai!.id);
  poser(m, [action('alarme', [{ effet: 'jeu/lumiere', force: 1 }])]);
  ecrire('Tenter [Adresse 8](jet:adresse:8) ou [L’alarme](action:alarme). Un exemple en code : `[x](action:absente)`.');
  assert.deepEqual(manques(m), []);
  ecrire('[Magie 9](jet:magie:9), [Fuir](action:fuite), [Fuir](action:fuite), [Mal écrit](jet:adresse) et [Mal écrite](action:Alarme).');
  assert.deepEqual(manques(m), [
    { quoi: 'jet', cle: 'magie', ou: 'scène « Le quai 9 »' },
    { quoi: 'action', cle: 'fuite', ou: 'scène « Le quai 9 »' },
    { quoi: 'lien', cle: 'jet:adresse', ou: 'scène « Le quai 9 » : « jet:adresse » ne se lit pas : un jet s’écrit jet:clé:nombre, par exemple jet:reparation:8.' },
    { quoi: 'lien', cle: 'action:Alarme', ou: 'scène « Le quai 9 » : « action:Alarme » ne se lit pas : une action s’écrit action:clé, par exemple action:alarme.' },
  ]);
  // An element of another genre is not an action.
  poser(m, [{ cle: 'fuite', genre: 'trouvaille', donnees: { nom: 'Fuite', sert: 'Rien.' } }]);
  assert.deepEqual(quoi(m).slice(0, 2), [['jet', 'magie'], ['action', 'fuite']]);
  for (const [q] of quoi(m)) assert.ok((QUOI_MANQUE as readonly string[]).includes(q!), q);
});

test('un participant dont la fiche ne se lit pas, avant l’ouverture seulement', () => {
  const m = soir();
  S.poserParticipants(m.db, m.mj, m.u, 'soir', { version_lue: 3, participants: [{ genre: 'jeu/heros', source: 'personne-ici' }, { genre: 'jeu/heros', source: 'ilse-varn' }] });
  assert.deepEqual(quoi(m), [['participant', 'heros.personne-ici']]);
  poserFil(m, 'soir', {});
  assert.deepEqual(quoi(m), [], 'ouverte, son départ est figé dans l’état');
});

test('ce que l’outil refuse de son élément, un outil coupé, des données illisibles', () => {
  const m = soir();
  poser(m, [{ cle: 'bagarre', genre: 'jeu/duel', forme: 2, donnees: { titre: 'Bagarre', lignes: [{ cle: 'v', profil: 'ogre' }] } }]);
  assert.deepEqual(manques(m), [{ quoi: 'element', cle: 'bagarre', ou: 'élément « bagarre » : profil « ogre » absent' }]);
  m.db.prepare(`UPDATE seance_elements SET donnees = '{"titre":3}'`).run();
  assert.deepEqual(manques(m), [{ quoi: 'element', cle: 'bagarre', ou: 'élément « bagarre » : données illisibles' }]);
  poserActivation(m.db, m.mj.compteId, { niveau: 'univers', id: m.u }, 'jeu/regles', false);
  assert.deepEqual(manques(m), [{ quoi: 'genre', cle: 'jeu/duel', ou: 'élément « bagarre »' }]);
});

test('sans outil qui juge les jets, aucun jet n’est dit manquant', () => {
  const m = soir();
  poser(m, [{ cle: 'grille', genre: 'obstacle', donnees: { titre: 'Grille', approches: [{ cle: 'a', libelle: 'A', jet: { cle: 'magie', seuil: 8 } }] } }]);
  assert.deepEqual(quoi(m), [['jet', 'magie']]);
  poserActivation(m.db, m.mj.compteId, { niveau: 'univers', id: m.u }, 'jeu/regles', false);
  assert.deepEqual(quoi(m), []);
});

test('deux mises en place pour la même scène : la séance avait la sienne avant celle du scénario', () => {
  const m = soir();
  const depart = (cle: string) => ({ cle, genre: 'action', section: 'le-quai', forme: 1, donnees: { libelle: 'D', effets: [{ effet: 'sons_couper' }], mise_en_place: true } });
  poserElements(m.db, m.mj, m.u, { seance: 'soir' }, { elements: [depart('la-sienne')] });
  poser(m, [depart('du-scenario')]);
  assert.deepEqual(manques(m), [{ quoi: 'mise_en_place', cle: 'la-sienne', ou: 'scène « Le quai 9 », élément « la-sienne »' }]);
});
