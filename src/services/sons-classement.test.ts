import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { test } from 'node:test';

import { migrate, openDb } from '../db/db.js';
import { assurerCompte } from './comptes.js';
import { ErreurService } from './erreurs.js';
import { ajouterMembre } from './membres.js';
import {
  deposerSon,
  ErreurSonModifie,
  lireCategoriesSons,
  lireSon,
  listerSons,
  modifierBibliotheque,
  modifierSon,
  remplacerFichier,
  importerSon,
} from './sons.js';
import { creerUnivers } from './univers.js';
import { existsTmp } from '../routes/fichiers-temporaires.js';

const MP3 = (n: number) => Buffer.concat([Buffer.from('ID3'), Buffer.alloc(40, n)]);
const flux = (b: Buffer) => Readable.from([b]);
async function err(fn: () => unknown): Promise<ErreurService | null> {
  try {
    await fn();
  } catch (e) {
    if (e instanceof ErreurService) return e;
    throw e;
  }
  return null;
}

function monde() {
  const db = openDb(':memory:');
  migrate(db);
  const racine = mkdtempSync(join(tmpdir(), 'sons-cl-'));
  // The catalogue of values is data of the instance (no service adds them yet): seeded here.
  const val = db.prepare('INSERT INTO sons_valeurs (categorie_id, nom, position) SELECT id, ?, ? FROM sons_categories WHERE nom = ?');
  ['Epique', 'Calme'].forEach((v, i) => val.run(v, i + 1, 'Genre'));
  ['Joyeux', 'Sombre'].forEach((v, i) => val.run(v, i + 1, 'Émotion'));
  const antor = assurerCompte(db, 'antor');
  const lea = assurerCompte(db, 'lea');
  const u = creerUnivers(db, antor.id, { nom: 'Lame' });
  const u2 = creerUnivers(db, antor.id, { nom: 'Autre' });
  ajouterMembre(db, antor.id, u.id, 'lea', 'joueur');
  const a = { compteId: antor.id };
  const l = { compteId: lea.id };
  const depot = (b: Buffer, nom: string, extra: object = {}, univers = u.id) =>
    deposerSon(db, a, univers, flux(b), nom, { type: 'fond', visibilite: 'joueurs', ...extra }, racine);
  return { db, racine, a, l, u, u2, depot };
}
const noms = (v: { nom: string }[]) => v.map((x) => x.nom).sort();

test('deux bibliothèques : description partagée, Notes et étiquettes propres non', async () => {
  const m = monde();
  const s = await m.depot(MP3(1), 'Taverne');
  importerSon(m.db, m.a, m.u2.id, s.cle);
  modifierSon(m.db, m.a, m.u.id, s.cle, { version: s.version, description: 'Chaude' });
  assert.equal(lireSon(m.db, m.a, m.u2.id, s.cle).description, 'Chaude');
  modifierBibliotheque(m.db, m.a, m.u.id, s.cle, { notes: 'secret A', etiquettesPropres: ['Alpha'] });
  const b = lireSon(m.db, m.a, m.u2.id, s.cle);
  assert.equal(b.notes, '');
  assert.deepEqual(b.etiquettesPropres, []);
  assert.deepEqual(lireSon(m.db, m.a, m.u.id, s.cle).etiquettesPropres, ['Alpha']);
});

test('version périmée : son_modifie avec la partie courante, rien écrit', async () => {
  const m = monde();
  const s = await m.depot(MP3(1), 'Taverne');
  const n = modifierSon(m.db, m.a, m.u.id, s.cle, { version: s.version, nom: 'Neuf' });
  const e = await err(() => modifierSon(m.db, m.a, m.u.id, s.cle, { version: s.version, nom: 'Vieux', etiquettes: { Genre: [] } }));
  assert.ok(e instanceof ErreurSonModifie);
  assert.equal(e.code, 'conflit');
  assert.equal(e.detail, 'son_modifie');
  assert.equal(e.courant.nom, 'Neuf');
  assert.equal(e.courant.version, n.version);
  assert.equal(lireSon(m.db, m.a, m.u.id, s.cle).nom, 'Neuf');
});

test('clé changée : l’ancienne résout encore, une clé prise répond cle_prise et rien ne bouge', async () => {
  const m = monde();
  const s = await m.depot(MP3(1), 'Taverne');
  const t = await m.depot(MP3(2), 'Forge');
  const n = modifierSon(m.db, m.a, m.u.id, s.cle, { version: s.version, cle: 'auberge' });
  assert.equal(n.cle, 'auberge');
  assert.equal(lireSon(m.db, m.a, m.u.id, s.cle).cle, 'auberge');
  const e = await err(() => modifierSon(m.db, m.a, m.u.id, t.cle, { version: t.version, cle: 'auberge', nom: 'Changé' }));
  assert.equal(e?.detail, 'cle_prise');
  // an old key of another sound is taken too
  const e2 = await err(() => modifierSon(m.db, m.a, m.u.id, t.cle, { version: t.version, cle: s.cle }));
  assert.equal(e2?.detail, 'cle_prise');
  const lu = lireSon(m.db, m.a, m.u.id, t.cle);
  assert.equal(lu.nom, 'Forge');
  assert.equal(lu.version, t.version);
});

