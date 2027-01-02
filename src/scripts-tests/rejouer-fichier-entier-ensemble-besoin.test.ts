// End-to-end tests of the feature « kanevas-rejeu-fichier », written from its need, through the script's own door
// (`node scripts/rejouer-tests.mjs`): a test red only after its neighbour is red when replayed by its name alone, a
// red neighbour in another describe makes the replay red, each file with a named test plays whole and once, a file
// without one is not played. Names and `--fichiers` are held by rejouer-titres-decodes.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';

const RACINE = fileURLToPath(new URL('../../', import.meta.url));
const jetables: string[] = [];
after(() => { for (const d of jetables) rmSync(d, { recursive: true, force: true }); });

const ENTETE = "import assert from 'node:assert/strict';\nimport { describe, test } from 'node:test';\n";

// The second test is green alone and red once its neighbour ran: they share a module-level state.
const VOISINS = `${ENTETE}let ecranSale = false;
describe('fx navigation', () => {
  test('fx ouvre le tiroir', () => { ecranSale = true; });
  test('fx arrive sur un écran propre', () => { assert.equal(ecranSale, false); });
});
`;
// The red one comes after the named test, in another describe of the same file.
const APRES = `${ENTETE}describe('fx premier', () => {
  test('fx nommé et vert', () => { assert.ok(true); });
});
describe('fx second', () => {
  test('fx voisin rouge plus loin', () => { assert.fail('rouge'); });
});
`;
const VERTS = `${ENTETE}describe('fx verts', () => {
  test('fx un', () => {});
  test('fx deux', () => {});
});
`;
const AILLEURS = `${ENTETE}test('fx ailleurs', () => { assert.fail('ce fichier ne devait pas jouer'); });\n`;
function depot(fichiers: Record<string, string>): string {
  const d = mkdtempSync(join(tmpdir(), 'rejeu-fichier-entier-'));
  jetables.push(d);
  cpSync(join(RACINE, 'scripts'), join(d, 'scripts'), { recursive: true });
  symlinkSync(join(RACINE, 'node_modules'), join(d, 'node_modules'));
  writeFileSync(join(d, 'package.json'), JSON.stringify({ type: 'module' }));
  mkdirSync(join(d, 'frontend/src'), { recursive: true });
  mkdirSync(join(d, 'src'), { recursive: true });
  for (const [nom, contenu] of Object.entries(fichiers)) writeFileSync(join(d, nom), contenu);
  return d;
}

function lance(d: string, ...args: string[]) {
  const env = { ...process.env, NODE_OPTIONS: '' };
  delete env.NODE_TEST_CONTEXT;
  return spawnSync(process.execPath, ['scripts/rejouer-tests.mjs', ...args], { cwd: d, encoding: 'utf8', env });
}

/** Replays the names and returns the exit code and the test lines of the TAP report, sorted. */
function rejoue(d: string, ...noms: string[]) {
  const r = lance(d, ...noms, '--rapport', 'resultats.tap', '--installe');
  const chemin = join(d, 'resultats.tap');
  const tap = existsSync(chemin) ? readFileSync(chemin, 'utf8') : '';
  const joues = [...tap.matchAll(/^\s*((?:not )?ok) \d+ - (.*)$/gm)].map((m) => `${m[1]} ${m[2]}`).sort();
  return { status: r.status, joues, sortie: r.stdout + r.stderr };
}

describe('rejeu : le fichier entier de chaque test nommé', () => {
  test('un test qui ne rougit qu’après son voisin est rouge au rejeu de ce seul nom', () => {
    const d = depot({ 'src/voisins.test.ts': VOISINS });
    const r = rejoue(d, 'fx navigation > fx arrive sur un écran propre');
    assert.equal(r.status, 1, r.sortie);
    assert.deepEqual(r.joues, [
      'not ok fx arrive sur un écran propre',
      'not ok fx navigation',
      'ok fx ouvre le tiroir',
    ], r.sortie);
  });

  test('un voisin rouge placé après, sous un autre describe, rend le rejeu rouge et figure au rapport', () => {
    const d = depot({ 'src/apres.test.ts': APRES });
    const r = rejoue(d, 'fx premier > fx nommé et vert');
    assert.equal(r.status, 1, r.sortie);
    assert.ok(r.joues.includes('ok fx nommé et vert'), r.sortie);
    assert.ok(r.joues.includes('not ok fx voisin rouge plus loin'), r.sortie);
  });

  test('deux noms d’un même fichier le jouent une fois ; un fichier sans nom demandé ne joue pas', () => {
    const d = depot({ 'src/verts.test.ts': VERTS, 'src/ailleurs.test.ts': AILLEURS });
    const r = rejoue(d, 'fx verts > fx un', 'fx verts > fx deux');
    assert.equal(r.status, 0, r.sortie);
    assert.deepEqual(r.joues, ['ok fx deux', 'ok fx un', 'ok fx verts'], r.sortie);
  });

  test('deux noms de deux fichiers : les deux fichiers jouent en entier', () => {
    const d = depot({ 'src/verts.test.ts': VERTS, 'src/voisins.test.ts': VOISINS });
    const r = rejoue(d, 'fx verts > fx un', 'fx navigation > fx ouvre le tiroir');
    assert.equal(r.status, 1, r.sortie);
    assert.deepEqual(r.joues, [
      'not ok fx arrive sur un écran propre',
      'not ok fx navigation',
      'ok fx deux',
      'ok fx ouvre le tiroir',
      'ok fx un',
      'ok fx verts',
    ], r.sortie);
  });
});
