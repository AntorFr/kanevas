// Ensemble tests of kanevas-ecrans-liste, written from the « Livre » and its exit criterion only:
// `.sdlc.yaml` declares `tests.ecrans_liste`, a command on `{base}` that prints, one file per line and nothing
// else, the screen test files `ecrans:` would play; empty for a change to `docs/` alone; run in an extraction
// without `node_modules`; its duration is said in the README.
// The declared command itself is played, through `sh -c`, with `{base}` replaced, as the chain's tool does.
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { appendFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { after, before, describe, test } from 'node:test';

const RACINE = resolve('.');
// Run inside `node --test`: without this the nested runner reports to its parent.
// NODE_PATH stays: the runner image carries typescript there (/opt/sdlc-node, AD-touches-1), the copy has no node_modules.
const { NODE_TEST_CONTEXT: _ctx, ...ENV } = process.env;
let copie: string;
let base: string;
const git = (...a: string[]) => execFileSync('git', ['-c', 'user.email=t@t', '-c', 'user.name=t', ...a], { cwd: copie, encoding: 'utf8' }).trim();

/** The command declared under `tests:` for `nom`, read from the extraction's `.sdlc.yaml`. */
function declaree(nom: string): string | undefined {
  const lignes = readFileSync(join(copie, '.sdlc.yaml'), 'utf8').split('\n');
  const debut = lignes.indexOf('tests:');
  for (const l of lignes.slice(debut + 1)) {
    if (/^\S/.test(l)) break;
    if (l.startsWith(`  ${nom}:`)) return l.slice(nom.length + 3).trim();
  }
  return undefined;
}

/** Plays the declared `ecrans_liste` command for `b`, as a shell line. */
function jouerListe(b: string) {
  const cmd = declaree('ecrans_liste');
  assert.ok(cmd, 'tests.ecrans_liste is declared in .sdlc.yaml');
  assert.ok(cmd.includes('{base}'), 'the command takes {base}');
  return spawnSync('sh', ['-c', cmd.replaceAll('{base}', b)], { cwd: copie, encoding: 'utf8', env: ENV, maxBuffer: 1 << 26 });
}

/** Applies `changer`, commits, plays the declared command on the commit before, then restores. */
function liste(changer: () => void): string[] {
  changer();
  git('add', '-A');
  git('commit', '-qm', 'change');
  const r = jouerListe(base);
  git('reset', '-q', '--hard', base);
  git('clean', '-qfd');
  assert.equal(r.status, 0, r.stderr);
  assert.equal(r.stderr, '', 'nothing on stderr when it succeeds');
  assert.ok(r.stdout === '' || r.stdout.endsWith('\n'), 'a final newline after the last file');
  return r.stdout === '' ? [] : r.stdout.slice(0, -1).split('\n');
}

const toucher = (f: string) => () => appendFileSync(join(copie, f), '\n// touched by a test\n');
const ecrire = (f: string, t: string) => () => { mkdirSync(join(copie, f, '..'), { recursive: true }); writeFileSync(join(copie, f), t); };

function fichiersDeTest(l: string[]) {
  assert.ok(l.every((f) => /^src\/e2e\/[^/]+\.test\.ts$/.test(f)), `only screen test files, one per line: ${JSON.stringify(l.slice(0, 3))}`);
  assert.equal(new Set(l).size, l.length, 'no file twice');
  for (const f of l) assert.ok(existsSync(join(copie, f)), `${f} exists`);
}

before(() => {
  copie = mkdtempSync(join(tmpdir(), 'ecrans-liste-ensemble-'));
  execFileSync('git', ['clone', '-q', '--no-hardlinks', RACINE, copie]);
  assert.equal(existsSync(join(copie, 'node_modules')), false, 'an extraction without node_modules');
  base = git('rev-parse', 'HEAD');
});
after(() => rmSync(copie, { recursive: true, force: true }));

describe('ecrans_liste : le besoin, commande déclarée jouée sans node_modules', () => {
  test('docs/, README, ARCHITECTURE.md et status.md seuls : rien, code 0, par ecrans_liste comme par tests:ecrans', () => {
    ecrire('docs/une-note-de-test.md', 'note\n')();
    for (const f of ['README.md', 'ARCHITECTURE.md', '.agent/status.md']) toucher(f)();
    git('add', '-A');
    git('commit', '-qm', 'doc');
    const r = jouerListe(base);
    const joue = spawnSync(process.execPath, ['scripts/tests-attestes.mjs', '--ecrans', base], { cwd: copie, encoding: 'utf8', env: ENV });
    git('reset', '-q', '--hard', base);
    assert.equal(r.status, 0, r.stderr);
    assert.equal(r.stdout, '');
    assert.equal(joue.status, 0, joue.stderr);
    assert.match(joue.stdout, /no test chosen/);
  });

  test('le fichier d’une page : les tests de cette page, jamais ceux d’une autre', () => {
    const l = liste(toucher('frontend/src/ecrans/membres.tsx'));
    fichiersDeTest(l);
    assert.ok(l.includes('src/e2e/membres-pastille-largeur.test.ts'));
    assert.ok(!l.includes('src/e2e/administration-badge-entete.test.ts'));
  });

  test('.sdlc.yaml ou .env.example modifié : les seuls tests d’écran qui le nomment', () => {
    const l = liste(toucher('.sdlc.yaml'));
    fichiersDeTest(l);
    assert.ok(l.length > 0, 'the screen tests that read the declaration');
    for (const f of l) assert.match(readFileSync(join(copie, f), 'utf8'), /\.sdlc\.yaml/, f);
    for (const f of liste(toucher('.env.example'))) assert.match(readFileSync(join(copie, f), 'utf8'), /\.env\.example/, f);
  });

  test('la liste de ecrans est exactement la part src/e2e/ de celle de fiche', () => {
    const dans = (n: string) => {
      const r = spawnSync(process.execPath, ['scripts/niveaux-tests.mjs', '--liste', n, base], { cwd: copie, encoding: 'utf8', env: ENV, maxBuffer: 1 << 26 });
      return r.stdout.split('\n').filter((f) => f.startsWith('src/e2e/'));
    };
    // the commit under test must be the one of `base`..HEAD: commit a page change, compare, restore
    toucher('frontend/src/ecrans/membres.tsx')();
    git('commit', '-qam', 'page');
    const ecrans = liste2(base);
    assert.deepEqual([...dans('fiche')].sort(), [...ecrans].sort());
    git('reset', '-q', '--hard', base);
  });
});

/** The declared command's list on the current HEAD against `b`, no commit made. */
function liste2(b: string): string[] {
  const r = jouerListe(b);
  assert.equal(r.status, 0, r.stderr);
  return r.stdout.split('\n').filter(Boolean);
}

describe('ecrans_liste : les échecs ne rendent jamais de liste partielle', () => {
  test('une base inconnue : code 2, stdout vide, message sur stderr', () => {
    const r = jouerListe('0123456789abcdef-pas-un-commit');
    assert.equal(r.status, 2);
    assert.equal(r.stdout, '');
    assert.notEqual(r.stderr.trim(), '');
  });

  test('sans base : code 2 et usage', () => {
    const r = spawnSync(process.execPath, ['scripts/niveaux-tests.mjs', '--liste', 'ecrans'], { cwd: copie, encoding: 'utf8', env: ENV });
    assert.equal(r.status, 2);
    assert.equal(r.stdout, '');
    assert.match(r.stderr, /Usage/);
  });

  test('la tête comme base : rien à jouer, sortie vide, code 0', () => {
    const r = jouerListe(base);
    assert.equal(r.status, 0, r.stderr);
    assert.equal(r.stdout, '');
  });
});
