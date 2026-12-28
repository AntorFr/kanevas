import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { test } from 'node:test';

process.env.NODE_ENV = 'test';
const { recevoir } = await import('../../outils/table/seance/appliquer.js');
const { compter } = await import('../../outils/table/seance/compter.js');
const { repliEntreeIllisible, origineJournal } = await import('../../outils/table/seance/paquet.js');
const { schemaJournalAnnexeLu, schemaJournalJoueur, schemaJournalLu, schemaJournauxAnnexesLus, schemaOrphelinsLus } = await import('../../outils/table/seance/portes.js');
const { SEANCE_EXEMPLE } = await import('../../outils/swn/seance/exemples/seance-exemple.js');
const { lireDocuments } = await import('./etats.js');
const J = await import('./journal.js');
const { lireSeance, rangerJeu } = await import('./jouer.js');
const { MondeJournal, refusDe } = await import('./monde-journal.js');
type Monde = InstanceType<typeof MondeJournal>;

const LE = '2030-01-10T09:00:00.000Z';
const id = (m: Monde): number => J.journalDeSeance(m.db, m.seance.id)!.id;
const lireMj = (m: Monde, demande: object = {}) => J.lireJournalMj(m.db, m.moteur, { compteId: m.antor }, m.u, m.cle, demande);
const lireJoueur = (m: Monde, compteId: number, demande: object = {}) => J.lireJournalJoueur(m.db, m.moteur, { compteId }, m.u, m.cle, demande);
const annexe = (m: Monde, genre: 'branche' | 'orphelin' = 'branche', seanceId: number | null = m.seance.id, cle = m.cle, bail = 'b1') =>
  J.ouvrirAnnexe(m.db, { universId: m.u, genre, seanceId, compteId: m.antor, origine: origineJournal(cle, bail, 'a'.repeat(32)), le: LE });
/** An entry as a device sends it back. */
const texte = (n: number, plus: object = {}, bail = 'b1') => JSON.stringify({
  v: 1, id: `${bail}.${n}`, le: LE, sorte: 'essai/heros:vie', forme: 1, regles: 1, acteur: { compte: 1, role: 'mj', porte: 'app' }, donnees: { delta: -1 },
  ecarts: [{ espace: 'entite:j.antor', chemin: '/vie', g: 'nombre', delta: -1 }], annulable: 'toujours', ...plus,
});
const recue = (n: number, t = texte(n), bail = 'b1') => ({ bail, n, texte: t, public: null, recuLe: LE });

test('une entrée rangée ne se modifie pas, ne se supprime pas seule, et part avec son journal', () => {
  const m = new MondeJournal().enDuel();
  const avant = m.photo();
  for (const colonne of ['entree', 'public', 'sorte', 'geste', 'le']) {
    assert.throws(() => m.db.prepare(`UPDATE seance_entrees SET ${colonne} = '"autre"' WHERE rang = 1`).run(), /never rewritten/, colonne);
  }
  assert.throws(() => m.db.prepare('DELETE FROM seance_entrees WHERE rang = 1').run(), /never deleted alone/);
  assert.deepEqual(m.photo(), avant);
  m.db.prepare('DELETE FROM seance_journaux WHERE id = ?').run(id(m));
  assert.deepEqual(m.lignes('SELECT * FROM seance_entrees'), []);
});

test('une séance a un seul journal, et ses rangs se suivent', () => {
  const m = new MondeJournal().enDuel();
  assert.equal(J.ouvrirJournal(m.db, m.seance, LE).id, id(m));
  const rangs = J.lireRangees(m.db, id(m)).map((r) => r.rang);
  assert.deepEqual(rangs, rangs.map((_, i) => i + 1));
  assert.equal(J.journalDeSeance(m.db, m.seance.id)!.dernier_rang, rangs.length);
  assert.throws(() => J.rangerLignes(m.db, id(m), [{ ligne: { rang: 99, illisible: true } }], { compteId: null, recuLe: LE }), /rank 99 after/);
  assert.equal(J.dernierN(m.db, id(m), 'srv'), rangs.length);
  assert.equal(J.dernierN(m.db, id(m), 'b1'), 0);
});

