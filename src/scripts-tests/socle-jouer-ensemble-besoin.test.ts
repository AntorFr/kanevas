// Ensemble tests of kanevas-tests-par-impact, written from the « Livre » and the exit criterion only:
// `niveaux-tests.mjs --liste socle <base>` (socle_liste) and `tests-attestes.mjs --jouer <liste>` (jouer),
// run as the chain runs them, on a scratch clone of the committed tree (node_modules linked instead of `npm ci`).
// The Wasm build is the real one: it needs the cargo registry cache of the attesting pods (CARGO_NET_OFFLINE).
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, symlinkSync, unlinkSync, writeFileSync, appendFileSync } from 'node:fs';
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

describe('socle_liste : ce qu’un changement peut atteindre', () => {
  test('un changement d’un seul module rend les tests qui l’atteignent et pas toute la suite', () => {
    retour();
    touche('frontend/src/outils/battlemap/flux.ts');
    commit();
    const r = socle(base);
    assert.equal(r.status, 0, r.stderr);
    const l = lignes(r.stdout);
    assert.ok(l.includes('frontend/src/outils/battlemap/flux.test.ts'), 'le test du module est dans le socle');
    assert.ok(!l.includes('src/routes/surcharge-socle.test.ts'), 'un test sans lien avec le module n’y est pas');
    assert.ok(l.length < 300, `pas toute la suite : ${l.length} lignes`);
    assert.deepEqual(l, [...l].sort(), 'la liste est triée');
    for (const f of l) {
      assert.match(f, /^(src|frontend\/src)\/.*\.test\.ts$/, f);
      assert.ok(existsSync(join(clone, f)), `${f} est dans le dépôt`);
    }
  });

  test('un changement du cadre commun rend au plus 100 tests d’écran, au moins un par écran qui a des tests', () => {
    retour();
    appendFileSync(join(clone, 'frontend/src/cadre.css'), '\n.zz-ensemble { color: red; }\n');
    touche('frontend/src/cadre/Ariane.tsx');
    commit();
    const r = socle(base);
    assert.equal(r.status, 0, r.stderr);
    const choisis = lignes(r.stdout).filter((f) => f.startsWith('src/e2e/'));
    assert.ok(choisis.length <= 100, `${choisis.length} tests d’écran`);
    const ouverts = (f: string) => /^\/\/ ecrans:(.*)$/m.exec(readFileSync(join(clone, f), 'utf8'))?.[1].split(',').map((n) => n.trim()) ?? [];
    const tous = git('ls-files', 'src/e2e').split('\n').filter((f) => f.endsWith('.test.ts'));
    const couverts = new Set(choisis.flatMap(ouverts));
    const manquants = [...new Set(tous.flatMap(ouverts))].filter((n) => !couverts.has(n));
    assert.deepEqual(manquants, [], 'chaque écran qui a des tests est ouvert par un test choisi');
  });

  test('un test de plus ou modifié est dans le socle', () => {
    retour();
    writeFileSync(join(clone, 'src/zz-nouveau-ensemble.test.ts'), "import { test } from 'node:test';\ntest('x', () => {});\n");
    git('add', 'src/zz-nouveau-ensemble.test.ts');
    commit();
    assert.ok(lignes(socle(base).stdout).includes('src/zz-nouveau-ensemble.test.ts'));
  });

  test('une documentation seule n’appelle aucun écran et reste loin de toute la suite', () => {
    retour();
    writeFileSync(join(clone, 'docs/guides/tests-ecran/note-ensemble-socle.md'), 'une note\n');
    git('add', 'docs/guides/tests-ecran/note-ensemble-socle.md');
    commit();
    const r = socle(base);
    assert.equal(r.status, 0, r.stderr);
    const l = lignes(r.stdout);
    assert.ok(!l.some((f) => f.startsWith('src/e2e/')), 'aucun écran');
    assert.ok(l.length < 100, `${l.length} lignes`);
  });

  test('HEAD pris comme base rend une liste vide', () => {
    retour();
    const r = socle('HEAD');
    assert.equal(r.status, 0, r.stderr);
    assert.equal(r.stdout, '');
  });

  test('le verrou des paquets change : toute la suite (hors écran compris)', () => {
    retour();
    appendFileSync(join(clone, 'package-lock.json'), '\n');
    commit();
    const l = lignes(socle(base).stdout);
    const tous = git('ls-files', 'src', 'frontend/src').split('\n').filter((f) => f.endsWith('.test.ts'));
    assert.ok(tous.length > 700);
    assert.deepEqual(l, [...tous].sort());
  });

  test('un fichier non documentaire supprimé : toute la suite, dans le doute', () => {
    retour();
    unlinkSync(join(clone, 'scripts/essai-moteur-alpha.ts'));
    commit();
    const l = lignes(socle(base).stdout);
    const tous = git('ls-files', 'src', 'frontend/src').split('\n').filter((f) => f.endsWith('.test.ts'));
    assert.deepEqual(l, [...tous].sort());
  });

  test('une base qui n’est pas un commit : sortie 2 et aucune liste partielle', () => {
    retour();
    const r = socle('0000000000000000000000000000000000000000');
    assert.equal(r.status, 2, r.stdout + r.stderr);
    assert.equal(r.stdout, '');
    assert.notEqual(r.stderr, '');
  });
});

