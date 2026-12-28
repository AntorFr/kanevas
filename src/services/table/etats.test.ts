import assert from 'node:assert/strict';
import { test } from 'node:test';

process.env.NODE_ENV = 'test';
const { reglesEssai } = await import('../../outils/table/seance/monde-noyau.js');
const { schemaEtatsLus } = await import('../../outils/table/seance/portes.js');
const { lecteurDe, lireDocuments, lireEtats, rangerDocuments, statutDuJournal, suivreParticipants, tenusDe } = await import('./etats.js');
const { MondeJournal, refusDe } = await import('./monde-journal.js');
type Monde = InstanceType<typeof MondeJournal>;

const cles = (m: Monde, compteId: number): string[] => tenusDe(m.db, m.moteur, { compteId }, m.seance).map((t) => t.cle);
const confier = (m: Monde, cle: string, compteId: number | null) => m.db.prepare('UPDATE seance_participants SET compte_id = ? WHERE cle = ?').run(compteId, cle);

test('un document rangé se relit tel quel, le document absent compris', () => {
  const m = new MondeJournal();
  const doc = { module: 'essai/heros', forme: 2, version: 3, etat: { vie: 4, titres: ['guide'] }, pli: null, pli_rang: 6, depart: { vie: 9, titres: [] }, alerte: 'vie: trop grande' };
  const absent = { ...doc, etat: null, alerte: null };
  rangerDocuments(m.db, m.seance.id, { 'entite:j.a': doc, 'entite:j.b': absent, fil: doc }, ['entite:j.a', 'entite:j.b', 'entite:j.a'], '2030-01-09T20:00:00.000Z');
  assert.deepEqual(lireDocuments(m.db, m.seance.id), { 'entite:j.a': doc, 'entite:j.b': absent }, 'ce qui n’a pas bougé n’est pas écrit');
  assert.throws(() => rangerDocuments(m.db, m.seance.id, {}, ['fil'], 'x'), /no document for fil/);
});

test('le MJ lit les états, tous ou ceux qu’il demande ; un espace absent n’est pas une erreur', () => {
  const m = new MondeJournal().enDuel();
  const tous = lireEtats(m.db, m.moteur, { compteId: m.antor }, m.u, m.cle);
  assert.deepEqual(Object.keys(tous).sort(), ['entite:j.antor', 'entite:j.lise', 'entite:quai.vigiles', 'episode:quai', 'fil']);
  assert.deepEqual(Object.keys(tous.fil!).sort(), ['alerte', 'etat', 'forme', 'module', 'version'], 'ni base du pli, ni départ');
  assert.ok(schemaEtatsLus.safeParse({ etats: tous }).success, 'la forme déclarée aux portes');
  assert.deepEqual(Object.keys(lireEtats(m.db, m.moteur, { compteId: m.antor }, m.u, m.cle, ['fil', 'episode:absent'])), ['fil']);
});

test('les états n’existent pour personne d’autre', () => {
  const m = new MondeJournal().ouvrir();
  m.ouvrirAux('membres');
  for (const acteur of [{ compteId: m.lea }, { compteId: m.tom }, { compteId: m.zoe }, { compteId: m.antor, modeJoueur: true }]) {
    assert.equal(refusDe(() => lireEtats(m.db, m.moteur, acteur, m.u, m.cle)).code, 'introuvable');
  }
});

test('un état d’une forme plus ancienne se lit migré, sans que la lecture écrive', () => {
  const m = new MondeJournal().ouvrir();
  const neuf = reglesEssai({ heros: { forme: 2, migrer: (e, de) => ({ ...(e as object), titres: [`venu de ${de}`] }) } });
  const avant = m.photo();
  const lu = lireEtats(m.db, { ...m.moteur, regles: () => neuf }, { compteId: m.antor }, m.u, m.cle, ['entite:j.antor'])['entite:j.antor']!;
  assert.deepEqual([lu.forme, lu.version, (lu.etat as any).titres], [2, 1, ['venu de 1']]);
  assert.deepEqual(m.photo(), avant);
});

