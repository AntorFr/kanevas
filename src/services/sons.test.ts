import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { test } from 'node:test';

import { migrate, openDb, type Db } from '../db/db.js';
import { assurerCompte } from './comptes.js';
import { ErreurService } from './erreurs.js';
import { poserReglage } from './reglages.js';
import { ajouterMembre } from './membres.js';
import {
  deposerSon,
  ErreurSonExistant,
  listerSons,
  lireSon,
  modifierBibliotheque,
  modifierSon,
  retirerDeBibliotheque,
} from './sons.js';
import { creerEtRattacherSysteme } from './systemes.js';
import { creerUnivers, supprimerUnivers } from './univers.js';
import { readdirTmp } from '../routes/fichiers-temporaires.js';

const MP3 = (n: number) => Buffer.concat([Buffer.from('ID3'), Buffer.alloc(40, n)]);
const OGG = Buffer.concat([Buffer.from('OggS'), Buffer.alloc(40, 7)]);
const FLAC = Buffer.concat([Buffer.from('fLaC'), Buffer.alloc(40, 7)]);
const WAV = Buffer.concat([Buffer.from('RIFF'), Buffer.alloc(4), Buffer.from('WAVE'), Buffer.alloc(40, 7)]);
const M4A = Buffer.concat([Buffer.alloc(4), Buffer.from('ftypM4A '), Buffer.alloc(40, 7)]);
const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(40)]);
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
const nb = (db: Db, t: string) => (db.prepare(`SELECT count(*) n FROM ${t}`).get() as { n: number }).n;
const fichiers = (r: string) => readdirTmp(r).filter((f) => f !== 'tmp');

function monde() {
  const db = openDb(':memory:');
  migrate(db);
  const racine = mkdtempSync(join(tmpdir(), 'sons-'));
  const antor = assurerCompte(db, 'antor');
  const lea = assurerCompte(db, 'lea');
  const zoe = assurerCompte(db, 'zoe');
  const u = creerUnivers(db, antor.id, { nom: 'Lame' });
  const u2 = creerUnivers(db, antor.id, { nom: 'Autre' });
  ajouterMembre(db, antor.id, u.id, 'lea', 'joueur');
  const a = { compteId: antor.id };
  const l = { compteId: lea.id };
  const z = { compteId: zoe.id };
  return { db, racine, antor, lea, zoe, u, u2, a, l, z };
}
type M = ReturnType<typeof monde>;
const depot = (m: M, b: Buffer, nom = 'Taverne', extra: object = {}, univers = m.u.id) =>
  deposerSon(m.db, m.a, univers, flux(b), nom, { type: 'fond', ...extra }, m.racine);

test('dépôt : crée le son, sa ligne de bibliothèque « MJ seul » par défaut et un fichier', async () => {
  const m = monde();
  const s = await depot(m, MP3(1), 'La Taverne');
  assert.equal(s.nom, 'La Taverne');
  assert.equal(s.cle, 'la-taverne');
  assert.equal(s.format, 'mp3');
  assert.equal(s.visibilite, 'mj');
  assert.equal(nb(m.db, 'sons'), 1);
  assert.equal(nb(m.db, 'sons_bibliotheques'), 1);
  assert.equal(nb(m.db, 'sons_octets'), 1);
  assert.equal(fichiers(m.racine).length, 1);
});

test('format : mp3, ogg, flac, wav et m4a reconnus par les octets, le nom et le type déclaré n’y font rien', async () => {
  const m = monde();
  const attendus: [Buffer, string][] = [[MP3(1), 'mp3'], [OGG, 'ogg'], [FLAC, 'flac'], [WAV, 'wav'], [M4A, 'm4a']];
  for (const [b, f] of attendus) assert.equal((await depot(m, b, `Son ${f}.png`)).format, f);
});

test('format_inconnu : des octets qui ne sont pas de l’audio, rien n’est créé ni laissé sur le disque', async () => {
  const m = monde();
  const e = await err(() => depot(m, PNG, 'faux.mp3'));
  assert.equal(e?.code, 'invalide');
  assert.equal(e?.detail, 'format_inconnu');
  assert.equal(nb(m.db, 'sons'), 0);
  assert.equal(nb(m.db, 'sons_octets'), 0);
  assert.deepEqual(fichiers(m.racine), []);
  assert.deepEqual(readdirTmp(join(m.racine, 'tmp')), []);
});

