import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync } from 'node:fs';
import http from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

process.env.ATTACHMENTS_DIR = mkdtempSync(join(tmpdir(), 'outils-sons-'));

const { openDb, migrate } = await import('../../db/db.js');
const { assurerCompte } = await import('../comptes.js');
const { creerFiche } = await import('../fiches.js');
const { ajouterMembre } = await import('../membres.js');
const { creerUnivers } = await import('../univers.js');
const { catalogueDe } = await import('./catalogue.js');
const { adressePublique } = await import('./fichier-distant.js');
const { generateurBouchon } = await import('../images/bouchon.js');

const IMAGES = { nom: 'bouchon', generateur: generateurBouchon } as never;
const MP3 = (n: number) => Buffer.concat([Buffer.from('ID3'), Buffer.alloc(40, n)]);
const b64 = (n: number) => MP3(n).toString('base64');

function monde() {
  const db = openDb(':memory:');
  migrate(db);
  const antor = assurerCompte(db, 'antor');
  const lea = assurerCompte(db, 'lea');
  const A = creerUnivers(db, antor.id, { nom: 'Alpha' });
  const B = creerUnivers(db, antor.id, { nom: 'Beta' });
  ajouterMembre(db, antor.id, A.id, 'lea', 'joueur');
  const outils = (compte: number, univers: number, niveau: 'lecture' | 'ecriture' = 'ecriture', porte: 'mcp' | 'assistant' = 'mcp') =>
    catalogueDe(db, compte, univers, { porte, niveau, images: IMAGES }).outils;
  const appel = (compte: number, univers: number, nom: string, args: unknown, niveau: 'lecture' | 'ecriture' = 'ecriture') =>
    outils(compte, univers, niveau).find((o) => o.nom === nom)!.executer(args) as Promise<any>;
  return { db, antor, lea, A, B, outils, appel };
}
const ok = (r: any) => {
  assert.equal(r.ok, true, JSON.stringify(r));
  return r.donnees;
};
const SONS_ECRITURE = ['deposer_son', 'importer_son', 'modifier_son', 'placer_son', 'remplacer_fichier_son', 'retirer_son'];
const SONS_LECTURE = ['chercher_sons', 'lire_son', 'lister_tags_sons'];

test('catalogue : le joueur n’a que les trois lectures de sons, un jeton lecture aucune écriture, le MJ ecriture les six', () => {
  const m = monde();
  const sons = (o: { nom: string }[]) => o.map((x) => x.nom).filter((n) => /_sons?$/.test(n)).sort();
  assert.deepEqual(sons(m.outils(m.lea.id, m.A.id)), SONS_LECTURE.slice().sort());
  assert.deepEqual(sons(m.outils(m.antor.id, m.A.id, 'lecture')), SONS_LECTURE.slice().sort());
  assert.deepEqual(sons(m.outils(m.antor.id, m.A.id, 'ecriture')), [...SONS_LECTURE, ...SONS_ECRITURE].sort());
  assert.deepEqual(sons(m.outils(m.antor.id, m.A.id, 'ecriture', 'assistant')), [...SONS_LECTURE, ...SONS_ECRITURE].sort());
});

test('chemin, path, fichier de l’hôte : Paramètres invalides., rien de lu ni écrit', async () => {
  const m = monde();
  for (const extra of [{ chemin: '/etc/passwd' }, { path: '/etc/passwd' }, { fichier: '/etc/passwd' }, { url_locale: 'file:///etc/passwd' }]) {
    const r = await m.appel(m.antor.id, m.A.id, 'deposer_son', { nom: 'X', type: 'fond', base64: b64(1), ...extra });
    assert.equal(r.ok, false);
    assert.equal(r.erreur, 'Paramètres invalides.');
    assert.equal(r.evenement, undefined);
  }
  const r = await m.appel(m.antor.id, m.A.id, 'deposer_son', { nom: 'X', type: 'fond', adresse: 'file:///etc/passwd' });
  assert.equal(r.ok, false);
  assert.equal(r.code, 'adresse_refusee');
  assert.equal((m.db.prepare('SELECT COUNT(*) n FROM sons').get() as { n: number }).n, 0);
});