test('le n suivant se compte en nombre, pas en texte', () => {
  const m = new MondeJournal().ouvrir();
  for (let i = 0; i < 11; i++) m.jouer({ sorte: 'essai/heros:vie', pour: 'j.antor', donnees: { delta: 0 } });
  assert.equal(J.lireRangees(m.db, id(m)).at(-1)!.id, 'srv.12');
});

test('le MJ lit chaque entrée, si elle compte, qui elle cite et sa phrase', () => {
  const m = new MondeJournal({ moteur: { phrase: (e, noms, regles) => e.sorte.startsWith('table/socle:') ? e.dit ? `Socle : ${e.dit.modele}` : null : regles.modules.get(e.sorte.split(':')[0]!)!.dire(e.dit!, noms) } }).enDuel();
  const { frappe, reglement } = m.coup('j.lise');
  m.socle('annuler', { cible: reglement });
  const lu = lireMj(m);
  assert.ok(schemaJournalLu.safeParse(lu).success);
  const par = new Map(lu.lignes.map((l: any) => [l.entree.id, l]));
  assert.deepEqual([par.get(frappe).compte, par.get(frappe).pourquoi], [true, null]);
  assert.deepEqual([par.get(reglement).compte, par.get(reglement).pourquoi, par.get(reglement).noms], [false, 'annulee', { 'j.lise': 'Lise' }]);
  assert.equal(par.get(reglement).phrase, 'essai.duel.touche', 'la phrase du module');
  assert.equal(par.get('srv.1').phrase, 'table/socle:ouvrir', 'sans rien à dire, la sorte');
  assert.deepEqual(par.get('srv.1').noms, { 'j.antor': 'Antor', 'j.lise': 'Lise' });
  const annulation: any = lu.lignes.at(-1);
  assert.equal(annulation.phrase, 'Socle : socle.annuler');
  assert.equal(lu.curseur, null);
});

test('un participant dont l’arrivée est annulée garde son nom dans le journal', () => {
  const m = new MondeJournal().ouvrir();
  const { entrees } = m.socle('participant_ajouter', { cle: 'j.noe', genre: 'essai/heros', nom: 'Noé', portee: 'seance', source: null, amorce: null });
  m.socle('annuler', { cible: entrees[0]!.entree.id });
  assert.deepEqual((lireMj(m).lignes[1] as any).noms, { 'j.noe': 'Noé' });
});

test('un module disparu ou qui échoue n’efface aucune ligne', () => {
  const m = new MondeJournal({ regles: { duel: { dire: () => { throw new Error('boum'); } } } }).enDuel();
  m.coup('j.lise');
  assert.equal((lireMj(m).lignes.at(-1) as any).phrase, 'essai/duel:regler');
  const sans = { ...m.moteur, regles: () => ({ ...m.moteur.regles(m.db, { compteId: m.antor }, m.seance), modules: new Map() }) };
  assert.equal(J.lireJournalMj(m.db, sans, { compteId: m.antor }, m.u, m.cle).lignes.length, lireMj(m).lignes.length);
});

test('les filtres du journal : soirée, scène, épisode, sorte ; une demande mal faite est refusée', () => {
  const m = new MondeJournal().ouvrir();
  m.socle('soiree_ouvrir');
  m.socle('episode_creer', { cle: 'quai', module: 'essai/duel', element: 'quai' });
  m.jouer({ sorte: 'table/fil:noter', donnees: { texte: 'La lampe clignote.' } });
  m.jouer({ sorte: 'essai/duel:debuter', espace: 'episode:quai' });
  const ids = (d: object) => lireMj(m, d).lignes.map((l: any) => l.entree.sorte.split(':')[1]);
  assert.deepEqual(ids({ soiree: '1' }), ['soiree_ouvrir', 'episode_creer', 'participant_ajouter', 'noter', 'debuter']);
  assert.deepEqual(ids({ soiree: '2' }), []);
  assert.deepEqual(ids({ episode: 'quai' }), ['episode_creer', 'participant_ajouter', 'debuter']);
  assert.deepEqual(ids({ sorte: 'table/fil:noter' }), ['noter']);
  assert.deepEqual(ids({ scene: 'nulle-part' }), []);
  assert.deepEqual(ids({ apres: '5' }), ['debuter']);
  for (const d of [{ apres: 'x' }, { inconnu: '1' }, { sorte: 'n’importe' }]) assert.equal(refusDe(() => lireMj(m, d)).detail, 'demande_invalide');
});

