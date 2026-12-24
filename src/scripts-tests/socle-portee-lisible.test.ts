import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { after, before, describe, test } from 'node:test';

// AD-sous-systeme-6: the tests played for every change are named in docs/systemes/harnais/portee.md, and the others stay narrow.

const PAGE = 'docs/systemes/harnais/portee.md';
const TITRE = '## Played for every change';
/** The folders whose tests are judged: the computed paths read below stay under them (AD-sous-systeme-5). */
const RACINES = ['src', 'frontend/src'];
/** A test that imports one of these mounts or seeds the whole application. */
const ENTIERS = ['src/app.ts', 'src/bouchon/depart.ts', 'src/outils/modules.ts'];
/** Two files nothing tracks: no test reaches the first (only a doubt chooses), the second is build configuration and nothing else. */
// Assembled: a literal naming the probe would make this guard reach it.
const SONDE_DOUTE = ['sonde', 'de', 'doute.test.ts'].join('-');
const SONDE_BUILD = ['vite', 'config', 'sonde'].join('.');
const GALAXIES = 'src/services/swn/galaxies.ts';
/** AD-sous-systeme-8: once it exists, no core file imports it, and its change alone is held like that of galaxies.ts. */
const PERSONNAGES = 'src/services/swn/personnages.ts';

// The script of the commit under test, not the judge that attestation puts there from origin/main (AD-outillage-1): written beside it so it finds node_modules.
const SCRIPT = resolve('scripts', `niveaux-tests-garde-${process.pid}-${Date.now()}.mjs`);

interface Portee { vus: Set<string>; douteux: boolean; construit: boolean }
interface Niveaux {
  estTestEcran(f: string): boolean;
  porteesSocle(fichiers: string[], lire: (f: string) => string): Map<string, Portee>;
  choisirSocle(touches: string[], fichiers: string[], lire: (f: string) => string): string[];
  analyser(source: string, fichier: string): { imports: { spec: string }[]; reexports: { spec: string; type: boolean; paires?: [string, string, boolean][] }[] };
  resoudreImport(spec: string, depuis: string, existants: Set<string>): string | null;
}

let niveaux: Niveaux;
let fichiers: string[];
let horsEcran: string[];
let portees: Map<string, Portee>;
let lignes: { fichier: string; raison: string }[];
let existants: Set<string>;
const lues = new Map<string, string>([[SONDE_DOUTE, ''], [SONDE_BUILD, '']]);
const commite = (f: string): string => execFileSync('git', ['show', `HEAD:${f}`], { encoding: 'utf8', maxBuffer: 1 << 26 });
// The scripts too are read from the commit: attestation puts those of origin/main in the checkout (AD-outillage-1).
const lire = (f: string): string => {
  if (!lues.has(f)) lues.set(f, f.startsWith('scripts/') ? commite(f) : readFileSync(f, 'utf8'));
  return lues.get(f)!;
};

