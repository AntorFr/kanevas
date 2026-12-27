import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { existsTmp, readdirTmp } from '../../routes/fichiers-temporaires.js';

// Exit criterion of kanevas-fiche-image-astre-serveur (AD-image-astre-1 to 4): « Illustrer la fiche » records the live image of a
// body on its sheet (nothing rendered, nothing in the library) and every read of a sheet resolves it under the reader's guards.
process.env.NODE_ENV = 'test';
delete process.env.KANEVAS_STUB;
const { migrate, openDb } = await import('../../db/db.js');
const { semerMondeOutilsSwn } = await import('../../outils/swn/monde-carte-spatiale.js');
const { viderCacheBlocs } = await import('./cache-blocs.js');
const { illustrationAstre, illustrerFiche } = await import('./illustration.js');
const E = await import('./ecriture-systeme.js');
const { lireFiche, listerFiches } = await import('../fiches.js');
const { choisirIllustration, retirerIllustration, poserIllustrationVivante } = await import('../fichiers.js');
const { attachmentsDir } = await import('../../config/env.js');

const q0 = JSON.parse(readFileSync(fileURLToPath(new URL('../../../rust/modules/coeur/tests/fixtures/generation-systemes.json', import.meta.url)), 'utf8')).systemes[0].entree as { q: number; r: number };
const octets = (aspect: string, cote: number) => new Uint8Array([82, 73, 70, 70, 4, 0, 0, 0, 87, 69, 66, 80, cote & 255, ...Buffer.from(aspect).subarray(0, 8)]);
const deps = () => ({ racine: mkdtempSync(join(tmpdir(), 'vivante-')), rendre: async (aspect: string, cote: number) => octets(aspect, cote), versionRendu: 1 });
const erreur = (f: () => unknown) => { try { f(); } catch (e: any) { return e; } return null; };

function monde() {
  const db = openDb(':memory:');
  migrate(db);
  assert.equal(semerMondeOutilsSwn(db), true);
  viderCacheBlocs();
  const q = (sql: string, ...a: unknown[]) => db.prepare(sql).all(...a) as any[];
  const cid = (u: string) => q('SELECT id FROM comptes WHERE username=?', u)[0].id as number;
  const univers = q('SELECT id FROM univers WHERE nom = ?', "Éneria d'essai")[0].id as number;
  const g = q('SELECT id FROM swn_galaxies WHERE univers_id = ?', univers)[0].id as number;
  db.prepare('UPDATE swn_galaxies SET visible = 1 WHERE id = ?').run(g);
  const a = (u: string, modeJoueur = false) => ({ compteId: cid(u), modeJoueur });
  const sid = db.prepare("INSERT INTO swn_systemes (galaxie_id, univers_id, cle, nom, q, r, taille, couleur, notes, secret, promu) VALUES (?,?,'s','S',?,?,0.75,'#8b9bf0','',0,0)")
    .run(g, univers, q0.q, q0.r).lastInsertRowid as number;
  const astre = (cle: string, nom: string | null, fiche: number | null) =>
    db.prepare("INSERT INTO swn_astres (systeme_id, cle, genre, type, orbite, heure, taille, aspect, nom, fiche_id) VALUES (?,?,'planete','rocheux',1,3,0.1,'{}',?,?)").run(sid, cle, nom, fiche).lastInsertRowid as number;
  const fiche = (titre: string, joueursLisent = true) => {
    const id = db.prepare("INSERT INTO fiches (cle, creee_via, univers_id, type, titre, charge, cree_le, modifie_le) VALUES ('k' || hex(randomblob(6)), 'ecran', ?, 'lieu', ?, '{}', 1, 1)").run(univers, titre).lastInsertRowid as number;
    db.prepare("INSERT INTO sections (cle, fiche_id, titre, ordre, contenu, modifie_le, joueurs_lisent) VALUES ('texte', ?, 'Texte', 1, '', '2026-01-01', ?)").run(id, joueursLisent ? 1 : 0);
    return id;
  };
  const lire = (u: string, f: number, modeJoueur = false) => lireFiche(db, a(u, modeJoueur), univers, f).illustration;
  const liste = (u: string, f: number) => listerFiches(db, a(u), univers, {}).fiches.find((x: any) => x.id === f)?.illustration;
  const ill = (f: number) => q('SELECT illustration_fichier_id i, illustration_outil o, illustration_ref r FROM fiches WHERE id = ?', f)[0] as { i: number | null; o: string | null; r: string | null };
  const adresse = (cle: string) => `/api/univers/${univers}/outils/swn/galaxie/galaxies/${g}/interieur/${q0.q}/${q0.r}/astres/${cle}/illustration`;
  const illustrer = (cle: string, u = 'antor') => illustrerFiche(db, a(u), univers, g, q0.q, q0.r, cle);
  return { db, univers, g, sid, a, astre, fiche, lire, liste, ill, adresse, illustrer, q };
}

