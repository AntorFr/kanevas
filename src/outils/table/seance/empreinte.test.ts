// The print shared by the server and the page (session model § 11.2): plain JavaScript, held to Node's own hash.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { empreinte as empreinteServeur, jsonCanonique as jsonServeur } from '../../../services/empreintes.js';
import { empreinte, jsonCanonique, sha256 } from './empreinte.js';

const node = (t: string) => createHash('sha256').update(t).digest('hex');

test('le SHA-256 écrit ici est celui de Node, à toutes les longueurs de bloc et pour tout caractère', () => {
  assert.equal(sha256('abc'), 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  for (let n = 0; n <= 200; n++) assert.equal(sha256('a'.repeat(n)), node('a'.repeat(n)), `longueur ${n}`);
  for (const t of ['é', 'œuvre d’été', '漢字', 'un 🚀 et deux 🚀🚀', '\ud800 seul', 'fin \udc00', '\u0000\u007f\u0080\u07ff\u0800\uffff']) {
    assert.equal(sha256(t), node(t), JSON.stringify(t));
  }
  const long = Array.from({ length: 5000 }, (_, i) => `ligne ${i} : é`).join('\n');
  assert.equal(sha256(long), node(long));
});

test('l\'empreinte d\'un même état est la même quel que soit l\'ordre des clés, et change avec une valeur', () => {
  const a = { fil: { scene: 'quai', notes: { n1: { texte: 'a', scene: null } } }, liste: [1, { x: 1, y: 2 }] };
  const b = { liste: [1, { y: 2, x: 1 }], fil: { notes: { n1: { scene: null, texte: 'a' } }, scene: 'quai' } };
  assert.equal(empreinte(a), empreinte(b));
  assert.match(empreinte(a), /^[0-9a-f]{32}$/);
  assert.notEqual(empreinte(a), empreinte({ ...a, liste: [{ x: 1, y: 2 }, 1] }), 'l\'ordre d\'une liste compte');
  assert.notEqual(empreinte(a), empreinte({ ...a, liste: [1, { x: 1, y: 3 }] }));
});

test('elle est celle du serveur sur les mêmes documents', () => {
  for (const v of [null, 0, -0, 1.5, '', 'é"\\\n', true, [], {}, [undefined, null], { a: undefined, b: 1 }, { 'é': [{ z: 1, a: { c: null } }], 10: 'x', 9: 'y' }]) {
    assert.equal(jsonCanonique(v), jsonServeur(v));
    assert.equal(empreinte(v), empreinteServeur(v));
  }
});

test('le fichier n\'importe rien et n\'emploie aucun nom propre à Node ni au navigateur', () => {
  const src = readFileSync(new URL('./empreinte.ts', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  assert.doesNotMatch(src, /\bimport\b|\brequire\b|\bBuffer\b|\bprocess\b|\bcrypto\b|\bTextEncoder\b|\bglobalThis\b/);
});
