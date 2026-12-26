// Progress of the suite, file by file (AD-avancement-1 to 5), written from the exit criterion:
// a run killed while a slow file is in play keeps the finished files (`ok`/`not ok`, `duration_ms`) and names the
// slow one `# en jeu :`, with no half block; played again with `--faits` it plays only the rest; a `--faits` that
// lists everything is `1..0`, exit 0, no build; the report is never the `rapport:` file. The second half reads the
// real `.sdlc.yaml` and applies the three rules of `TestSuite.Check`, one by one.
// The real scripts run in a throw-away repository whose npm steps are fake and leave a trace.
import assert from 'node:assert/strict';
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';

const RACINE = fileURLToPath(new URL('../../', import.meta.url));
const jetables: string[] = [];
after(() => { for (const d of jetables) rmSync(d, { recursive: true, force: true }); });

const trace = (nom: string) => `node -e "require('fs').appendFileSync('etapes.log','${nom}\\n')"`;
const AVANCEMENT = 'resultats-avancement.tap';

const en_tete = "import { test } from 'node:test';\nimport assert from 'node:assert/strict';\n";
const lent = `${en_tete}import { existsSync, writeFileSync } from 'node:fs';
test('le lent', async () => {
  writeFileSync('lent.demarre', '1');
  if (!existsSync('rapide')) await new Promise((r) => setTimeout(r, 120_000));
});
`;
const FIXTURES: Record<string, string> = {
  'src/a.test.ts': `${en_tete}test('titre de a', () => {});\n`,
  'src/b.test.ts': `${en_tete}test('titre de b', () => { assert.fail('rouge'); });\n`,
  'src/c.test.ts': lent,
  'src/d.test.ts': `${en_tete}test('titre de d', () => {});\n`,
};

function poche(): string {
  const d = mkdtempSync(join(tmpdir(), 'avancement-'));
  jetables.push(d);
  cpSync(join(RACINE, 'scripts'), join(d, 'scripts'), { recursive: true });
  // A proof plays the judging scripts of `main` over the tree (`tests.outillage`): what is tested here is the
  // scripts the commit delivers, so each tracked script is read back from HEAD when git can give it.
  for (const f of execFileSync('git', ['ls-files', 'scripts'], { cwd: RACINE, encoding: 'utf8' }).split('\n').filter((x) => /\.mjs$/.test(x))) {
    try { writeFileSync(join(d, f), execFileSync('git', ['show', `HEAD:${f}`], { cwd: RACINE, maxBuffer: 1 << 24 })); } catch { /* not in HEAD: the copy stays */ }
  }
  symlinkSync(join(RACINE, 'node_modules'), join(d, 'node_modules'));
  mkdirSync(join(d, 'rust/pkg'), { recursive: true });
  mkdirSync(join(d, 'frontend/src'), { recursive: true });
  writeFileSync(join(d, 'package.json'), JSON.stringify({
    type: 'module',
    scripts: { 'build:wasm': trace('build:wasm'), typecheck: trace('typecheck'), build: trace('build') },
  }));
  for (const [f, contenu] of Object.entries(FIXTURES)) {
    mkdirSync(join(d, f, '..'), { recursive: true });
    writeFileSync(join(d, f), contenu);
  }
  return d;
}
const env = () => { const e = { ...process.env, NODE_OPTIONS: '' }; delete e.NODE_TEST_CONTEXT; return e; };
const joue = (d: string, args: string[]) => spawnSync(process.execPath, ['scripts/tests-attestes.mjs', '--local', ...args], { cwd: d, encoding: 'utf8', env: env() });
const lit = (d: string, f: string) => (existsSync(join(d, f)) ? readFileSync(join(d, f), 'utf8') : '');
const etapes = (d: string) => lit(d, 'etapes.log').split('\n').filter(Boolean);
const attendre = async (cond: () => boolean, quoi: string) => {
  const fin = Date.now() + 90_000;
  while (!cond()) {
    if (Date.now() > fin) assert.fail(`timeout waiting for ${quoi}`);
    await new Promise((r) => setTimeout(r, 100));
  }
};

