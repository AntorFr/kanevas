// B-gestes-ecran-2, set test (written from the need): a developer adds a write route of the screens, the product's guard
// (`src/routes/gestes-api.test.ts`) fails and names it; a door or a reasoned exception in the census turns it green. The
// guard is played as it stands on a copy of the sources in which the routes and the census lines are really written.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { appendFileSync, cpSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';

const RACINE = fileURLToPath(new URL('../../', import.meta.url));
let copie: string;

before(() => {
  copie = mkdtempSync(join(tmpdir(), 'gestes-garde-'));
  for (const d of ['src', 'scripts', 'docs', 'frontend/src', 'package.json', 'tsconfig.json', '.sdlc.yaml']) {
    cpSync(join(RACINE, d), join(copie, d), { recursive: true });
  }
  for (const d of ['node_modules', 'rust', 'assets']) if (existsSync(join(RACINE, d))) symlinkSync(join(RACINE, d), join(copie, d));
});
after(() => rmSync(copie, { recursive: true, force: true }));

/** Plays the guard on the copy, as the suite plays it. */
function garde(): Promise<{ code: number | null; sortie: string }> {
  const env = { ...process.env };
  // A test runner started from a test must not believe it is one of its children.
  delete env.NODE_TEST_CONTEXT;
  return new Promise((fin) => {
    const p = spawn(process.execPath, ['--import', 'tsx', '--test', 'src/routes/gestes-api.test.ts'], { cwd: copie, env });
    let sortie = '';
    p.stdout.on('data', (d) => (sortie += d));
    p.stderr.on('data', (d) => (sortie += d));
    p.on('close', (code) => fin({ code, sortie }));
  });
}

/** Writes code at the top of a registrar of the application. */
function ajouter(fichier: string, signature: string, code: string) {
  const chemin = join(copie, fichier);
  const texte = readFileSync(chemin, 'utf8');
  assert.ok(texte.includes(signature), `${fichier}: ${signature}`);
  writeFileSync(chemin, texte.replace(signature, `${signature}\n${code}`));
}

const PROTEGEE = 'DELETE /api/univers/:id/essai-verif/:vid';
const OUVERTE = 'POST /essai-verif-ouvert';
const TROISIEME = 'PUT /api/univers/:id/essai-verif';
const NOUVELLES = [PROTEGEE, OUVERTE, TROISIEME];
const LOT = 'docs/guides/gestes-api/lot-essai-verif.md';

/** Replaces the trial lot by one line per given route. */
const recenser = (lignes: [string, string, string][]) =>
  writeFileSync(join(copie, LOT), [
    '| Route | Gesture | Verdict | Door or reason |', '|---|---|---|---|',
    ...lignes.map(([r, v, d]) => `| \`${r}\` | try the guard | ${v} | ${d} |`), '',
  ].join('\n'));

const bonnes: [string, string, string][] = [
  [PROTEGEE, 'door', 'API `DELETE /api/v1/univers/:id/fiches/:cle`'],
  [OUVERTE, 'exception', 'session: only a browser signs in'],
  [TROISIEME, 'door', 'MCP `creer_fiche`'],
];

describe('a write route added to the application', () => {
  test('the guard is green on the sources as they are', async () => {
    const r = await garde();
    assert.equal(r.code, 0, r.sortie.slice(-4000));
  });

  test('without a line, the guard fails, names each route and says where to write it', async () => {
    ajouter('src/routes/univers.ts', 'export function registerUniversRoutes(app: FastifyInstance) {',
      "  app.delete('/api/univers/:id/essai-verif/:vid(^[0-9]+$)', async () => ({}));\n" +
      "  app.put('/api/univers/:id/essai-verif', async () => ({}));");
    ajouter('src/routes/auth.ts', 'export async function registerAuthRoutes(app: FastifyInstance) {',
      "  app.post('/essai-verif-ouvert', async () => ({}));");
    // A token route and a read need no line.
    ajouter('src/routes/import-contenu.ts', 'for (const prefixe of PREFIXES) {',
      "    scope.post(`${prefixe}/univers/:id/essai-verif-jeton`, { config: { portee: 'contenu' } }, async () => ({}));");
    appendFileSync(join(copie, 'src/routes/univers.ts'), '\n');
    const r = await garde();
    assert.notEqual(r.code, 0, 'the guard stays green with routes that have no line');
    for (const route of NOUVELLES) assert.ok(r.sortie.includes(`${route}: no line in the census`), `${route}\n${r.sortie.slice(-4000)}`);
    assert.match(r.sortie, /docs\/guides\/gestes-api\/lot-<name>\.md/);
    assert.match(r.sortie, /door, exception, missing/);
    assert.ok(!r.sortie.includes('essai-verif-jeton: '), 'a token route is asked for a line');
  });

  test('a door or a reasoned exception for each turns it green', async () => {
    recenser(bonnes);
    const r = await garde();
    assert.equal(r.code, 0, r.sortie.slice(-4000));
  });

  test('« missing », an exception without a reason and a door that does not exist stay red, each route named', async () => {
    recenser([
      [PROTEGEE, 'missing', 'no door yet'],
      [OUVERTE, 'exception', 'session:'],
      [TROISIEME, 'door', 'MCP `no_such_tool`'],
    ]);
    const r = await garde();
    assert.notEqual(r.code, 0);
    assert.ok(r.sortie.includes(`${PROTEGEE}: « missing » is not in the closed list`), r.sortie.slice(-4000));
    assert.ok(r.sortie.includes(`${OUVERTE}: exception « session » gives no reason`), r.sortie.slice(-4000));
    assert.ok(r.sortie.includes(`${TROISIEME}: the MCP door lists no tool \`no_such_tool\``), r.sortie.slice(-4000));
  });
});
