// A refused launch of `tests-attestes.mjs` writes and removes nothing, an accepted one leaves nothing of an
// earlier progress report (AD-avancement-2), written from the exit criterion. The scripts of HEAD run in a
// throw-away git repository whose npm steps are fake and leave a trace.
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';

const RACINE = fileURLToPath(new URL('../../', import.meta.url));
const AVANCEMENT = 'resultats-avancement.tap';
const TEMOIN = '# Subtest: src/vieux.test.ts\nok 1 - src/vieux.test.ts\n';
const TEMOIN_TAP = 'TAP version 13\nok 1 - témoin\n1..1\n';
const jetables: string[] = [];
after(() => { for (const d of jetables) rmSync(d, { recursive: true, force: true }); });

const trace = (nom: string, code = 0) => `node -e "require('fs').appendFileSync('etapes.log','${nom}\\n');process.exit(${code})"`;
const unTest = (titre: string) => `import { test } from 'node:test';\ntest('${titre}', () => {});\n`;
const lit = (d: string, f: string) => (existsSync(join(d, f)) ? readFileSync(join(d, f), 'utf8') : '');

/** The launcher as the commit delivers it (a proof plays the one of `main` over the tree, `tests.outillage`). */
function poche(casses: Record<string, number> = {}): string {
  const d = mkdtempSync(join(tmpdir(), 'lanceur-refus-'));
  jetables.push(d);
  cpSync(join(RACINE, 'scripts'), join(d, 'scripts'), { recursive: true });
  for (const f of execFileSync('git', ['ls-files', 'scripts'], { cwd: RACINE, encoding: 'utf8' }).split('\n').filter((x) => x.endsWith('.mjs'))) {
    try { writeFileSync(join(d, f), execFileSync('git', ['show', `HEAD:${f}`], { cwd: RACINE, maxBuffer: 1 << 24, stdio: ['ignore', 'pipe', 'ignore'] })); } catch { /* not in HEAD */ }
  }
  symlinkSync(join(RACINE, 'node_modules'), join(d, 'node_modules'));
  for (const sous of ['src', 'frontend/src', 'rust/pkg']) mkdirSync(join(d, sous), { recursive: true });
  writeFileSync(join(d, 'src/a.test.ts'), unTest('titre de a'));
  writeFileSync(join(d, 'src/lisez-moi.md'), 'x');
  writeFileSync(join(d, 'liste.txt'), 'src/a.test.ts\n');
  writeFileSync(join(d, 'vide.txt'), '');
  writeFileSync(join(d, 'faits.txt'), 'src/a.test.ts\n');
  const scripts = Object.fromEntries(['build:wasm', 'typecheck', 'build'].map((n) => [n, trace(n, casses[n] ?? 0)]));
  writeFileSync(join(d, 'package.json'), JSON.stringify({ type: 'module', scripts }));
  const git = (...args: string[]) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@exemple.test', ...args], { cwd: d, stdio: 'ignore' });
  git('init', '-q');
  git('add', 'src', 'scripts', 'package.json');
  git('commit', '-qm', 'base');
  writeFileSync(join(d, AVANCEMENT), TEMOIN);
  writeFileSync(join(d, 'resultats.tap'), TEMOIN_TAP);
  return d;
}

const joue = (d: string, args: string[]) => {
  const env = { ...process.env, NODE_OPTIONS: '' };
  delete env.NODE_TEST_CONTEXT;
  return spawnSync(process.execPath, ['scripts/tests-attestes.mjs', ...args], { cwd: d, encoding: 'utf8', env });
};

function refuse(d: string, args: string[], code: number) {
  const r = joue(d, args);
  assert.equal(r.status, code, r.stdout + r.stderr);
  assert.equal(lit(d, AVANCEMENT), TEMOIN, `${args.join(' ')}: the progress report changed`);
  assert.equal(lit(d, 'resultats.tap'), TEMOIN_TAP, `${args.join(' ')}: resultats.tap changed`);
  assert.equal(lit(d, 'etapes.log'), '', `${args.join(' ')}: an npm step ran`);
}

