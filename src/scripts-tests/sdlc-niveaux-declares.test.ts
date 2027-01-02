// `.sdlc.yaml` declares the levels, the installation, the files lookup and the tooling under `tests:`; the npm
// scripts and the paths they call exist; the README says the measured durations.
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';

const racine = fileURLToPath(new URL('../../', import.meta.url));
const lire = (f: string) => readFileSync(`${racine}${f}`, 'utf8');
const lignes = lire('.sdlc.yaml').split('\n');
const debut = lignes.findIndex((l) => l === 'tests:');
const bloc: string[] = [];
for (const l of lignes.slice(debut + 1)) { if (/^\S/.test(l)) break; bloc.push(l); }
const cle = (nom: string) => bloc.find((l) => l.startsWith(`  ${nom}:`))?.slice(nom.length + 3).trim();
const outillage = (): string[] =>
  (cle('outillage')?.match(/^\[(.*)\]$/)?.[1] ?? '').split(',').map((s) => s.trim()).filter(Boolean);

describe('niveaux déclarés dans .sdlc.yaml', () => {
  test('les commandes et le rapport sont déclarés tels quels : juges appelés sans npm run, {base} avant --installe', () => {
    const attendu = {
      installation: 'npm ci && npm run build:wasm',
      fichiers: 'node scripts/rejouer-tests.mjs --fichiers {tests}',
      commande: 'npm ci && node scripts/tests-attestes.mjs --faits {faits}',
      local: 'npm ci && node scripts/tests-attestes.mjs --local',
      fiche: 'npm ci && node scripts/tests-attestes.mjs --fiche {base} --faits {faits}',
      ecrans: 'node scripts/tests-attestes.mjs --ecrans {base} --installe',
      ecrans_liste: 'npm ci --ignore-scripts --loglevel=error >/dev/null && node scripts/niveaux-tests.mjs --liste ecrans {base}',
      socle_liste: 'npm ci --ignore-scripts --loglevel=error >/dev/null && node scripts/niveaux-tests.mjs --liste socle {base}',
      jouer: 'npm ci && node scripts/tests-attestes.mjs --jouer {fichiers}',
      rejouer: 'node scripts/rejouer-tests.mjs --rapport resultats.tap {tests} --installe',
      rapport: 'resultats.tap',
      format: 'tap',
      avancement: 'resultats-avancement.tap',
    };
    for (const [nom, valeur] of Object.entries(attendu)) assert.equal(cle(nom), valeur, `tests.${nom}`);
    assert.match(cle('delai') ?? '', /^[1-9]\d*m\b/);
    assert.match(lire('.gitignore'), /^resultats-avancement\.tap$/m);
    const { scripts } = JSON.parse(lire('package.json'));
    for (const n of ['tests:local', 'tests:fiche', 'tests:ecrans', 'tests:attestes']) assert.ok(scripts[n], `${n} stays`);
  });
  test("l'outillage nomme exactement les scripts qui jugent, dont tous ceux que les commandes lancent", () => {
    const chemins = outillage();
    assert.deepEqual([...chemins].sort(), [
      'scripts/avancement-tests.mjs', 'scripts/niveaux-tests.mjs', 'scripts/playwright.mjs', 'scripts/rejouer-tests.mjs', 'scripts/tests-attestes.mjs',
    ]);
    for (const c of chemins) assert.ok(existsSync(`${racine}${c}`), `outillage : ${c} n'existe pas`);
    const commandes = bloc.map((l) => l.replace(/^\s+\S+:\s*/, '')).join('\n');
    const lances = [...commandes.matchAll(/node\s+(\S+\.mjs)/g)].map((m) => m[1]);
    assert.ok(lances.length > 0);
    for (const s of lances) assert.ok(chemins.includes(s), `${s} n'est pas nommé par l'outillage`);
  });
});

describe('README : les durées mesurées', () => {
  test('les niveaux, à côté de la suite, et l’installation seule', () => {
    const readme = lire('README.md');
    for (const niveau of ['ecrans', 'fiche', 'commande', 'rejouer', 'ecrans_liste']) {
      const ligne = readme.split('\n').find((l) => l.startsWith(`| \`${niveau}:\``));
      assert.ok(ligne, `ligne du niveau ${niveau}`);
      assert.match(ligne, /\b\d[\d\s,.]* ?s\b/, `une durée en secondes pour ${niveau}:`);
    }
    assert.match(readme, /installation alone \(`npm ci` \+ `build:wasm`\) took \d+ s/);
  });
});
