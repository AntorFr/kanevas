// Source scan of kanevas-carte-halo-fixe-retrait (AD-halo-fixe-1): the galaxy's halo is fixed, so no file of `frontend/src`
// names the browser key of the old setting, its CSS class or its upper bound. The three words are built here so that this
// file does not name them literally.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';

const RACINE = join(import.meta.dirname, '..', '..', '..');
const INTERDITS = ['kanevas.carte.' + 'halo', 'gx-halo-' + 'reglage', 'HALO_' + 'MAX'];

function fichiers(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = join(dir, e.name);
    return e.isDirectory() ? fichiers(p) : [p];
  });
}

// A concurrent test (`registre.test.ts`) creates and deletes a file under `frontend/src`: one that vanished between the
// listing and the read is skipped; any other error goes up.
function lire(p: string): string {
  try {
    return readFileSync(p, 'utf8');
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === 'ENOENT') return '';
    throw e;
  }
}

test('aucun fichier de frontend/src ne nomme l’ancien réglage du halo', () => {
  const tous = fichiers(RACINE).filter((p) => /\.(tsx?|css|html|json|md)$/.test(p));
  assert.ok(tous.length > 100, 'le balayage voit les sources');
  for (const mot of INTERDITS) {
    const trouves = tous.filter((p) => lire(p).includes(mot));
    assert.deepEqual(trouves, [], `« ${mot} » encore nommé`);
  }
});
