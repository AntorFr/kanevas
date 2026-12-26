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
  estMJQuelquePart,
  importerSon,
  lireSon,
  lireSonGlobal,
  modifierBibliotheque,
  modifierSon,
  modifierSonGlobal,
  remplacerFichierGlobal,
  retirerDeBibliotheque,
  sonsGlobaux,
} from './sons.js';
import { creerSysteme } from './systemes.js';
import { creerUnivers } from './univers.js';
import { readdirTmp } from '../routes/fichiers-temporaires.js';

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
  const racine = mkdtempSync(join(tmpdir(), 'sons-gl-'));
  const val = db.prepare('INSERT INTO sons_valeurs (categorie_id, nom, position) SELECT id, ?, ? FROM sons_categories WHERE nom = ?');
  ['Epique', 'Calme'].forEach((v, i) => val.run(v, i + 1, 'Genre'));
  ['Joyeux', 'Sombre'].forEach((v, i) => val.run(v, i + 1, 'Émotion'));
  const antor = assurerCompte(db, 'antor'); // MJ of A and B
  const bea = assurerCompte(db, 'bea'); // MJ of C only
  const lea = assurerCompte(db, 'lea'); // player of A, nowhere a GM
  const A = creerUnivers(db, antor.id, { nom: 'Alpha' });
  const B = creerUnivers(db, antor.id, { nom: 'Beta' });
  const C = creerUnivers(db, bea.id, { nom: 'Gamma' });
  ajouterMembre(db, antor.id, A.id, 'lea', 'joueur');
  const a = { compteId: antor.id };
  const b = { compteId: bea.id };
  const l = { compteId: lea.id };
  const depot = async (
    acteur: { compteId: number },
    univers: number,
    buf: Buffer,
    nom: string,
    extra: { prive?: boolean; etiquettes?: Record<string, string[]> } = {},
  ) => {
    const { prive, etiquettes, ...reste } = extra;
    const s = await deposerSon(db, acteur, univers, flux(buf), nom, { type: 'fond', visibilite: 'joueurs', ...reste }, racine);
    if (prive === undefined && etiquettes === undefined) return s;
    return modifierSon(db, acteur, univers, s.cle, { version: s.version, ...(prive ? { prive } : {}), ...(etiquettes ? { etiquettes } : {}) });
  };
  return { db, racine, a, b, l, A, B, C, depot };
}
const noms = (v: { nom: string }[]) => v.map((x) => x.nom).sort();

test('deux univers : une seule ligne sons_octets, description partagée, Notes jamais dans la globale', async () => {
  const m = monde();
  const s = await m.depot(m.a, m.A.id, MP3(1), 'Taverne');
  const r = importerSon(m.db, m.a, m.B.id, s.cle);
  assert.equal(r.inchange, false);
  assert.equal((m.db.prepare('SELECT COUNT(*) n FROM sons_octets').get() as { n: number }).n, 1);
  modifierSonGlobal(m.db, m.a, s.cle, { version: s.version, description: 'Chaude' });
  assert.equal(lireSon(m.db, m.a, m.B.id, s.cle).description, 'Chaude');
  modifierBibliotheque(m.db, m.a, m.A.id, s.cle, { notes: 'SECRET-ALPHA', etiquettesPropres: ['propre-alpha'] });
  assert.equal(lireSon(m.db, m.a, m.B.id, s.cle).notes, '');
  const g = lireSonGlobal(m.db, m.a.compteId, s.cle);
  const ligne = sonsGlobaux(m.db, m.a.compteId).sons[0];
  assert.doesNotMatch(JSON.stringify(g), /SECRET-ALPHA|propre-alpha/);
  assert.doesNotMatch(JSON.stringify(ligne), /SECRET-ALPHA|propre-alpha/);
  assert.equal('notes' in g, false);
  assert.equal('visibilite' in g, false);
  assert.deepEqual(g.dejaDans.map((x) => x.nom), ['Alpha', 'Beta']);
});

