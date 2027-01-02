import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import { test } from 'node:test';

// @ts-expect-error plain .mjs without types
import { choisirTestsEcran, ecransDe, ecransDeclares } from '../../scripts/niveaux-tests.mjs';

const tracked = execFileSync('git', ['ls-files'], { encoding: 'utf8' }).split('\n').filter(Boolean);
const e2e = readdirSync('src/e2e').filter((n) => n.endsWith('.test.ts')).map((n) => `src/e2e/${n}`);
const lire = (f: string) => readFileSync(f, 'utf8');

test('every screen test of the repository has its « // ecrans: » line, naming registered screens only (AD-touches-6)', () => {
  const connus = ecransDe(tracked);
  assert.ok(connus.size > 0);
  const sans = e2e.filter((f) => ecransDeclares(lire(f), connus, f) === null);
  assert.deepEqual(sans, [], 'add the line: scripts/proposer-ecrans.mjs proposes it');
  assert.doesNotThrow(() => choisirTestsEcran([], tracked, lire));
});
