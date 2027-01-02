# Harnais — the levels of the attested suite

The suite is declared in `.sdlc.yaml` under `tests:`. `attester --publier` plays it on the pushed commit and posts the `tests-complets` status when green; it is the only way to post it. `npm run tests:attestes` is the suite alone (typecheck, build, every test, two files at a time, `--concurrence N` to change it): it writes `resultats.tap` (git-ignored) and posts no status. The image build (tag `v*` only) and the `main` rule require the status; no workflow plays a test or runs on a branch push or a pull request.

## Levels

Five levels, played by `scripts/tests-attestes.mjs`, with the screen choice of [ecrans.md](ecrans.md):

| Key | Command | Plays |
|---|---|---|
| `commande:` | `npm ci && node scripts/tests-attestes.mjs --faits {faits}` | the whole suite (about 37 min) |
| `fiche:` | `npm ci && node scripts/tests-attestes.mjs --fiche {base} --faits {faits}` | the suite minus the screen tests of the screens the change does not touch |
| `ecrans:` | `node scripts/tests-attestes.mjs --ecrans {base} --installe` | only the screen tests of the touched screens, after `build` and Playwright (`build:wasm` is skipped by `--installe`) |
| `local:` | `npm ci && node scripts/tests-attestes.mjs --local` | every file but `src/e2e/`, no `build`, no Playwright (about 4 min) |
| `rejouer:` | `node scripts/rejouer-tests.mjs --rapport resultats.tap {tests} --installe` | the whole file of each named test (`describe > test` as in `resultats.tap`, one argument per name), neighbours included, with no name filter ([AD-rejeu-1](../../adr/ad-rejeu-1-replay-plays-whole-files.md)); non-zero for a red test of those files; a name no file declares as a literal test title also exits non-zero, and then nothing is played |

`ecrans:` plays the screen tests of the touched screens (and the changed screen test files) and no other test; `fiche:` adds them to the typecheck, the build and every off-screen test ([AD-niveau-5](../../adr/ad-niveau-5-ecrans.md)). Both write `resultats.tap` and both list what they chose with `--liste` without playing. A screen test that is chosen and skipped is red, not retried. Durations are measured in the README. The `tests-complets` status says its level in its description (« niveau fiche · … »), and the `docker-publish.yml` job of a tag accepts only a `success` whose description starts with « niveau » ([AD-niveau-7](../../adr/ad-niveau-7-the-tag-s-build-asks-for-the.md)); the description is `attester`'s, never written by Kanevas.

`rejouer:` stands alone in a fresh extraction ([AD-niveau-6](../../adr/ad-niveau-6-rejouer.md)) once `installation:` has run there (it never runs `npm ci` itself: install the dependencies first): it keeps no state between two passes, never decides what to build from a leftover `dist/` or `dist/wasm`, builds what the replayed files need (without `--installe`, the Wasm only for files under `src/wasm/` or `src/e2e/`: any other file that loads it needs `npm run build:wasm` first, and a leftover `dist/wasm` is read before `rust/pkg/`, `src/wasm/charger.ts`: remove `dist/` then), installs Playwright and Chromium when a screen test is replayed and no `playwright` package is found (`scripts/playwright.mjs`), takes a fresh startup lock, replays every named test with its file (neighbours included) under the suite's names, and with `--rapport <file>` writes their TAP there, removed first. Without the option it writes no file.

How a name finds its file:

- in `describe > test`, each title must be declared somewhere in the file; neither their order nor their nesting is checked, so a wrong path made of real titles still resolves;
- a name is the title as it is at run time. `resultats.tap` escapes `\` as `\\` and `#` as `\#`: a name copied by hand from it is given without those escapes;
- a title is compared by its value: the literal first argument of `it`, `test`, `describe`, `suite` is decoded as JavaScript does (`'% _ \\ littéraux'` is worth one backslash) before the exact comparison; a title built at run time (interpolation, concatenation) is not found ([AD-rejeu-2](../../adr/ad-rejeu-2-a-title-is-compared-by-its-value.md));
- a name declared in several files replays each of those files, whole;
- one argument is one name, never split, so a title may hold `|`; a single argument is split at line ends, and a line on `|` only when, whole, it names no test ([AD-rejeu-3](../../adr/ad-rejeu-3-one-argument-is-one-name.md)).

## Declaration keys

Besides the levels, the keys under `tests:` are not levels:

- `installation:` `npm ci && npm run build:wasm`, played once per extraction by the chain and by `attester` before its replays. It holds what needs the network or a toolchain, so a failure there is a transient outage replayed without a returned task ([AD-installation-1](../../adr/ad-installation-1-tests-installation-declared.md)). `commande:`, `fiche:` and `local:` stay self-contained because they are played alone.
- `--installe`, passed by `ecrans:` and `rejouer:` after their positional argument, skips only `build:wasm`; `build` and Playwright stay ([AD-installation-2](../../adr/ad-installation-2-ecrans-installed-key.md)).
- `fichiers:` `node scripts/rejouer-tests.mjs --fichiers {tests}` prints `name<TAB>file` for each name, using the replay's own resolution (`resoudre`, `cheminDeclare`); it plays nothing, needs no `npm ci` and no build; a name found in no file is named on stderr and the exit is 1 ([AD-installation-3](../../adr/ad-installation-3-rejouer-installed-key.md)).
- `ecrans_liste:` names the screen tests `ecrans:` would play ([ecrans.md](ecrans.md)).

