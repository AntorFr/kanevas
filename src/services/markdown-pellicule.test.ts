// Review tests of kanevas-pellicule-notation: the `+++pellicule` … `+++` block (AD-pellicule-1, AD-pellicule-2).
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { test } from 'node:test';

import { semerMonde } from '../routes/monde-semis.js';
import { migrate, openDb } from '../db/db.js';
import { ajouterFichier } from './fichiers.js';
import { contenuPublic, extraireLiens, extraireReferencesFichier, rendreMarkdown } from './markdown.js';
import { ecrireContenu, lireSection } from './sections.js';

const fichiers = (id: number) => ({ genre: 'fichier' as const, id, nom: `${id}.png`, adresse: `/f/${id}`, image: true });
const rendre = (s: string, nature?: 'section' | 'scenario' | 'texte', forme?: 'html' | 'markdown') =>
  rendreMarkdown(s, { nature, fichiers: fichiers as never, formeLiens: forme });
const compter = (h: string, motif: RegExp) => (h.match(motif) ?? []).length;

const A = '+++pellicule\n![a](fichier:1)\n![b](fichier:2)\n+++';
const D = '+++pellicule\n![a](fichier:1)\n:::mj\n![b](fichier:2)\n:::\n+++';

test('(a) une pellicule de deux images : un seul div.pellicule, les deux img dans l’ordre', () => {
  for (const nature of ['section', 'scenario'] as const) {
    const h = rendre(A, nature);
    assert.equal(compter(h, /<div class="pellicule">/g), 1, h);
    assert.equal(compter(h, /<\/div>/g), 1, h);
    const m = h.match(/<div class="pellicule">([\s\S]*)<\/div>/)!;
    assert.ok(m[1]!.indexOf('/f/1') !== -1 && m[1]!.indexOf('/f/1') < m[1]!.indexOf('/f/2'), h);
    assert.equal(compter(m[1]!, /<img /g), 2, h);
    assert.ok(!h.includes('+++'), h);
  }
});

test('(a) bords : blancs de fin admis, clôture plus longue admise, pellicule vide', () => {
  assert.match(rendre('+++pellicule  \n![a](fichier:1)\n+++++', 'section'), /<div class="pellicule">[\s\S]*<img [\s\S]*<\/div>/);
  assert.match(rendre('+++pellicule\n+++', 'section'), /<div class="pellicule">\s*<\/div>/);
  assert.match(rendre('+++pellicule\n![a](fichier:1)', 'section'), /<div class="pellicule">[\s\S]*<img /); // never closed: runs to the end, no crash
});

test('(a) la taille et le placement restent sur l’img, dans la pellicule', () => {
  const h = rendreMarkdown('+++pellicule\n![a](fichier:1 "moyen-droite")\n+++', { nature: 'section', reglagesImage: true, fichiers: fichiers as never });
  assert.match(h, /<div class="pellicule">[\s\S]*<img [^>]*class="img-moyen img-droite"/);
});

test('ouverture inexacte : pas de pellicule', () => {
  for (const o of ['+++Pellicule', '+++pellicule x', '+++ pellicule x', '++pellicule', '+++pellicules', ':::pellicule']) {
    const h = rendre(`${o}\n![a](fichier:1)\n+++`, 'section');
    assert.ok(!h.includes('class="pellicule"'), `${o} -> ${h}`);
  }
});

test('(b) nature texte : aucune div.pellicule, la ligne reste du texte', () => {
  const h = rendre(A, 'texte');
  assert.ok(!h.includes('pellicule"'), h);
  assert.ok(h.includes('+++pellicule'), h);
});

test('(c) contenuPublic retire une pellicule dans un bloc MJ, secret compris ; le MJ le voit dans bloc-mj', () => {
  const src = ':::mj\n+++pellicule\n![s](fichier:3)\n+++\nsecret\n:::\n\npublic';
  const p = contenuPublic(src);
  assert.ok(!p.includes('secret') && !p.includes('fichier:3') && !p.includes('+++'), p);
  assert.ok(p.includes('public'), p);
  const mj = rendre(src, 'section');
  assert.match(mj, /<div class="bloc-mj"[^>]*>[\s\S]*secret[\s\S]*<\/div>/);
  assert.ok(compter(mj, /<div /g) === compter(mj, /<\/div>/g), mj);
  assert.ok(rendre(p, 'scenario').includes('public') && !rendre(p, 'scenario').includes('secret'));
});

