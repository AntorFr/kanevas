// End-to-end tests of the feature « kanevas-rejeu-fichier », written from its need, through the script's own door
// (`node scripts/rejouer-tests.mjs`). Plan (need → case):
//   whole file   : a test red only after its neighbour is red when replayed by its name alone (nominal); a red
//                  neighbour placed after it, in another describe, makes the replay red (edge); two names of one
//                  file play it once, two files both play whole (edge); a file without a named test is not played (exclusion)
//   title value  : the backslash title of the repository is found by `--fichiers` (nominal); quotes, template and
//                  \u escapes (edge); the source text of a title is not its name (exclusion)
//   one argument : a title holding `|` is found, among several arguments or alone (nominal, edge); separate
//                  arguments are never cut (exclusion)
//   unknown name : error, nothing green; `--fichiers` still prints one `name<TAB>file` line per name found (failure)
// Titles built at run time are out of scope: no test.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';

const RACINE = fileURLToPath(new URL('../../', import.meta.url));
const jetables: string[] = [];
after(() => { for (const d of jetables) rmSync(d, { recursive: true, force: true }); });

const ENTETE = "import assert from 'node:assert/strict';\nimport { describe, test } from 'node:test';\n";

// The second test is green alone and red once its neighbour ran: they share a module-level state.
const VOISINS = `${ENTETE}let ecranSale = false;
describe('fx navigation', () => {
  test('fx ouvre le tiroir', () => { ecranSale = true; });
  test('fx arrive sur un écran propre', () => { assert.equal(ecranSale, false); });
});
`;
// The red one comes after the named test, in another describe of the same file.
const APRES = `${ENTETE}describe('fx premier', () => {
  test('fx nommé et vert', () => { assert.ok(true); });
});
describe('fx second', () => {
  test('fx voisin rouge plus loin', () => { assert.fail('rouge'); });
});
`;
const VERTS = `${ENTETE}describe('fx verts', () => {
  test('fx un', () => {});
  test('fx deux', () => {});
});
`;
const AILLEURS = `${ENTETE}test('fx ailleurs', () => { assert.fail('ce fichier ne devait pas jouer'); });\n`;
// String.raw: what is written here is the source text of the fixture, escapes included.
const TITRES = ENTETE + String.raw`
test('fx admin : % _ \\ littéraux ; q répété', () => {});
test("fx l\"apostrophe \"double\" et \\ barre", () => {});
test(${'`'}fx gabarit \\ sans trou${'`'}, () => {});
test('fx acc\u00e9s de l\'auteur', () => {});
test('fx clé a|b refusée', () => {});
test('fx chemin C:\\tmp|x', () => {});
describe('fx tuyau | cadre', () => { test('fx dedans', () => {}); });
`;

function depot(fichiers: Record<string, string>): string {
  const d = mkdtempSync(join(tmpdir(), 'rejeu-fichier-entier-'));
  jetables.push(d);
  cpSync(join(RACINE, 'scripts'), join(d, 'scripts'), { recursive: true });
  symlinkSync(join(RACINE, 'node_modules'), join(d, 'node_modules'));
  writeFileSync(join(d, 'package.json'), JSON.stringify({ type: 'module' }));
  mkdirSync(join(d, 'frontend/src'), { recursive: true });
  mkdirSync(join(d, 'src'), { recursive: true });
  for (const [nom, contenu] of Object.entries(fichiers)) writeFileSync(join(d, nom), contenu);
  return d;
}

function lance(d: string, ...args: string[]) {
  const env = { ...process.env, NODE_OPTIONS: '' };
  delete env.NODE_TEST_CONTEXT;
  return spawnSync(process.execPath, ['scripts/rejouer-tests.mjs', ...args], { cwd: d, encoding: 'utf8', env });
}

/** Replays the names and returns the exit code and the test lines of the TAP report, sorted. */
function rejoue(d: string, ...noms: string[]) {
  const r = lance(d, ...noms, '--rapport', 'resultats.tap', '--installe');
  const chemin = join(d, 'resultats.tap');
  const tap = existsSync(chemin) ? readFileSync(chemin, 'utf8') : '';
  const joues = [...tap.matchAll(/^\s*((?:not )?ok) \d+ - (.*)$/gm)].map((m) => `${m[1]} ${m[2]}`).sort();
  return { status: r.status, joues, sortie: r.stdout + r.stderr };
}

