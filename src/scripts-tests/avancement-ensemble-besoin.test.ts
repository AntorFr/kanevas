// Avancement des tests, écrit depuis le besoin « Livre » de kanevas-avancement-tests (niveau ensemble, sans lire le code) :
// chaque fichier de tests s'écrit à sa fin avec ses résultats et sa durée, le fichier en cours est nommé
// `# en jeu : <fichier>`, jamais le fichier du rapport ; `--faits <liste>` : les fichiers déjà joués ne sont pas rejoués.
// Les vraies commandes tournent dans un dépôt jetable dont les étapes npm sont factices.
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

const AVANCEMENT = 'resultats-avancement.tap';
const trace = (nom: string) => `node -e "require('fs').appendFileSync('etapes.log','${nom}\\n')"`;
const en_tete = "import { test, describe } from 'node:test';\nimport assert from 'node:assert/strict';\n";
const lentUn = (n: string) => `${en_tete}import { writeFileSync } from 'node:fs';
test('lent ${n}', async () => { writeFileSync('lent-${n}.demarre', '1'); await new Promise((r) => setTimeout(r, 120_000)); });
`;
const FIXTURES: Record<string, string> = {
  'src/a.test.ts': `${en_tete}describe('groupe de a', () => { test('premier de a', () => {}); test('second de a', () => {}); });\n`,
  'src/b.test.ts': `${en_tete}test('rouge de b', () => { assert.equal(1 + 1, 3); });\n`,
  'src/e.test.ts': `throw new Error('plante au chargement');\n`,
  'src/g.test.ts': `${en_tete}test('titre de g', () => {});\n`,
};

/** The fixture file of a letter, found by its key: the fixtures' own paths, not a folder of this repository. */
const nomFixture = (n: string) => Object.keys(FIXTURES).find((k) => k.endsWith(`/${n}.test.ts`))!;

function poche(extra: Record<string, string> = {}): string {
  const d = mkdtempSync(join(tmpdir(), 'avancement-besoin-'));
  jetables.push(d);
  cpSync(join(RACINE, 'scripts'), join(d, 'scripts'), { recursive: true });
  // A proof plays the judging scripts of `main` over the tree (`tests.outillage`): what is tested is the scripts the
  // commit delivers, so each tracked script is read back from HEAD when git can give it.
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
  for (const [f, contenu] of Object.entries({ ...FIXTURES, ...extra })) {
    mkdirSync(join(d, f, '..'), { recursive: true });
    writeFileSync(join(d, f), contenu);
  }
  return d;
}
const env = () => { const e = { ...process.env, NODE_OPTIONS: '' }; delete e.NODE_TEST_CONTEXT; return e; };
const joue = (d: string, args: string[]) => spawnSync(process.execPath, ['scripts/tests-attestes.mjs', '--local', ...args], { cwd: d, encoding: 'utf8', env: env() });
const lit = (d: string, f: string) => (existsSync(join(d, f)) ? readFileSync(join(d, f), 'utf8') : '');
const attendre = async (cond: () => boolean, quoi: string) => {
  const fin = Date.now() + 90_000;
  while (!cond()) {
    if (Date.now() > fin) assert.fail(`timeout waiting for ${quoi}`);
    await new Promise((r) => setTimeout(r, 100));
  }
};
const bloc = (rapport: string, fichier: string) => {
  const f = fichier.replace(/\./g, '\\.');
  return rapport.match(new RegExp(`# Subtest: ${f}\\n((?:.*\\n)*?)((?:not )?ok \\d+ - ${f})\\n  ---\\n  duration_ms: ([\\d.]+)\\n  \\.\\.\\.\\n`));
};