test('le journal se lit page après page, sans trou ni doublon', () => {
  const m = new MondeJournal().ouvrir();
  const vie = { sorte: 'essai/heros:vie', pour: 'j.antor', donnees: { delta: 0 } };
  for (let i = 0; i < 3; i++) m.jouer(Array.from({ length: 100 }, () => vie));
  const rangs: number[] = [];
  let demande: object = {};
  for (let tours = 0; tours < 5; tours++) {
    const { lignes, curseur } = lireMj(m, demande);
    assert.ok(lignes.length <= J.PAGE_JOURNAL);
    rangs.push(...lignes.map((l) => l.rang));
    if (curseur === null) break;
    demande = { apres: curseur };
  }
  assert.deepEqual(rangs, Array.from({ length: 301 }, (_, i) => i + 1));
  // Exactly one page: the end is said at once, not on an empty page.
  assert.equal(lireMj(m, { apres: '101' }).curseur, null);
});

test('le journal du MJ n’existe pour personne d’autre', () => {
  const m = new MondeJournal().ouvrir();
  m.ouvrirAux('membres');
  for (const acteur of [{ compteId: m.lea }, { compteId: m.zoe }, { compteId: m.antor, modeJoueur: true }]) {
    assert.equal(refusDe(() => J.lireJournalMj(m.db, m.moteur, acteur, m.u, m.cle)).code, 'introuvable');
  }
});

test('un joueur lit sa part, les autres celle de la table, et rien ne dit qu’il manque une entrée', () => {
  const m = new MondeJournal().enDuel();
  m.ouvrirAux('membres');
  m.coup('j.lise');
  m.jouer({ sorte: 'table/fil:noter', donnees: { texte: 'Secret du MJ' } });
  const second = m.coup('j.lise').reglement;
  const lea = lireJoueur(m, m.lea);
  const tom = lireJoueur(m, m.tom);
  assert.ok(schemaJournalJoueur.safeParse(lea).success);
  assert.equal(lea.parts.length, 2);
  assert.ok('perdu' in (lea.parts[0] as any).part.donnees && !('perdu' in (tom.parts[0] as any).part.donnees));
  const octets = JSON.stringify([lea, tom]);
  for (const mot of ['srv.', 'rang', 'Secret', 'j.lise', 'entite:', 'episode:', '2030-']) assert.ok(!octets.includes(mot), mot);
  // The cursor is the name of the last part: what was hidden in between cannot be counted.
  const ref = lea.parts[0]!.ref;
  assert.deepEqual(lireJoueur(m, m.lea, { apres: ref }).parts, lea.parts.slice(1));
  m.socle('annuler', { cible: second });
  const suite = lireJoueur(m, m.lea, { apres: lea.parts[1]!.ref }).parts;
  assert.equal(suite.length, 1);
  assert.ok('annule' in suite[0]!);
});

test('un curseur que ce lecteur n’a jamais reçu est refusé pareil, qu’il existe ou non', () => {
  const m = new MondeJournal().enDuel();
  m.ouvrirAux('membres');
  // Hidden from the table: a part for Lise alone.
  m.jouer({ sorte: 'essai/duel:entrer', donnees: { qui: 'j.lise', vue: 'portrait' } });
  m.coup('j.lise');
  const entree = J.lireRangees(m.db, id(m)).at(-1)!;
  const part = { ...(entree.public as any), ref: 'pourlise01', table: null };
  const rang = entree.rang + 1;
  const copie = { ...(entree.entree as any), id: 'srv.99' };
  J.rangerLignes(m.db, id(m), [{ ligne: { rang, entree: copie, public: part, pliee: true } }], { compteId: null, recuLe: LE });
  assert.equal(lireJoueur(m, m.lea).parts.at(-1)!.ref, 'pourlise01');
  assert.equal(lireJoueur(m, m.tom).parts.length, 1);
  assert.deepEqual(refusDe(() => lireJoueur(m, m.tom, { apres: 'pourlise01' })), refusDe(() => lireJoueur(m, m.tom, { apres: 'nexistepas1' })));
  assert.equal(refusDe(() => lireJoueur(m, m.tom, { apres: '3' })).detail, 'demande_invalide', 'un rang n’est pas un curseur');
});

