// Feature kanevas-docs-regime, complement from the need alone (fiche "Livre" + "Critère de sortie"):
// the old filing is gone, every page of a subsystem has the sections the regime asks for, every decision
// record is indexed by a subsystem page, the architecture page maps the 14 subsystems, and no kept page
// still points at a page that was retired. Expected values are written by hand from the need.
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

test('l\'ancien rangement par feature est retiré : ni docs/parcours.md, ni docs/ecrans.md, ni docs/donnees.md, ni docs/tests-ecran, ni fichier de travail d\'allocation', () => {
  for (const f of ['docs/parcours.md', 'docs/ecrans.md', 'docs/donnees.md', 'docs/tests-ecran', '.agent/docs-regime.md']) {
    assert.equal(existsSync(resolve(root, f)), false, `${f} existe encore`);
  }
  assert.ok(existsSync(resolve(root, 'docs/guides/tests-ecran')), 'docs/guides/tests-ecran absent');
});

test('chaque page de sous-système porte les sections Pages, Needs, Journeys, Screens, Data, Invariants et Decisions', () => {
  const manques: string[] = [];
  for (const s of SYSTEMES) {
    const titres = new Set(read(`docs/systemes/${s}.md`).split('\n').filter((l) => l.startsWith('## ')).map((l) => l.slice(3).trim()));
    for (const t of ['Pages', 'Needs', 'Journeys', 'Screens', 'Data', 'Invariants', 'Decisions']) {
      if (!titres.has(t)) manques.push(`${s}: ## ${t}`);
    }
  }
  assert.deepEqual(manques, []);
});

test('chaque décision docs/adr/<fichier>.md est citée par une page de sous-système (aucun ADR sans ligne d\'index)', () => {
  const pages = ['docs/systemes', ].flatMap(markdownUnder).map(read).join('\n');
  const adrs = readdirSync(resolve(root, 'docs/adr')).filter((f) => f.endsWith('.md'));
  assert.ok(adrs.length >= 400, `seulement ${adrs.length} décisions`);
  const sansIndex = adrs.filter((f) => !pages.includes(`adr/${f}`));
  assert.deepEqual(sansIndex, []);
});

test('ARCHITECTURE.md porte sa carte des quatorze sous-systèmes, chacun lié à une page qui existe, et ses invariants', () => {
  const a = read('ARCHITECTURE.md');
  assert.match(a, /^## Invariants across the product$/m);
  assert.match(a, /^## Subsystems$/m);
  for (const s of SYSTEMES) {
    assert.ok(a.includes(`](docs/systemes/${s}.md)`), `${s} absent de la carte`);
    assert.ok(statSync(resolve(root, `docs/systemes/${s}.md`)).size > 3000, `${s}: page presque vide`);
  }
});

test('README.md ne grossit pas (au plus 233438 octets, sa taille avant la migration) et .agent/status.md tient sous 8000 octets', () => {
  assert.ok(statSync(resolve(root, 'README.md')).size <= 233438);
  assert.ok(statSync(resolve(root, '.agent/status.md')).size <= 8000);
});

test('aucune page conservée (ARCHITECTURE, docs/systemes, docs/adr) ne renvoie à une page retirée (docs/parcours.md, docs/ecrans.md, docs/donnees.md, docs/tests-ecran/, docs/vaisseaux-regles.md)', () => {
  const retirees = /docs\/(?:parcours\.md|ecrans\.md|donnees\.md|tests-ecran\/|vaisseaux-regles\.md)/;
  const fautifs = ['ARCHITECTURE.md', 'CLAUDE.md', ...markdownUnder('docs/systemes'), ...markdownUnder('docs/adr')]
    .filter((f) => retirees.test(read(f)));
  assert.deepEqual(fautifs, []);
});
