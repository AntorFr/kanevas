import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { test } from 'node:test';

import { migrate, openDb } from '../db/db.js';
import { assurerCompte } from './comptes.js';
import { ErreurService } from './erreurs.js';
import {
  ajouterCategorie,
  ajouterValeur,
  compteCategorie,
  compteValeur,
  ErreurCompteChange,
  listerTagsAdmin,
  renommerCategorie,
  renommerValeur,
  retirerCategorie,
  retirerValeur,
} from './sons-admin.js';
import { deposerSon, lireSon, listerSons, modifierSon } from './sons.js';
import { creerUnivers } from './univers.js';

const MP3 = (n: number) => Buffer.concat([Buffer.from('ID3'), Buffer.alloc(40, n)]);
function err(fn: () => unknown): ErreurService | null {
  try {
    fn();
  } catch (e) {
    if (e instanceof ErreurService) return e;
    throw e;
  }
  return null;
}

function monde() {
  const db = openDb(':memory:');
  migrate(db);
  const racine = mkdtempSync(join(tmpdir(), 'sons-adm-'));
  const antor = assurerCompte(db, 'antor');
  const u = creerUnivers(db, antor.id, { nom: 'Lame' });
  const a = { compteId: antor.id };
  const genre = db.prepare("SELECT id FROM sons_categories WHERE nom = 'Genre'").pluck().get() as number;
  const emo = db.prepare("SELECT id FROM sons_categories WHERE nom = 'Émotion'").pluck().get() as number;
  const epique = ajouterValeur(db, antor.id, genre, 'Epique').id;
  const calme = ajouterValeur(db, antor.id, genre, 'Calme').id;
  const joyeux = ajouterValeur(db, antor.id, emo, 'Joyeux').id;
  async function son(n: number, nom: string, etiquettes: Record<string, string[]> = {}) {
    const s = await deposerSon(db, a, u.id, Readable.from([MP3(n)]), nom, { type: 'fond', visibilite: 'joueurs' }, racine);
    return Object.keys(etiquettes).length ? modifierSon(db, a, u.id, s.cle, { version: s.version, etiquettes }) : s;
  }
  const tags = () => db.prepare('SELECT son_id, valeur_id FROM sons_tags ORDER BY son_id, valeur_id').all();
  return { db, antor, u, a, genre, emo, epique, calme, joyeux, son, tags };
}

test('valeur portée par trois sons : compte 3, retrait, les sons gardent tout sauf la valeur', async () => {
  const m = monde();
  const s1 = await m.son(1, 'Taverne', { Genre: ['Epique', 'Calme'], Émotion: ['Joyeux'] });
  const s2 = await m.son(2, 'Forge', { Genre: ['Epique'] });
  const s3 = await m.son(3, 'Port', { Genre: ['Epique'] });
  const autre = await m.son(4, 'Vent', { Genre: ['Calme'] });
  const avant = [s1, s2, s3].map((s) => lireSon(m.db, m.a, m.u.id, s.cle));
  assert.deepEqual(compteValeur(m.db, m.epique), { sons: 3 });
  retirerValeur(m.db, m.antor.id, m.epique, 3);
  const apres = [s1, s2, s3].map((s) => lireSon(m.db, m.a, m.u.id, s.cle));
  apres.forEach((s, i) => {
    assert.equal(s.nom, avant[i]!.nom);
    assert.equal(s.type, avant[i]!.type);
    assert.equal(s.notes, avant[i]!.notes);
    assert.deepEqual(s.etiquettesPropres, avant[i]!.etiquettesPropres);
    assert.ok(!(s.etiquettes.Genre ?? []).includes('Epique'));
  });
  assert.deepEqual(apres[0]!.etiquettes, { Genre: ['Calme'], Émotion: ['Joyeux'] }, 'les autres valeurs du son restent');
  assert.deepEqual(lireSon(m.db, m.a, m.u.id, autre.cle).etiquettes, { Genre: ['Calme'] });
  assert.equal(m.db.prepare('SELECT count(*) FROM sons').pluck().get(), 4);
  assert.equal(m.db.prepare('SELECT count(*) FROM sons_octets').pluck().get(), 4);
  assert.equal(m.db.prepare('SELECT count(*) FROM sons_valeurs WHERE id = ?').pluck().get(m.epique), 0);
  assert.equal(m.tags().length, 3);
  assert.equal(err(() => compteValeur(m.db, m.epique))?.code, 'introuvable');
});

