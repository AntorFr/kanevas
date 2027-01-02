// Ensemble test of kanevas-tests-par-impact, written from the « Livre » and the exit criterion only:
// `niveaux-tests.mjs --liste socle <base>` (socle_liste) and `tests-attestes.mjs --jouer <liste>` (jouer),
// run as the chain runs them, on a scratch clone of the committed tree (node_modules linked instead of `npm ci`).
// The Wasm build is the real one: it needs the cargo registry cache of the attesting pods (CARGO_NET_OFFLINE).
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync, appendFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';

const RACINE = fileURLToPath(new URL('../../', import.meta.url));
let clone = '';
let base = '';
const env = () => {
  const e = { ...process.env, NODE_OPTIONS: '', CARGO_NET_OFFLINE: 'true' };
  delete e.NODE_TEST_CONTEXT;
  return e;
};
const git = (...a: string[]) => {
  const r = spawnSync('git', ['-c', 'user.email=t@t', '-c', 'user.name=t', ...a], { cwd: clone, encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  return r.stdout;
};
const commit = () => { git('commit', '-q', '-a', '-m', 'changement'); };
const socle = (b: string) => spawnSync(process.execPath, ['scripts/niveaux-tests.mjs', '--liste', 'socle', b], { cwd: clone, encoding: 'utf8', env: env() });
const lignes = (s: string) => s.split('\n').filter(Boolean);
const jouer = (liste: string) => spawnSync(process.execPath, ['scripts/tests-attestes.mjs', '--jouer', liste], { cwd: clone, encoding: 'utf8', env: env(), maxBuffer: 1 << 28 });
const touche = (f: string) => appendFileSync(join(clone, f), '\n// changement de test\n');

before(() => {
  clone = mkdtempSync(join(tmpdir(), 'socle-ensemble-'));
  const r = spawnSync('git', ['clone', '-q', '--no-hardlinks', RACINE, clone], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  symlinkSync(join(RACINE, 'node_modules'), join(clone, 'node_modules'));
  base = git('rev-parse', 'HEAD').trim();
});
after(() => { if (clone) rmSync(clone, { recursive: true, force: true }); });
const retour = () => { git('reset', '-q', '--hard', base); git('clean', '-q', '-fd'); };

describe('jouer : une liste de fichiers', () => {
  test('la liste du socle d’un changement de module ses tests et pas toute la suite, jouée verte, sans test d’un autre fichier', { timeout: 1_800_000 }, () => {
    retour();
    touche('frontend/src/outils/battlemap/flux.ts');
    commit();
    const s = socle(base);
    assert.equal(s.status, 0, s.stderr);
    // Ce fichier-ci écrit des chemins non littéraux : le socle le range dans toute liste (dans le doute on joue) ;
    // le rejouer ici ferait jouer ce test par lui-même sans fin.
    const soi = 'src/scripts-tests/socle-jouer-ensemble-besoin.test.ts';
    const liste = lignes(s.stdout);
    const tous = git('ls-files', 'src', 'frontend/src').split('\n').filter((f) => f.endsWith('.test.ts'));
    assert.ok(liste.length > 0 && liste.length < tous.length, `toute la suite : ${liste.length}`);
    assert.ok(liste.includes('frontend/src/outils/battlemap/flux.test.ts'));
    assert.deepEqual(liste, [...liste].sort(), 'la liste est triée');
    for (const f of liste) assert.ok(existsSync(join(clone, f)), `${f} est dans le dépôt`);
    // Un échantillon borné : flux.test.ts plus les deux premiers autres fichiers de la liste triée, hors src/e2e/.
    const flux = 'frontend/src/outils/battlemap/flux.test.ts';
    const autres = [...liste].sort().filter((f) => f !== flux && f !== soi && !f.startsWith('src/e2e/'));
    const echantillon = [flux, ...autres.slice(0, 2)];
    writeFileSync(join(clone, 'liste-socle.txt'), `${echantillon.join('\n')}\n`);
    assert.ok(lignes(readFileSync(join(clone, 'liste-socle.txt'), 'utf8')).length <= 3);
    const r = jouer('liste-socle.txt');
    assert.equal(r.status, 0, (r.stdout + r.stderr).slice(-4000));
    const tap = readFileSync(join(clone, 'resultats.tap'), 'utf8');
    const sources = echantillon.map((f) => readFileSync(join(clone, f), 'utf8')).join('\n');
    // Titres des fichiers de l'échantillon : littéraux, ou gabarits dont chaque ${…} vaut n'importe quoi.
    const titres = [...sources.matchAll(/\b(?:describe|test|it)\s*\(\s*(['"`])((?:\\.|(?!\1)[^\\])*)\1/g)].map((m) => {
      const morceaux = m[2].split(/\$\{[^}]*\}/).map((x) => x.replace(/\\(.)/g, '$1').replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
      return new RegExp(`^${morceaux.join('.*')}$`);
    });
    const rapport = tap.split('\n').filter((l) => /^\s*(not )?ok \d+ - /.test(l));
    assert.ok(!rapport.some((l) => /^\s*not ok/.test(l)));
    for (const l of rapport) {
      const nom = l.replace(/^\s*(not )?ok \d+ - /, '').replace(/ # .*$/, '');
      for (const part of nom.split(' > ')) assert.ok(titres.some((t) => t.test(part)), `test hors échantillon : ${nom}`);
    }
  });
});
