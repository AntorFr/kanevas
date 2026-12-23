import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { migrate, openDb } from '../db/db.js';
import { semerBouchon, semerIllustrations } from './depart.js';
import { vider } from './vidage.js';

const ICI = dirname(fileURLToPath(import.meta.url));
const fixture = (nom: string) => readFileSync(join(ICI, nom), 'utf8');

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
