import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { test } from 'node:test';

import { migrate, openDb } from '../db/db.js';
import { assurerCompte } from './comptes.js';
import { ErreurService } from './erreurs.js';
import { creerFiche } from './fiches.js';
import { listerPurge, purger } from './sons-admin.js';
import { deposerSon, poserSonsDeSection, remplacerFichier, retirerDeBibliotheque, sonsDeSection } from './sons.js';
import { creerUnivers } from './univers.js';
import { existsTmp } from '../routes/fichiers-temporaires.js';

const MP3 = (n: number, longueur = 40) => Buffer.concat([Buffer.from('ID3'), Buffer.alloc(longueur, n)]);
function err(fn: () => unknown): ErreurService | null {
  try {
    fn();
  } catch (e) {
    if (e instanceof ErreurService) return e;
    throw e;
  }
  return null;
}
const nb = (db: ReturnType<typeof openDb>, t: string) => (db.prepare(`SELECT COUNT(*) n FROM ${t}`).get() as { n: number }).n;

function monde() {
  const db = openDb(':memory:');
  migrate(db);
  const racine = mkdtempSync(join(tmpdir(), 'sons-purge-'));
  const antor = assurerCompte(db, 'antor');
  const u = creerUnivers(db, antor.id, { nom: 'Lame' });
  const a = { compteId: antor.id };
  const fiche = creerFiche(db, antor.id, u.id, { type: 'lieu', titre: 'Taverne', sections: [{ titre: 'Ouverte', joueursLisent: true }] });
  const section = db.prepare('SELECT id FROM sections WHERE fiche_id = ?').pluck().get(fiche.id) as number;
  /** A sound deposited then withdrawn from its library: an orphan. */
  async function orphelin(n: number, nom: string, longueur = 40) {
    const s = await deposerSon(db, a, u.id, Readable.from([MP3(n, longueur)]), nom, { type: 'fond', visibilite: 'joueurs' }, racine);
    return s;
  }
  async function depose(n: number, nom: string, longueur = 40) {
    return orphelin(n, nom, longueur);
  }
  const retirer = (cle: string) => retirerDeBibliotheque(db, a, u.id, cle);
  const idDe = (cle: string) => db.prepare('SELECT id FROM sons WHERE cle = ?').pluck().get(cle) as number;
  const disqueDe = (id: number) => join(racine, db.prepare('SELECT o.disque FROM sons s JOIN sons_octets o ON o.id = s.octets_id WHERE s.id = ?').pluck().get(id) as string);
  return { db, racine, antor, u, a, fiche, section, depose, retirer, idDe, disqueDe };
}

test('trois orphelins listés avec leurs tailles ; deux nommés effacés, le troisième reste listé, fichiers en conséquence', async () => {
  const m = monde();
  const s = [await m.depose(1, 'Un', 40), await m.depose(2, 'Deux', 50), await m.depose(3, 'Trois', 60)];
  const garde = await m.depose(9, 'Gardé');
  s.forEach((x) => m.retirer(x.cle));
  const ids = s.map((x) => m.idDe(x.cle));
  const disques = ids.map((i) => m.disqueDe(i));
  const page = listerPurge(m.db);
  assert.equal(page.suivant, null);
  assert.deepEqual(page.lignes.map((l) => l.id), ids.map((i) => `son:${i}`));
  assert.deepEqual(page.lignes.map((l) => l.libere), [43, 53, 63]);
  assert.ok(!page.lignes.some((l) => l.id === `son:${m.idDe(garde.cle)}`), 'un son en bibliothèque n’est pas listé');
  const r = purger(m.db, m.antor.id, { ids: [`son:${ids[0]}`, `son:${ids[2]}`] }, m.racine);
  assert.deepEqual(r, { effaces: [`son:${ids[0]}`, `son:${ids[2]}`], absents: [], echecs: [] });
  assert.equal(existsTmp(disques[0]!), false);
  assert.equal(existsTmp(disques[2]!), false);
  assert.equal(existsTmp(disques[1]!), true);
  assert.deepEqual(listerPurge(m.db).lignes.map((l) => l.id), [`son:${ids[1]}`]);
  assert.equal(nb(m.db, 'sons'), 2);
  assert.equal(existsTmp(m.disqueDe(m.idDe(garde.cle))), true);
});