describe('avancement : un run mené à son terme (écran sans objet : outil de ligne de commande)', () => {
  test('chaque fichier a son bloc avec ses tests, son verdict et sa durée ; un fichier qui plante au chargement est not ok', () => {
    const d = poche();
    const r = joue(d, []);
    assert.equal(r.status, 1, r.stdout + r.stderr);
    const rapport = lit(d, AVANCEMENT);
    const a = bloc(rapport, 'src/a.test.ts');
    assert.ok(a, rapport);
    assert.match(a[2], /^ok /);
    assert.match(a[1], /premier de a/);
    assert.match(a[1], /second de a/);
    const b = bloc(rapport, 'src/b.test.ts');
    assert.ok(b, rapport);
    assert.match(b[2], /^not ok /);
    assert.match(b[1], /rouge de b/);
    const e = bloc(rapport, 'src/e.test.ts');
    assert.ok(e, `a file that crashes at load still ends with a verdict:\n${rapport}`);
    assert.match(e[2], /^not ok /);
    const g = bloc(rapport, 'src/g.test.ts');
    assert.ok(g && /^ok /.test(g[2]), rapport);
  });

  test('un rapport laissé par un run antérieur n’est jamais lu comme celui de ce run', () => {
    const d = poche();
    writeFileSync(join(d, AVANCEMENT), '# en jeu : src/fantome.test.ts\n# Subtest: src/vieux.test.ts\nok 1 - src/vieux.test.ts\n  ---\n  duration_ms: 5\n  ...\n');
    joue(d, []);
    const rapport = lit(d, AVANCEMENT);
    assert.ok(!rapport.includes('fantome'), rapport);
    assert.ok(!rapport.includes('vieux'), rapport);
    assert.ok(rapport.includes('src/a.test.ts'), rapport);
  });

  test('le fichier du rapport n’est jamais nommé dans le rapport, ni resultats.tap', () => {
    const d = poche();
    joue(d, []);
    assert.ok(!lit(d, AVANCEMENT).includes('resultats'), lit(d, AVANCEMENT));
    assert.ok(!lit(d, 'resultats.tap').includes('resultats-avancement'));
  });
});