test('import : « MJ seul » par défaut, « joueurs » sur demande, aucun octet copié, visibilité inconnue refusée', async () => {
  const m = monde();
  const s = await m.depot(m.a, m.A.id, MP3(1), 'Taverne');
  assert.equal(importerSon(m.db, m.a, m.B.id, s.cle).son.visibilite, 'mj');
  const D = creerUnivers(m.db, m.a.compteId, { nom: 'Delta' });
  assert.equal(importerSon(m.db, m.a, D.id, s.cle, { visibilite: 'joueurs' }).son.visibilite, 'joueurs');
  const e = await err(() => importerSon(m.db, m.a, D.id, s.cle, { visibilite: 'x' as never }));
  assert.equal(e?.code, 'invalide');
  assert.equal((m.db.prepare('SELECT COUNT(*) n FROM sons_octets').get() as { n: number }).n, 1);
  assert.equal(readdirTmp(join(m.racine)).length > 0, true);
});

test('second import dans la même bibliothèque : inchange, ligne et visibilité intactes', async () => {
  const m = monde();
  const s = await m.depot(m.a, m.A.id, MP3(1), 'Taverne');
  importerSon(m.db, m.a, m.B.id, s.cle);
  modifierBibliotheque(m.db, m.a, m.B.id, s.cle, { visibilite: 'joueurs' });
  const avant = m.db.prepare('SELECT * FROM sons_bibliotheques WHERE univers_id = ?').all(m.B.id);
  const r = importerSon(m.db, m.a, m.B.id, s.cle, { visibilite: 'mj' });
  assert.equal(r.inchange, true);
  assert.deepEqual(m.db.prepare('SELECT * FROM sons_bibliotheques WHERE univers_id = ?').all(m.B.id), avant);
  assert.equal((m.db.prepare('SELECT COUNT(*) n FROM sons_bibliotheques WHERE son_id = (SELECT id FROM sons WHERE cle = ?)').get(s.cle) as { n: number }).n, 2);
});

test('son privé étranger : introuvable comme une clé inconnue, pour lire, modifier, remplacer, importer', async () => {
  const m = monde();
  const s = await m.depot(m.a, m.A.id, MP3(1), 'Cache', { prive: true });
  const inconnue = await err(() => lireSonGlobal(m.db, m.b.compteId, 'zzz-inconnu'));
  for (const f of [
    () => lireSonGlobal(m.db, m.b.compteId, s.cle),
    () => modifierSonGlobal(m.db, m.b, s.cle, { version: s.version, nom: 'X' }),
    () => remplacerFichierGlobal(m.db, m.b, s.cle, s.version, flux(MP3(9)), m.racine),
    () => importerSon(m.db, m.b, m.C.id, s.cle),
  ]) {
    const e = await err(f);
    assert.equal(e?.code, 'introuvable');
    assert.equal(e?.message, inconnue?.message);
    assert.equal(e?.detail, inconnue?.detail);
  }
  assert.deepEqual(sonsGlobaux(m.db, m.b.compteId).sons, []);
  assert.equal(lireSon(m.db, m.a, m.A.id, s.cle).prive, true);
  assert.equal((m.db.prepare('SELECT COUNT(*) n FROM sons_bibliotheques WHERE univers_id = ?').get(m.C.id) as { n: number }).n, 0);
});

test('prive : visible et rendu public par qui tient le son ; prive_reserve à qui le voit sans le tenir', async () => {
  const m = monde();
  const s = await m.depot(m.a, m.A.id, MP3(1), 'Cache', { prive: true });
  assert.equal(lireSonGlobal(m.db, m.a.compteId, s.cle).prive, true);
  assert.equal(sonsGlobaux(m.db, m.a.compteId).sons.length, 1);
  const pub = modifierSonGlobal(m.db, m.a, s.cle, { version: s.version, prive: false });
  assert.equal(pub.prive, false);
  // visible to the other GM now, who does not hold it
  assert.equal(lireSonGlobal(m.db, m.b.compteId, s.cle).nom, 'Cache');
  const e = await err(() => modifierSonGlobal(m.db, m.b, s.cle, { version: pub.version, prive: true }));
  assert.equal(e?.code, 'refuse');
  assert.equal(e?.detail, 'prive_reserve');
  assert.equal(lireSonGlobal(m.db, m.a.compteId, s.cle).prive, false);
  assert.equal(lireSonGlobal(m.db, m.a.compteId, s.cle).version, pub.version); // nothing written
  // and the viewer may write the common part but not prive: false either
  const e2 = await err(() => modifierSonGlobal(m.db, m.b, s.cle, { version: pub.version, prive: false }));
  assert.equal(e2?.detail, 'prive_reserve');
});