test('ce qu’un joueur tient : le lien de sa fiche, ce qu’on lui confie, l’équipage de ce qu’il tient', () => {
  const m = new MondeJournal().enDuel();
  assert.deepEqual(cles(m, m.lea), ['j.lise']);
  assert.deepEqual(cles(m, m.tom), []);
  confier(m, 'quai.vigiles', m.tom);
  assert.deepEqual(cles(m, m.tom), ['quai.vigiles']);
  confier(m, 'quai.vigiles', null);
  // An entity whose module names its own participants is held by whoever holds one of them.
  const equipage = reglesEssai({ figurant: { participants: () => ['j.lise'] } as any });
  const avecEquipage = { ...m.moteur, regles: () => equipage };
  assert.deepEqual(tenusDe(m.db, avecEquipage, { compteId: m.lea }, m.seance).map((t) => t.cle), ['j.lise', 'quai.vigiles']);
  assert.deepEqual(tenusDe(m.db, avecEquipage, { compteId: m.tom }, m.seance), []);
  m.db.prepare("UPDATE seance_participants SET retire = 1 WHERE cle = 'j.lise'").run();
  assert.deepEqual(cles(m, m.lea), [], 'un participant retiré n’est tenu par personne');
});

test('plier le fil ne touche jamais à une délégation', () => {
  const m = new MondeJournal().ouvrir();
  confier(m, 'j.antor', m.tom);
  m.jouer({ sorte: 'table/socle:participant_sortir', donnees: { cle: 'j.antor', motif: 'parti' } });
  assert.deepEqual(m.lignes("SELECT compte_id, sorti FROM seance_participants WHERE cle = 'j.antor'"), [{ compte_id: m.tom, sorti: 'parti' }]);
  assert.deepEqual(cles(m, m.tom), ['j.antor'], 'sorti du jeu, il reste lisible par qui le tient');
});

test('avant l’ouverture, les participants attendus restent ; à l’ouverture, le fil fait foi', () => {
  const m = new MondeJournal();
  const poser = m.db.prepare("INSERT INTO seance_participants (seance_id, cle, pid, genre, nom, source_outil, source_cle, compte_id, ajoute_le) VALUES (?, ?, ?, 'essai/heros', ?, 'essai/heros', ?, ?, 'x')");
  poser.run(m.seance.id, 'j.lise', 'attendue1', 'Lise', 'lise', m.tom);
  poser.run(m.seance.id, 'j.absent', 'attendue2', 'Absent', 'absent', null);
  suivreParticipants(m.db, m.seance.id, {}, 'x');
  assert.equal(m.lignes('SELECT * FROM seance_participants').length, 2);
  m.ouvrirAux('participants');
  assert.deepEqual(lecteurDe(m.db, m.moteur, { compteId: m.lea }, m.u, m.cle).tenus, [{ cle: 'j.lise', pid: 'attendue1' }]);
  m.ouvrir();
  const lignes = m.lignes<{ cle: string; pid: string; compte_id: number | null }>('SELECT cle, pid, compte_id FROM seance_participants ORDER BY cle');
  assert.deepEqual(lignes.map((l) => [l.cle, l.compte_id]), [['j.antor', null], ['j.lise', m.tom]]);
  assert.deepEqual(lignes[1]!.pid, (lireDocuments(m.db, m.seance.id).fil!.etat as any).participants['j.lise'].pid);
});

test('le lecteur : MJ, joueur, et le même refus pour tous les autres', () => {
  const m = new MondeJournal().ouvrir();
  const lire = (compteId: number, modeJoueur = false, cle = m.cle) => () => lecteurDe(m.db, m.moteur, { compteId, modeJoueur }, m.u, cle);
  assert.equal(lire(m.antor)().mj, true);
  const rien = refusDe(lire(m.antor, false, 'inconnue'));
  for (const f of [lire(m.lea), lire(m.tom), lire(m.zoe), lire(m.antor, true)]) assert.deepEqual(refusDe(f), rien);
  m.ouvrirAux('participants');
  assert.deepEqual([lire(m.lea)().mj, lire(m.lea)().tenus.length], [false, 1]);
  for (const f of [lire(m.tom), lire(m.zoe), lire(m.antor, true)]) assert.deepEqual(refusDe(f), rien);
  m.ouvrirAux('membres');
  assert.deepEqual(lire(m.tom)(), { seance: m.seance, mj: false, tenus: [] });
  assert.deepEqual(refusDe(lire(m.zoe)), rien);
  m.db.prepare("UPDATE seance_seances SET ouverture = 'plus-tard'").run();
  assert.deepEqual(refusDe(lire(m.lea)), rien, 'une ouverture que ce code ne connaît pas ferme');
});

test('un journal vide est celui d’une séance en préparation', () => {
  assert.equal(statutDuJournal([]), 'preparee');
  assert.equal(statutDuJournal([{ rang: 1, illisible: true }]), 'preparee');
});
