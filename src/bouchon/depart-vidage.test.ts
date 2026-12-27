import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

process.env.KANEVAS_STUB = '1'; // the whole world, the trial module and the battlemap included: set before the modules read it

const { migrate, openDb } = await import('../db/db.js');
const { semerBouchon, semerIllustrations } = await import('./depart.js');
const { vider } = await import('./vidage.js');

const ICI = dirname(fileURLToPath(import.meta.url));
// Each fixture is read by its own literal path (AD-sous-systeme-5).
const FIXTURES = {
  'depart.vidage.txt': () => readFileSync(join(ICI, 'depart.vidage.txt'), 'utf8'),
  'depart-illustre.vidage.txt': () => readFileSync(join(ICI, 'depart-illustre.vidage.txt'), 'utf8'),
};
const fixture = (nom: keyof typeof FIXTURES) => FIXTURES[nom]();

/** The world is the same as before it was cut by sub-system (AD-sous-systeme-4): the full dump of the base, masked where a run changes it. */
test('vidage : le monde semé par semerBouchon puis semerIllustrations est celui de la fixture', async () => {
  const db = openDb(':memory:');
  migrate(db);
  assert.equal(semerBouchon(db), true);
  assert.equal(vider(db), fixture('depart.vidage.txt'));
  const racine = mkdtempSync(join(tmpdir(), 'vidage-'));
  try {
    await semerIllustrations(db, racine);
    assert.equal(vider(db), fixture('depart-illustre.vidage.txt'));
  } finally {
    rmSync(racine, { recursive: true, force: true });
  }
});
