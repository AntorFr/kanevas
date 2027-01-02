// Tests d'ensemble de `kanevas-niveau-local`, écrits depuis le besoin (fiche, « Livre » et critère de sortie) :
// `local:` joue la suite sans les tests d'écran. La déclaration est tenue par sdlc-niveaux-declares, le rejeu
// par les fichiers rejouer-*. Le vrai script tourne sur un mini-dépôt jetable : aucun fichier suivi n'est touché.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';

const RACINE = fileURLToPath(new URL('../../', import.meta.url));
const jetables: string[] = [];
after(() => { for (const d of jetables) rmSync(d, { recursive: true, force: true }); });

/** Mini-dépôt : les vrais scripts/, le node_modules du dépôt, des fichiers de test à nous. */
function minidepot(fichiers: Record<string, string>, scripts: Record<string, string> = {}): string {
  const d = mkdtempSync(join(tmpdir(), 'niveau-local-'));
  jetables.push(d);
  cpSync(join(RACINE, 'scripts'), join(d, 'scripts'), { recursive: true });
  symlinkSync(join(RACINE, 'node_modules'), join(d, 'node_modules'));
  mkdirSync(join(d, 'rust/pkg'), { recursive: true });
  writeFileSync(join(d, 'rust/pkg/x.wasm'), '');
  mkdirSync(join(d, 'frontend/src'), { recursive: true });
  writeFileSync(join(d, 'package.json'), JSON.stringify({
    type: 'module',
    scripts: {
      'build:wasm': 'node -e 0', typecheck: 'node -e 0', build: 'node -e "process.exit(7)"',
      'tests:local': 'node scripts/tests-attestes.mjs --local', ...scripts,
    },
  }));
  for (const [f, contenu] of Object.entries(fichiers)) {
    mkdirSync(join(d, f, '..'), { recursive: true });
    writeFileSync(join(d, f), contenu);
  }
  return d;
}
const joue = (d: string, cmd: string, args: string[]) => {
  // Le test tourne lui-même sous `node --test` : sans ce retrait, le `node --test` fils se croit sous-processus.
  const env = { ...process.env, NODE_OPTIONS: '' };
  delete env.NODE_TEST_CONTEXT;
  return spawnSync(cmd, args, { cwd: d, encoding: 'utf8', env });
};
const executes = (sortie: string): string[] => [...sortie.matchAll(/^(?:# )?EXECUTE:(.*)$/gm)].map((m) => m[1]).sort();
const marque = (nom: string, ok = true) => `console.log('EXECUTE:${nom}');${ok ? '' : " assert.fail('rouge');"}`;
const en_tete = "import assert from 'node:assert/strict';\nimport { describe, test } from 'node:test';\n";

describe('niveau local : npm run tests:local', () => {
  const fichiers = {
    'src/a.test.ts': `${en_tete}test('unitaire a', () => { ${marque('unitaire-a')} });`,
    'src/b/b.test.ts': `${en_tete}describe('s', () => { test('unitaire b', () => { ${marque('unitaire-b')} }); });`,
    'frontend/src/f.test.ts': `${en_tete}test('front f', () => { ${marque('front-f')} });`,
    'src/e2e/ecran.test.ts': `${en_tete}test('ecran rouge', () => { ${marque('ecran', false)} });`,
  };

  test('joue tous les fichiers hors src/e2e, sans build, et sort 0', () => {
    const d = minidepot(fichiers);
    const r = joue(d, 'npm', ['run', 'tests:local']);
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.deepEqual(executes(r.stdout), ['front-f', 'unitaire-a', 'unitaire-b']);
    assert.ok(!/Playwright not found|playwright install/i.test(r.stdout + r.stderr), r.stdout);
    const tap = readFileSync(join(d, 'resultats.tap'), 'utf8');
    for (const t of ['unitaire a', 'unitaire b', 'front f']) assert.match(tap, new RegExp(`ok \\d+ - ${t}`));
    assert.ok(!tap.includes('ecran rouge'));
  });

  test("un typecheck rouge arrête le niveau local avant tout test", () => {
    const d = minidepot(fichiers, { typecheck: 'node -e "process.exit(3)"' });
    const r = joue(d, 'npm', ['run', 'tests:local']);
    assert.notEqual(r.status, 0);
    assert.deepEqual(executes(r.stdout), []);
  });
});
