// L'image finale porte ffmpeg (et ffprobe, du même paquet) à la version épinglée (AD-sons-3).
// Sans Docker dans le pod, la preuve est la lecture du Dockerfile, étage par étage.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const dockerfile = readFileSync(join(import.meta.dirname, '../../Dockerfile'), 'utf8');

/** Le texte de l'étage nommé (de son FROM au FROM suivant). */
function etage(nom: string): string {
  const morceaux = dockerfile.split(/^(?=FROM )/m);
  const m = morceaux.find((t) => new RegExp(`^FROM .* AS ${nom}\\s*$`, 'm').test(t));
  assert.ok(m, `étage ${nom} introuvable`);
  return m;
}

/** Les instructions RUN de l'étage, continuations de ligne jointes. */
function runs(texte: string): string[] {
  return texte.replace(/\\\n/g, ' ').split('\n').filter((l) => /^RUN /.test(l));
}

test('image : ARG FFMPEG_VERSION épinglé sur le paquet bookworm, dans l’étage runtime', () => {
  assert.match(etage('runtime'), /^ARG FFMPEG_VERSION=7:5\.1\.9-0\+deb12u1\s*$/m);
});

test('image : ffmpeg est installé épinglé et les listes apt nettoyées dans la même couche runtime', () => {
  const r = runs(etage('runtime')).filter((l) => l.includes('ffmpeg=${FFMPEG_VERSION}'));
  assert.equal(r.length, 1);
  assert.match(r[0], /apt-get update/);
  assert.match(r[0], /apt-get install -y --no-install-recommends ffmpeg=\$\{FFMPEG_VERSION\}/);
  assert.match(r[0], /rm -rf \/var\/lib\/apt\/lists\/\*/);
  assert.ok(r[0].indexOf('install') < r[0].indexOf('rm -rf'), 'le nettoyage suit l’installation');
});

test('image : ffmpeg -version et ffprobe -version répondent au build', () => {
  const r = runs(etage('runtime')).find((l) => l.includes('ffmpeg=${FFMPEG_VERSION}'))!;
  assert.match(r, /&& ffmpeg -version/);
  assert.match(r, /&& ffprobe -version/);
});

test('image : ffmpeg n’est installé dans aucun autre étage, jamais non épinglé', () => {
  for (const nom of ['wasm', 'deps', 'build', 'web-assemblage']) {
    assert.doesNotMatch(etage(nom), /ffmpeg/, nom);
  }
  const occurrences = dockerfile.match(/apt-get install[^\n]*ffmpeg[^\n]*/g) ?? [];
  assert.equal(occurrences.length, 1);
  assert.doesNotMatch(dockerfile, /ffmpeg(?!=\$\{FFMPEG_VERSION\}| -version)\b(?=[^\n]*apt-get|\s*\\)/);
});

test('image : le pin de ffmpeg ne dérive pas du pin de codex (deux ARG distincts)', () => {
  assert.match(dockerfile, /^ARG CODEX_VERSION=/m);
  assert.equal((dockerfile.match(/^ARG FFMPEG_VERSION=/gm) ?? []).length, 1);
});