test('fichier vide : refusé, rien créé', async () => {
  const m = monde();
  const e = await err(() => depot(m, Buffer.alloc(0)));
  assert.equal(e?.code, 'invalide');
  assert.equal(nb(m.db, 'sons'), 0);
  assert.deepEqual(fichiers(m.racine), []);
});

test('nom et type invalides : refusés avec leur champ, rien créé', async () => {
  const m = monde();
  assert.equal((await err(() => depot(m, MP3(1), '   ')))?.champ, 'nom');
  assert.equal((await err(() => depot(m, MP3(1), 'x'.repeat(201))))?.champ, 'nom');
  assert.equal((await err(() => depot(m, MP3(1), 'ok', { type: 'cri' })))?.champ, 'type');
  assert.equal((await err(() => depot(m, MP3(1), 'ok', { visibilite: 'tous' })))?.champ, 'visibilite');
  assert.equal(nb(m.db, 'sons'), 0);
  assert.deepEqual(fichiers(m.racine), []);
});

test('droits du dépôt : un joueur est refusé, un inconnu ne voit pas l’univers, un MJ en mode joueur est refusé', async () => {
  const m = monde();
  assert.equal((await err(() => deposerSon(m.db, m.l, m.u.id, flux(MP3(1)), 'x', { type: 'fond' }, m.racine)))?.code, 'refuse');
  assert.equal((await err(() => deposerSon(m.db, m.z, m.u.id, flux(MP3(1)), 'x', { type: 'fond' }, m.racine)))?.code, 'introuvable');
  const mode = { compteId: m.antor.id, modeJoueur: true };
  assert.equal((await err(() => deposerSon(m.db, mode, m.u.id, flux(MP3(1)), 'x', { type: 'fond' }, m.racine)))?.code, 'refuse');
  assert.equal(nb(m.db, 'sons'), 0);
  assert.deepEqual(fichiers(m.racine), []);
});

test('même nom : deux sons, deux clés distinctes', async () => {
  const m = monde();
  const a = await depot(m, MP3(1), 'Pluie');
  const b = await depot(m, MP3(2), 'Pluie');
  assert.notEqual(a.cle, b.cle);
});

test('son_existant : mêmes octets, autre nom, le premier visible du déposant → refus avec la clé, rien créé', async () => {
  const m = monde();
  const a = await depot(m, MP3(1), 'Taverne');
  const e = await err(() => depot(m, MP3(1), 'Autre nom'));
  assert.ok(e instanceof ErreurSonExistant);
  assert.equal(e.code, 'conflit');
  assert.equal(e.detail, 'son_existant');
  assert.equal(e.cle, a.cle);
  assert.equal(nb(m.db, 'sons'), 1);
  assert.equal(nb(m.db, 'sons_octets'), 1);
  assert.equal(fichiers(m.racine).length, 1);
  assert.deepEqual(readdirTmp(join(m.racine, 'tmp')), []);
});

test('mêmes octets dans un autre univers du MJ : son_existant avec la clé du premier (règle 6), rien déposé', async () => {
  const m = monde();
  const a = await depot(m, MP3(1), 'Taverne');
  const e = await err(() => depot(m, MP3(1), 'Taverne bis', {}, m.u2.id));
  assert.ok(e instanceof ErreurSonExistant);
  assert.equal(e.detail, 'son_existant');
  assert.equal(e.cle, a.cle);
  assert.equal(nb(m.db, 'sons'), 1);
  assert.equal(nb(m.db, 'sons_octets'), 1);
  assert.equal(fichiers(m.racine).length, 1);
});

test('son_existant sans fuite : un son « MJ seul » vu par le déposant seulement comme joueur ailleurs → son neuf, aucune clé', async () => {
  const m = monde();
  const prive = await depot(m, MP3(1), 'Prive'); // « MJ seul » in u, where Léa is a player
  const uLea = creerUnivers(m.db, m.lea.id, { nom: 'Chez Léa' });
  const mien = await deposerSon(m.db, m.l, uLea.id, flux(MP3(1)), 'Le mien', { type: 'fond' }, m.racine);
  assert.notEqual(mien.cle, prive.cle);
  assert.equal(nb(m.db, 'sons'), 2);
  assert.equal(nb(m.db, 'sons_octets'), 1);
  // …but once opened to players in u, Léa sees it there and is told
  await modifierBibliotheque(m.db, m.a, m.u.id, prive.cle, { visibilite: 'joueurs' });
  const e = await err(() => deposerSon(m.db, m.l, uLea.id, flux(MP3(1)), 'Encore', { type: 'fond' }, m.racine));
  assert.equal(e?.detail, 'son_existant');
});

