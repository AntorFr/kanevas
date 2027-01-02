import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { after, before, describe, test } from 'node:test';

// AD-temoin-3: every screen that has tests has a witness, the header lines are valid, and a change of the frame stays small.

/** Literal folders: what this guard reads, so that a changed screen test or page plays it (AD-sous-systeme-5). */
const E2E = 'src/e2e';
const CADRE = ['frontend/src/cadre.css', 'frontend/src/cadre/Ariane.tsx'];
const PLAFOND = 100;

// The script of the commit under test, not the judge that attestation puts there from origin/main (AD-outillage-1).
const SCRIPT = resolve('scripts', `niveaux-tests-temoins-${process.pid}-${Date.now()}.mjs`);

interface Entete { ecrans: string[]; temoins: string[]; sujets: string[] }
interface Niveaux {
  ecransDe(fichiers: string[]): Map<string, string>;
  estTestEcran(f: string): boolean;
  temoinsDeclares(source: string, connus: Map<string, string>, fichiers: string[], fichier: string): Entete;
  choisirSocle(touches: string[], fichiers: string[], lire: (f: string) => string): string[];
}

let niveaux: Niveaux;
let fichiers: string[];
let entetes: Map<string, Entete>;
const lire = (f: string): string => readFileSync(f, 'utf8');

before(async () => {
  writeFileSync(SCRIPT, execFileSync('git', ['show', 'HEAD:scripts/niveaux-tests.mjs'], { encoding: 'utf8', maxBuffer: 1 << 26 }));
  niveaux = (await import(pathToFileURL(SCRIPT).href)) as Niveaux;
  fichiers = execFileSync('git', ['ls-files'], { encoding: 'utf8', maxBuffer: 1 << 26 }).split('\n').filter(Boolean);
});
after(() => { rmSync(SCRIPT, { force: true }); });

/** The header of every screen test; an invalid line throws, naming the file (AD-temoin-2). */
function lireEntetes(): Map<string, Entete> {
  if (!entetes) {
    const connus = niveaux.ecransDe(fichiers);
    const ecrans = fichiers.filter((f) => f.startsWith(`${E2E}/`) && niveaux.estTestEcran(f));
    entetes = new Map(ecrans.map((f) => [f, niveaux.temoinsDeclares(lire(f), connus, fichiers, f)]));
  }
  return entetes;
}

const avecTests = (): string[] => [...new Set([...lireEntetes().values()].flatMap((e) => e.ecrans))].sort();

describe('témoins des écrans (AD-temoin-3)', () => {
  test('les lignes « // temoin: » et « // sujet: » sont justes, et chaque écran qui a des tests a un témoin', () => {
    const temoignes = new Set([...lireEntetes().values()].flatMap((e) => e.temoins));
    const manques = avecTests()
      .filter((ecran) => !temoignes.has(ecran))
      .map((ecran) => `screen « ${ecran} » has tests and no witness: add « // temoin: ${ecran} » under « // ecrans: » of one of its tests`);
    assert.deepEqual(manques, []);
  });

  test(`un changement du cadre choisit au plus ${PLAFOND} tests d’écran, au moins un par écran qui a des tests`, () => {
    const choisis = niveaux.choisirSocle(CADRE, fichiers, lire).filter((f) => niveaux.estTestEcran(f));
    assert.ok(choisis.length <= PLAFOND, `${choisis.length} screen tests chosen: drop a « // sujet: cadre » line of a test that is not about the frame\n${choisis.join('\n')}`);
    const couverts = new Set(choisis.flatMap((f) => lireEntetes().get(f)!.ecrans));
    assert.deepEqual(avecTests().filter((ecran) => !couverts.has(ecran)), []);
  });
});