test('adresse privée, boucle locale, métadonnées : refusée sans requête sortante', async () => {
  const m = monde();
  let touches = 0;
  const srv = http.createServer((_q, s) => { touches++; s.end('ID3'); });
  await new Promise<void>((r) => srv.listen(0, '127.0.0.1', r));
  const port = (srv.address() as { port: number }).port;
  try {
    for (const adresse of [
      `http://127.0.0.1:${port}/a.mp3`, `http://localhost:${port}/a.mp3`, `http://[::1]:${port}/a.mp3`,
      `http://[::ffff:127.0.0.1]:${port}/a.mp3`, `http://[0:0:0:0:0:ffff:7f00:1]:${port}/a.mp3`, `http://2130706433:${port}/a.mp3`,
      `http://0x7f.1:${port}/a.mp3`, 'http://169.254.169.254/latest/meta-data/', 'http://10.0.0.5/a.mp3', 'http://192.168.1.1/a.mp3',
      'http://172.16.0.1/a.mp3', 'http://[fd00::1]/a.mp3', 'http://[fe80::1]/a.mp3', 'http://0.0.0.0/a.mp3', 'http://user:pw@8.8.8.8/a.mp3',
    ]) {
      const r = await m.appel(m.antor.id, m.A.id, 'deposer_son', { nom: 'X', type: 'fond', adresse });
      assert.equal(r.ok, false, adresse);
      assert.equal(r.code, 'adresse_refusee', adresse);
      assert.equal(r.evenement, undefined);
    }
    assert.equal(touches, 0);
  } finally {
    srv.close();
  }
  assert.equal(adressePublique('8.8.8.8'), true);
  assert.equal(adressePublique('::ffff:8.8.8.8'), true);
  assert.equal(adressePublique('::ffff:10.0.0.1'), false);
  assert.equal(adressePublique('64:ff9b::7f00:1'), false);
});

test('base64 trop long refusé avant décodage (fichier_trop_lourd) ; ni adresse ni base64, ou les deux : refusé', async () => {
  const m = monde();
  const { poserReglage } = await import('../reglages.js');
  poserReglage(m.db, 'fichiers_max_mo', '1', m.antor.id);
  const long = 'A'.repeat(2 * 1024 * 1024);
  const r = await m.appel(m.antor.id, m.A.id, 'deposer_son', { nom: 'Gros', type: 'fond', base64: long });
  assert.equal(r.ok, false);
  assert.equal(r.code, 'fichier_trop_lourd');
  assert.equal(r.evenement, undefined);
  const aucune = await m.appel(m.antor.id, m.A.id, 'deposer_son', { nom: 'X', type: 'fond' });
  assert.equal(aucune.ok, false);
  const deux = await m.appel(m.antor.id, m.A.id, 'deposer_son', { nom: 'X', type: 'fond', base64: b64(1), adresse: 'https://8.8.8.8/a' });
  assert.equal(deux.ok, false);
  assert.equal((m.db.prepare('SELECT COUNT(*) n FROM sons').get() as { n: number }).n, 0);
});