test('liste vide, identifiant de forme inconnue, clé « tout », autre clé, 101 identifiants : invalide, rien n’est effacé', async () => {
  const m = monde();
  const s = await m.depose(1, 'Un');
  m.retirer(s.cle);
  const id = `son:${m.idDe(s.cle)}`;
  const refus = (e: unknown) => err(() => purger(m.db, m.antor.id, e, m.racine));
  for (const e of [
    { ids: [] },
    { ids: [id, 'tout'] },
    { ids: [id, 'son:0'] },
    { ids: [id, 'son:-1'] },
    { ids: [id, 'son:1.5'] },
    { ids: [id, 'fichier:1'] },
    { ids: [id, 3] },
    { ids: [id, null] },
    { ids: id },
    { ids: [id], tout: true },
    { tout: true },
    { ids: [id], ids2: 1 },
    {},
    null,
    undefined,
    'tout',
    [id],
    { ids: Array.from({ length: 101 }, (_, i) => `son:${i + 1}`) },
    { ids: Array.from({ length: 101 }, () => id) },
  ]) {
    const x = refus(e);
    assert.equal(x?.code, 'invalide', JSON.stringify(e)?.slice(0, 60));
  }
  assert.equal(nb(m.db, 'sons'), 1, 'rien d’effacé');
  assert.ok(existsTmp(m.disqueDe(m.idDe(s.cle))));
  // 100 identifiants existants passent la validation (et sont effacés)
  const cent: string[] = [];
  for (let i = 0; i < 100; i++) {
    const x = await m.depose(100 + i, `Cent ${i}`, 41 + i);
    m.retirer(x.cle);
    cent.push(`son:${m.idDe(x.cle)}`);
  }
  assert.equal(refus({ ids: cent }), null);
  assert.equal(nb(m.db, 'sons'), 1, 'les cent sont effacés, le premier reste');
  // une liste valide suivie d'un mauvais identifiant n'efface pas le premier
  assert.equal(refus({ ids: [id, 'x'] })?.code, 'invalide');
  assert.equal(nb(m.db, 'sons'), 1);
});

test('un son rentré en bibliothèque entre la liste et l’envoi va dans absents et reste ; un id déjà effacé aussi', async () => {
  const m = monde();
  const s = await m.depose(1, 'Un');
  const t = await m.depose(2, 'Deux');
  m.retirer(s.cle);
  m.retirer(t.cle);
  const i = m.idDe(s.cle);
  const j = m.idDe(t.cle);
  const disque = m.disqueDe(i);
  // réimporté entre-temps
  m.db.prepare("INSERT INTO sons_bibliotheques (son_id, univers_id, visibilite, ajoute_le) VALUES (?, ?, 'joueurs', '2026-01-01')").run(i, m.u.id);
  const r = purger(m.db, m.antor.id, { ids: [`son:${i}`, `son:${j}`] }, m.racine);
  assert.deepEqual(r, { effaces: [`son:${j}`], absents: [`son:${i}`], echecs: [] });
  assert.equal(nb(m.db, 'sons'), 1);
  assert.ok(existsTmp(disque));
  // déjà effacé : plus de ligne, donc inconnu (invalide), pas absents
  assert.equal(err(() => purger(m.db, m.antor.id, { ids: [`son:${j}`] }, m.racine))?.detail, 'id_inconnu');
  // un octets: réclamé par un son en bibliothèque n'est jamais effacé
  const o = m.db.prepare('SELECT octets_id FROM sons WHERE id = ?').pluck().get(i);
  assert.deepEqual(purger(m.db, m.antor.id, { ids: [`octets:${o}`] }, m.racine).absents, [`octets:${o}`]);
  assert.ok(existsTmp(disque));
});

test('un identifiant sans son ni fichier de ce numéro : invalide id_inconnu, même avec un orphelin valide dans le lot, rien n’est effacé', async () => {
  const m = monde();
  const s = await m.depose(1, 'Un');
  m.retirer(s.cle);
  const i = m.idDe(s.cle);
  const disque = m.disqueDe(i);
  for (const inconnu of ['son:99999', 'octets:99999']) {
    for (const ids of [[inconnu], [`son:${i}`, inconnu], [inconnu, `son:${i}`]]) {
      const x = err(() => purger(m.db, m.antor.id, { ids }, m.racine));
      assert.equal(x?.code, 'invalide', ids.join());
      assert.equal(x?.detail, 'id_inconnu');
      assert.equal(x?.champ, 'ids');
    }
  }
  assert.equal(nb(m.db, 'sons'), 1);
  assert.ok(existsTmp(disque));
  assert.deepEqual(listerPurge(m.db).lignes.map((l) => l.id), [`son:${i}`]);
});