test('« Illustrer la fiche » : aucune ligne fichiers ni octet sous ATTACHMENTS_DIR ; le MJ lit {vivante, adresse, nom}', () => {
  const w = monde();
  const f = w.fiche('Port');
  const id = w.astre('p1', 'Bellone', f);
  const fichiers = w.q('SELECT count(*) n FROM fichiers')[0].n;
  const disque = existsTmp(attachmentsDir) ? readdirTmp(attachmentsDir, { recursive: true }).length : 0;
  assert.deepEqual(w.illustrer('p1'), { ficheId: f, titre: 'Port' });
  assert.equal(w.q('SELECT count(*) n FROM fichiers')[0].n, fichiers);
  assert.equal(existsTmp(attachmentsDir) ? readdirTmp(attachmentsDir, { recursive: true }).length : 0, disque);
  assert.deepEqual(w.ill(f), { i: null, o: 'swn/galaxie', r: String(id) });
  assert.deepEqual(w.lire('antor', f), { vivante: true, adresse: w.adresse('p1'), nom: 'Bellone' });
  assert.deepEqual(w.liste('antor', f), { vivante: true, adresse: w.adresse('p1'), nom: 'Bellone' });
  // La joueuse qui lit tout (fiche, système, galaxie visibles) la voit aussi.
  assert.deepEqual(w.lire('lea', f), { vivante: true, adresse: w.adresse('p1'), nom: 'Bellone' });
});

test('corps sans nom : « Astre sans nom » ; clé à encoder : adresse encodée', () => {
  const w = monde();
  const f = w.fiche('Port');
  w.astre('p 1', null, f);
  w.illustrer('p 1');
  assert.deepEqual(w.lire('antor', f), { vivante: true, adresse: w.adresse('p%201'), nom: 'Astre sans nom' });
});

test('changer l’aspect de l’astre garde l’adresse et change l’ETag (ancien If-None-Match : 200, pas 304)', async () => {
  const w = monde();
  const f = w.fiche('Port');
  w.astre('p1', 'Bellone', f);
  w.illustrer('p1');
  const d = deps();
  const vue = () => illustrationAstre(w.db, w.a('antor'), w.univers, w.g, q0.q, q0.r, 'p1', 256, {}, d);
  const avant = await vue();
  assert.equal((await illustrationAstre(w.db, w.a('antor'), w.univers, w.g, q0.q, q0.r, 'p1', 256, { siEtag: avant.etag }, d)).octets, null, 'même aspect : 304');
  const adresse = (w.lire('antor', f) as any).adresse;
  const v = w.q('SELECT version FROM swn_astres WHERE cle = ?', 'p1')[0].version;
  const sv = w.q('SELECT version FROM swn_systemes WHERE id = ?', w.sid)[0].version;
  E.ancrer(w.db, w.a('antor'), w.univers, w.g, q0.q, q0.r, { versionSysteme: sv });
  const sv2 = w.q('SELECT version FROM swn_systemes WHERE id = ?', w.sid)[0].version;
  const v2 = w.q('SELECT version FROM swn_astres WHERE cle = ?', 'p1')[0].version ?? v;
  E.modifierAstre(w.db, w.a('antor'), w.univers, w.g, q0.q, q0.r, 'p1', { version: v2, aspect: { palette: ['#aa0000', '#00aa00', '#0000aa'] }, versionSysteme: sv2 } as any);
  assert.equal((w.lire('antor', f) as any).adresse, adresse, 'l’adresse ne bouge pas');
  const apres = await illustrationAstre(w.db, w.a('antor'), w.univers, w.g, q0.q, q0.r, 'p1', 256, { siEtag: avant.etag }, d);
  assert.notEqual(apres.octets, null, 'ancien If-None-Match : 200');
  assert.notEqual(apres.etag, avant.etag);
});