test('son_existant sans fuite : le son identique n’est pas visible du déposant → son neuf, octets partagés, réponse sans clé', async () => {
  const m = monde();
  const autreMj = assurerCompte(m.db, 'autre');
  const v = creerUnivers(m.db, autreMj.id, { nom: 'Voisin' });
  const secret = await deposerSon(m.db, { compteId: autreMj.id }, v.id, flux(MP3(1)), 'Secret du voisin', { type: 'fond', visibilite: 'joueurs' }, m.racine);
  const mien = await depot(m, MP3(1), 'Le mien');
  assert.notEqual(mien.cle, secret.cle);
  assert.equal(nb(m.db, 'sons'), 2);
  assert.equal(nb(m.db, 'sons_octets'), 1);
  assert.equal(fichiers(m.racine).length, 1);
  // le son du voisin reste introuvable pour moi
  assert.equal((await err(() => lireSon(m.db, m.a, m.u.id, secret.cle)))?.code, 'introuvable');
});

test('son_existant : un son identique « MJ seul » reste visible du MJ qui dépose (règle 1) mais le doublon d’un joueur n’existe pas', async () => {
  const m = monde();
  await depot(m, MP3(1), 'Caché', { visibilite: 'mj' });
  const e = await err(() => depot(m, MP3(1), 'Doublon'));
  assert.equal(e?.detail, 'son_existant');
});

test('lecture : un joueur ne lit pas un son « MJ seul » — introuvable, comme une clé inconnue — mais lit un son ouvert', async () => {
  const m = monde();
  const prive = await depot(m, MP3(1), 'Prive');
  const ouvert = await depot(m, MP3(2), 'Ouvert', { visibilite: 'joueurs' });
  const e1 = await err(() => lireSon(m.db, m.l, m.u.id, prive.cle));
  const e2 = await err(() => lireSon(m.db, m.l, m.u.id, 'cle-inconnue'));
  assert.equal(e1?.code, 'introuvable');
  assert.equal(e2?.code, 'introuvable');
  assert.equal(e1?.message, e2?.message);
  assert.equal(lireSon(m.db, m.l, m.u.id, ouvert.cle).nom, 'Ouvert');
  assert.equal(lireSon(m.db, m.a, m.u.id, prive.cle).nom, 'Prive');
  assert.equal((await err(() => lireSon(m.db, m.z, m.u.id, ouvert.cle)))?.code, 'introuvable');
});

test('lecture : un MJ en mode joueur ne lit pas un son « MJ seul »', async () => {
  const m = monde();
  const prive = await depot(m, MP3(1), 'Prive');
  const mode = { compteId: m.antor.id, modeJoueur: true };
  assert.equal((await err(() => lireSon(m.db, mode, m.u.id, prive.cle)))?.code, 'introuvable');
  assert.deepEqual(listerSons(m.db, mode, m.u.id), []);
});

test('lecture : un son d’un autre univers n’est pas lu par la clé dans celui-ci', async () => {
  const m = monde();
  const s = await depot(m, MP3(1), 'Ailleurs', {}, m.u2.id);
  assert.equal((await err(() => lireSon(m.db, m.a, m.u.id, s.cle)))?.code, 'introuvable');
});

test('liste : par nom, un joueur ne reçoit que les sons ouverts, sans compte des cachés', async () => {
  const m = monde();
  await depot(m, MP3(1), 'Zèbre', { visibilite: 'joueurs' });
  await depot(m, MP3(2), 'Alpha', { visibilite: 'joueurs' });
  await depot(m, MP3(3), 'Mj', { visibilite: 'mj' });
  assert.deepEqual(listerSons(m.db, m.a, m.u.id).map((s) => s.nom), ['Alpha', 'Mj', 'Zèbre']);
  assert.deepEqual(listerSons(m.db, m.l, m.u.id).map((s) => s.nom), ['Alpha', 'Zèbre']);
  assert.equal((await err(() => listerSons(m.db, m.z, m.u.id)))?.code, 'introuvable');
});