test('un paramètre « tout » (au niveau du service, toute clé autre que ids) : invalide, même avec un orphelin nommé, rien n’est effacé', async () => {
  const m = monde();
  const s = await m.depose(1, 'Un');
  m.retirer(s.cle);
  const i = m.idDe(s.cle);
  for (const e of [{ ids: [`son:${i}`], tout: true }, { tout: true }, { ids: [`son:${i}`], tout: 'true' }]) {
    assert.equal(err(() => purger(m.db, m.antor.id, e, m.racine))?.code, 'invalide');
  }
  assert.equal(nb(m.db, 'sons'), 1);
  assert.ok(existsTmp(m.disqueDe(i)));
});

test('deux orphelins qui partagent des octets avec un son qui reste : 0 et partagé, le fichier reste ; sans son qui reste, le fichier part avec le dernier', async () => {
  const m = monde();
  const reste = await m.depose(1, 'Reste');
  const o1 = await m.depose(7, 'Orphelin un');
  const o2 = await m.depose(8, 'Orphelin deux');
  const octetsReste = m.db.prepare('SELECT octets_id FROM sons WHERE id = ?').pluck().get(m.idDe(reste.cle));
  const i1 = m.idDe(o1.cle);
  const i2 = m.idDe(o2.cle);
  // même fichier que « Reste » : on rattache les deux orphelins à ses octets
  m.db.prepare('UPDATE sons SET octets_id = ? WHERE id IN (?, ?)').run(octetsReste, i1, i2);
  m.retirer(o1.cle);
  m.retirer(o2.cle);
  const lignes = listerPurge(m.db).lignes.filter((l) => l.genre === 'son');
  assert.equal(lignes.length, 2);
  for (const l of lignes) assert.ok(l.genre === 'son' && l.libere === 0 && l.partage === true, JSON.stringify(l));
  const disque = m.disqueDe(m.idDe(reste.cle));
  const r = purger(m.db, m.antor.id, { ids: [`son:${i1}`, `son:${i2}`] }, m.racine);
  assert.deepEqual(r.effaces.length, 2);
  assert.ok(existsTmp(disque), 'le fichier d’un son qui reste n’est jamais effacé');
  assert.equal(nb(m.db, 'sons'), 1);
  assert.equal(nb(m.db, 'sons_octets') >= 1, true);
  assert.ok(m.db.prepare('SELECT 1 FROM sons_octets WHERE id = ?').get(octetsReste));

  // deux orphelins sans son qui reste : le fichier part avec le dernier seulement
  const p1 = await m.depose(21, 'P1');
  const p2 = await m.depose(22, 'P2');
  const oc = m.db.prepare('SELECT octets_id FROM sons WHERE id = ?').pluck().get(m.idDe(p1.cle));
  m.db.prepare('UPDATE sons SET octets_id = ? WHERE id = ?').run(oc, m.idDe(p2.cle));
  m.retirer(p1.cle);
  m.retirer(p2.cle);
  const d = join(m.racine, m.db.prepare('SELECT disque FROM sons_octets WHERE id = ?').pluck().get(oc) as string);
  const pl = listerPurge(m.db).lignes.filter((l) => l.genre === 'son');
  assert.ok(pl.every((l) => l.genre === 'son' && !l.partage));
  purger(m.db, m.antor.id, { ids: [`son:${m.idDe(p1.cle)}`] }, m.racine);
  assert.ok(existsTmp(d), 'un autre orphelin référence encore le fichier');
  purger(m.db, m.antor.id, { ids: [`son:${m.idDe(p2.cle)}`] }, m.racine);
  assert.equal(existsTmp(d), false);
  assert.equal(m.db.prepare('SELECT 1 FROM sons_octets WHERE id = ?').get(oc), undefined);
});

test('un ancien fichier de remplacement est listé octets:<id> sans nom, se retire et son fichier disparaît ; le fichier courant reste', async () => {
  const m = monde();
  const s = await m.depose(1, 'Taverne');
  const ancien = m.db.prepare('SELECT octets_id FROM sons WHERE cle = ?').pluck().get(s.cle) as number;
  const disqueAncien = join(m.racine, m.db.prepare('SELECT disque FROM sons_octets WHERE id = ?').pluck().get(ancien) as string);
  await remplacerFichier(m.db, m.a, m.u.id, s.cle, s.version, Readable.from([MP3(2, 77)]), m.racine);
  const courant = m.db.prepare('SELECT octets_id FROM sons WHERE cle = ?').pluck().get(s.cle) as number;
  assert.notEqual(courant, ancien);
  const disqueCourant = m.disqueDe(m.idDe(s.cle));
  const lignes = listerPurge(m.db).lignes;
  assert.deepEqual(lignes, [{ id: `octets:${ancien}`, genre: 'octets', libere: 43 }]);
  assert.ok(!('nom' in lignes[0]!));
  // le fichier courant ne s'efface pas par octets:
  assert.deepEqual(purger(m.db, m.antor.id, { ids: [`octets:${courant}`] }, m.racine), { effaces: [], absents: [`octets:${courant}`], echecs: [] });
  assert.ok(existsTmp(disqueCourant));
  assert.deepEqual(purger(m.db, m.antor.id, { ids: [`octets:${ancien}`] }, m.racine), { effaces: [`octets:${ancien}`], absents: [], echecs: [] });
  assert.equal(existsTmp(disqueAncien), false);
  assert.ok(existsTmp(disqueCourant));
  assert.deepEqual(listerPurge(m.db).lignes, []);
});

