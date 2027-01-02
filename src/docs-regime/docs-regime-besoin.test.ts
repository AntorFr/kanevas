// Feature kanevas-docs-regime, from the need alone (fiche "Livre" + "Critère de sortie"):
// the doc of Kanevas follows the docs regime: 14 declared subsystems, ceilings respected, no orphan
// sub-page, and every B-n / P-n / E-n / AD-n of main before the migration (commit 0bde6fae) is still found.
// ids-avant-migration.json is the hard-coded expected list, read on main at 0bde6fae, never computed here.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..', '..');
const read = (f: string) => readFileSync(resolve(root, f), 'utf8');

const SYSTEMES = ['socle', 'fiches', 'aventures', 'mediatheque', 'cartes', 'assistant', 'api', 'outils',
  'systemes-jeu', 'carte-spatiale', 'vaisseaux', 'battlemap', 'sons', 'harnais'];

function markdownUnder(dir: string): string[] {
  if (!existsSync(resolve(root, dir))) return [];
  return readdirSync(resolve(root, dir), { withFileTypes: true })
    .sort((a, b) => a.name.localeCompare(b.name))
    .flatMap((e) => (e.isDirectory() ? markdownUnder(`${dir}/${e.name}`) : e.name.endsWith('.md') ? [`${dir}/${e.name}`] : []));
}

test('la déclaration sous_systemes nomme les quatorze sous-systèmes, chacun avec sa page docs/systemes/<nom>.md', () => {
  const yaml = read('.sdlc.yaml');
  for (const s of SYSTEMES) {
    assert.match(yaml, new RegExp(`^  ${s}: \\{doc: docs/systemes/${s}\\.md\\}`, 'm'), `${s} non déclaré`);
    assert.ok(existsSync(resolve(root, `docs/systemes/${s}.md`)), `page absente : docs/systemes/${s}.md`);
  }
});

test('les plafonds sont déclarés et tenus : ARCHITECTURE.md 25000 octets, docs/systemes/** 60000 octets', () => {
  const yaml = read('.sdlc.yaml');
  assert.match(yaml, /^ {4}ARCHITECTURE\.md: 25000$/m);
  assert.match(yaml, /^ {4}docs\/systemes\/\*\*: 60000$/m);
  assert.ok(statSync(resolve(root, 'ARCHITECTURE.md')).size <= 25000);
  assert.deepEqual(markdownUnder('docs/systemes').filter((f) => statSync(resolve(root, f)).size > 60000), []);
});

test('aucune sous-page de docs/systemes/<nom>/ n\'est orpheline : la page du système la nomme', () => {
  const orphelines: string[] = [];
  for (const f of markdownUnder('docs/systemes')) {
    const m = /^docs\/systemes\/([^/]+)\/(.+)\.md$/.exec(f);
    if (!m) continue;
    const page = resolve(root, `docs/systemes/${m[1]}.md`);
    if (!existsSync(page)) { orphelines.push(`${f} (pas de page ${m[1]}.md)`); continue; }
    const nomme = readFileSync(page, 'utf8').includes(`${m[1]}/${m[2]}.md`);
    if (!nomme) orphelines.push(f);
  }
  const dossiers = readdirSync(resolve(root, 'docs/systemes'), { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name);
  orphelines.push(...dossiers.filter((d) => !SYSTEMES.includes(d)).map((d) => `${d}/ (aucun sous-système déclaré)`));
  assert.deepEqual(orphelines, []);
});

test('chaque identifiant B-n, P-n, E-n, AD-n présent dans main avant la migration se retrouve dans la doc', () => {
  const avant: string[] = JSON.parse(read('src/docs-regime/ids-avant-migration.json'));
  assert.ok(avant.length > 0);
  const corpus = ['ARCHITECTURE.md', ...markdownUnder('docs')].map(read).join('\n');
  const presents = new Set(corpus.match(/\b(?:B|P|E|AD)-[A-Za-z0-9-]*[0-9]+\b/g));
  const perdus = avant.filter((id) => !presents.has(id));
  assert.deepEqual(perdus, []);
});
