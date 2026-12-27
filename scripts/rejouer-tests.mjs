#!/usr/bin/env node
// Replays the whole file of each named test (AD-rejeu-1, neighbours included) (`tests.rejouer` of .sdlc.yaml). Names are `describe > test` as in
// resultats.tap; a name found in no file is an error (an unknown name is not a green). With
// `--rapport <file>` (what `rejouer:` of .sdlc.yaml passes: `resultats.tap`, the `rapport:` the chain
// reads after it), it writes one TAP line per test it plays to that file, replacing what was there,
// and node's usual report on stdout. Without it, it writes no file: a test of the suite that runs this
// script from the repository's root never touches the suite's own report there.
//
//   node scripts/rejouer-tests.mjs "<name>" ["<name>" ...]    # one argument per name; a single one may hold lines or `|`-joined names
//   node scripts/rejouer-tests.mjs "<name>" --installe        # the Wasm build was done by `tests.installation`: skip it
//   node scripts/rejouer-tests.mjs "<name>" --rapport <file>  # the TAP of the replayed tests in <file>
//   node scripts/rejouer-tests.mjs --fichiers "<name>" ...    # prints `name<TAB>file`, plays and builds nothing (`tests.fichiers`)
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { readFileSync } from 'node:fs';
import { assurerPlaywright } from './playwright.mjs';
import { cheminDeclare, choisirFichiers, resoudre } from './niveaux-tests.mjs';

const args = process.argv.slice(2);
const installe = args.includes('--installe');
const listeFichiers = args.includes('--fichiers');
const iRapport = args.indexOf('--rapport');
const rapport = iRapport >= 0 ? args[iRapport + 1] : null;
if (iRapport >= 0 && (!rapport || rapport.startsWith('--'))) {
  console.error('Usage: node scripts/rejouer-tests.mjs "<test name>" ... --rapport <file>');
  process.exit(2);
}
const demandes = args.filter((a, i) => a !== '--installe' && a !== '--fichiers' && (iRapport < 0 || (i !== iRapport && i !== iRapport + 1)));
// A report left by an earlier run must never be read as this replay's: it goes before anything can fail.
if (rapport && !listeFichiers) rmSync(rapport, { force: true });
if (demandes.join('').trim() === '') {
  console.error('Usage: node scripts/rejouer-tests.mjs "<test name>" ...');
  process.exit(2);
}

const tous = choisirFichiers(
  ['src', 'frontend/src'].flatMap((r) => readdirSync(r, { recursive: true }).map((f) => join(r, String(f)))),
);
const { parFichier, introuvables } = resoudre(demandes, tous);
// A qualified name whose describe path the file does not declare names no test: it must not pass for a name found, even though the whole file would play.
for (const [f, noms] of [...parFichier]) {
  const src = readFileSync(f, 'utf8');
  for (const n of [...noms]) {
    if (cheminDeclare(n, src)) continue;
    noms.delete(n);
    if (![...parFichier.values()].some((s) => s.has(n)) && !introuvables.includes(n)) introuvables.push(n);
  }
  if (noms.size === 0) parFichier.delete(f);
}
if (introuvables.length > 0) {
  for (const n of introuvables) console.error(`Test not found in any file: ${n}`);
  if (listeFichiers) {
    for (const f of [...parFichier.keys()].sort()) for (const n of [...parFichier.get(f)]) console.log(`${n}\t${f}`);
  }
  process.exit(1);
}

if (listeFichiers) {
  // The replay's own resolution, printed: one line per (name, file) pair, the names found even when another is not.
  for (const f of [...parFichier.keys()].sort()) for (const n of [...parFichier.get(f)]) console.log(`${n}\t${f}`);
  process.exit(0);
}

const fichiers = [...parFichier.keys()].sort();
const noms = [...new Set([...parFichier.values()].flatMap((s) => [...s]))];
// Nothing is decided from the existence of a git-ignored artefact (`dist/`, `dist/wasm`): a leftover
// is a stale build (AD-niveau-6). What the replayed files read is built, every time.
const ecran = fichiers.some((f) => f.startsWith('src/e2e/'));
const wasm = fichiers.some((f) => f.startsWith('src/wasm/'));
const etapes = [];
if ((ecran || wasm) && !installe) etapes.push(['npm', ['run', 'build:wasm']]);
if (ecran) etapes.push(['npm', ['run', 'build']]);
else if (wasm) etapes.push([process.execPath, ['scripts/copier-wasm.mjs']]);
if (ecran) assurerPlaywright();
for (const [cmd, args] of etapes) {
  const r = spawnSync(cmd, args, { stdio: 'inherit' });
  if (r.status !== 0) process.exit(r.status ?? 1);
}

console.log(`Replaying ${noms.length} test name(s) in ${fichiers.length} file(s).`);
const r = spawnSync(
  process.execPath,
  [
    '--import', 'tsx', '--test', '--test-concurrency=1',
    // With --rapport, stdout keeps node's default report (spec on a terminal, TAP otherwise) and the
    // TAP goes to the file too; without it, node's default alone, as it always was.
    ...(rapport
      ? [`--test-reporter=${process.stdout.isTTY ? 'spec' : 'tap'}`, '--test-reporter-destination=stdout',
        '--test-reporter=tap', `--test-reporter-destination=${rapport}`]
      : []),
    ...fichiers,
  ],
  {
    stdio: 'inherit',
    // A fresh startup lock: an interrupted run cannot block this one.
    env: { ...process.env, KANEVAS_E2E_STARTUP_LOCK: join(mkdtempSync(join(tmpdir(), 'rejouer-tests-')), 'startup.lock') },
  },
);
process.exit(r.status ?? 1);