test('le journal du joueur suit l’ouverture de la séance', () => {
  const m = new MondeJournal().enDuel();
  assert.equal(refusDe(() => lireJoueur(m, m.lea)).code, 'introuvable');
  m.ouvrirAux('participants');
  assert.deepEqual(lireJoueur(m, m.lea), { parts: [], curseur: null });
  assert.equal(refusDe(() => lireJoueur(m, m.tom)).code, 'introuvable');
});

test('une entrée illisible garde sa ligne, son texte et son refus, et n’arrête pas la suite', () => {
  const m = new MondeJournal().ouvrir();
  let s = lireSeance(m.db, m.seance);
  const regles = m.moteur.regles(m.db, { compteId: m.antor }, m.seance);
  for (const r of [recue(1), recue(2, '{ pas du JSON'), recue(3, '{"v":9}'), recue(4)]) {
    const re = recevoir(s, regles, r);
    m.db.transaction(() => rangerJeu(m.db, m.seance, { avant: s, apres: re.seance, lignes: [re], touches: re.touches, compteChange: re.compteChange }, { compteId: m.antor, recuLe: LE }))();
    s = re.seance;
  }
  const lu = lireMj(m);
  assert.ok(schemaJournalLu.safeParse(lu).success);
  assert.deepEqual(lu.lignes.map((l) => 'illisible' in l), [false, false, true, true, false]);
  assert.deepEqual(lu.lignes[2], { rang: 3, illisible: true, entree: '{ pas du JSON', refus: 'The envelope of the entry does not read.', recu_le: LE });
  assert.deepEqual((lu.lignes[3] as any).entree, { v: 9 });
  assert.equal((lireDocuments(m.db, m.seance.id)['entite:j.antor']!.etat as any).vie, 8, 'les deux lisibles comptent');
  assert.deepEqual(lireMj(m, { sorte: 'table/socle:illisible' }).lignes.map((l) => l.rang), [3, 4]);
  assert.deepEqual(lireMj(m, { episode: 'quai' }).lignes, []);
  assert.throws(() => J.rangerLignes(m.db, id(m), [{ ligne: { rang: 6, illisible: true } }], { compteId: null, recuLe: LE }), /needs its fallback/);
});

test('une entrée lisible mise de côté sans être pliée dit pourquoi ; une entrée pliée ne dit rien', () => {
  const m = new MondeJournal().ouvrir();
  let s = lireSeance(m.db, m.seance);
  const regles = m.moteur.regles(m.db, { compteId: m.antor }, m.seance);
  const ailleurs = texte(2, { ecarts: [{ espace: 'entite:j.personne', chemin: '/vie', g: 'nombre', delta: -1 }] });
  for (const r of [recue(1), recue(2, ailleurs)]) {
    const re = recevoir(s, regles, r);
    m.db.transaction(() => rangerJeu(m.db, m.seance, { avant: s, apres: re.seance, lignes: [re], touches: re.touches, compteChange: re.compteChange }, { compteId: m.antor, recuLe: LE }))();
    s = re.seance;
  }
  const lu = lireMj(m);
  assert.ok(schemaJournalLu.safeParse(lu).success);
  const [ouverture, pliee, ecartee] = lu.lignes as any[];
  assert.deepEqual([ouverture.refus, pliee.refus, pliee.compte], [null, null, true]);
  assert.deepEqual([ecartee.entree.id, ecartee.compte, ecartee.pourquoi], ['b1.2', false, null]);
  assert.equal(typeof ecartee.refus, 'string');
  assert.ok(ecartee.refus.length > 0, 'la raison gardée avec la ligne');
  assert.equal(ecartee.refus, J.lireRangees(m.db, id(m))[2]!.refus);
});