describe('avancement : deux fichiers en jeu au moment de la coupure', () => {
  test('SIGKILL avec deux lents en jeu : les deux sont nommés en jeu, le fini garde son bloc, aucun bloc à moitié', async () => {
    const d = poche({ 'src/l1.test.ts': lentUn('1'), 'src/l2.test.ts': lentUn('2') });
    // Only the two slow files and a quick one: remove the others so the pool holds exactly the two slow ones at the end.
    for (const f of ['b', 'e', 'g']) rmSync(join(d, nomFixture(f)));
    const enfant = spawn(process.execPath, ['scripts/tests-attestes.mjs', '--local', '--concurrence', '2'], { cwd: d, env: env(), stdio: 'ignore', detached: true });
    const fini = new Promise((r) => enfant.on('close', r));
    await attendre(() => existsSync(join(d, 'lent-1.demarre')) && existsSync(join(d, 'lent-2.demarre')) && lit(d, AVANCEMENT).includes('# Subtest: src/a.test.ts'), 'both slow files in play and a finished');
    process.kill(-enfant.pid!, 'SIGKILL');
    await fini;
    const rapport = lit(d, AVANCEMENT);
    assert.ok(rapport.endsWith('\n'), rapport);
    assert.match(rapport, /^# en jeu : src\/l1\.test\.ts$/m);
    assert.match(rapport, /^# en jeu : src\/l2\.test\.ts$/m);
    assert.ok(!rapport.includes('# Subtest: src/l1.test.ts') && !rapport.includes('# Subtest: src/l2.test.ts'), rapport);
    const a = bloc(rapport, 'src/a.test.ts');
    assert.ok(a && /^ok /.test(a[2]), rapport);
  });
});

describe('--faits : la liste des fichiers déjà joués, que la commande ne rejoue pas', () => {
  test('une liste avec lignes vides et doublons retire quand même ses fichiers, et le reste se joue seul', () => {
    const d = poche();
    writeFileSync(join(d, 'faits.txt'), '\nsrc/a.test.ts\n\nsrc/a.test.ts\nsrc/b.test.ts\n\n');
    const r = joue(d, ['--faits', 'faits.txt']);
    assert.equal(r.status, 1, 'src/e.test.ts still plays and fails: ' + r.stdout + r.stderr);
    const rapport = lit(d, AVANCEMENT);
    assert.ok(!rapport.includes('src/a.test.ts') && !rapport.includes('src/b.test.ts'), rapport);
    assert.ok(bloc(rapport, 'src/g.test.ts'), rapport);
    assert.ok(bloc(rapport, 'src/e.test.ts'), rapport);
    const tap = lit(d, 'resultats.tap');
    assert.ok(!tap.includes('premier de a') && !tap.includes('rouge de b'), tap);
    assert.match(tap, /ok \d+ - titre de g/);
  });

  test('la reprise de bout en bout : coupé, puis relancé avec les fichiers finis, le rapport de la reprise ne contient que le reste, vert', async () => {
    const d = poche({ 'src/l1.test.ts': `${en_tete}import { existsSync, writeFileSync } from 'node:fs';\ntest('lent 1', async () => { writeFileSync('lent-1.demarre', '1'); if (!existsSync('rapide')) await new Promise((r) => setTimeout(r, 120_000)); });\n` });
    for (const f of ['b', 'e']) rmSync(join(d, nomFixture(f)));
    const enfant = spawn(process.execPath, ['scripts/tests-attestes.mjs', '--local'], { cwd: d, env: env(), stdio: 'ignore', detached: true });
    const fini = new Promise((r) => enfant.on('close', r));
    await attendre(() => existsSync(join(d, 'lent-1.demarre')) && lit(d, AVANCEMENT).includes('# Subtest: src/a.test.ts') && lit(d, AVANCEMENT).includes('# Subtest: src/g.test.ts'), 'slow in play, others finished');
    process.kill(-enfant.pid!, 'SIGKILL');
    await fini;
    // the finished files are read from the report, as the chain does
    const finis = [...lit(d, AVANCEMENT).matchAll(/^(?:not )?ok \d+ - (src\/\S+)$/gm)].map((m) => m[1]);
    assert.deepEqual(finis.sort(), ['src/a.test.ts', 'src/g.test.ts']);
    writeFileSync(join(d, 'rapide'), '1');
    writeFileSync(join(d, 'faits.txt'), finis.join('\n') + '\n');
    const r = joue(d, ['--faits', 'faits.txt']);
    assert.equal(r.status, 0, r.stdout + r.stderr);
    const rapport = lit(d, AVANCEMENT);
    assert.ok(bloc(rapport, 'src/l1.test.ts'), rapport);
    assert.ok(!rapport.includes('src/a.test.ts') && !rapport.includes('src/g.test.ts'), rapport);
  });

  test('une liste qui nomme tous les fichiers : rien ne se joue, sortie 0, ni build ni typecheck, aucun bloc', () => {
    const d = poche();
    writeFileSync(join(d, 'faits.txt'), Object.keys(FIXTURES).join('\n') + '\n');
    const r = joue(d, ['--faits', 'faits.txt']);
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.equal(lit(d, 'resultats.tap'), 'TAP version 13\n1..0\n');
    assert.equal(lit(d, 'etapes.log'), '');
    assert.ok(!lit(d, AVANCEMENT).includes('# Subtest'), lit(d, AVANCEMENT));
  });

  test('un chemin de liste qui n’existe pas (première tentative) : tout se joue', () => {
    const d = poche();
    const r = joue(d, ['--faits', 'n-existe-pas.txt']);
    assert.equal(r.status, 1, r.stdout + r.stderr);
    for (const f of ['a', 'b', 'e', 'g']) assert.ok(bloc(lit(d, AVANCEMENT), nomFixture(f)), f);
  });
});

describe('la déclaration du dépôt', () => {
  test('resultats-avancement.tap est ignoré par git', () => {
    const r = spawnSync('git', ['check-ignore', '-q', AVANCEMENT], { cwd: RACINE });
    assert.equal(r.status, 0, 'resultats-avancement.tap must be git-ignored');
  });

  test('.sdlc.yaml : avancement est posé, distinct de rapport:, {faits} dans commande: et fiche: seulement', () => {
    const yaml = readFileSync(join(RACINE, '.sdlc.yaml'), 'utf8');
    const val = (cle: string) => yaml.match(new RegExp(`^  ${cle}: (.*)$`, 'm'))?.[1];
    assert.equal(val('avancement'), AVANCEMENT);
    assert.equal(val('rapport'), 'resultats.tap');
    for (const k of ['commande', 'fiche']) assert.ok(val(k)?.includes('{faits}'), k);
    for (const k of ['local', 'ecrans', 'rejouer', 'jouer', 'socle_liste', 'ecrans_liste', 'fichiers', 'installation']) assert.ok(!val(k)?.includes('{faits}'), k);
    assert.ok(val('jouer'), 'jouer: declared');
    assert.ok(execFileSync('git', ['ls-files', 'scripts/avancement-tests.mjs'], { cwd: RACINE, encoding: 'utf8' }).trim(), 'tracked');
    assert.ok(/^  outillage: .*scripts\/avancement-tests\.mjs/m.test(yaml), 'outillage lists the reporter');
  });
});
