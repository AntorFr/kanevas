import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { createServer } from 'vite';

const vite = await createServer({ configFile: false, root: import.meta.dirname, server: { middlewareMode: true }, appType: 'custom', logLevel: 'silent' });
const { adresseIllustration, coteImage } = (await vite.ssrLoadModule('./vignette.tsx')) as typeof import('./vignette');
test.after(() => vite.close());

// kanevas-fiche-image-astre-ecrans: one function gives the address of an illustration image, for both forms.
test('adresseIllustration : un fichier garde ?v=<jeton>, une image vivante prend ?cote=N', () => {
  assert.equal(adresseIllustration(3, { id: 12, jeton: 'a b' }), '/api/univers/3/fichiers/12?v=a%20b');
  assert.equal(adresseIllustration(3, { id: 12, jeton: 'abc' }, 64), '/api/univers/3/fichiers/12?v=abc');
  const v = { vivante: true as const, adresse: '/api/univers/3/outils/swn/x/illustration', nom: 'Bellone' };
  assert.equal(adresseIllustration(3, v, 448), '/api/univers/3/outils/swn/x/illustration?cote=448');
  assert.equal(adresseIllustration(3, v), '/api/univers/3/outils/swn/x/illustration?cote=2048');
});

test('coteImage : deux fois la hauteur, multiple de 64 au-dessus, entre 64 et 2048', () => {
  assert.equal(coteImage(36), 128);
  assert.equal(coteImage(40), 128);
  assert.equal(coteImage(220), 448);
  assert.equal(coteImage(120), 256);
  assert.equal(coteImage(1200), 2048);
  assert.equal(coteImage(10), 64);
  assert.equal(coteImage(32), 64);
  assert.equal(coteImage(33), 128);
});

test('aucune adresse d’image écrite hors de adresseIllustration (?v= / ?cote=)', () => {
  const vignette = readFileSync(new URL('./vignette.tsx', import.meta.url), 'utf8');
  const debut = vignette.indexOf('export function adresseIllustration');
  const fin = vignette.indexOf('\n}\n', debut) + 3;
  const horsFonction = vignette.slice(0, debut) + vignette.slice(fin);
  const fichiers: Record<string, string> = {
    'fiche/vignette.tsx': horsFonction,
    'fiche/entete.tsx': readFileSync(new URL('./entete.tsx', import.meta.url), 'utf8'),
    'ui/ligne-fiche-liee.tsx': readFileSync(new URL('../../ui/ligne-fiche-liee.tsx', import.meta.url), 'utf8'),
    'recherche.tsx': readFileSync(new URL('../recherche.tsx', import.meta.url), 'utf8'),
    'fiches.tsx': readFileSync(new URL('../fiches.tsx', import.meta.url), 'utf8'),
  };
  for (const [nom, src] of Object.entries(fichiers)) {
    const code = src.split('\n').filter((l) => !/^\s*(\/\/|\*|\/\*)/.test(l)).join('\n');
    assert.doesNotMatch(code, /\?v=|\?cote=/, `${nom} écrit une adresse d’image`);
  }
});