test('(d) pellicule autour d’un bloc MJ : public = image 1 seule, MJ = les deux, image 2 dans bloc-mj dans pellicule', () => {
  const pub = rendre(contenuPublic(D), 'scenario');
  assert.equal(compter(pub, /<div class="pellicule">/g), 1, pub);
  assert.ok(pub.includes('/f/1') && !pub.includes('/f/2') && !pub.includes('bloc-mj'), pub);
  const mj = rendre(D, 'section');
  assert.match(mj, /<div class="pellicule">[\s\S]*\/f\/1[\s\S]*<div class="bloc-mj"[^>]*>[\s\S]*\/f\/2[\s\S]*<\/div>[\s\S]*<\/div>/);
});

test('(d) par la porte : lireSection d’un joueur et du MJ', async () => {
  const db = openDb(':memory:');
  migrate(db);
  semerMonde(db, { essai: false });
  const antor = { compteId: (db.prepare("SELECT id FROM comptes WHERE username = 'antor'").get() as { id: number }).id };
  const univers = (db.prepare("SELECT id FROM univers WHERE nom = 'Lame d''Ébène'").get() as { id: number }).id;
  const s = db.prepare('SELECT s.id, s.fiche_id AS ficheId FROM sections s JOIN fiches f ON f.id = s.fiche_id WHERE f.titre = ? AND s.titre = ?').get('Port-Sel', 'Histoire') as { id: number; ficheId: number };
  const PNG = (n: number) => Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, n, 2, 3, 4]);
  const dossier = mkdtempSync(join(tmpdir(), 'pell-'));
  const f1 = await ajouterFichier(db, antor, univers, Readable.from([PNG(1)]), 'a.png', { ou: 'mediatheque' }, dossier);
  const f2 = await ajouterFichier(db, antor, univers, Readable.from([PNG(9)]), 'b.png', { ou: 'mediatheque' }, dossier);
  const texte = `+++pellicule\n![a](fichier:${f1.id})\n:::mj\n![b](fichier:${f2.id})\n:::\n+++`;
  ecrireContenu(db, antor.compteId, univers, s.ficheId, s.id, texte, lireSection(db, antor, univers, s.ficheId, s.id).version);
  const joueur = lireSection(db, { ...antor, modeJoueur: true } as never, univers, s.ficheId, s.id);
  assert.equal(compter(joueur.html, /<div class="pellicule">/g), 1, joueur.html);
  assert.equal(compter(joueur.html, /<img /g), 1, joueur.html);
  assert.ok(!joueur.html.includes('bloc-mj'), joueur.html);
  const mj = lireSection(db, antor, univers, s.ficheId, s.id);
  assert.equal(compter(mj.html, /<img /g), 2, mj.html);
  assert.match(mj.html, /<div class="pellicule">[\s\S]*<div class="bloc-mj"[^>]*>[\s\S]*<img [\s\S]*<\/div>[\s\S]*<\/div>/);
});

test('(e) extraireReferencesFichier voit les deux images ; extraireLiens lit une pellicule', () => {
  assert.deepEqual(extraireReferencesFichier(D), [1, 2]);
  const liens = extraireLiens('+++pellicule\n![a](fichier:1)\nvoir [[cle:x|X]]\n+++');
  assert.equal(liens.length, 1);
  assert.match(JSON.stringify(liens), /"x"/);
});

test('(f) forme markdown : les clôtures reviennent en lignes de texte, aucun div', () => {
  const m = rendre(A, 'section', 'markdown');
  const lignes = m.split('\n').map((l) => l.trim());
  assert.ok(lignes.includes('+++pellicule'), m);
  assert.ok(lignes.includes('+++'), m);
  assert.ok(!m.includes('<div'), m);
});

test('(g) une ligne +++ seule hors pellicule reste un paragraphe', () => {
  for (const nature of ['section', 'scenario', 'texte'] as const) {
    assert.match(rendre('avant\n\n+++\n\naprès', nature), /<p>\+\+\+<\/p>/, nature);
  }
});

test('une pellicule ne casse pas un bloc MJ qui l’entoure (la clôture + ne ferme pas :::)', () => {
  const h = rendre(':::mj\navant\n+++pellicule\n![a](fichier:1)\n+++\naprès\n:::\nfin', 'section');
  assert.equal(compter(h, /<div /g), 2, h);
  assert.equal(compter(h, /<\/div>/g), 2, h);
  assert.match(h, /<p>fin<\/p>\s*$/);
});

test('un blanc entre les plus et le nom n’ouvre pas de bloc, un blanc de fin si', () => {
  const sans = rendre('+++ pellicule\n![a](fichier:1)\n+++', 'section');
  assert.ok(!sans.includes('class="pellicule"'), sans);
  const avec = rendre('+++pellicule  \n![a](fichier:1)\n+++', 'section');
  assert.equal(compter(avec, /<div class="pellicule">/g), 1, avec);
});