test('un son dans deux bibliothèques partage sa partie commune : une modification se voit des deux, la visibilité reste propre', async () => {
  const m = monde();
  const s = await depot(m, MP3(1), 'Taverne', { visibilite: 'joueurs' });
  m.db
    .prepare("INSERT INTO sons_bibliotheques (son_id, univers_id, visibilite, ajoute_le) SELECT id, ?, 'mj', 'x' FROM sons WHERE cle = ?")
    .run(m.u2.id, s.cle);
  modifierSon(m.db, m.a, m.u.id, s.cle, { version: s.version, description: 'Bruit de fond' });
  assert.equal(lireSon(m.db, m.a, m.u2.id, s.cle).description, 'Bruit de fond');
  assert.equal(lireSon(m.db, m.a, m.u.id, s.cle).visibilite, 'joueurs');
  assert.equal(lireSon(m.db, m.a, m.u2.id, s.cle).visibilite, 'mj');
  assert.equal(nb(m.db, 'sons'), 1);
});

test('modification commune : version incrémentée, version périmée → son_modifie, joueur refusé, type invalide refusé', async () => {
  const m = monde();
  const s = await depot(m, MP3(1), 'Taverne', { visibilite: 'joueurs' });
  const v2 = modifierSon(m.db, m.a, m.u.id, s.cle, { version: 1, nom: 'Auberge', licence: 'CC0', boucleSansCouture: true });
  assert.equal(v2.version, 2);
  assert.equal(v2.nom, 'Auberge');
  assert.equal(v2.licence, 'CC0');
  assert.equal(v2.boucleSansCouture, true);
  assert.equal(v2.cle, s.cle, 'la clé ne bouge pas');
  const perime = await err(() => modifierSon(m.db, m.a, m.u.id, s.cle, { version: 1, nom: 'X' }));
  assert.equal(perime?.code, 'conflit');
  assert.equal(perime?.detail, 'son_modifie');
  assert.equal((await err(() => modifierSon(m.db, m.l, m.u.id, s.cle, { version: 2, nom: 'X' })))?.code, 'refuse');
  assert.equal((await err(() => modifierSon(m.db, m.a, m.u.id, s.cle, { version: 2, type: 'cri' as never })))?.champ, 'type');
  assert.equal((await err(() => modifierSon(m.db, m.a, m.u.id, s.cle, { version: 2, nom: '' })))?.champ, 'nom');
  assert.equal(lireSon(m.db, m.a, m.u.id, s.cle).version, 2);
});

test('modification : un joueur sur un son « MJ seul » reçoit introuvable, jamais refuse (pas de fuite d’existence)', async () => {
  const m = monde();
  const s = await depot(m, MP3(1), 'Prive');
  assert.equal((await err(() => modifierSon(m.db, m.l, m.u.id, s.cle, { version: 1, nom: 'X' })))?.code, 'introuvable');
  assert.equal((await err(() => modifierBibliotheque(m.db, m.l, m.u.id, s.cle, { visibilite: 'joueurs' })))?.code, 'introuvable');
  assert.equal((await err(() => retirerDeBibliotheque(m.db, m.l, m.u.id, s.cle)))?.code, 'introuvable');
});

test('partie bibliothèque : « Ouvert aux joueurs » puis « MJ seul » change ce que lit le joueur', async () => {
  const m = monde();
  const s = await depot(m, MP3(1), 'Taverne');
  assert.deepEqual(listerSons(m.db, m.l, m.u.id), []);
  assert.equal(modifierBibliotheque(m.db, m.a, m.u.id, s.cle, { visibilite: 'joueurs' }).visibilite, 'joueurs');
  assert.equal(listerSons(m.db, m.l, m.u.id).length, 1);
  modifierBibliotheque(m.db, m.a, m.u.id, s.cle, { visibilite: 'mj' });
  assert.deepEqual(listerSons(m.db, m.l, m.u.id), []);
  assert.equal((await err(() => modifierBibliotheque(m.db, m.a, m.u.id, s.cle, { visibilite: 'x' as never })))?.champ, 'visibilite');
  assert.equal((await err(() => modifierBibliotheque(m.db, m.l, m.u.id, s.cle, { visibilite: 'joueurs' }))) !== null, true);
});