test('les orphelins qu’aucune séance ne liste se lisent au niveau de l’univers, pour un MJ hors mode joueur', () => {
  const m = new MondeJournal().ouvrir();
  const mj = { compteId: m.antor };
  assert.deepEqual(J.listerOrphelins(m.db, mj, m.u), { journaux: [] });
  annexe(m);
  const connu = annexe(m, 'orphelin', null);
  const perdu = annexe(m, 'orphelin', null, 'seance-inconnue', 'c4');
  const voisin = annexe(m, 'orphelin', null, 'la-balise-bis');
  const liste = J.listerOrphelins(m.db, mj, m.u);
  assert.ok(schemaOrphelinsLus.safeParse(liste).success);
  assert.deepEqual(liste.journaux.map((j) => [j.id, j.genre, j.origine.split(':')[0]]), [[perdu.id, 'orphelin', 'seance-inconnue'], [voisin.id, 'orphelin', 'la-balise-bis']],
    'ni la branche, ni l’orphelin que sa séance liste déjà');
  assert.ok(J.listerAnnexes(m.db, m.moteur, mj, m.u, m.cle).journaux.some((j) => j.id === connu.id));
  // The session created afterwards takes its orphan back: it leaves the list of the universe.
  m.creerSeance('la-balise-bis');
  assert.deepEqual(J.listerOrphelins(m.db, mj, m.u).journaux.map((j) => j.id), [perdu.id]);
  for (const acteur of [{ compteId: m.lea }, { compteId: m.zoe }, { compteId: m.antor, modeJoueur: true }]) {
    assert.equal(refusDe(() => J.listerOrphelins(m.db, acteur, m.u)).code, 'introuvable');
  }
});

test('une entrée illisible au nom déjà pris est gardée sous un nom libre', () => {
  const m = new MondeJournal().ouvrir();
  const repli = (n: number, t: string) => ({ ligne: { rang: 1 + n, illisible: true as const }, repli: repliEntreeIllisible({ bail: 'b1', n: 7, texte: t, recuLe: LE, refus: 'r' }) });
  J.rangerLignes(m.db, id(m), [repli(1, '1'), repli(2, '2'), repli(3, '3')], { compteId: null, recuLe: LE });
  assert.deepEqual(J.lireRangees(m.db, id(m)).slice(1).map((r) => [r.id, r.entree]), [['b1.7', 1], ['b1.7~2', 2], ['b1.7~3', 3]]);
});

test('une branche se range sans rien plier, se rejoue sans doublon, et garde deux versions d’une même entrée', () => {
  const m = new MondeJournal().ouvrir();
  const etats = m.lignes('SELECT * FROM seance_etats');
  const b = annexe(m);
  assert.equal(annexe(m).id, b.id, 'une origine, un journal');
  assert.notEqual(annexe(m, 'orphelin').id, b.id, 'une branche et un orphelin peuvent partager une origine');
  const lot = [recue(1), recue(2, 'illisible'), recue(3)];
  assert.deepEqual(J.rangerAnnexe(m.db, b.id, lot, { compteId: m.antor }), { rangees: 3, inchangees: 0 });
  const memeAutrementEcrit = JSON.stringify(Object.fromEntries(Object.entries(JSON.parse(texte(1))).reverse()));
  assert.deepEqual(J.rangerAnnexe(m.db, b.id, [recue(1, memeAutrementEcrit), ...lot.slice(1)], { compteId: m.antor }), { rangees: 0, inchangees: 3 });
  const autre = recue(1, texte(1, { donnees: { delta: -9 } }));
  assert.deepEqual(J.rangerAnnexe(m.db, b.id, [autre], { compteId: m.antor }), { rangees: 1, inchangees: 0 });
  assert.deepEqual(J.rangerAnnexe(m.db, b.id, [autre], { compteId: m.antor }), { rangees: 0, inchangees: 1 });
  assert.deepEqual(J.rangerAnnexe(m.db, b.id, [recue(8, texte(9))], { compteId: m.antor }), { rangees: 1, inchangees: 0 });
  assert.deepEqual(m.lignes('SELECT * FROM seance_etats'), etats);
  const lu = lireMj(m, { journal: String(b.id) });
  assert.ok(schemaJournalLu.safeParse(lu).success);
  assert.deepEqual(lu.lignes.map((l) => ('illisible' in l ? 'illisible' : [l.entree.id, l.compte, l.noms])),
    [['b1.1', true, { 'j.antor': 'Antor' }], 'illisible', ['b1.3', true, { 'j.antor': 'Antor' }], 'illisible', 'illisible']);
  assert.equal(lireMj(m).lignes.length, 1, 'le journal de la séance n’a pas bougé');
});