test('catégorie à deux valeurs : retirée avec ses valeurs et leurs rattachements, comptée une fois par son', async () => {
  const m = monde();
  await m.son(1, 'A', { Genre: ['Epique', 'Calme'], Émotion: ['Joyeux'] });
  await m.son(2, 'B', { Genre: ['Calme'] });
  assert.deepEqual(compteCategorie(m.db, m.genre), { sons: 2, valeurs: 2 });
  retirerCategorie(m.db, m.antor.id, m.genre, 2);
  assert.equal(m.db.prepare('SELECT count(*) FROM sons_valeurs WHERE categorie_id = ?').pluck().get(m.genre), 0);
  assert.equal(m.db.prepare('SELECT count(*) FROM sons_categories WHERE id = ?').pluck().get(m.genre), 0);
  assert.equal(m.tags().length, 1, 'seul le rattachement à Joyeux reste');
  assert.equal(m.db.prepare('SELECT count(*) FROM sons').pluck().get(), 2);
  assert.deepEqual(listerTagsAdmin(m.db).map((c) => c.nom), ['Émotion']);
});

test('compte changé : refus compte_change avec le nouveau compte, rien retiré (valeur et catégorie)', async () => {
  const m = monde();
  await m.son(1, 'A', { Genre: ['Epique'] });
  await m.son(2, 'B', { Genre: ['Epique'] });
  await m.son(3, 'C', { Genre: ['Epique'] });
  assert.equal(compteValeur(m.db, m.epique).sons, 3);
  await m.son(4, 'D', { Genre: ['Epique'] });
  const e = err(() => retirerValeur(m.db, m.antor.id, m.epique, 3));
  assert.ok(e instanceof ErreurCompteChange);
  assert.equal(e.code, 'conflit');
  assert.equal(e.detail, 'compte_change');
  assert.equal(e.compte, 4);
  assert.equal(m.tags().length, 4);
  assert.equal(m.db.prepare('SELECT count(*) FROM sons_valeurs').pluck().get(), 3);
  const c = err(() => retirerCategorie(m.db, m.antor.id, m.genre, 3));
  assert.ok(c instanceof ErreurCompteChange);
  assert.equal(c.compte, 4);
  assert.equal(m.tags().length, 4);
  assert.equal(m.db.prepare('SELECT count(*) FROM sons_categories').pluck().get(), 2);
  // zero is a count too
  const vide = ajouterValeur(m.db, m.antor.id, m.emo, 'Vide').id;
  assert.equal(err(() => retirerValeur(m.db, m.antor.id, vide, 1))?.detail, 'compte_change');
  retirerValeur(m.db, m.antor.id, vide, 0);
});