/** `--fichiers`: the exit code, the printed lines (sorted) and stderr. */
function fichiersDe(d: string, ...noms: string[]) {
  const r = lance(d, '--fichiers', ...noms);
  return { status: r.status, lignes: r.stdout.split('\n').filter(Boolean).sort(), erreur: r.stderr };
}

describe('rejeu : le fichier entier de chaque test nommé', () => {
  test('un test qui ne rougit qu’après son voisin est rouge au rejeu de ce seul nom', () => {
    const d = depot({ 'src/voisins.test.ts': VOISINS });
    const r = rejoue(d, 'fx navigation > fx arrive sur un écran propre');
    assert.equal(r.status, 1, r.sortie);
    assert.deepEqual(r.joues, [
      'not ok fx arrive sur un écran propre',
      'not ok fx navigation',
      'ok fx ouvre le tiroir',
    ], r.sortie);
  });

  test('un voisin rouge placé après, sous un autre describe, rend le rejeu rouge et figure au rapport', () => {
    const d = depot({ 'src/apres.test.ts': APRES });
    const r = rejoue(d, 'fx premier > fx nommé et vert');
    assert.equal(r.status, 1, r.sortie);
    assert.ok(r.joues.includes('ok fx nommé et vert'), r.sortie);
    assert.ok(r.joues.includes('not ok fx voisin rouge plus loin'), r.sortie);
  });

  test('deux noms d’un même fichier le jouent une fois ; un fichier sans nom demandé ne joue pas', () => {
    const d = depot({ 'src/verts.test.ts': VERTS, 'src/ailleurs.test.ts': AILLEURS });
    const r = rejoue(d, 'fx verts > fx un', 'fx verts > fx deux');
    assert.equal(r.status, 0, r.sortie);
    assert.deepEqual(r.joues, ['ok fx deux', 'ok fx un', 'ok fx verts'], r.sortie);
  });

  test('deux noms de deux fichiers : les deux fichiers jouent en entier', () => {
    const d = depot({ 'src/verts.test.ts': VERTS, 'src/voisins.test.ts': VOISINS });
    const r = rejoue(d, 'fx verts > fx un', 'fx navigation > fx ouvre le tiroir');
    assert.equal(r.status, 1, r.sortie);
    assert.deepEqual(r.joues, [
      'not ok fx arrive sur un écran propre',
      'not ok fx navigation',
      'ok fx deux',
      'ok fx ouvre le tiroir',
      'ok fx un',
      'ok fx verts',
    ], r.sortie);
  });
});

describe('rejeu : un titre se retrouve par sa valeur', () => {
  test('le titre à antislash du dépôt est retrouvé par --fichiers', () => {
    // One backslash at run time, two in the source of the file.
    const titre = 'admin : q vide, absent, blanc → []; au plus 8, alphabétique ; % _ \\ littéraux ; q répété sans effet de bord';
    const r = fichiersDe(RACINE, titre);
    assert.equal(r.status, 0, r.erreur);
    assert.ok(r.lignes.includes(`${titre}\tsrc/routes/suggestion-comptes-systeme-review.test.ts`), r.lignes.join('\n'));
  });

  for (const [cas, titre] of [
    ['antislash entre apostrophes', 'fx admin : % _ \\ littéraux ; q répété'],
    ['guillemets doubles échappés', 'fx l"apostrophe "double" et \\ barre'],
    ['gabarit sans interpolation', 'fx gabarit \\ sans trou'],
    ['échappements \\u et apostrophe', "fx accés de l'auteur"],
  ]) {
    test(`${cas} : une ligne nom<TAB>fichier`, () => {
      const d = depot({ 'src/titres.test.ts': TITRES });
      const r = fichiersDe(d, titre);
      assert.equal(r.status, 0, r.erreur);
      assert.deepEqual(r.lignes, [`${titre}\tsrc/titres.test.ts`]);
    });
  }

  test('le texte source d’un titre (antislash doublé) n’est pas son nom', () => {
    const d = depot({ 'src/titres.test.ts': TITRES });
    const r = fichiersDe(d, 'fx admin : % _ \\\\ littéraux ; q répété');
    assert.equal(r.status, 1, r.lignes.join('\n'));
    assert.deepEqual(r.lignes, []);
  });
});

