// The reader of the archives of the displays: what a tool makes is read, what could hurt is refused before it is inflated.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { zipEssai, type EntreeEssai } from '../../outils/table/archive-essai.js';
import { ArchiveRefusee, LIMITES_ARCHIVE, lireArchive, lireFichierZip, octetsDe } from './archive-zip.js';

const refus = (octets: Buffer): string => {
  try { const o = octetsDe(octets); for (const f of lireArchive(o)) lireFichierZip(o, f); } catch (e) { assert.ok(e instanceof ArchiveRefusee, String(e)); return e.message; }
  return 'accepté';
};
const une = (e: Partial<EntreeEssai>): string => refus(zipEssai([{ chemin: 'index.html', octets: 'x', ...e }]));

test('une archive rangée ou comprimée, avec des dossiers, des accents et une note, rend chaque fichier au même octet', () => {
  const long = 'Le quai 9 dort. '.repeat(500);
  const o = octetsDe(zipEssai([
    { chemin: 'img/' }, { chemin: 'index.html', octets: long }, { chemin: 'img/étoile.png', octets: Buffer.from([0, 255, 1]), range: true }, { chemin: 'vide.txt' },
  ], 'PK faite à la main'));
  const lus = lireArchive(o);
  assert.deepEqual(lus.map((f) => [f.chemin, f.taille]), [['index.html', long.length], ['img/étoile.png', 3], ['vide.txt', 0]]);
  assert.equal(lireFichierZip(o, lus[0]!).toString(), long);
  assert.deepEqual([...lireFichierZip(o, lus[1]!)], [0, 255, 1]);
  assert.equal(lireFichierZip(o, lus[2]!).length, 0);
});

test('ce qu’un système glisse dans une archive ne compte pas, et un nom décomposé se lit comme on l’écrit', () => {
  const o = octetsDe(zipEssai([{ chemin: '__MACOSX/._index.html', octets: 'x' }, { chemin: 'img/.DS_Store', octets: 'x' }, { chemin: 'e\u0301toile.svg', octets: 'x' }]));
  assert.deepEqual(lireArchive(o).map((f) => f.chemin), ['étoile.svg']);
});

test('aucun chemin ne sort de l’archive', () => {
  for (const chemin of ['../index.html', '/etc/passwd', 'a/../../b.html', 'a//b.html', './a.html', 'a\\b.html', 'C:/a.html', 'a\u0000.html']) assert.match(une({ chemin }), /sort de l’archive/, JSON.stringify(chemin));
  assert.match(une({ chemin: Buffer.from([0x61, 0xff, 0x2e]) }), /ne se lit pas/);
  assert.match(une({ chemin: `${'a'.repeat(LIMITES_ARCHIVE.chemin)}.html` }), /dépasse 200 caractères/);
});

test('un lien, un mot de passe, une compression inconnue, un doublon, un fichier abîmé : refusés, avec leur raison', () => {
  assert.match(une({ mode: 0o120777 }), /est un lien/);
  assert.match(une({ drapeaux: 0x801 }), /mot de passe/);
  assert.match(une({ methode: 12 }), /comprimé d’une façon/);
  assert.match(refus(zipEssai([{ chemin: 'A.js', octets: '1' }, { chemin: 'a.js', octets: '2' }])), /deux fois/);
  assert.match(une({ crc: 1 }), /abîmé/);
  assert.match(refus(Buffer.from('Bonjour, je ne suis pas une archive.')), /pas une archive ZIP/);
  assert.match(refus(Buffer.alloc(0)), /pas une archive ZIP/);
  const bonne = zipEssai([{ chemin: 'index.html', octets: 'x'.repeat(100) }]);
  assert.match(refus(bonne.subarray(10)), /abîmée?/);
});

test('une archive qui gonfle est refusée sur ce qu’elle annonce, et ne gonfle jamais plus que ce qu’elle annonce', () => {
  assert.match(une({ taille: LIMITES_ARCHIVE.fichier + 1 }), /dépasse 16 Mio/);
  assert.match(refus(zipEssai(Array.from({ length: 5 }, (_, i) => ({ chemin: `${i}.png`, octets: 'x', taille: LIMITES_ARCHIVE.fichier })))), /dépasse 64 Mio/);
  assert.match(refus(zipEssai(Array.from({ length: LIMITES_ARCHIVE.fichiers + 1 }, (_, i) => ({ chemin: `${i}.txt` })))), /trop de fichiers/);
  // Ten million zeros in a few kilobytes, said to be ten bytes.
  assert.match(une({ octets: Buffer.alloc(10_000_000), taille: 10 }), /abîmé/);
});