## The judging scripts

`outillage:` lists the scripts the chain takes from `origin/main` before choosing and playing ([AD-installation-4](../../adr/ad-installation-4-tests-installed-key.md), [AD-outillage-1](../../adr/ad-outillage-1-tests-tooling-from-main.md)): `scripts/tests-attestes.mjs`, `scripts/niveaux-tests.mjs`, `scripts/avancement-tests.mjs`, `scripts/rejouer-tests.mjs`, `scripts/playwright.mjs`. It names only what judges the tests, never `package.json`, a directory, or an install or build script: a `main` manifest laid over a branch's lock makes `npm ci` fail. The level commands call the judges directly (`node scripts/tests-attestes.mjs …`), not `npm run tests:*`, which would read the branch's `package.json`; the `tests:*` entries stay for hand use. Tests of `src/scripts-tests/` fail if `outillage:` names `package.json`, a directory or an installing script, and if a declared command runs a `.mjs` under none of the named paths.

## Progress

`avancement: resultats-avancement.tap` (git-ignored, never the `rapport:` file) keeps what a run finished, so that a proof cut by its deadline is resumed on the same commit and plays only the rest ([AD-avancement-1](../../adr/ad-avancement-1-tests-avancement-report-declared.md)). The same path is the constant `AVANCEMENT` of `scripts/avancement-tests.mjs`.

- A unit is one test file ([AD-avancement-2](../../adr/ad-avancement-2-one-unit-is-one-test-file-written.md)). At its start the report gets `# en jeu : <file>`; at its end, in one append, its block (`# Subtest: <file>`, its tests with the names of `resultats.tap`, then `ok <n> - <file>` or `not ok`, and `duration_ms:`). Both writes are whole-line appends, so a kill leaves finished blocks and the `en jeu` lines of running files, never half a block. The report is emptied at the start of a run.
- `tests-attestes.mjs` runs a pool of `--concurrence` children (default 2), each a `node --test` on one file with the reporters `spec`, `tap` (gathered into `resultats.tap`, files in list order) and `avancement-tests.mjs` ([AD-avancement-3](../../adr/ad-avancement-3-one-node-test-per-file-and-a.md)). The reporter is shared by every level, `--jouer` included.
- `--faits <path>` (placeholder `{faits}`, after the other arguments, in `commande:` and `fiche:` only) is a list of files not to play again, one per line, whichever level chose them; a missing or empty list removes nothing and an unknown name is ignored. With nothing left, no typecheck, no build, no Playwright: `1..0`, exit 0 ([AD-avancement-4](../../adr/ad-avancement-4-faits-is-a-path-to-a-list.md)).
- The chain's rules (`avancement:` needs `jouer:` and `{faits}` in `commande:` and `fiche:`; `{faits}` needs `avancement:`) are applied by a script test that reads `.sdlc.yaml` ([AD-avancement-5](../../adr/ad-avancement-5-the-slice-declares-nothing-about-socle-liste.md)).

## The socle

The socle (rule R37) is the set of test files that `{base}..HEAD` can change the outcome of, less the screen tests a common file leaves to a later level (« A common file »), played once by `jouer:`.