describe('rejeu : un argument, un nom', () => {
  test('parmi plusieurs arguments, les titres qui contiennent « | » sont retrouvés entiers', () => {
    const d = depot({ 'src/titres.test.ts': TITRES });
    const noms = ['fx clé a|b refusée', 'fx chemin C:\\tmp|x', 'fx tuyau | cadre > fx dedans'];
    const r = fichiersDe(d, ...noms);
    assert.equal(r.status, 0, r.erreur);
    assert.deepEqual(r.lignes, noms.map((n) => `${n}\tsrc/titres.test.ts`).sort());
  });

  for (const titre of ['fx clé a|b refusée', 'fx tuyau | cadre > fx dedans']) {
    test(`seul argument (« ${titre} ») : retrouvé et rejoué`, () => {
      const d = depot({ 'src/titres.test.ts': TITRES });
      const liste = fichiersDe(d, titre);
      assert.equal(liste.status, 0, liste.erreur);
      assert.deepEqual(liste.lignes, [`${titre}\tsrc/titres.test.ts`]);
      const r = rejoue(d, titre);
      assert.equal(r.status, 0, r.sortie);
      assert.ok(r.joues.includes('ok fx dedans'), r.sortie);
    });
  }

  test('un titre du dépôt qui contient « | » et « > » est retrouvé par --fichiers', () => {
    const titre = 'B-47 refusals > an empty or too long title, an empty, too long or « | » key get 400 and nothing is written';
    const r = fichiersDe(RACINE, titre);
    assert.equal(r.status, 0, r.erreur);
    assert.ok(r.lignes.includes(`${titre}\tsrc/routes/import-fil-lot-acces.test.ts`), r.lignes.join('\n'));
  });

  test('des arguments séparés ne sont jamais découpés sur « | »', () => {
    const d = depot({ 'src/verts.test.ts': VERTS });
    const colle = 'fx verts > fx un|fx verts > fx deux';
    const r = fichiersDe(d, colle, 'fx verts > fx un');
    assert.equal(r.status, 1, r.lignes.join('\n'));
    assert.deepEqual(r.lignes, ['fx verts > fx un\tsrc/verts.test.ts']);
    assert.ok(r.erreur.includes(colle), r.erreur);
  });
});

describe('rejeu : un nom inconnu reste une erreur', () => {
  test('seul : sortie 1, le nom sur stderr, aucune ligne', () => {
    const d = depot({ 'src/verts.test.ts': VERTS });
    const r = fichiersDe(d, 'fx verts > fx absent');
    assert.equal(r.status, 1);
    assert.deepEqual(r.lignes, []);
    assert.ok(r.erreur.includes('fx verts > fx absent'), r.erreur);
  });

  test('--fichiers rend toujours une ligne par nom trouvé quand un autre est inconnu', () => {
    const d = depot({ 'src/verts.test.ts': VERTS, 'src/titres.test.ts': TITRES });
    const r = fichiersDe(d, 'fx verts > fx un', 'fx inconnu | tout à fait', 'fx clé a|b refusée', 'fx verts > fx deux');
    assert.equal(r.status, 1);
    assert.deepEqual(r.lignes, [
      'fx clé a|b refusée\tsrc/titres.test.ts',
      'fx verts > fx deux\tsrc/verts.test.ts',
      'fx verts > fx un\tsrc/verts.test.ts',
    ]);
    assert.ok(r.erreur.includes('fx inconnu | tout à fait'), r.erreur);
  });

  test('au rejeu, un nom inconnu parmi des noms verts ne rend pas un vert', () => {
    const d = depot({ 'src/verts.test.ts': VERTS });
    const r = rejoue(d, 'fx verts > fx un', 'fx verts > fx absent');
    assert.equal(r.status, 1, r.sortie);
  });
});