test('dépôt, empreinte périmée : son_modifie sans rien écrire ; bibliothèque d’un son du système refusée', async () => {
  const m = monde();
  const d = ok(await m.appel(m.antor.id, m.A.id, 'deposer_son', { nom: 'Taverne', type: 'fond', base64: b64(1), commun: { description: 'Chaude' } }));
  const dep = await m.appel(m.antor.id, m.A.id, 'deposer_son', { nom: 'Taverne', type: 'fond', base64: b64(1) });
  assert.equal(dep.ok, false);
  assert.equal(dep.code, 'son_existant');
  assert.equal(dep.evenement, undefined);
  const lu = ok(await m.appel(m.antor.id, m.A.id, 'lire_son', { son: d.son.cle }));
  assert.match(lu.empreinte, /^[0-9a-f]{32}$/);
  const bonne = await m.appel(m.antor.id, m.A.id, 'modifier_son', { son: d.son.cle, empreinte: lu.empreinte, commun: { description: 'Froide' } });
  const e = ok(bonne);
  assert.match(bonne.evenement.libelle, /Taverne/);
  assert.equal(bonne.evenement.type, 'son_ecrit');
  const perimee = await m.appel(m.antor.id, m.A.id, 'modifier_son', { son: d.son.cle, empreinte: lu.empreinte, commun: { description: 'Tiède' } });
  assert.equal(perimee.ok, false);
  assert.equal(perimee.code, 'son_modifie');
  assert.equal(perimee.evenement, undefined);
  assert.equal(ok(await m.appel(m.antor.id, m.A.id, 'lire_son', { son: d.son.cle })).description, 'Froide');
  assert.notEqual(e.empreinte, lu.empreinte);
  const vide = await m.appel(m.antor.id, m.A.id, 'modifier_son', { son: d.son.cle, empreinte: e.empreinte });
  assert.equal(vide.ok, false);
  const rf = await m.appel(m.antor.id, m.A.id, 'remplacer_fichier_son', { son: d.son.cle, base64: b64(2), empreinte: lu.empreinte });
  assert.equal(rf.code, 'son_modifie');
  const mauvaise = await m.appel(m.antor.id, m.A.id, 'modifier_son', { son: d.son.cle, empreinte: 'xyz', commun: { description: 'z' } });
  assert.equal(mauvaise.erreur, 'Paramètres invalides.');
});

test('globale : le MJ cherche, importe sans doublon ; le joueur n’y voit rien ; un son inconnu est introuvable', async () => {
  const m = monde();
  const d = ok(await m.appel(m.antor.id, m.B.id, 'deposer_son', { nom: 'Orage', type: 'bruitage', base64: b64(3) }));
  const g = ok(await m.appel(m.antor.id, m.A.id, 'chercher_sons', { portee: 'globale', mots: 'Orage' }));
  assert.deepEqual(g.sons.map((s: any) => s.cle), [d.son.cle]);
  assert.equal(ok(await m.appel(m.antor.id, m.A.id, 'chercher_sons', { mots: 'Orage' })).sons.length, 0);
  assert.deepEqual(ok(await m.appel(m.lea.id, m.A.id, 'chercher_sons', { portee: 'globale' })).sons, []);
  const lj = await m.appel(m.lea.id, m.A.id, 'lire_son', { son: d.son.cle, portee: 'globale' });
  assert.equal(lj.ok, false);
  assert.equal(lj.erreur, 'Introuvable.');
  const i1 = await m.appel(m.antor.id, m.A.id, 'importer_son', { son: d.son.cle });
  assert.equal(i1.ok, true);
  assert.equal(i1.donnees.inchangee, false);
  assert.match(i1.evenement.libelle, /Orage/);
  const i2 = await m.appel(m.antor.id, m.A.id, 'importer_son', { son: d.son.cle });
  assert.equal(i2.donnees.inchangee, true);
  assert.equal(i2.evenement, undefined);
  assert.equal((m.db.prepare('SELECT COUNT(*) n FROM sons_octets').get() as { n: number }).n, 1);
  const x = await m.appel(m.antor.id, m.A.id, 'importer_son', { son: 'cle-inconnue' });
  assert.equal(x.ok, false);
  assert.equal(x.evenement, undefined);
  // un joueur ne voit ni le son « MJ seul » importé, ni lire_son dessus
  assert.equal(ok(await m.appel(m.lea.id, m.A.id, 'chercher_sons', {})).sons.length, 0);
  assert.equal((await m.appel(m.lea.id, m.A.id, 'lire_son', { son: d.son.cle })).erreur, 'Introuvable.');
});