describe('un lancement refusé laisse l’avancement et resultats.tap intacts', () => {
  const refus: Array<[string, string[]]> = [
    ['--concurrence invalide', ['--concurrence', '0']],
    ['--faits sans chemin, un fichier choisi', ['--faits']],
    ['--jouer sans chemin', ['--jouer']],
    ['--jouer, liste illisible', ['--jouer', 'absente.txt']],
    ['--jouer avec --local', ['--local', '--jouer', 'liste.txt']],
    ['--jouer avec --ecrans', ['--ecrans', 'HEAD', '--jouer', 'liste.txt']],
    ['--jouer avec --fiche', ['--fiche', 'HEAD', '--jouer', 'liste.txt']],
    ...['ecrans', 'fiche'].flatMap((n): Array<[string, string[]]> => [
      [`--${n} sans base`, [`--${n}`]],
      [`--${n} suivi d’une option`, [`--${n}`, '--installe']],
      [`--${n} avec une base inconnue`, [`--${n}`, 'pas-un-commit-0123']],
      [`--${n} avec --local`, ['--local', `--${n}`, 'HEAD']],
    ]),
  ];
  for (const [nom, args] of refus) test(nom, () => refuse(poche(), args, 2));

  for (const [nom, ligne] of [['hors du dépôt', '../hors.test.ts'], ['pas un *.test.ts', 'src/lisez-moi.md'], ['fichier absent', 'src/absent.test.ts']]) {
    test(`--jouer, ligne refusée : ${nom}`, () => {
      const d = poche();
      writeFileSync(join(d, 'mauvaise.txt'), `src/a.test.ts\n${ligne}\n`);
      refuse(d, ['--jouer', 'mauvaise.txt'], 2);
    });
  }

  test('un choix des fichiers qui échoue sort avec son code', () => {
    const d = poche();
    const choix = join(d, 'scripts/niveaux-tests.mjs');
    // Only the `--liste` child fails: the launcher imports the same module without that argument.
    writeFileSync(choix, readFileSync(choix, 'utf8').replace(/^(#!.*\n)?/, "$1if (process.argv.includes('--liste')) process.exit(3);\n"));
    refuse(d, ['--ecrans', 'HEAD'], 3);
  });
});

describe('un lancement accepté ne laisse rien d’un avancement antérieur', () => {
  // The run that plays to its end is held by `avancement-ensemble-besoin.test.ts`.
  const acceptes: Array<[string, string[], number, Record<string, number>]> = [
    ['il échoue au typage', ['--jouer', 'liste.txt'], 3, { typecheck: 3 }],
    ['il échoue à la construction', ['--jouer', 'liste.txt'], 5, { build: 5 }],
    ['niveau sans fichier choisi', ['--ecrans', 'HEAD'], 0, {}],
    ['--faits qui nomme tout', ['--local', '--faits', 'faits.txt'], 0, {}],
    ['--jouer d’une liste vide', ['--jouer', 'vide.txt'], 0, {}],
  ];
  for (const [nom, args, code, casses] of acceptes) {
    test(nom, () => {
      const d = poche(casses);
      const r = joue(d, args);
      assert.equal(r.status, code, r.stdout + r.stderr);
      assert.ok(!lit(d, AVANCEMENT).includes('vieux'), lit(d, AVANCEMENT));
    });
  }
});

describe('un jeu qui contient niveaux-base-refusee garde le bloc de chaque fichier', () => {
  test('même à côté d’un lanceur qui efface l’avancement dès son lancement, refusé ou non', () => {
    const d = poche();
    const lanceur = join(d, 'scripts/tests-attestes.mjs');
    // The launcher of before AD-avancement-2's amendment: every launch removes the report of the folder it runs in.
    writeFileSync(lanceur, readFileSync(lanceur, 'utf8').replace(/^const local = /m, 'repartir();\nconst local = '));
    mkdirSync(join(d, 'src/scripts-tests'));
    const refusee = 'src/scripts-tests/niveaux-base-refusee.test.ts';
    cpSync(join(RACINE, refusee), join(d, refusee));
    writeFileSync(join(d, 'src/z.test.ts'), unTest('titre de z'));
    const fichiers = ['src/a.test.ts', refusee, 'src/z.test.ts'];
    writeFileSync(join(d, 'jeu.txt'), `${fichiers.join('\n')}\n`);
    const r = joue(d, ['--jouer', 'jeu.txt', '--concurrence', '1']);
    assert.equal(r.status, 0, r.stdout + r.stderr);
    for (const f of fichiers) assert.ok(lit(d, AVANCEMENT).includes(`\nok ${fichiers.indexOf(f) + 1} - ${f}\n`), `${f}:\n${lit(d, AVANCEMENT)}`);
  });
});