describe('jouer : une liste de fichiers', () => {
  test('une liste est jouée seule : sortie 0, le rapport ne compte que ses 10 tests', { timeout: 600_000 }, () => {
    retour();
    const rapport = join(clone, 'resultats.tap');
    rmSync(rapport, { force: true });
    writeFileSync(join(clone, 'liste.txt'), 'frontend/src/outils/battlemap/flux.test.ts\n');
    const r = jouer('liste.txt');
    assert.equal(r.status, 0, (r.stdout + r.stderr).slice(-3000));
    const tap = readFileSync(rapport, 'utf8');
    const ok = tap.split('\n').filter((l) => /^(ok|not ok) \d+ - /.test(l));
    assert.equal(ok.length, 10, tap.slice(0, 2000));
    assert.ok(ok.every((l) => l.startsWith('ok')));
    assert.ok(tap.includes('un flux sain mais calme (battement toutes les 20 s) ne bascule jamais en sondage'));
    assert.ok(!tap.includes('personnaliser'), 'aucun test d’un autre fichier');
  });

  test('une liste vide rend TAP 1..0 et la sortie 0', { timeout: 600_000 }, () => {
    retour();
    const rapport = join(clone, 'resultats.tap');
    rmSync(rapport, { force: true });
    writeFileSync(join(clone, 'vide.txt'), '');
    const r = jouer('vide.txt');
    assert.equal(r.status, 0, (r.stdout + r.stderr).slice(-3000));
    assert.equal(readFileSync(rapport, 'utf8').trim(), 'TAP version 13\n1..0');
  });

  test('une liste vide reste rouge sur une erreur de type', { timeout: 600_000 }, () => {
    retour();
    writeFileSync(join(clone, 'src/zz-type-casse.ts'), "export const n: number = 'pas un nombre';\n");
    writeFileSync(join(clone, 'vide.txt'), '');
    const r = jouer('vide.txt');
    assert.notEqual(r.status, 0, (r.stdout + r.stderr).slice(-2000));
  });

  test('un fichier de liste qui n’existe pas : sortie 2', () => {
    retour();
    writeFileSync(join(clone, 'liste.txt'), 'src/fantome.test.ts\n');
    assert.equal(jouer('liste.txt').status, 2);
  });

  test('la liste du socle d’un changement de module se joue verte, sans test d’un autre fichier', { timeout: 1_800_000 }, () => {
    retour();
    touche('frontend/src/outils/battlemap/flux.ts');
    commit();
    const s = socle(base);
    assert.equal(s.status, 0, s.stderr);
    // Ce fichier-ci écrit des chemins non littéraux : le socle le range dans toute liste (dans le doute on joue) ;
    // le rejouer ici ferait jouer ce test par lui-même sans fin.
    const soi = 'src/scripts-tests/socle-jouer-ensemble-besoin.test.ts';
    const liste = lignes(s.stdout);
    assert.ok(liste.length > 0 && liste.length < 300);
    assert.ok(liste.includes('frontend/src/outils/battlemap/flux.test.ts'));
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