test('le MJ liste les journaux annexes, lit leurs états et les règle ; les autres identifiants n’existent pas', () => {
  const m = new MondeJournal().ouvrir();
  const b = annexe(m);
  const o = annexe(m, 'orphelin', null);
  J.rangerEtatsAnnexe(m.db, b.id, { fil: '{"scene":null}', 'entite:j.antor': 'pas du JSON', 'episode:quai': 'null' });
  const mj = { compteId: m.antor };
  const liste = J.listerAnnexes(m.db, m.moteur, mj, m.u, m.cle);
  assert.ok(schemaJournauxAnnexesLus.safeParse(liste).success);
  assert.deepEqual(liste.journaux.map((j) => [j.id, j.genre, j.regle_le]), [[b.id, 'branche', null], [o.id, 'orphelin', null]]);
  const lu = J.lireAnnexe(m.db, m.moteur, mj, m.u, m.cle, b.id);
  assert.ok(schemaJournalAnnexeLu.safeParse(lu).success);
  assert.deepEqual(lu.etats, { fil: { scene: null }, 'entite:j.antor': 'pas du JSON', 'episode:quai': null });
  assert.equal(J.lireAnnexe(m.db, m.moteur, mj, m.u, m.cle, o.id).etats, null);
  const regle = J.reglerAnnexe(m.db, m.moteur, mj, m.u, m.cle, b.id, true);
  assert.ok(regle.regle_le);
  assert.deepEqual(J.reglerAnnexe(m.db, m.moteur, mj, m.u, m.cle, b.id, true), regle, 'réglée deux fois, la première date reste');
  assert.equal(J.reglerAnnexe(m.db, m.moteur, mj, m.u, m.cle, b.id, false).regle_le, null);
  // The journal of the session, one of another session, one of a session whose key starts alike: none is an annex of this one.
  m.creerSeance('la-balise-bis');
  const voisin = annexe(m, 'orphelin', null, 'la-balise-bis');
  for (const autre of [id(m), voisin.id, 999]) {
    assert.equal(refusDe(() => J.lireAnnexe(m.db, m.moteur, mj, m.u, m.cle, autre)).code, 'introuvable');
    assert.equal(refusDe(() => J.reglerAnnexe(m.db, m.moteur, mj, m.u, m.cle, autre, true)).code, 'introuvable');
    assert.equal(refusDe(() => lireMj(m, { journal: String(autre) })).code, 'introuvable');
  }
  for (const acteur of [{ compteId: m.lea }, { compteId: m.zoe }, { compteId: m.antor, modeJoueur: true }]) {
    assert.equal(refusDe(() => J.listerAnnexes(m.db, m.moteur, acteur, m.u, m.cle)).code, 'introuvable');
  }
});

test('une action durable suit son entrée : à défaire quand elle ne compte plus, faite de nouveau quand elle recompte', () => {
  const m = new MondeJournal().ouvrir();
  const boire = () => m.jouer({ sorte: 'essai/heros:boire', pour: 'j.antor', donnees: { objet: 'gourde' } }).entrees[0]!.entree.id;
  const a = boire();
  const b = boire();
  const sorts = () => J.lireDurables(m.db, id(m)).map((d) => [d.entree, d.compte, d.statut, d.resultat]);
  assert.deepEqual(sorts(), [[a, true, 'a_faire', null], [b, true, 'a_faire', null]]);
  J.poserDurable(m.db, id(m), { entree: a, n: 1 }, 'fait', { ligne: 11 }, LE);
  const annuler = (cible: string) => m.socle('annuler', { cible }).entrees[0]!.entree.id;
  const annuleB = annuler(b);
  const annuleA = annuler(a);
  assert.deepEqual(sorts(), [[a, false, 'a_defaire', { ligne: 11 }], [b, false, 'a_faire', null]]);
  m.socle('retablir', { cible: annuleA });
  m.socle('retablir', { cible: annuleB });
  assert.deepEqual(sorts(), [[a, true, 'fait', { ligne: 11 }], [b, true, 'a_faire', null]]);
  J.poserDurable(m.db, id(m), { entree: b, n: 1 }, 'ecarte', null, LE);
  const encore = annuler(a);
  J.poserDurable(m.db, id(m), { entree: a, n: 1 }, 'defait', { ligne: 11 }, LE);
  m.socle('retablir', { cible: encore });
  assert.deepEqual(sorts(), [[a, true, 'a_faire', null], [b, true, 'ecarte', null]]);
  assert.equal(refusDe(() => J.poserDurable(m.db, id(m), { entree: a, n: 2 }, 'fait', null, LE)).code, 'introuvable');
});