test('noms : doublon à la casse près refusé, même nom dans une autre catégorie accepté, longueurs 1 à 40', () => {
  const m = monde();
  const e = err(() => ajouterValeur(m.db, m.antor.id, m.genre, 'EPIQUE'));
  assert.equal(e?.code, 'invalide');
  assert.equal(e?.detail, 'nom_existant');
  assert.equal(e?.champ, 'nom');
  assert.ok(ajouterValeur(m.db, m.antor.id, m.emo, 'Epique').id > 0);
  assert.equal(err(() => ajouterCategorie(m.db, m.antor.id, 'genre'))?.detail, 'nom_existant');
  assert.equal(err(() => renommerValeur(m.db, m.antor.id, m.calme, 'epique'))?.detail, 'nom_existant');
  assert.equal(err(() => renommerCategorie(m.db, m.antor.id, m.emo, 'GENRE'))?.detail, 'nom_existant');
  for (const mauvais of ['', '   ', 'x'.repeat(41), undefined, 5]) {
    for (const f of [
      () => ajouterCategorie(m.db, m.antor.id, mauvais),
      () => ajouterValeur(m.db, m.antor.id, m.genre, mauvais),
      () => renommerValeur(m.db, m.antor.id, m.calme, mauvais),
      () => renommerCategorie(m.db, m.antor.id, m.genre, mauvais),
    ]) {
      const x = err(f);
      assert.equal(x?.code, 'invalide', String(mauvais));
      assert.equal(x?.detail, 'nom_invalide');
      assert.equal(x?.champ, 'nom');
    }
  }
  assert.ok(ajouterValeur(m.db, m.antor.id, m.genre, 'x'.repeat(40)).id > 0);
  assert.ok(ajouterCategorie(m.db, m.antor.id, 'y').id > 0);
  // renaming to its own name in another case is not a collision
  assert.equal(renommerValeur(m.db, m.antor.id, m.calme, 'CALME').nom, 'CALME');
  // a refused write leaves the rows alone
  assert.equal(m.db.prepare('SELECT nom FROM sons_valeurs WHERE id = ?').pluck().get(m.epique), 'Epique');
});

test('identifiants inconnus : introuvable, y compris une valeur donnée comme catégorie', () => {
  const m = monde();
  for (const f of [
    () => ajouterValeur(m.db, m.antor.id, 9999, 'X'),
    () => renommerCategorie(m.db, m.antor.id, 9999, 'X'),
    () => renommerValeur(m.db, m.antor.id, 9999, 'X'),
    () => retirerValeur(m.db, m.antor.id, 9999, 0),
    () => retirerCategorie(m.db, m.antor.id, 9999, 0),
    () => compteCategorie(m.db, 9999),
    () => compteValeur(m.db, 9999),
  ]) {
    assert.equal(err(f)?.code, 'introuvable');
  }
});

test('ordre d’ajout et compte par valeur dans la liste', async () => {
  const m = monde();
  await m.son(1, 'A', { Genre: ['Calme'] });
  await m.son(2, 'B', { Genre: ['Calme', 'Epique'] });
  const nouvelle = ajouterCategorie(m.db, m.antor.id, 'Lieu');
  ajouterValeur(m.db, m.antor.id, nouvelle.id, 'Zèbre');
  ajouterValeur(m.db, m.antor.id, nouvelle.id, 'Arbre');
  const l = listerTagsAdmin(m.db);
  assert.deepEqual(l.map((c) => c.nom), ['Genre', 'Émotion', 'Lieu']);
  assert.deepEqual(l[0]!.valeurs.map((v) => [v.nom, v.sons]), [['Epique', 1], ['Calme', 2]]);
  assert.deepEqual(l[2]!.valeurs.map((v) => [v.nom, v.sons]), [['Zèbre', 0], ['Arbre', 0]]);
});

test('renommer une valeur : la liste de -classement la montre sous le nouveau nom, aucun son touché', async () => {
  const m = monde();
  const s = await m.son(1, 'A', { Genre: ['Epique'] });
  const v = lireSon(m.db, m.a, m.u.id, s.cle);
  renommerValeur(m.db, m.antor.id, m.epique, 'Héroïque');
  assert.deepEqual(lireSon(m.db, m.a, m.u.id, s.cle).etiquettes, { Genre: ['Héroïque'] });
  assert.equal(lireSon(m.db, m.a, m.u.id, s.cle).version, v.version);
  assert.deepEqual(listerSons(m.db, m.a, m.u.id, { etiquettes: { Genre: ['Héroïque'] } }).map((x) => x.cle), [s.cle]);
  assert.deepEqual(listerSons(m.db, m.a, m.u.id, { etiquettes: { Genre: ['Epique'] } }).length, 0);
  renommerCategorie(m.db, m.antor.id, m.genre, 'Style');
  assert.deepEqual(lireSon(m.db, m.a, m.u.id, s.cle).etiquettes, { Style: ['Héroïque'] });
});