/** The fixture file of a letter, found by its key: the fixtures' own paths, not a folder of this repository. */
const nomFixture = (n: string) => Object.keys(FIXTURES).find((k) => k.endsWith(`/${n}.test.ts`))!;

/** Starts the suite on the fixtures and kills it, children included, while `src/c.test.ts` is in play. */
async function coupee(d: string): Promise<void> {
  const enfant = spawn(process.execPath, ['scripts/tests-attestes.mjs', '--local'], { cwd: d, env: env(), stdio: 'ignore', detached: true });
  const fini = new Promise((r) => enfant.on('close', r));
  await attendre(() => existsSync(join(d, 'lent.demarre'))
    && ['a', 'b', 'd'].every((n) => lit(d, AVANCEMENT).includes(`# Subtest: ${nomFixture(n)}`)), 'the slow file in play and the others finished');
  process.kill(-enfant.pid!, 'SIGKILL');
  await fini;
}

describe('un run coupé par SIGKILL pendant que le lent est en jeu', () => {
  test('le rapport garde les fichiers finis avec leur verdict et leur durée, nomme le lent en jeu, sans bloc à moitié écrit', async () => {
    const d = poche();
    await coupee(d);
    const rapport = lit(d, AVANCEMENT);
    assert.ok(rapport.endsWith('\n'), 'a trailing partial line');
    assert.match(rapport, /^ok \d+ - src\/a\.test\.ts$/m);
    assert.match(rapport, /^not ok \d+ - src\/b\.test\.ts$/m);
    assert.match(rapport, /^ok \d+ - src\/d\.test\.ts$/m);
    // each finished file: its Subtest line, its tests, its verdict and a duration, in that order
    for (const n of ['a', 'b', 'd']) {
      const f = nomFixture(n);
      const m = rapport.match(new RegExp(`# Subtest: ${f.replace('.', '\\.')}\\n((?:.*\\n)*?)((?:not )?ok \\d+ - ${f.replace('.', '\\.')})\\n  ---\\n  duration_ms: (\\d+(?:\\.\\d+)?)\\n  \\.\\.\\.\\n`));
      assert.ok(m, `block of ${f}:\n${rapport}`);
      assert.match(m[1], new RegExp(`titre de ${n}`));
    }
    // the slow one: its line « en jeu », no block, no verdict
    assert.match(rapport, /^# en jeu : src\/c\.test\.ts$/m);
    assert.ok(!rapport.includes('# Subtest: src/c.test.ts'), rapport);
    assert.ok(!/ok \d+ - src\/c\.test\.ts/.test(rapport), rapport);
    // every line is whole: the report holds only known shapes
    for (const l of rapport.split('\n').filter(Boolean)) {
      assert.match(l, /^(# en jeu : \S+|# Subtest: \S+|\s*(not )?ok \d+ - .+|\s+---|\s+duration_ms: [\d.]+|\s+\.\.\.)$/, `line « ${l} »`);
    }
  });

  test('le rapport n’est jamais le fichier de rapport: (resultats.tap) et resultats.tap n’a rien de la ligne en jeu', async () => {
    const d = poche();
    await coupee(d);
    assert.notEqual(AVANCEMENT, 'resultats.tap');
    assert.ok(!lit(d, 'resultats.tap').includes('en jeu'), 'en jeu in resultats.tap');
    assert.ok(!lit(d, AVANCEMENT).includes('TAP version'), 'the avancement is not resultats.tap');
  });

  test('relancé avec --faits = les fichiers finis, il ne joue que le reste, et sans le lent rouge ni les finis', async () => {
    const d = poche();
    await coupee(d);
    writeFileSync(join(d, 'rapide'), '1');
    writeFileSync(join(d, 'faits.txt'), 'src/a.test.ts\nsrc/b.test.ts\nsrc/d.test.ts\n');
    const r = joue(d, ['--faits', 'faits.txt']);
    assert.equal(r.status, 0, r.stdout + r.stderr);
    const tap = lit(d, 'resultats.tap');
    assert.match(tap, /ok \d+ - le lent/);
    for (const autre of ['titre de a', 'titre de b', 'titre de d']) assert.ok(!tap.includes(autre), tap);
    const rapport = lit(d, AVANCEMENT);
    assert.match(rapport, /# Subtest: src\/c\.test\.ts/);
    assert.ok(!rapport.includes('src/a.test.ts'), 'an earlier run is never read as this one: the report restarts');
    assert.ok(!rapport.includes('src/b.test.ts'), rapport);
  });

  test('--faits qui liste tout : 1..0, sortie 0, ni typecheck ni build ni test joué', () => {
    const d = poche();
    writeFileSync(join(d, 'faits.txt'), Object.keys(FIXTURES).join('\n') + '\n');
    const r = joue(d, ['--faits', 'faits.txt']);
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.equal(lit(d, 'resultats.tap'), 'TAP version 13\n1..0\n');
    assert.deepEqual(etapes(d), []);
    assert.ok(!existsSync(join(d, 'lent.demarre')), 'a test was played');
    assert.ok(!lit(d, AVANCEMENT).includes('# Subtest'), 'no block for nothing played');
  });

  test('--faits : liste absente, vide ou noms inconnus ne retirent rien', () => {
    const d = poche();
    writeFileSync(join(d, 'rapide'), '1');
    writeFileSync(join(d, 'vide.txt'), '\n');
    writeFileSync(join(d, 'inconnus.txt'), 'src/nexiste.test.ts\n');
    for (const liste of ['absente.txt', 'vide.txt', 'inconnus.txt']) {
      const r = joue(d, ['--faits', liste]);
      assert.equal(r.status, 1, `${liste}: b fails\n${r.stdout}${r.stderr}`);
      const tap = lit(d, 'resultats.tap');
      for (const t of ['titre de a', 'titre de b', 'titre de d', 'le lent']) assert.ok(tap.includes(t), `${liste}: ${t}`);
    }
  });

  test('--faits sans chemin : refusé (2)', () => {
    const r = joue(poche(), ['--faits']);
    assert.equal(r.status, 2, r.stdout + r.stderr);
  });

  test('--jouer ignore --faits mais écrit le même avancement', () => {
    const d = poche();
    writeFileSync(join(d, 'rapide'), '1');
    writeFileSync(join(d, 'liste.txt'), 'src/a.test.ts\nsrc/c.test.ts\n');
    writeFileSync(join(d, 'faits.txt'), 'src/a.test.ts\nsrc/c.test.ts\n');
    const r = spawnSync(process.execPath, ['scripts/tests-attestes.mjs', '--jouer', 'liste.txt', '--faits', 'faits.txt'], { cwd: d, encoding: 'utf8', env: env() });
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.match(lit(d, 'resultats.tap'), /titre de a/);
    const rapport = lit(d, AVANCEMENT);
    assert.match(rapport, /^# Subtest: src\/a\.test\.ts$/m);
    assert.match(rapport, /^# Subtest: src\/c\.test\.ts$/m);
  });

  test('un fichier qui échoue donne not ok dans le rapport et la sortie 1 ; les totaux de resultats.tap sont ceux des fichiers joués', () => {
    const d = poche();
    writeFileSync(join(d, 'rapide'), '1');
    const r = joue(d, []);
    assert.equal(r.status, 1);
    const tap = lit(d, 'resultats.tap');
    assert.match(tap, /^1\.\.4$/m);
    assert.match(tap, /^not ok \d+ - titre de b$/m);
    assert.match(lit(d, AVANCEMENT), /^not ok \d+ - src\/b\.test\.ts$/m);
  });
});

describe('.sdlc.yaml : les trois règles de TestSuite.Check, une à une', () => {
  type Tests = Map<string, string>;
  const lignes = readFileSync(join(RACINE, '.sdlc.yaml'), 'utf8').split('\n');
  const debut = lignes.findIndex((l) => l === 'tests:');
  const declare: Tests = new Map();
  for (const l of lignes.slice(debut + 1)) {
    if (/^\S/.test(l)) break;
    const m = l.match(/^ {2}(\w+):\s*(.*)$/);
    if (m) declare.set(m[1], m[2].trim());
  }
  const avec = (modif: (t: Tests) => void): Tests => { const t = new Map(declare); modif(t); return t; };

  const COMMANDES = ['commande', 'fiche', 'local', 'ecrans', 'rejouer', 'jouer', 'fichiers', 'installation', 'socle_liste', 'ecrans_liste'];
  // (a) avancement posé ⇒ {faits} dans commande: (et fiche: si déclaré)
  const regleA = (t: Tests): boolean => !t.get('avancement') || (!!t.get('commande')?.includes('{faits}') && (!t.has('fiche') || t.get('fiche')!.includes('{faits}')));
  // (b) avancement posé ⇒ jouer: déclaré, sans {faits}
  const regleB = (t: Tests): boolean => !t.get('avancement') || (!!t.get('jouer') && !t.get('jouer')!.includes('{faits}'));
  // (c) {faits} dans une commande ⇒ avancement posé
  const regleC = (t: Tests): boolean => !COMMANDES.some((c) => t.get(c)?.includes('{faits}')) || !!t.get('avancement');

  test('le vrai .sdlc.yaml déclare avancement, le rapport est un autre fichier', () => {
    assert.equal(declare.get('avancement'), 'resultats-avancement.tap');
    assert.equal(declare.get('rapport'), 'resultats.tap');
    assert.notEqual(declare.get('avancement'), declare.get('rapport'));
    assert.match(readFileSync(join(RACINE, '.gitignore'), 'utf8'), /^resultats-avancement\.tap$/m);
  });

  test('(a) {faits} dans commande: et dans fiche: ; pas dans local:, ecrans:, rejouer:, jouer:', () => {
    assert.ok(regleA(declare));
    assert.ok(declare.get('commande')!.includes('{faits}'));
    if (declare.has('fiche')) assert.ok(declare.get('fiche')!.includes('{faits}'));
    for (const c of ['local', 'ecrans', 'rejouer', 'jouer']) assert.ok(!declare.get(c)?.includes('{faits}'), `${c} carries {faits}`);
    assert.ok(!regleA(avec((t) => t.set('commande', 'npm ci && node scripts/tests-attestes.mjs'))), 'the rule must catch a commande without {faits}');
    if (declare.has('fiche')) assert.ok(!regleA(avec((t) => t.set('fiche', 'npm ci && node scripts/tests-attestes.mjs --fiche {base}'))));
  });

  test('(b) jouer: déclaré, sans {faits}', () => {
    assert.ok(regleB(declare));
    assert.ok(declare.get('jouer'));
    assert.ok(!regleB(avec((t) => t.delete('jouer'))));
    assert.ok(!regleB(avec((t) => t.set('jouer', `${declare.get('jouer')} --faits {faits}`))));
  });

  test('(c) {faits} dans une commande ⇒ avancement posé, et la constante AVANCEMENT du script est la clé déclarée', async () => {
    assert.ok(regleC(declare));
    assert.ok(!regleC(avec((t) => t.delete('avancement'))));
    const { AVANCEMENT: constante } = await import(join(RACINE, 'scripts/avancement-tests.mjs'));
    assert.equal(constante, declare.get('avancement'));
    assert.notEqual(constante, declare.get('rapport'));
    assert.ok(declare.get('outillage')!.includes('scripts/avancement-tests.mjs'), 'the reporter judges: it is part of the tooling');
  });
});