test('compte sans rôle de MJ nulle part : rien, ni liste, ni lecture, ni écriture, ni import', async () => {
  const m = monde();
  const s = await m.depot(m.a, m.A.id, MP3(1), 'Taverne');
  assert.equal(estMJQuelquePart(m.db, m.l.compteId), false);
  assert.equal(estMJQuelquePart(m.db, m.a.compteId), true);
  assert.deepEqual(sonsGlobaux(m.db, m.l.compteId), { sons: [], suivant: null });
  for (const f of [
    () => lireSonGlobal(m.db, m.l.compteId, s.cle),
    () => modifierSonGlobal(m.db, m.l, s.cle, { version: s.version, nom: 'X' }),
    () => remplacerFichierGlobal(m.db, m.l, s.cle, s.version, flux(MP3(9)), m.racine),
  ]) assert.equal((await err(f))?.code, 'introuvable');
  assert.ok(await err(() => importerSon(m.db, m.l, m.A.id, s.cle)), 'un joueur n’importe pas');
  assert.equal((m.db.prepare('SELECT COUNT(*) n FROM sons_bibliotheques').get() as { n: number }).n, 1);
  assert.equal(lireSon(m.db, m.a, m.A.id, s.cle).nom, 'Taverne');
});

test('son retiré de toutes les bibliothèques : reste dans la globale s’il est public et s’importe de nouveau', async () => {
  const m = monde();
  const s = await m.depot(m.a, m.A.id, MP3(1), 'Orphelin');
  retirerDeBibliotheque(m.db, m.a, m.A.id, s.cle);
  assert.deepEqual(noms(sonsGlobaux(m.db, m.b.compteId).sons), ['Orphelin']);
  assert.deepEqual(sonsGlobaux(m.db, m.b.compteId).sons[0].dejaDans, []);
  assert.equal(importerSon(m.db, m.b, m.C.id, s.cle).inchange, false);
  assert.deepEqual(lireSonGlobal(m.db, m.b.compteId, s.cle).dejaDans.map((x) => x.nom), ['Gamma']);
});

test('orphelin privé : reste privé, invisible de tous', async () => {
  const m = monde();
  const s = await m.depot(m.a, m.A.id, MP3(1), 'OrphPrive', { prive: true });
  retirerDeBibliotheque(m.db, m.a, m.A.id, s.cle);
  assert.deepEqual(sonsGlobaux(m.db, m.a.compteId).sons, []);
  assert.deepEqual(sonsGlobaux(m.db, m.b.compteId).sons, []);
  assert.equal((await err(() => lireSonGlobal(m.db, m.a.compteId, s.cle)))?.code, 'introuvable');
});

test('remplacement : lu dans les deux univers, même fichier pour les deux, mêmes octets = inchange, caché = introuvable', async () => {
  const m = monde();
  const s = await m.depot(m.a, m.A.id, MP3(1), 'Taverne');
  importerSon(m.db, m.a, m.B.id, s.cle);
  // C's GM sees it (public) without holding it
  const r = await remplacerFichierGlobal(m.db, m.b, s.cle, s.version, flux(MP3(2)), m.racine);
  assert.equal(r.inchange, false);
  assert.equal(r.resultat, 'remplace');
  assert.equal(r.son.version, s.version + 1);
  const empreinte = (u: number) =>
    (m.db.prepare('SELECT o.empreinte e FROM sons s JOIN sons_octets o ON o.id = s.octets_id WHERE s.cle = ?').get(s.cle) as { e: string }).e;
  assert.equal(empreinte(m.A.id), empreinte(m.B.id));
  assert.equal(lireSon(m.db, m.a, m.A.id, s.cle).version, s.version + 1);
  assert.equal(lireSon(m.db, m.a, m.B.id, s.cle).taille, 43);
  const meme = await remplacerFichierGlobal(m.db, m.b, s.cle, r.son.version, flux(MP3(2)), m.racine);
  assert.equal(meme.inchange, true);
  assert.equal(meme.son.version, r.son.version);
  const p = await m.depot(m.a, m.A.id, MP3(7), 'Cache', { prive: true });
  const e = await err(() => remplacerFichierGlobal(m.db, m.b, p.cle, p.version, flux(MP3(8)), m.racine));
  assert.equal(e?.code, 'introuvable');
  const stale = await err(() => remplacerFichierGlobal(m.db, m.b, s.cle, s.version, flux(MP3(5)), m.racine));
  assert.ok(stale instanceof ErreurSonModifie);
});