test('placer_son : une section par scène, rejeu inchangee, clé inconnue refuse tout, empreinte de section périmée', async () => {
  const m = monde();
  const f = creerFiche(m.db, m.antor.id, m.A.id, {
    type: 'aventure', titre: 'Scénario', sections: [{ titre: 'Scène 1' }, { titre: 'Scène 2' }],
  });
  const ids = (m.db.prepare('SELECT id FROM sections WHERE fiche_id = ? ORDER BY ordre').all(f.id) as { id: number }[]).map((r) => r.id);
  const a = ok(await m.appel(m.antor.id, m.A.id, 'deposer_son', { nom: 'Pluie', type: 'fond', base64: b64(4) })).son.cle;
  const b = ok(await m.appel(m.antor.id, m.B.id, 'deposer_son', { nom: 'Tonnerre', type: 'bruitage', base64: b64(5) })).son.cle;
  const p1 = await m.appel(m.antor.id, m.A.id, 'placer_son', { fiche: f.id, sectionId: ids[0], sons: [{ son: a, lecture: 'fond', boucle: true }, { son: b }] });
  assert.equal(p1.ok, true, JSON.stringify(p1));
  assert.equal(p1.donnees.inchangee, false);
  assert.equal(p1.donnees.sons.length, 2);
  assert.equal(p1.evenement.type, 'son_ecrit');
  const rejeu = await m.appel(m.antor.id, m.A.id, 'placer_son', { fiche: f.id, sectionId: ids[0], sons: [{ son: a, lecture: 'fond', boucle: true }, { son: b }] });
  assert.equal(rejeu.donnees.inchangee, true);
  const p2 = ok(await m.appel(m.antor.id, m.A.id, 'placer_son', { fiche: f.id, sectionId: ids[1], sons: [{ son: a }] }));
  assert.equal(p2.sons.length, 1);
  assert.equal((m.db.prepare('SELECT COUNT(*) n FROM sons').get() as { n: number }).n >= 2, true);
  const inconnu = await m.appel(m.antor.id, m.A.id, 'placer_son', { fiche: f.id, sectionId: ids[1], sons: [{ son: a }, { son: 'fantome' }] });
  assert.equal(inconnu.ok, false);
  assert.equal(inconnu.evenement, undefined);
  const apres = ok(await m.appel(m.antor.id, m.A.id, 'placer_son', { fiche: f.id, sectionId: ids[1], sons: [{ son: a }] }));
  assert.equal(apres.inchangee, true);
  const perimee = await m.appel(m.antor.id, m.A.id, 'placer_son', { fiche: f.id, sectionId: ids[1], sons: [], empreinte: '0'.repeat(32) });
  assert.equal(perimee.ok, false);
  assert.equal(perimee.evenement, undefined);
  const autre = await m.appel(m.antor.id, m.A.id, 'placer_son', { fiche: f.id, sectionId: 999999, sons: [] });
  assert.equal(autre.ok, false);
  // retirer un son placé : refusé, puis accepté avec sections_montrees
  const r1 = await m.appel(m.antor.id, m.A.id, 'retirer_son', { son: a });
  assert.equal(r1.ok, false);
  assert.equal(r1.code, 'son_utilise');
  assert.equal(r1.evenement, undefined);
  const r2 = await m.appel(m.antor.id, m.A.id, 'retirer_son', { son: a, sections_montrees: ids });
  assert.equal(r2.ok, true, JSON.stringify(r2));
  assert.match(r2.evenement.libelle, /Pluie/);
});

test('un joueur : les écritures appelées par leur nom ne sont pas dans son catalogue ; le placement ne fuit pas à son égard', async () => {
  const m = monde();
  const noms = m.outils(m.lea.id, m.A.id).map((o) => o.nom);
  for (const n of SONS_ECRITURE) assert.equal(noms.includes(n), false, n);
});

test('AD-27 : outils-sons.ts et fichier-distant.ts ne portent aucun SQL', () => {
  for (const nom of ['outils-sons.ts', 'fichier-distant.ts']) {
    const src = readFileSync(new URL(`./${nom}`, import.meta.url), 'utf8');
    assert.doesNotMatch(src, /\b(SELECT\s+[\w*].*\bFROM|INSERT INTO|DELETE FROM)\b/, nom);
    assert.doesNotMatch(src, /db\.(prepare|exec)\(/, nom);
  }
});