before(async () => {
  writeFileSync(SCRIPT, commite('scripts/niveaux-tests.mjs'));
  niveaux = (await import(pathToFileURL(SCRIPT).href)) as Niveaux;
  fichiers = execFileSync('git', ['ls-files'], { encoding: 'utf8', maxBuffer: 1 << 26 }).split('\n').filter(Boolean);
  existants = new Set(fichiers);
  horsEcran = fichiers.filter((f) => RACINES.some((r) => f.startsWith(`${r}/`)) && f.endsWith('.test.ts') && !niveaux.estTestEcran(f));
  portees = niveaux.porteesSocle(fichiers, lire);
  const [, section = ''] = lire(PAGE).split(`\n${TITRE}\n`);
  lignes = [...section.split('\n## ')[0].matchAll(/^\| `([^`]+)` \|(.*)\|$/gm)].map((m) => ({ fichier: m[1], raison: m[2].trim() }));
});
after(() => { rmSync(SCRIPT, { force: true }); });

/** The off-screen test files the socle chooses for these changes. */
function choisis(touches: string[], sondes: string[] = []): string[] {
  const retenus = new Set(horsEcran);
  return niveaux.choisirSocle(touches, [...fichiers, ...sondes], lire).filter((f) => retenus.has(f) || sondes.includes(f));
}

/** The repository files a source imports or re-exports by a relative path, types excepted. */
function importes(f: string): string[] {
  const { imports, reexports } = niveaux.analyser(lire(f), f);
  // A re-export loads its file like an import, unless the build erases it: `export type`, or every name typed.
  const charges = reexports.filter((r) => !r.type && !(r.paires?.length && r.paires.every(([, , type]) => type)));
  return [...imports, ...charges]
    .map((i) => (i.spec.startsWith('.') ? niveaux.resoudreImport(i.spec, f, existants) : null))
    .filter((c): c is string => c !== null);
}

const carteSpatiale = (f: string): boolean => f.startsWith('src/outils/swn/') || f.startsWith('src/services/swn/') || f === 'src/bouchon/semis/swn.ts';

/** The tests a ceiling counts: neither a row of the table, nor a test that imports the star map itself. */
function comptes(source: string): string[] {
  const nommes = new Set(lignes.map((l) => l.fichier));
  return choisis([source]).filter((f) => !nommes.has(f) && !importes(f).some(carteSpatiale));
}

function sousLePlafond(source: string): void {
  const reste = comptes(source);
  assert.ok(reste.length <= 80, `${reste.length} off-screen tests chosen outside the table and the star map:\n${reste.join('\n')}`);
}

/** The three sets a row must name (AD-sous-systeme-6): served built, mounting everything, broad readers. */
function aNommer(): Map<string, string> {
  const tests = new Set(horsEcran);
  const motifs = new Map<string, string[]>();
  const noter = (f: string, motif: string) => motifs.set(f, [...(motifs.get(f) ?? []), motif]);
  for (const f of choisis([SONDE_BUILD], [SONDE_BUILD])) if (f !== SONDE_BUILD) noter(f, 'served built');
  for (const f of horsEcran) {
    const entiers = importes(f).filter((c) => ENTIERS.includes(c));
    if (entiers.length) noter(f, `imports ${entiers.join(', ')}`);
    // A change of another off-screen test file alone chooses it: what it reaches holds that file.
    const autre = [...portees.get(f)!.vus].find((v) => v !== f && tests.has(v));
    if (autre) noter(f, `broad reader, chosen by ${autre}`);
  }
  return new Map([...motifs].map(([f, m]) => [f, m.join('; ')]));
}

describe('the reach of the off-screen tests (AD-sous-systeme-6)', () => {
  test('no off-screen test is in doubt', () => {
    assert.deepEqual(choisis([SONDE_DOUTE], [SONDE_DOUTE]).filter((f) => f !== SONDE_DOUTE), []);
  });

  test('every test served built, mounting everything or reading broadly has its row in the table', () => {
    const nommes = new Set(lignes.map((l) => l.fichier));
    const absents = [...aNommer()].filter(([f]) => !nommes.has(f)).map(([f, motif]) => `${f} (${motif})`);
    assert.deepEqual(absents, [], `mount the subsystem, narrow the folder read, or add a row with its reason in ${PAGE}`);
  });

  test('every row of the table names once, with a reason, a test that still needs it', () => {
    const attendus = aNommer();
    assert.ok(lignes.length > 0, `no row read under « ${TITRE} » in ${PAGE}`);
    assert.deepEqual(lignes.filter((l) => !attendus.has(l.fichier)).map((l) => l.fichier), [], 'stale rows');
    assert.deepEqual(lignes.filter((l, i) => lignes.findIndex((x) => x.fichier === l.fichier) !== i).map((l) => l.fichier), [], 'rows written twice');
    assert.deepEqual(lignes.filter((l) => !l.raison).map((l) => l.fichier), [], 'rows without a reason');
  });

  test('a change of one server test file alone chooses that file only, rows excepted', () => {
    const nommes = new Set(lignes.map((l) => l.fichier));
    const seul = 'src/routes/cartes.test.ts';
    assert.deepEqual(choisis([seul]).filter((f) => !nommes.has(f)), [seul]);
  });

  test('a change of galaxies.ts alone chooses at most 80 off-screen tests, rows excepted', () => {
    sousLePlafond(GALAXIES);
  });

  test('no core file imports the character service, once it exists (AD-sous-systeme-8)', () => {
    if (!existants.has(PERSONNAGES)) return;
    const coeur = fichiers.filter((f) => f.endsWith('.ts') && !f.endsWith('.test.ts')
      && (f === 'src/routes/import.ts' || (f.startsWith('src/services/') && !f.startsWith('src/services/swn/'))));
    assert.deepEqual(coeur.filter((f) => importes(f).includes(PERSONNAGES)), []);
  });

  test('a change of personnages.ts alone, once it exists, is held as one of galaxies.ts', () => {
    if (!existants.has(PERSONNAGES)) return;
    sousLePlafond(PERSONNAGES);
  });
});