test('joueuse qui lit la fiche mais pas le système : null (lireFiche, listerFiches), comme une fiche sans illustration ; la route est introuvable', async () => {
  const w = monde();
  const f = w.fiche('Port');
  const nue = w.fiche('Nue');
  w.astre('p1', 'Bellone', f);
  w.illustrer('p1');
  const d = deps();
  for (const [nom, masquer] of [
    ['système masqué', () => w.db.prepare('UPDATE swn_systemes SET secret = 1').run()],
    ['galaxie non visible', () => { w.db.prepare('UPDATE swn_systemes SET secret = 0').run(); w.db.prepare('UPDATE swn_galaxies SET visible = 0').run(); }],
  ] as const) {
    masquer();
    assert.equal(w.lire('lea', f), w.lire('lea', nue), nom);
    assert.equal(w.lire('lea', f), null, nom);
    assert.equal(w.liste('lea', f), null, nom);
    assert.equal(w.liste('lea', nue), null, nom);
    let e: any = null;
    try { await illustrationAstre(w.db, w.a('lea'), w.univers, w.g, q0.q, q0.r, 'p1', 256, {}, d); } catch (x) { e = x; }
    assert.equal(e?.code, 'introuvable', nom);
    // Le MJ, lui, la voit toujours.
    assert.equal((w.lire('antor', f) as any).vivante, true, nom);
  }
});

test('délier l’astre : orpheline pour le MJ, null pour la joueuse ; relier : l’image revient ; relié à une autre fiche : orpheline', () => {
  const w = monde();
  const f = w.fiche('Port');
  const autre = w.fiche('Autre');
  w.astre('p1', 'Bellone', f);
  w.illustrer('p1');
  const lie = (ficheId: number | null) => w.db.prepare('UPDATE swn_astres SET fiche_id = ? WHERE cle = ?').run(ficheId, 'p1');
  lie(null);
  const orpheline = w.lire('antor', f) as any;
  assert.equal(orpheline.orpheline, true);
  assert.equal(typeof orpheline.message, 'string');
  assert.deepEqual(Object.keys(orpheline).sort(), ['message', 'orpheline']);
  assert.equal(w.lire('lea', f), null);
  assert.equal(w.liste('lea', f), null);
  assert.equal((w.liste('antor', f) as any).orpheline, true);
  assert.equal(w.lire('antor', f, true), null, 'MJ en mode joueur : comme un joueur');
  assert.deepEqual(w.ill(f).o, 'swn/galaxie', 'délier ne touche pas la paire');
  lie(autre);
  assert.equal((w.lire('antor', f) as any).orpheline, true, 'l’astre est lié à une autre fiche');
  assert.equal(w.lire('antor', autre), null, 'l’autre fiche n’a pas d’illustration');
  lie(f);
  assert.equal((w.lire('antor', f) as any).vivante, true);
  assert.equal((w.lire('lea', f) as any).vivante, true);
});

test('outil désactivé : orpheline pour le MJ, null pour la joueuse', () => {
  const w = monde();
  const f = w.fiche('Port');
  w.astre('p1', 'Bellone', f);
  w.illustrer('p1');
  assert.equal((w.lire('antor', f) as any).vivante, true);
  w.db.prepare('UPDATE outils_systeme SET active = 0 WHERE outil = ?').run('swn/galaxie');
  w.db.prepare("INSERT OR REPLACE INTO outils_univers (univers_id, outil, active, version_catalogue) VALUES (?, 'swn/galaxie', 0, '0')").run(w.univers);
  assert.equal((w.lire('antor', f) as any).orpheline, true);
  assert.equal(w.lire('lea', f), null);
});