- `socle_liste:` is `npm ci --ignore-scripts --loglevel=error >/dev/null && node scripts/niveaux-tests.mjs --liste socle {base}`: no build, no Wasm, no Playwright, no test. Standard output holds only tracked `*.test.ts` paths of `src/` or `frontend/src/`, one per line, sorted; a base that is no commit, an unreadable file or an invalid `// temoin:` or `// sujet:` line (whatever the change) exits non-zero and the chain falls back to the fiche level ([AD-socle-1](../../adr/ad-socle-1-the-socle-is-computed-by-the-level.md)).
- A screen test is in the socle exactly when the screen levels choose it ([AD-socle-2](../../adr/ad-socle-2-a-screen-test.md)), except for a common file, below.
- An off-screen test is in the socle when it changed, when a touched file is in its reach (value imports and re-exports followed transitively, `import()` and `import.meta.glob` included, type-only imports excluded), when a touched file is read, run or served by it, or when what prepares it changed ([AD-socle-3](../../adr/ad-socle-3-an-off-screen-test-file-is-in.md)).
- Read, run and served, by literal path: a string literal that names a tracked file or folder is an edge (`readFileSync('scripts/x.mjs')`, `readdirSync('src/services')`, `spawn('node', ['scripts/y.mjs'])`). A test whose reach holds `dist`, `FRONTEND_DIR` or a run of `npm run build` is served built and reaches `src/`, `frontend/`, `rust/`, the build configuration and the package files. A non-literal read with no explaining literal is in doubt: the test is played for any touched path that is not documentation ([AD-socle-4](../../adr/ad-socle-4-read-run-and-served-by-literal-path.md)).
- In an application source, a literal is a read only where it builds a path that a read, a listing, a run or an `import()` receives; how a server test keeps its reach narrow is [portee.md](portee.md) ([AD-sous-systeme-1](../../adr/ad-sous-systeme-1-an-application-literal-is-a-read-only-in-a-path.md)).
- What prepares a test: its reach, and a touched `package-lock.json`, `tsconfig*.json`, `package.json` change outside the whitelisted keys, `.nvmrc`, `.node-version` or unplaced path, which put every test in the socle; `rust/` follows the `wasm:` nodes ([AD-socle-5](../../adr/ad-socle-5-what-prepares-a-test.md)).
- What touches no test: an unreached path of `docs/` (unless a test reads it: `docs/guides/tests-ecran/` is read by the inventory test), `README.md`, `ARCHITECTURE.md`, `CLAUDE.md`, `.agent/`, `.github/`, and a deleted test file. Any other deleted file puts every test in the socle ([AD-socle-6](../../adr/ad-socle-6-what-touches-no-test.md)).
- A documentation path also chooses the screen tests that read it, whatever screens they declare: the one addition to the screen choice above. A read is a literal that names the page or its folder, in the test, its `src/e2e/` helpers, or what they import and launch; the title of a test and a folder listed to be copied are no read ([AD-doc-lue-1](../../adr/ad-doc-lue-1-a-screen-test-that-reads-a-page-plays-when-it-changes.md)).
- A deleted documentation page, hence a moved one, chooses the tests, screen or not, that still read it or its folder ([AD-doc-lue-2](../../adr/ad-doc-lue-2-a-deleted-page-plays-the-tests-that-name-it.md)).
- `jouer:` is `npm ci && node scripts/tests-attestes.mjs --jouer {fichiers}`; `{fichiers}` is the path of a list, one repository-relative file per line. It runs `build:wasm`, `typecheck`, `build`, then `node --test` on those files with the same reporters, concurrence and startup lock. An invalid line (no tracked `*.test.ts`, a path outside the repository, an unreadable list) exits 2 before anything runs ([AD-socle-7](../../adr/ad-socle-7-jouer.md)).
- An empty list runs `build:wasm` and `typecheck`, skips `build` and Playwright, writes `1..0` and exits 0 ([AD-socle-8](../../adr/ad-socle-8-an-empty-list-is-a-green-with.md)).
- `socle_liste:` and `jouer:` are declared together, with `fichiers:` and `outillage:`; `src/scripts-tests/sdlc-declaration-socle-jouer.test.ts` checks both keys, `{base}` in the first, `{fichiers}` in the second, and that neither stands alone ([AD-socle-9](../../adr/ad-socle-9-the-declaration-is-made-together-and-read.md)).
- The traps are tests of the script: `src/scripts-tests/socle-*.test.ts` build small repositories and prove the seven outcomes ([AD-socle-10](../../adr/ad-socle-10-a-trap-is-a-test-of-the.md)).

### A common file: its tests and one witness per screen

A file of the frame (`Cadre.tsx`, `cadre.css`, `cadre/**`) or of the interface library (`ui/**`) whose change would choose at least 80 % of the screen tests is **common**: in the socle it chooses, among the tests that open a screen it touches, those that declare it as their subject and the witnesses of the screens it touches ([AD-temoin-1](../../adr/ad-temoin-1-a-common-file-takes-its-tests-and-the-witnesses.md)). A file of `ui/` that only the frame imports is placed by that import; any other path that no rule places is not common. Two header lines of the screen tests say so, `// temoin:` and `// sujet:` ([AD-temoin-2](../../adr/ad-temoin-2-a-screen-test-says-it-is-a-witness-or-whose.md)).

| A change of | Screen tests in the socle |
|---|---|
| a common file | its subject tests, and the witnesses of the screens it touches; all the tests of a touched screen that has no witness |
| a file of `ui/` or `cadre/` that chooses less than 80 % of them | every test of the screens it touches |
| the harness, an unplaced path | every screen test |
| a deleted file that is neither documentation nor a test | every test |
| a reading in doubt (a reader had both versions and could not bound the change) | every test of the screens the file then touches, usually all |
| a page's own file, any other shared file (`api.ts`, `Barre.tsx`, `registre.ts`…) | every test of the screens it touches |
| a screen test | itself |

A change of several files adds up their choices. `fiche:`, `ecrans:` and `ecrans_liste:` keep every screen test of the touched screens: a regression far from the change is seen there, before `main`. The guard `src/scripts-tests/temoins-ecrans.test.ts` fails on a screen that has tests and no witness, and above 100 screen tests for a change of the frame ([AD-temoin-3](../../adr/ad-temoin-3-a-screen-that-has-tests-has-a-witness.md)).

## Rejected

A map module to tests kept in a file; following only `import` edges (a test that reads a script or a migration folder would be skipped by the change it is about); a second script for the socle; typechecking only the touched files (`tsc` is global); deriving the progress from `resultats.tap`; one process for the whole run with the reporter alone.