test('remplacement : octets différents → nom, clé, étiquettes restent, version +1, écouté faux, ancien fichier sur disque', async () => {
  const m = monde();
  const s = await m.depot(MP3(1), 'Taverne');
  const e1 = modifierSon(m.db, m.a, m.u.id, s.cle, { version: s.version, ecoute: true, etiquettes: { Genre: [lireCategoriesSons(m.db)[0]!.valeurs[0]!] } });
  assert.equal(e1.ecoute, true);
  assert.notEqual(e1.version, s.version);
  const ancien = (m.db.prepare('SELECT disque FROM sons_octets').get() as { disque: string }).disque;
  const r = await remplacerFichier(m.db, m.a, m.u.id, s.cle, e1.version, flux(MP3(9)), m.racine);
  assert.equal(r.resultat, 'remplace');
  assert.equal(r.son.nom, 'Taverne');
  assert.equal(r.son.cle, s.cle);
  assert.deepEqual(r.son.etiquettes, e1.etiquettes);
  assert.equal(r.son.version, e1.version + 1);
  assert.equal(r.son.ecoute, false);
  assert.ok(existsTmp(join(m.racine, ancien)) || existsTmp(ancien), 'ancien fichier encore là');
  // stale version
  const e = await err(() => remplacerFichier(m.db, m.a, m.u.id, s.cle, e1.version, flux(MP3(5)), m.racine));
  assert.equal(e?.detail, 'son_modifie');
  assert.equal((m.db.prepare('SELECT count(*) n FROM sons_octets').get() as { n: number }).n, 2);
});

test('remplacement par les mêmes octets : inchange, version et écouté intacts', async () => {
  const m = monde();
  const s = await m.depot(MP3(1), 'Taverne');
  const e1 = modifierSon(m.db, m.a, m.u.id, s.cle, { version: s.version, ecoute: true });
  const r = await remplacerFichier(m.db, m.a, m.u.id, s.cle, e1.version, flux(MP3(1)), m.racine);
  assert.equal(r.resultat, 'inchange');
  assert.equal(r.son.version, e1.version);
  assert.equal(lireSon(m.db, m.a, m.u.id, s.cle).ecoute, true);
});

test('remplacement : joueur refusé, octets non audio refusés sans rien changer', async () => {
  const m = monde();
  const s = await m.depot(MP3(1), 'Taverne');
  assert.equal((await err(() => remplacerFichier(m.db, m.l, m.u.id, s.cle, s.version, flux(MP3(2)), m.racine)))?.code, 'refuse');
  const e = await err(() => remplacerFichier(m.db, m.a, m.u.id, s.cle, s.version, flux(Buffer.from('pas un son du tout')), m.racine));
  assert.equal(e?.detail, 'format_inconnu');
  assert.equal(lireSon(m.db, m.a, m.u.id, s.cle).version, s.version);
});

test('étiquettes génériques : remplacent l’ensemble, valeur ou catégorie inconnue → invalide champ etiquettes', async () => {
  const m = monde();
  const cats = lireCategoriesSons(m.db);
  assert.deepEqual(cats.map((c) => c.nom), ['Genre', 'Émotion']);
  const [g1, g2] = cats[0]!.valeurs;
  const s = await m.depot(MP3(1), 'Taverne');
  let v = modifierSon(m.db, m.a, m.u.id, s.cle, { version: s.version, etiquettes: { Genre: [g1!, g2!] } });
  assert.deepEqual(v.etiquettes, { Genre: [g1, g2] });
  v = modifierSon(m.db, m.a, m.u.id, s.cle, { version: v.version, etiquettes: { Genre: [g2!] } });
  assert.deepEqual(v.etiquettes, { Genre: [g2] });
  for (const mauvais of [{ Genre: ['Inconnue'] }, { Nope: [g1!] }]) {
    const e = await err(() => modifierSon(m.db, m.a, m.u.id, s.cle, { version: v.version, etiquettes: mauvais }));
    assert.equal(e?.code, 'invalide');
    assert.equal(e?.champ, 'etiquettes');
  }
  assert.deepEqual(lireSon(m.db, m.a, m.u.id, s.cle).etiquettes, { Genre: [g2] });
  // empty object clears
  v = modifierSon(m.db, m.a, m.u.id, s.cle, { version: v.version, etiquettes: {} });
  assert.deepEqual(v.etiquettes, {});
});