test('un orphelin que portait une section : son_id NULL, manquant_nom, nombre de sections, lecture en son manquant sous son nom', async () => {
  const m = monde();
  const s = await m.depose(1, 'Orage');
  poserSonsDeSection(m.db, m.a, m.u.id, m.fiche.id, m.section, [{ son: s.cle }]);
  m.db.prepare('UPDATE sons SET nom = ? WHERE cle = ?').run('Orage', s.cle);
  // la section porte le son : le retrait de bibliothèque demande de l'avoir vu
  const vu = [m.section];
  retirerDeBibliotheque(m.db, m.a, m.u.id, s.cle, vu);
  const id = m.idDe(s.cle);
  const l = listerPurge(m.db).lignes[0]!;
  assert.equal(l.genre === 'son' && l.sections, 1);
  assert.equal(l.genre === 'son' && l.nom, 'Orage');
  const r = purger(m.db, m.antor.id, { ids: [`son:${id}`] }, m.racine);
  assert.deepEqual(r.effaces, [`son:${id}`]);
  const e = m.db.prepare('SELECT son_id, manquant_nom FROM sections_sons WHERE section_id = ?').get(m.section);
  assert.deepEqual(e, { son_id: null, manquant_nom: 'Orage' });
  const lues = sonsDeSection(m.db, m.a, m.section);
  assert.equal(lues.length, 1);
  assert.equal(lues[0]!.son, null);
  assert.equal(lues[0]!.manquant?.nom, 'Orage');
});

test('nom de 200 caractères : manquant_nom tronqué à 120, la purge réussit', async () => {
  const m = monde();
  const s = await m.depose(1, 'x');
  m.db.prepare('UPDATE sons SET nom = ? WHERE cle = ?').run('N'.repeat(200), s.cle);
  poserSonsDeSection(m.db, m.a, m.u.id, m.fiche.id, m.section, [{ son: s.cle }]);
  retirerDeBibliotheque(m.db, m.a, m.u.id, s.cle, [m.section]);
  const r = purger(m.db, m.antor.id, { ids: [`son:${m.idDe(s.cle)}`] }, m.racine);
  assert.equal(r.effaces.length, 1, JSON.stringify(r));
  assert.equal((m.db.prepare('SELECT manquant_nom FROM sections_sons').pluck().get() as string).length, 120);
});

test('étiquettes et anciennes clés partent avec le son ; les étiquettes d’un autre son restent', async () => {
  const m = monde();
  const s = await m.depose(1, 'Un');
  const t = await m.depose(2, 'Deux');
  const cat = m.db.prepare('SELECT id FROM sons_categories LIMIT 1').pluck().get();
  const v = Number(m.db.prepare("INSERT INTO sons_valeurs (categorie_id, nom, position) VALUES (?, 'Test', 1)").run(cat).lastInsertRowid);
  m.db.prepare('INSERT INTO sons_tags (son_id, valeur_id) VALUES (?, ?), (?, ?)').run(m.idDe(s.cle), v, m.idDe(t.cle), v);
  m.db.prepare("INSERT INTO sons_cles_anciennes (cle, son_id, change_le) VALUES ('ancienne', ?, '2026-01-01')").run(m.idDe(s.cle));
  m.retirer(s.cle);
  const i = m.idDe(s.cle);
  purger(m.db, m.antor.id, { ids: [`son:${i}`] }, m.racine);
  assert.equal(m.db.prepare('SELECT COUNT(*) FROM sons_tags WHERE son_id = ?').pluck().get(i), 0);
  assert.equal(nb(m.db, 'sons_tags'), 1);
  assert.equal(nb(m.db, 'sons_cles_anciennes'), 0);
});

