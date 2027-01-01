import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import ts from 'typescript';

// A Vite dev server prepares the dependencies (React, the router) in its cacheDir, by default
// node_modules/.vite, shared by every server of the suite: each one with another configuration empties or
// rewrites it, and a page served meanwhile never gets its modules. Read from the sources, no browser.

/** True when a `createServer` of Vite in this source is not given its own `cacheDir` in the call. */
function sansCacheDir(source: ts.SourceFile): boolean | null {
  const noms = new Set<string>();
  for (const s of source.statements) {
    if (!ts.isImportDeclaration(s) || (s.moduleSpecifier as ts.StringLiteral).text !== 'vite') continue;
    const liste = s.importClause?.namedBindings;
    if (!liste || !ts.isNamedImports(liste)) continue;
    for (const e of liste.elements) if ((e.propertyName ?? e.name).text === 'createServer') noms.add(e.name.text);
  }
  if (noms.size === 0 || !source.text.includes('.listen(')) return null;

  let fautif = false;
  const visiter = (n: ts.Node): void => {
    if (ts.isCallExpression(n) && ts.isIdentifier(n.expression) && noms.has(n.expression.text)) {
      const [options] = n.arguments;
      const donne =
        options !== undefined &&
        ts.isObjectLiteralExpression(options) &&
        options.properties.some((p) => p.name?.getText(source) === 'cacheDir');
      if (!donne) fautif = true;
    }
    ts.forEachChild(n, visiter);
  };
  visiter(source);
  return fautif;
}

test('chaque test de frontend/src qui sert une page par Vite donne un cacheDir à son serveur', () => {
  const lus = readdirSync('frontend/src', { recursive: true, encoding: 'utf8' })
    .filter((f) => f.endsWith('.test.ts'))
    .sort()
    .map((f) => {
      const chemin = `frontend/src/${f}`;
      return { chemin, fautif: sansCacheDir(ts.createSourceFile(chemin, readFileSync(chemin, 'utf8'), ts.ScriptTarget.Latest, true)) };
    })
    .filter((l) => l.fautif !== null);

  assert.ok(lus.length > 0, 'the scan found no test serving a page through Vite: it no longer guards anything');
  const fautifs = lus.filter((l) => l.fautif).map((l) => l.chemin);
  assert.deepEqual(fautifs, [], `give createServer its own cacheDir (a temporary directory) in: ${fautifs.join(', ')}`);
});