test('référence qui ne désigne rien : orpheline / null, jamais une erreur ; astre d’un autre univers ou référence non numérique : rien', () => {
  const w = monde();
  const f = w.fiche('Port');
  for (const ref of ['999999', 'abc', '1e3', '01', '-1', '9'.repeat(30)]) {
    w.db.prepare('UPDATE fiches SET illustration_fichier_id = NULL, illustration_outil = ?, illustration_ref = ? WHERE id = ?').run('swn/galaxie', ref, f);
    assert.equal((w.lire('antor', f) as any).orpheline, true, ref);
    assert.equal(w.lire('lea', f), null, ref);
  }
  w.db.prepare('UPDATE fiches SET illustration_outil = ?, illustration_ref = ? WHERE id = ?').run('outil/inconnu', '1', f);
  assert.equal((w.lire('antor', f) as any).orpheline, true, 'outil inconnu');
  assert.equal(w.lire('lea', f), null);
});

test('l’astre d’une autre fiche n’est pas l’illustration de celle-ci (référence copiée à la main)', () => {
  const w = monde();
  const f = w.fiche('Port');
  const autre = w.fiche('Autre');
  const id = w.astre('p1', 'Bellone', autre);
  w.db.prepare('UPDATE fiches SET illustration_outil = ?, illustration_ref = ? WHERE id = ?').run('swn/galaxie', String(id), f);
  assert.equal((w.lire('antor', f) as any).orpheline, true);
  assert.equal(w.lire('lea', f), null);
});

test('« Illustrer la fiche » : non_liee, introuvable, refuse ; rien n’est écrit, un cote envoyé n’existe plus', () => {
  const w = monde();
  const f = w.fiche('Port');
  w.astre('p1', 'Bellone', f);
  w.astre('libre', 'Libre', null);
  const avant = JSON.stringify(w.q('SELECT * FROM fiches'));
  const e = erreur(() => w.illustrer('libre'));
  assert.equal(e.code, 'invalide');
  assert.equal(e.detail, 'non_liee');
  assert.equal(erreur(() => w.illustrer('zz')).code, 'introuvable');
  for (const acteur of [w.a('lea'), w.a('antor', true)]) {
    assert.equal(erreur(() => illustrerFiche(w.db, acteur, w.univers, w.g, q0.q, q0.r, 'p1')).code, 'refuse');
  }
  assert.equal(JSON.stringify(w.q('SELECT * FROM fiches')), avant);
  w.db.prepare('UPDATE swn_systemes SET secret = 1').run();
  assert.equal(erreur(() => w.illustrer('p1', 'lea')).code, 'introuvable');
});

test('illustrer remplace une illustration fichier ; choisir / retirer un fichier efface la paire ; poser la paire efface le fichier', async () => {
  const w = monde();
  const f = w.fiche('Port');
  w.astre('p1', 'Bellone', f);
  const fichier = w.db.prepare("INSERT INTO fichiers (univers_id, nom, type, taille, disque, visibilite, ajoute_par, ajoute_le) VALUES (?, 'x.png', 'image/png', 4, 'x', 'joueurs', ?, '2026-01-01')").run(w.univers, w.a('antor').compteId).lastInsertRowid as number;
  choisirIllustration(w.db, w.a('antor'), w.univers, f, fichier);
  assert.deepEqual(w.ill(f), { i: fichier, o: null, r: null });
  w.illustrer('p1');
  assert.deepEqual(w.ill(f), { i: null, o: 'swn/galaxie', r: w.q('SELECT id FROM swn_astres')[0].id.toString() });
  choisirIllustration(w.db, w.a('antor'), w.univers, f, fichier);
  assert.deepEqual(w.ill(f), { i: fichier, o: null, r: null }, 'choisir efface la paire');
  w.illustrer('p1');
  retirerIllustration(w.db, w.a('antor'), w.univers, f);
  assert.deepEqual(w.ill(f), { i: null, o: null, r: null }, 'retirer efface la paire');
  assert.equal(w.lire('antor', f), null);
  // poserIllustrationVivante : garde du MJ, hors mode joueur
  assert.equal(erreur(() => poserIllustrationVivante(w.db, w.a('lea'), f, 'swn/galaxie', '1')).code, 'refuse');
  assert.equal(erreur(() => poserIllustrationVivante(w.db, w.a('antor'), 999999, 'swn/galaxie', '1')).code, 'introuvable');
  assert.deepEqual(w.ill(f), { i: null, o: null, r: null });
  choisirIllustration(w.db, w.a('antor'), w.univers, f, fichier);
  poserIllustrationVivante(w.db, w.a('antor'), f, 'swn/galaxie', '1');
  assert.deepEqual(w.ill(f), { i: null, o: 'swn/galaxie', r: '1' });
});

