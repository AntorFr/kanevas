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

test('image : deps et runtime partent de node:20-trixie-slim, sans bookworm hors de l’étage wasm', () => {
  for (const nom of ['deps', 'runtime']) {
    assert.match(etage(nom), /^FROM node:20-trixie-slim AS /m, nom);
  }
  const reste = dockerfile.split('\n').filter((l) => !/^FROM rust:.*-bookworm AS wasm\s*$/.test(l));
  assert.doesNotMatch(reste.join('\n'), /bookworm|deb12u/);
  assert.match(dockerfile, /^FROM rust:\$\{RUST_VERSION\}-bookworm AS wasm/m);
});

test('image : ffmpeg est épinglé, installé, nettoyé et vérifié dans la seule couche runtime', () => {
  assert.match(etage('runtime'), /^ARG FFMPEG_VERSION=\S+\s*$/m);
  const r = runs(etage('runtime')).filter((l) => l.includes('ffmpeg=${FFMPEG_VERSION}'));
  assert.equal(r.length, 1);
  assert.match(r[0], /apt-get update/);
  assert.match(r[0], /apt-get install -y --no-install-recommends ffmpeg=\$\{FFMPEG_VERSION\}/);
  assert.match(r[0], /rm -rf \/var\/lib\/apt\/lists\/\*/);
  assert.ok(r[0].indexOf('install') < r[0].indexOf('rm -rf'), 'le nettoyage suit l’installation');
  assert.match(r[0], /&& ffmpeg -version/);
  assert.match(r[0], /&& ffprobe -version/);
  assert.equal((dockerfile.match(/apt-get install[^\n]*ffmpeg[^\n]*/g) ?? []).length, 1);
});