test('retrait : la ligne de bibliothèque part, le son et son fichier restent, l’autre bibliothèque le garde', async () => {
  const m = monde();
  const s = await depot(m, MP3(1), 'Taverne', { visibilite: 'joueurs' });
  m.db
    .prepare("INSERT INTO sons_bibliotheques (son_id, univers_id, visibilite, ajoute_le) SELECT id, ?, 'mj', 'x' FROM sons WHERE cle = ?")
    .run(m.u2.id, s.cle);
  retirerDeBibliotheque(m.db, m.a, m.u.id, s.cle);
  assert.equal((await err(() => lireSon(m.db, m.a, m.u.id, s.cle)))?.code, 'introuvable');
  assert.equal(lireSon(m.db, m.a, m.u2.id, s.cle).nom, 'Taverne');
  assert.equal(nb(m.db, 'sons'), 1);
  assert.equal(fichiers(m.racine).length, 1);
  assert.equal((await err(() => retirerDeBibliotheque(m.db, m.l, m.u2.id, s.cle))) !== null, true);
});

test('supprimerUnivers : ses lignes de bibliothèque partent, le son d’un autre univers reste lisible', async () => {
  const m = monde();
  const s = await depot(m, MP3(1), 'Taverne');
  const t = await depot(m, MP3(2), 'Orage', {}, m.u2.id);
  supprimerUnivers(m.db, m.a, m.u.id, 'Lame');
  assert.equal(nb(m.db, 'sons_bibliotheques'), 1);
  assert.equal(lireSon(m.db, m.a, m.u2.id, t.cle).nom, 'Orage');
  assert.ok(s);
});

test('système : un univers rattaché lit les sons de l’espace du système selon la ligne du système, ne les écrit pas', async () => {
  const m = monde();
  const sys = creerEtRattacherSysteme(m.db, m.antor.id, m.u.id, { nom: 'Sys' });
  const espace = (m.db.prepare('SELECT id FROM univers WHERE espace_systeme_id = ?').get(sys.id) as { id: number }).id;
  m.db.prepare("INSERT INTO membres (univers_id, compte_id, role) VALUES (?, ?, 'mj')").run(espace, m.antor.id);
  const ouvert = await depot(m, MP3(1), 'Du système', { visibilite: 'joueurs' }, espace);
  const ferme = await depot(m, MP3(2), 'Du système fermé', { visibilite: 'mj' }, espace);
  assert.equal(lireSon(m.db, m.l, m.u.id, ouvert.cle).propre, false);
  assert.equal((await err(() => lireSon(m.db, m.l, m.u.id, ferme.cle)))?.code, 'introuvable');
  assert.equal(lireSon(m.db, m.a, m.u.id, ferme.cle).visibilite, 'mj');
  assert.equal((await err(() => retirerDeBibliotheque(m.db, m.a, m.u.id, ouvert.cle))) !== null, true);
  assert.equal((await err(() => modifierBibliotheque(m.db, m.a, m.u.id, ouvert.cle, { visibilite: 'mj' }))) !== null, true);
});

test('limite unique (B-135) : un dépôt au-dessus de fichiers_max_mo donne fichier_trop_lourd avec la limite, rien d’écrit ; relevée, il passe', async () => {
  const m = monde();
  poserReglage(m.db, 'fichiers_max_mo', '1', m.antor.id);
  const deux = Buffer.concat([MP3(1), Buffer.alloc(2 * 1024 * 1024, 5)]);
  const e = await err(() => depot(m, deux, 'Gros'));
  assert.ok(e);
  assert.equal(e.code, 'invalide');
  assert.equal(e.detail, 'fichier_trop_lourd');
  assert.equal((e as unknown as { limiteMo: number }).limiteMo, 1);
  assert.equal(nb(m.db, 'sons'), 0);
  assert.equal(fichiers(m.racine).length, 0);
  poserReglage(m.db, 'fichiers_max_mo', '3', m.antor.id);
  assert.equal((await depot(m, deux, 'Gros')).format, 'mp3');
});