test('le CHECK de la base refuse une paire à moitié, vide, trop longue, ou avec un fichier', () => {
  const w = monde();
  const f = w.fiche('Port');
  const fichier = w.db.prepare("INSERT INTO fichiers (univers_id, nom, type, taille, disque, visibilite, ajoute_par, ajoute_le) VALUES (?, 'x.png', 'image/png', 4, 'x', 'joueurs', ?, '2026-01-01')").run(w.univers, w.a('antor').compteId).lastInsertRowid as number;
  const essai = (sql: string, ...a: unknown[]) => erreur(() => w.db.prepare(sql).run(...a));
  assert.ok(essai('UPDATE fiches SET illustration_outil = ? WHERE id = ?', 'swn/galaxie', f), 'outil sans référence');
  assert.ok(essai('UPDATE fiches SET illustration_ref = ? WHERE id = ?', '1', f), 'référence sans outil');
  assert.ok(essai('UPDATE fiches SET illustration_outil = ?, illustration_ref = ? WHERE id = ?', '', '1', f), 'outil vide');
  assert.ok(essai('UPDATE fiches SET illustration_outil = ?, illustration_ref = ? WHERE id = ?', 'o', '', f), 'référence vide');
  assert.ok(essai('UPDATE fiches SET illustration_outil = ?, illustration_ref = ? WHERE id = ?', 'o'.repeat(61), '1', f), 'outil trop long');
  assert.ok(essai('UPDATE fiches SET illustration_outil = ?, illustration_ref = ? WHERE id = ?', 'o', '1'.repeat(201), f), 'référence trop longue');
  assert.ok(essai('UPDATE fiches SET illustration_fichier_id = ?, illustration_outil = ?, illustration_ref = ? WHERE id = ?', fichier, 'o', '1', f), 'fichier et paire');
  assert.equal(essai('UPDATE fiches SET illustration_outil = ?, illustration_ref = ? WHERE id = ?', 'o'.repeat(60), '1'.repeat(200), f), null, 'les bornes passent');
});

test('une page de 20 fiches vivantes ne fait qu’une requête sur swn_astres', () => {
  const w = monde();
  const fiches: number[] = [];
  for (let i = 0; i < 20; i++) {
    const f = w.fiche(`Fiche ${i}`);
    fiches.push(f);
    w.astre(`a${i}`, `Astre ${i}`, f);
    w.illustrer(`a${i}`);
  }
  let n = 0;
  const prepare = w.db.prepare.bind(w.db);
  (w.db as any).prepare = (sql: string) => { if (/swn_astres/i.test(sql)) n++; return prepare(sql); };
  const page = listerFiches(w.db, w.a('antor'), w.univers, { type: 'lieu' }).fiches.filter((x: any) => fiches.includes(x.id));
  (w.db as any).prepare = prepare;
  assert.equal(page.length, 20);
  assert.ok(page.every((x: any) => x.illustration?.vivante === true));
  assert.equal(new Set(page.map((x: any) => x.illustration.adresse)).size, 20);
  assert.equal(n, 1);
});