test('étiquettes propres : rognées, doublons ignorés, 41 caractères ou vide → invalide, 40 passe, remplace', async () => {
  const m = monde();
  const s = await m.depot(MP3(1), 'Taverne');
  const v = modifierBibliotheque(m.db, m.a, m.u.id, s.cle, { etiquettesPropres: ['  pluie ', 'pluie', 'Vent'] });
  assert.deepEqual(v.etiquettesPropres, ['pluie', 'Vent']);
  assert.deepEqual(modifierBibliotheque(m.db, m.a, m.u.id, s.cle, { etiquettesPropres: ['x'.repeat(40)] }).etiquettesPropres, ['x'.repeat(40)]);
  for (const mauvais of [['x'.repeat(41)], [''], ['   '], ['ok', '']]) {
    const e = await err(() => modifierBibliotheque(m.db, m.a, m.u.id, s.cle, { etiquettesPropres: mauvais }));
    assert.equal(e?.code, 'invalide');
    assert.equal(e?.champ, 'etiquettesPropres');
  }
  assert.deepEqual(lireSon(m.db, m.a, m.u.id, s.cle).etiquettesPropres, ['x'.repeat(40)]);
});

test('filtres de listerSons : exactement les sons attendus', async () => {
  const m = monde();
  const cats = lireCategoriesSons(m.db);
  const [g1, g2] = cats[0]!.valeurs;
  const [e1, e2] = cats[1]!.valeurs;
  const A = await m.depot(MP3(1), 'Alpha', { type: 'fond', source: 'Pack1' });
  const B = await m.depot(MP3(2), 'Beta', { type: 'bruitage', source: 'Pack2' });
  const C = await m.depot(MP3(3), 'Gamma', { type: 'fond' });
  const D = await m.depot(MP3(4), 'Delta', { type: 'fond' });
  modifierSon(m.db, m.a, m.u.id, A.cle, { version: A.version, etiquettes: { Genre: [g1!], Émotion: [e1!] }, boucleSansCouture: true, ecoute: true });
  modifierSon(m.db, m.a, m.u.id, B.cle, { version: B.version, etiquettes: { Genre: [g2!], Émotion: [e1!] } });
  modifierSon(m.db, m.a, m.u.id, C.cle, { version: C.version, etiquettes: { Genre: [g1!] } });
  modifierBibliotheque(m.db, m.a, m.u.id, A.cle, { etiquettesPropres: ['pluie', 'nuit'] });
  modifierBibliotheque(m.db, m.a, m.u.id, B.cle, { etiquettesPropres: ['pluie'] });
  const f = (x: object) => noms(listerSons(m.db, m.a, m.u.id, x));
  assert.deepEqual(f({}), ['Alpha', 'Beta', 'Delta', 'Gamma']);
  assert.deepEqual(f({ type: 'bruitage' }), ['Beta']);
  assert.deepEqual(f({ etiquettes: { Genre: [g1!] } }), ['Alpha', 'Gamma']);
  assert.deepEqual(f({ etiquettes: { Genre: [g1!, g2!] } }), ['Alpha', 'Beta', 'Gamma']);
  assert.deepEqual(f({ etiquettes: { Genre: [g1!, g2!], Émotion: [e1!] } }), ['Alpha', 'Beta']);
  assert.deepEqual(f({ etiquettes: { Genre: [g1!], Émotion: [e1!] } }), ['Alpha']);
  assert.deepEqual(f({ sansEtiquetteDans: ['Émotion'] }), ['Delta', 'Gamma']);
  assert.deepEqual(f({ sansEtiquetteDans: ['Genre', 'Émotion'] }), ['Delta']);
  assert.deepEqual(f({ etiquettesPropres: ['pluie'] }), ['Alpha', 'Beta']);
  assert.deepEqual(f({ etiquettesPropres: ['Pluie', 'nuit'] }), ['Alpha']);
  assert.deepEqual(f({ source: 'pack2' }), ['Beta']);
  assert.deepEqual(f({ boucleSansCouture: true }), ['Alpha']);
  assert.deepEqual(f({ ecoute: true }), ['Alpha']);
  assert.deepEqual(f({ ecoute: false }), ['Beta', 'Delta', 'Gamma']);
  assert.deepEqual(f({ depuis: '2999-01-01' }), []);
  assert.deepEqual(f({ depuis: '2000-01-01' }), ['Alpha', 'Beta', 'Delta', 'Gamma']);
  assert.deepEqual(f({ type: 'fond', etiquettes: { Genre: [g1!] }, sansEtiquetteDans: ['Émotion'] }), ['Gamma']);
  const e = await err(() => listerSons(m.db, m.a, m.u.id, { etiquettes: { Nope: ['x'] } }));
  assert.equal(e?.code, 'invalide');
});

