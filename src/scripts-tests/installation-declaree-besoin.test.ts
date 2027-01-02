// Besoin (kanevas-ecrans-installation): `fichiers` plays and installs nothing for a named screen test, and
// `--installe` skips only build:wasm. The declarations of `.sdlc.yaml` are held by sdlc-niveaux-declares.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmodSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, dirname, join } from 'node:path';
import { describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';

const RACINE = join(dirname(fileURLToPath(import.meta.url)), '../..');
// An npm that records its arguments and succeeds: nothing is installed or built for real.
function faussNpm() {
  const dir = mkdtempSync(join(tmpdir(), 'faux-npm-'));
  const journal = join(dir, 'appels.log');
  writeFileSync(join(dir, 'npm'), `#!/bin/sh\necho "$@" >> "${journal}"\nexit 0\n`);
  chmodSync(join(dir, 'npm'), 0o755);
  writeFileSync(journal, '');
  return { env: { ...process.env, PATH: `${dir}${delimiter}${process.env.PATH}` }, appels: () => readFileSync(journal, 'utf8') };
}

describe('fichiers: rend le fichier de chaque test nomme', () => {
  test('un test d\'ecran nomme: rien n\'est installe, construit ni joue', () => {
    const f = faussNpm();
    const nom = 'une requête qui ne se termine jamais fait échouer en nommant le compteur';
    const r = spawnSync(process.execPath, ['scripts/rejouer-tests.mjs', '--fichiers', nom], { cwd: RACINE, encoding: 'utf8', env: f.env });
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout, /\tsrc\/e2e\/harnais-attendre\.test\.ts$/m);
    assert.equal(f.appels(), '');
    assert.doesNotMatch(r.stdout, /Replaying/);
  });
});

describe('rejouer --installe saute build:wasm et lui seul', () => {
  const NOM = 'WASM_DIR vers un dossier vide : erreur sans aucun chemin, même quand rust/pkg existe';
  const rejouer = (extra: string[]) => {
    const f = faussNpm();
    const r = spawnSync(process.execPath, ['scripts/rejouer-tests.mjs', NOM, ...extra], { cwd: RACINE, encoding: 'utf8', env: f.env });
    return { r, appels: f.appels() };
  };
  test('sans --installe, un test src/wasm/ construit le wasm', () => {
    const { r, appels } = rejouer([]);
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.equal(appels.trim(), 'run build:wasm');
  });
  test('avec --installe, aucun npm n\'est lance et le test est joue', () => {
    const { r, appels } = rejouer(['--installe']);
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.equal(appels, '');
    assert.match(r.stdout, /Replaying 1 test name\(s\) in 1 file\(s\)/);
  });
});