test('fiche vivante dans une page mêlée : fichier, vivante, orpheline et sans image restent chacune la leur', () => {
  const w = monde();
  const viv = w.fiche('Viv'), orph = w.fiche('Orph'), nue = w.fiche('Nue'), fic = w.fiche('Fic');
  w.astre('a', 'A', viv); w.astre('b', 'B', orph);
  w.illustrer('a'); w.illustrer('b');
  w.db.prepare('UPDATE swn_astres SET fiche_id = NULL WHERE cle = ?').run('b');
  const fichier = w.db.prepare("INSERT INTO fichiers (univers_id, nom, type, taille, disque, visibilite, ajoute_par, ajoute_le) VALUES (?, 'x.png', 'image/png', 4, 'x', 'joueurs', ?, '2026-01-01')").run(w.univers, w.a('antor').compteId).lastInsertRowid as number;
  choisirIllustration(w.db, w.a('antor'), w.univers, fic, fichier);
  const par = (u: string) => Object.fromEntries(listerFiches(w.db, w.a(u), w.univers, { type: 'lieu' }).fiches.map((x: any) => [x.titre, x.illustration]));
  const mj = par('antor');
  assert.equal(mj.Viv.vivante, true);
  assert.equal(mj.Orph.orpheline, true);
  assert.equal(mj.Nue, null);
  assert.equal(typeof mj.Fic.id, 'number');
  const lea = par('lea');
  assert.equal(lea.Viv.vivante, true);
  assert.equal(lea.Orph, null);
  assert.equal(lea.Nue, null);
  void nue;
});

test('la lecture reste dans l’univers : une fiche ne résout pas l’astre d’un autre univers', () => {
  const w = monde();
  const f = w.fiche('Port');
  const autreU = w.db.prepare("INSERT INTO univers (nom, cree_le, cle) VALUES ('Autre', '2026-01-01', 'autre-u')").run().lastInsertRowid as number;
  const gid = w.db.prepare('INSERT INTO swn_galaxies (univers_id, titre, visible, graine, densite_defaut, version) VALUES (?, ?, 1, ?, 0.2, 1)').run(autreU, 'G2', 'x').lastInsertRowid as number;
  const sys = w.db.prepare("INSERT INTO swn_systemes (galaxie_id, univers_id, cle, nom, q, r, taille, couleur, notes, secret, promu) VALUES (?,?,'s2','S2',1,1,0.75,'#8b9bf0','',0,0)").run(gid, autreU).lastInsertRowid as number;
  const etr = w.db.prepare("INSERT INTO swn_astres (systeme_id, cle, genre, type, orbite, heure, taille, aspect, nom, fiche_id) VALUES (?, 'e', 'planete', 'rocheux', 1, 3, 0.1, '{}', 'Etrangere', ?)").run(sys, f).lastInsertRowid as number;
  w.db.prepare('UPDATE fiches SET illustration_outil = ?, illustration_ref = ? WHERE id = ?').run('swn/galaxie', String(etr), f);
  assert.equal((w.lire('antor', f) as any).orpheline, true);
  assert.equal(w.lire('lea', f), null);
});

test('historique : poser l’illustration vivante écrit une ligne entete / modifiee', () => {
  const w = monde();
  const f = w.fiche('Port');
  w.astre('p1', 'Bellone', f);
  const avant = w.q('SELECT count(*) n FROM historique WHERE fiche_id = ?', f)[0].n;
  w.illustrer('p1');
  const lignes = w.q('SELECT objet, action, compte_id FROM historique WHERE fiche_id = ? ORDER BY id', f);
  assert.equal(lignes.length, avant + 1);
  assert.deepEqual(lignes.at(-1), { objet: 'entete', action: 'modifiee', compte_id: w.a('antor').compteId });
});

test('une clé d’illustration en attente qui se résout efface la paire vivante de la fiche', async () => {
  const { resoudreFichierEnAttente } = await import('../fichiers.js');
  const w = monde();
  const f = w.fiche('Port');
  w.astre('p1', 'Bellone', f);
  w.illustrer('p1');
  const fichier = w.db.prepare("INSERT INTO fichiers (univers_id, nom, type, taille, disque, visibilite, ajoute_par, ajoute_le) VALUES (?, 'x.png', 'image/png', 4, 'x', 'joueurs', ?, '2026-01-01')").run(w.univers, w.a('antor').compteId).lastInsertRowid as number;
  w.db.prepare("INSERT INTO fichiers_attente (univers_id, cle, fiche_id, maniere) VALUES (?, 'img:port', ?, 'illustration')").run(w.univers, f);
  const avert = resoudreFichierEnAttente(w.db, w.univers, 'img:port', { id: fichier, type: 'image/png' });
  assert.deepEqual(avert, []);
  assert.deepEqual(w.ill(f), { i: fichier, o: null, r: null });
});