test('« Écouté » et « Privé » : écrits par modifierSon et font avancer la version', async () => {
  const m = monde();
  const s = await m.depot(MP3(1), 'Taverne');
  const v = modifierSon(m.db, m.a, m.u.id, s.cle, { version: s.version, ecoute: true, prive: true });
  assert.equal(v.ecoute, true);
  assert.equal(v.prive, true);
  assert.equal(v.version, s.version + 1);
});

test('texte libre : nom, description, Notes ; un joueur ne trouve pas un mot présent seulement dans un bloc MJ, et lit les Notes sans le bloc', async () => {
  const m = monde();
  const s = await m.depot(MP3(1), 'Taverne');
  const t = await m.depot(MP3(2), 'Forge', { description: 'marteau' });
  modifierBibliotheque(m.db, m.a, m.u.id, s.cle, { notes: 'Ambiance publique.\n\n:::mj\nZibeline cachée\n:::\n' });
  const mots = (acteur: { compteId: number }, texte: string) => noms(listerSons(m.db, acteur, m.u.id, { texte }));
  assert.deepEqual(mots(m.a, 'zibeline'), ['Taverne']);
  assert.deepEqual(mots(m.l, 'zibeline'), []);
  assert.deepEqual(mots(m.l, 'publique'), ['Taverne']);
  assert.deepEqual(mots(m.a, 'marteau'), ['Forge']);
  assert.deepEqual(mots(m.l, 'taver'), ['Taverne']);
  assert.deepEqual(mots(m.a, '"') , []);
  assert.deepEqual(mots(m.a, 'NEAR(a b) OR *'), []);
  assert.deepEqual(mots(m.a, '   '), ['Forge', 'Taverne']);
  const vue = lireSon(m.db, m.l, m.u.id, s.cle);
  assert.ok(vue.notesHtml.includes('publique'));
  assert.ok(!vue.notesHtml.includes('Zibeline'));
  assert.equal(vue.notes, undefined);
  assert.ok(!JSON.stringify(vue).includes('Zibeline'));
  assert.ok(!JSON.stringify(listerSons(m.db, m.l, m.u.id)).includes('Zibeline'));
  assert.ok(lireSon(m.db, m.a, m.u.id, s.cle).notes?.includes('Zibeline'));
  // changing the notes drops the old words from the index
  modifierBibliotheque(m.db, m.a, m.u.id, s.cle, { notes: 'Autre chose' });
  assert.deepEqual(mots(m.a, 'zibeline'), []);
  void t;
});

test('Notes : un MJ en mode joueur et un joueur ne reçoivent jamais la source ; filtre écouté d’un joueur ignoré', async () => {
  const m = monde();
  const s = await m.depot(MP3(1), 'Taverne');
  modifierBibliotheque(m.db, m.a, m.u.id, s.cle, { notes: ':::mj\nSecretMJ\n:::\nOK' });
  const mode = { compteId: m.a.compteId, modeJoueur: true };
  const v = lireSon(m.db, mode, m.u.id, s.cle);
  assert.equal(v.notes, undefined);
  assert.ok(!v.notesHtml.includes('SecretMJ'));
  assert.deepEqual(noms(listerSons(m.db, mode, m.u.id, { texte: 'SecretMJ' })), []);
  modifierSon(m.db, m.a, m.u.id, s.cle, { version: s.version, ecoute: true });
  assert.deepEqual(noms(listerSons(m.db, m.l, m.u.id, { ecoute: false })), ['Taverne']);
});

test('droits : un joueur ne modifie ni la bibliothèque ni la partie commune ; un son MJ seul reste introuvable', async () => {
  const m = monde();
  const s = await m.depot(MP3(1), 'Taverne');
  const p = await m.depot(MP3(2), 'Prive', { visibilite: 'mj' });
  assert.equal((await err(() => modifierBibliotheque(m.db, m.l, m.u.id, s.cle, { notes: 'x' })))?.code, 'refuse');
  assert.equal((await err(() => modifierSon(m.db, m.l, m.u.id, s.cle, { version: s.version, nom: 'x' })))?.code, 'refuse');
  assert.equal((await err(() => modifierSon(m.db, m.l, m.u.id, p.cle, { version: p.version, nom: 'x' })))?.code, 'introuvable');
  assert.equal((await err(() => remplacerFichier(m.db, m.l, m.u.id, p.cle, p.version, flux(MP3(7)), m.racine)))?.code, 'introuvable');
  assert.deepEqual(noms(listerSons(m.db, m.l, m.u.id, { texte: 'Prive' })), []);
});