test('panne sur le deuxième identifiant : le premier est effacé, le troisième tenté, le deuxième intact', async () => {
  const m = monde();
  const s = [await m.depose(1, 'Un'), await m.depose(2, 'Deux'), await m.depose(3, 'Trois')];
  poserSonsDeSection(m.db, m.a, m.u.id, m.fiche.id, m.section, [{ son: s[1]!.cle }]);
  retirerDeBibliotheque(m.db, m.a, m.u.id, s[0]!.cle);
  retirerDeBibliotheque(m.db, m.a, m.u.id, s[1]!.cle, [m.section]);
  retirerDeBibliotheque(m.db, m.a, m.u.id, s[2]!.cle);
  const ids = s.map((x) => m.idDe(x.cle));
  m.db.prepare(`CREATE TRIGGER panne BEFORE DELETE ON sons WHEN old.id = ${ids[1]} BEGIN SELECT RAISE(ABORT, 'panne'); END`).run();
  const disques = ids.map((i) => m.disqueDe(i));
  const r = purger(m.db, m.antor.id, { ids: ids.map((i) => `son:${i}`) }, m.racine);
  assert.deepEqual(r, { effaces: [`son:${ids[0]}`, `son:${ids[2]}`], absents: [], echecs: [`son:${ids[1]}`] });
  assert.equal(existsTmp(disques[0]!), false);
  assert.equal(existsTmp(disques[1]!), true, 'le fichier du son en échec reste');
  assert.equal(existsTmp(disques[2]!), false);
  assert.ok(m.db.prepare('SELECT 1 FROM sons WHERE id = ?').get(ids[1]));
  const e = m.db.prepare('SELECT son_id, manquant_nom FROM sections_sons').get() as { son_id: number | null; manquant_nom: string | null };
  assert.equal(e.son_id, ids[1], 'la transaction en échec est défaite en entier');
});

test('pages de 100 par curseur : 60 sons puis 60 fichiers, jamais de compte du reste, sans doublon ni trou', async () => {
  const m = monde();
  const ins = m.db.prepare("INSERT INTO sons_octets (empreinte, disque, taille, format) VALUES (?, ?, 10, 'mp3')");
  const insS = m.db.prepare(
    "INSERT INTO sons (cle, nom, type, octets_id, depose_le, modifie_le) VALUES (?, ?, 'fond', ?, '2026-01-01', '2026-01-01')",
  );
  for (let i = 0; i < 60; i++) {
    const o = Number(ins.run(`e${i}`, `d${i}.mp3`).lastInsertRowid);
    insS.run(`k${i}`, `S${i}`, o);
  }
  for (let i = 60; i < 120; i++) ins.run(`e${i}`, `d${i}.mp3`);
  const vus: string[] = [];
  let apres: string | null = null;
  let pages = 0;
  do {
    const p = listerPurge(m.db, apres);
    assert.ok(p.lignes.length <= 100);
    assert.deepEqual(Object.keys(p).sort(), ['lignes', 'suivant']);
    vus.push(...p.lignes.map((l) => l.id));
    apres = p.suivant;
    pages++;
  } while (apres && pages < 5);
  assert.equal(pages, 2);
  assert.equal(vus.length, 60 + 60, '60 sons orphelins + 60 fichiers sans son');
  assert.equal(new Set(vus).size, vus.length);
  assert.equal(vus.filter((v) => v.startsWith('son:')).length, 60);
  // une page de 100 pile : pas de page suivante vide inutile
  assert.equal(err(() => listerPurge(m.db, 'n’importe quoi'))?.code, 'invalide');
});

test('une page exactement pleine (100 lignes) n’annonce pas de page suivante', () => {
  const m = monde();
  const ins = m.db.prepare("INSERT INTO sons_octets (empreinte, disque, taille, format) VALUES (?, ?, 10, 'mp3')");
  for (let i = 0; i < 100; i++) ins.run(`e${i}`, `d${i}.mp3`);
  const p = listerPurge(m.db);
  assert.equal(p.lignes.length, 100);
  assert.equal(p.suivant, null);
});

test('un son dont les octets sont ceux d’un son resté en bibliothèque n’emporte pas ce fichier : les sons en bibliothèque ne sont jamais listés', async () => {
  const m = monde();
  const s = await m.depose(1, 'Un');
  assert.deepEqual(listerPurge(m.db).lignes, []);
  assert.deepEqual(purger(m.db, m.antor.id, { ids: [`son:${m.idDe(s.cle)}`] }, m.racine).absents.length, 1);
  assert.ok(existsTmp(m.disqueDe(m.idDe(s.cle))));
});
