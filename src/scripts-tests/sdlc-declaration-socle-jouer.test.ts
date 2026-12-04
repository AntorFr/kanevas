// `.sdlc.yaml` declares `socle_liste` and `jouer` together (AD-socle-9), and the declared commands run as written
// (only the `npm ci` step, which needs the network, is cut off the front).
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';

const racine = fileURLToPath(new URL('../../', import.meta.url));
const lignes = readFileSync(join(racine, '.sdlc.yaml'), 'utf8').split('\n');
const bloc: string[] = [];
for (const l of lignes.slice(lignes.findIndex((x) => x === 'tests:') + 1)) { if (/^\S/.test(l)) break; bloc.push(l); }
const cle = (nom: string) => bloc.find((l) => l.startsWith(`  ${nom}:`))?.slice(nom.length + 3).trim();
const outillage = (cle('outillage')?.match(/^\[(.*)\]$/)?.[1] ?? '').split(',').map((s) => s.trim());
const jetables: string[] = [];
after(() => { for (const d of jetables) rmSync(d, { recursive: true, force: true }); });
const jetable = (p: string) => { const d = mkdtempSync(join(tmpdir(), p)); jetables.push(d); return d; };
const sansInstallation = (c: string) => c.replace(/^npm ci( --ignore-scripts --loglevel=error >\/dev\/null)? && /, '');

describe('socle_liste et jouer : déclaration', () => {
  test('les deux sont déclarées, telles qu’écrites', () => {
    assert.equal(cle('socle_liste'), 'npm ci --ignore-scripts --loglevel=error >/dev/null && node scripts/niveaux-tests.mjs --liste socle {base}');
    assert.equal(cle('jouer'), 'npm ci && node scripts/tests-attestes.mjs --jouer {fichiers}');
  });
  test('{base} dans socle_liste, {fichiers} dans jouer, et pas l’inverse', () => {
    assert.match(cle('socle_liste') ?? '', /\{base\}/);
    assert.doesNotMatch(cle('socle_liste') ?? '', /\{fichiers\}/);
    assert.match(cle('jouer') ?? '', /\{fichiers\}/);
    assert.doesNotMatch(cle('jouer') ?? '', /\{base\}/);
  });
  test('l’une jamais sans l’autre', () => {
    assert.equal(Boolean(cle('socle_liste')), Boolean(cle('jouer')));
  });
  test('chaque script qu’elles lancent est sous outillage et existe', () => {
    for (const nom of ['socle_liste', 'jouer']) {
      const scripts = [...(cle(nom) ?? '').matchAll(/node\s+(\S+\.mjs)/g)].map((m) => m[1]);
      assert.equal(scripts.length, 1, nom);
      assert.ok(existsSync(join(racine, scripts[0])), `${scripts[0]} n'existe pas`);
      assert.ok(outillage.includes(scripts[0]), `${scripts[0]} n'est pas sous outillage`);
    }
  });
  test('les commandes de fichiers et d’outillage n’ont pas bougé', () => {
    assert.equal(cle('fichiers'), 'node scripts/rejouer-tests.mjs --fichiers {tests}');
    assert.deepEqual([...outillage].sort(), ['scripts/avancement-tests.mjs', 'scripts/niveaux-tests.mjs', 'scripts/playwright.mjs', 'scripts/rejouer-tests.mjs', 'scripts/tests-attestes.mjs']);
  });
});

describe('socle_liste : la commande déclarée sur un changement d’un seul module', () => {
  test('rend les tests qui l’atteignent, pas toute la suite, un chemin par ligne', () => {
    const copie = jetable('socle-decl-');
    execFileSync('git', ['clone', '-q', racine, copie]);
    const tete = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: racine, encoding: 'utf8' }).trim();
    execFileSync('git', ['checkout', '-q', '--detach', tete], { cwd: copie });
    symlinkSync(join(racine, 'node_modules'), join(copie, 'node_modules'));
    const git = (...a: string[]) => execFileSync('git', ['-c', 'user.email=t@t', '-c', 'user.name=t', ...a], { cwd: copie, encoding: 'utf8' });
    const cible = 'src/services/markdown.ts';
    writeFileSync(join(copie, cible), `${readFileSync(join(copie, cible), 'utf8')}\n// touche\n`);
    git('add', cible);
    git('commit', '-qm', 'un module');
    const cmd = sansInstallation(cle('socle_liste') ?? '').replace('{base}', tete);
    const r = spawnSync('sh', ['-c', cmd], { cwd: copie, encoding: 'utf8', env: { ...process.env, NODE_OPTIONS: '' } });
    assert.equal(r.status, 0, r.stderr);
    const choisis = r.stdout.split('\n').filter(Boolean);
    const tous = git('ls-files').split('\n').filter((f) => /\.test\.tsx?$/.test(f) && /^(src|frontend\/src)\//.test(f));
    assert.ok(choisis.length > 0, 'aucun test pour un module touché');
    assert.ok(choisis.length < tous.length, `toute la suite : ${choisis.length}/${tous.length}`);
    assert.ok(choisis.includes('src/services/markdown-taille-image.test.ts'), 'le test du module lui-même manque');
    for (const f of choisis) assert.match(f, /\.test\.tsx?$/);
    assert.equal(r.stdout.endsWith('\n'), true);
  });
});

describe('jouer : la commande déclarée avec une liste vide', () => {
  test('TAP 1..0 et sortie 0', () => {
    const d = jetable('jouer-decl-');
    cpSync(join(racine, 'scripts'), join(d, 'scripts'), { recursive: true });
    symlinkSync(join(racine, 'node_modules'), join(d, 'node_modules'));
    mkdirSync(join(d, 'rust/pkg'), { recursive: true });
    const ok = 'node -e "process.exit(0)"';
    writeFileSync(join(d, 'package.json'), JSON.stringify({ type: 'module', scripts: { 'build:wasm': ok, typecheck: ok, build: ok } }));
    writeFileSync(join(d, 'liste.txt'), '');
    const cmd = sansInstallation(cle('jouer') ?? '').replace('{fichiers}', 'liste.txt');
    const env = { ...process.env, NODE_OPTIONS: '' };
    delete env.NODE_TEST_CONTEXT;
    const r = spawnSync('sh', ['-c', cmd], { cwd: d, encoding: 'utf8', env });
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.equal(readFileSync(join(d, 'resultats.tap'), 'utf8'), 'TAP version 13\n1..0\n');
  });
});