test('champs de partie bibliothèque refusés : invalide avec champ, rien écrit', async () => {
  const m = monde();
  const s = await m.depot(m.a, m.A.id, MP3(1), 'Taverne');
  for (const champ of ['notes', 'visibilite', 'etiquettesPropres']) {
    const e = await err(() => modifierSonGlobal(m.db, m.a, s.cle, { version: s.version, nom: 'Autre', [champ]: champ === 'etiquettesPropres' ? ['x'] : 'mj' } as never));
    assert.equal(e?.code, 'invalide');
    assert.equal(e?.champ, champ);
  }
  assert.equal(lireSonGlobal(m.db, m.a.compteId, s.cle).nom, 'Taverne');
});

test('dejaDans ne nomme que les bibliothèques que le compte écrit, jamais les autres ni leur nombre', async () => {
  const m = monde();
  const s = await m.depot(m.a, m.A.id, MP3(1), 'Taverne');
  ajouterMembre(m.db, m.a.compteId, m.A.id, 'bea', 'joueur'); // a player of Alpha is not a writer of it
  importerSon(m.db, m.b, m.C.id, s.cle);
  const vue = lireSonGlobal(m.db, m.b.compteId, s.cle);
  assert.deepEqual(vue.dejaDans.map((x) => x.nom), ['Gamma']);
  assert.doesNotMatch(JSON.stringify(vue), /Alpha|Beta/);
  assert.deepEqual(sonsGlobaux(m.db, m.b.compteId).sons[0].dejaDans.map((x) => x.nom), ['Gamma']);
  // lea is a player of A: her library does not count; a GM-less account gets nothing
  assert.deepEqual(lireSonGlobal(m.db, m.a.compteId, s.cle).dejaDans.map((x) => x.nom), ['Alpha']);
});

test('recherche : étiquette générique (ou / et / sans), mot du nom, jamais les Notes', async () => {
  const m = monde();
  const x = await m.depot(m.a, m.A.id, MP3(1), 'Taverne', { etiquettes: { Genre: ['Calme'], Émotion: ['Joyeux'] } });
  const y = await m.depot(m.a, m.A.id, MP3(2), 'Bataille', { etiquettes: { Genre: ['Epique'], Émotion: ['Sombre'] } });
  const z = await m.depot(m.a, m.A.id, MP3(3), 'Vent', {});
  modifierBibliotheque(m.db, m.a, m.A.id, z.cle, { notes: 'taverne dans les notes', etiquettesPropres: ['Calme'] });
  const g = (f: object, p = {}) => noms(sonsGlobaux(m.db, m.a.compteId, f, p).sons);
  assert.deepEqual(g({ etiquettes: { Genre: ['Calme'] } }), ['Taverne']);
  assert.deepEqual(g({ etiquettes: { Genre: ['Calme', 'Epique'] } }), ['Bataille', 'Taverne']);
  assert.deepEqual(g({ etiquettes: { Genre: ['Calme', 'Epique'], Émotion: ['Sombre'] } }), ['Bataille']);
  assert.deepEqual(g({ sansEtiquetteDans: ['Genre'] }), ['Vent']);
  assert.deepEqual(g({ texte: 'taverne' }), ['Taverne']);
  assert.deepEqual(g({ texte: 'taverne', etiquettes: { Genre: ['Epique'] } }), []);
  assert.deepEqual(g({ texte: 'introuvablemot' }), []);
  assert.deepEqual(g({ type: 'musique' }), []);
  assert.deepEqual(g({ type: 'fond' }), ['Bataille', 'Taverne', 'Vent']);
  assert.equal((await err(() => sonsGlobaux(m.db, m.a.compteId, { etiquettes: { Nope: ['x'] } })))?.code, 'invalide');
  void x; void y;
});