test('les projections de la base sont celles que le journal donne', () => {
  const m = new MondeJournal().enDuel();
  m.socle('annuler', { cible: m.coup('j.lise').reglement });
  m.coup('j.antor');
  m.socle('remettre', { espaces: ['episode:quai'], repere: 'debut' });
  const c = compter(J.lireJournalSeance(m.db, id(m)));
  const tri = (l: any[]) => l.map((x) => JSON.stringify(x)).sort();
  assert.deepEqual(tri(m.lignes('SELECT cible_id AS cible, par_id AS par, motif FROM seance_annulations')), tri([...c.sans.values()]));
  assert.deepEqual(tri(m.lignes('SELECT par_id AS par, espace, du_rang, au_rang FROM seance_remises')), tri([...c.remises]));
});

test('la séance d’exemple rangée se relit ligne pour ligne', () => {
  const m = new MondeJournal();
  const { journal, etats } = SEANCE_EXEMPLE.paquet as any;
  const lignes = journal.entrees.map((e: any) => ({ ligne: { rang: e.rang, entree: e.entree, public: e.public, pliee: true } }));
  const apres = { etats, journal: lignes.map((l: any) => l.ligne) };
  m.db.transaction(() => rangerJeu(m.db, m.seance, { avant: { etats: {}, journal: [] }, apres, lignes, touches: Object.keys(etats), compteChange: true }, { compteId: m.antor, recuLe: LE }))();
  assert.deepEqual(lireSeance(m.db, m.seance), apres);
  const lues: any[] = [];
  for (let d: object | null = {}; d;) { const p = lireMj(m, d); lues.push(...p.lignes); d = p.curseur ? { apres: p.curseur } : null; }
  const utile = (l: any) => ({ rang: l.rang, entree: l.entree, compte: l.compte, pourquoi: l.pourquoi });
  assert.deepEqual(lues.map(utile), SEANCE_EXEMPLE.lignes.map(utile));
  for (const [i, l] of (SEANCE_EXEMPLE.lignes as any[]).entries()) {
    for (const [cle, nom] of Object.entries(lues[i].noms)) assert.equal((SEANCE_EXEMPLE.paquet as any).participants.find((p: any) => p.cle === cle)?.nom, nom, `ligne ${l.rang}`);
  }
  assert.equal(m.seance.statut, 'ouverte');
});

// ---- The source: one folder touches the tables, one file each of those of the journal.
test('source : les tables du journal ne sont écrites que par journal.ts, les états que par etats.ts ; effacer passe par donnees.ts', () => {
  const dossier = 'src/services/table';
  const sources = Object.fromEntries(readdirSync(dossier).filter((f) => f.endsWith('.ts') && !f.endsWith('.test.ts') && !f.startsWith('monde-'))
    .map((f) => [f, readFileSync(`src/services/table/${f}`, 'utf8')]));
  const ecrivains = (table: string) => Object.entries(sources).filter(([, s]) => new RegExp(`(INSERT (OR \\w+ )?INTO|UPDATE|DELETE FROM) ${table}\\b`).test(s)).map(([f]) => f).sort();
  for (const t of ['seance_entrees', 'seance_annulations', 'seance_remises', 'seance_durables']) assert.deepEqual(ecrivains(t), ['journal.ts'], t);
  // The service of the sessions may take the journal away with the session.
  assert.deepEqual(ecrivains('seance_journaux').filter((f) => f !== 'seances.ts'), ['donnees.ts', 'journal.ts']);
  assert.deepEqual(ecrivains('seance_etats'), ['etats.ts']);
  for (const [f, s] of Object.entries(sources)) assert.doesNotMatch(s, /DELETE FROM seance_entrees|from '[^']*\/swn\//, f);
});
