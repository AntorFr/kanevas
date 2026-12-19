// Source scan of kanevas-carte-halo-fixe-retrait (AD-halo-fixe-1): the galaxy's halo is fixed, so no file of `frontend/src`
// names the browser key of the old setting, its CSS class or its upper bound. The three words are built here so that this
// file does not name them literally.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';

const RACINE = join(import.meta.dirname, '..', '..', '..');
const INTERDITS = ['kanevas.carte.' + 'halo', 'gx-halo-' + 'reglage', 'HALO_' + 'MAX'];

function fichiers(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? fichiers(p) : [p];
  });
}

test('aucun fichier de frontend/src ne nomme l’ancien réglage du halo', () => {
  const tous = fichiers(RACINE).filter((p) => /\.(tsx?|css|html|json|md)$/.test(p));
  assert.ok(tous.length > 100, 'le balayage voit les sources');
  for (const mot of INTERDITS) {
    const trouves = tous.filter((p) => readFileSync(p, 'utf8').includes(mot));
    assert.deepEqual(trouves, [], `« ${mot} » encore nommé`);
  }
});