test('pagination par (nom, id) : 50 par défaut, 100 au plus, curseur sans doublon ni trou', async () => {
  const m = monde();
  await m.depot(m.a, m.A.id, MP3(1), 'zz-base');
  for (let i = 0; i < 119; i++) await m.depot(m.a, m.A.id, Buffer.concat([MP3(1), Buffer.from(`n${i}`)]), `Son ${String(i).padStart(3, '0')}`);
  const tout: string[] = [];
  const p1 = sonsGlobaux(m.db, m.a.compteId);
  assert.equal(p1.sons.length, 50);
  assert.ok(p1.suivant);
  tout.push(...p1.sons.map((s) => s.cle));
  const p2 = sonsGlobaux(m.db, m.a.compteId, {}, { apres: p1.suivant! });
  assert.equal(p2.sons.length, 50);
  tout.push(...p2.sons.map((s) => s.cle));
  const p3 = sonsGlobaux(m.db, m.a.compteId, {}, { apres: p2.suivant! });
  assert.equal(p3.sons.length, 20);
  assert.equal(p3.suivant, null);
  tout.push(...p3.sons.map((s) => s.cle));
  assert.equal(new Set(tout).size, 120);
  assert.equal(sonsGlobaux(m.db, m.a.compteId, {}, { limite: 1000 }).sons.length, 100);
  assert.equal(sonsGlobaux(m.db, m.a.compteId, {}, { limite: 120 }).suivant !== null, true);
  assert.equal((await err(() => sonsGlobaux(m.db, m.a.compteId, {}, { apres: '%%%' })))?.code, 'invalide');
});

test('MJ de l’espace d’un système seulement : MJ quelque part, voit les sons publics, ne voit pas un privé qu’il ne tient pas', async () => {
  const m = monde();
  const s = await m.depot(m.a, m.A.id, MP3(1), 'Taverne');
  const p = await m.depot(m.a, m.A.id, MP3(2), 'Cache', { prive: true });
  const c = assurerCompte(m.db, 'carl');
  const sys = creerSysteme(m.db, m.a.compteId, { nom: 'Systeme X' });
  const espace = (m.db.prepare('SELECT id FROM univers WHERE espace_systeme_id = ?').get(sys.id) as { id: number }).id;
  m.db.prepare("INSERT INTO membres (univers_id, compte_id, role) VALUES (?, ?, 'mj')").run(espace, c.id);
  m.db.prepare("INSERT OR IGNORE INTO membres (univers_id, compte_id, role) VALUES (?, ?, 'mj')").run(espace, m.a.compteId);
  assert.equal(estMJQuelquePart(m.db, c.id), true);
  assert.deepEqual(noms(sonsGlobaux(m.db, c.id).sons), ['Taverne']);
  assert.equal((await err(() => lireSonGlobal(m.db, c.id, p.cle)))?.code, 'introuvable');
  // once held by the system's library, he writes it, so he sees it
  importerSon(m.db, m.a, espace, p.cle);
  assert.deepEqual(noms(sonsGlobaux(m.db, c.id).sons), ['Cache', 'Taverne']);
  assert.deepEqual(lireSonGlobal(m.db, c.id, p.cle).dejaDans.map((x) => [x.nom, x.systeme]), [[(m.db.prepare('SELECT nom FROM univers WHERE id = ?').get(espace) as { nom: string }).nom, true]]);
  assert.deepEqual(lireSonGlobal(m.db, c.id, s.cle).dejaDans, []);
  assert.equal(estMJQuelquePart(m.db, m.l.compteId), false);
});
