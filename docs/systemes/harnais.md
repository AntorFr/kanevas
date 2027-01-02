# Harnais

How Kanevas is tested and proven: the attested suite and its levels declared in `.sdlc.yaml` (`scripts/tests-attestes.mjs`, `niveaux-tests.mjs`, `rejouer-tests.mjs`, `avancement-tests.mjs`), the choice of screen tests by the screens a change touches, the socle list, the reach of a server test, progress reporting, Playwright (`scripts/playwright.mjs`), the screen tests of `src/e2e/` and their inventory (guide `docs/guides/tests-ecran/`), and the `tests-complets` status the image build requires.

The subsystem adds no product behaviour; the reach of a server test does shape product code (`monterApp`, the posed tool registry, the stub seeds by subsystem, [portee.md](harnais/portee.md)). The rule for writing a screen test and the inventory of the screen tests live in the guide [`docs/guides/tests-ecran/`](../guides/tests-ecran/README.md), which this page cites and does not copy.

## Pages

| Page | Covers |
|---|---|
| [preuve.md](harnais/preuve.md) | The screen-test harness `src/e2e/harnais.test.ts`: `attendre`, the per-action waits, the ban on fixed delays, the failure without Playwright, the rebuild of `dist/` |
| [niveaux.md](harnais/niveaux.md) | The levels of the attested suite (`commande`, `fiche`, `ecrans`, `local`, `rejouer`), the declaration `tests:` of `.sdlc.yaml`, the installation, the judging scripts taken from `main`, the progress report and the socle (`socle_liste`, `jouer`) |
| [portee.md](harnais/portee.md) | The reach of a server test: `monterApp` and its parts, the posed tool registry, the stub seeds by subsystem, literal reads, how an application literal is read, the ceilings and the tests played for every change |
| [ecrans.md](harnais/ecrans.md) | The choice of screen tests by touched screens: the import graph, barrels, type-only imports, `import.meta.glob`, Rust modules, the header `// ecrans:`, `ecrans_liste`, and the reading of the interface library (`package.json`, `ui/index.ts`, `composants.tsx`, `ui.css`) |

## Needs

The subsystem carries no `B-n`: it serves the chain's proof of every other subsystem.

## Journeys

The subsystem carries no `P-n`; its users are the chain and the developer who plays the suite.

## Screens

The subsystem carries no `E-n`. It chooses and plays the screen tests of the others, and the guide [`docs/guides/tests-ecran/`](../guides/tests-ecran/README.md) holds the rule and the inventory of those tests.

## Data

No table. Two git-ignored TAP files are the subsystem's data:

| File | What it holds | Page |
|---|---|---|
| `resultats.tap` | the per-test report of a run, in the suite's test names (`rapport:`) | [niveaux.md](harnais/niveaux.md) |
| `resultats-avancement.tap` | the progress of a run, one block per finished test file and one `# en jeu :` line per running file (`avancement:`, never the `rapport:` file) | [niveaux.md](harnais/niveaux.md) |

## Invariants

- **The suite is declared in `.sdlc.yaml` (`tests:`)** and played only through `attester --publier`, which posts the `tests-complets` status when green; no workflow plays a test. The status says its level (a description starting with « niveau »), and the build of a `v*` tag refuses one that does not ([niveaux.md](harnais/niveaux.md)).
- **When in doubt, we play.** A touched path that no rule places, a doubt in the parser, a non-literal read: the choice widens, never narrows; the one narrowing is Monsieur's decision on the common files of the socle, which a later level plays in full ([AD-temoin-1](../adr/ad-temoin-1-a-common-file-takes-its-tests-and-the-witnesses.md), [ecrans.md](harnais/ecrans.md), [niveaux.md](harnais/niveaux.md)).
- **The judges come from `main`.** Only the scripts that judge the tests are taken from `origin/main`; `package.json` and the install and build scripts stay the branch's.
- **One computation of each choice.** `scripts/niveaux-tests.mjs` computes the screens, the `fiche` choice and the socle; `tests-attestes.mjs` and the declared list commands call it as a subprocess.
- **A server test mounts its subsystem.** Its routes through `monterApp`, its tools posed, its stub data from its subsystem's seed, its file reads by literal; none is in doubt, and the few that mount the whole application or the whole stub are named with their reason ([portee.md](harnais/portee.md)).
- **Each trap is a test of the script.** A rule that narrows a choice has a test in `src/scripts-tests/` that fails without it.
- **No fixed delay in a screen test, and no skip without Playwright** ([preuve.md](harnais/preuve.md)).

## Decisions

One ADR per decision, in [`docs/adr/`](../adr).

| Decision | Rule | Page |
|---|---|---|
| [AD-harnais-1](../adr/ad-harnais-1-attendre.md) | `attendre(page)` waits for the page to be settled | [preuve.md](harnais/preuve.md) |
| [AD-harnais-2](../adr/ad-harnais-2-where-an-action-has-its-own-visible.md) | Where an action has its own visible result, the test waits for it | [preuve.md](harnais/preuve.md) |
| [AD-harnais-3](../adr/ad-harnais-3-no-waitfortimeout-remains-in-src-and-frontend.md) | No `waitForTimeout` and no statement-level sleep in the screen tests | [preuve.md](harnais/preuve.md) |
| [AD-harnais-4](../adr/ad-harnais-4-without-playwright-the-suite-fails.md) | Without Playwright the suite fails; it never skips | [preuve.md](harnais/preuve.md) |
| [AD-harnais-5](../adr/ad-harnais-5-dist-is-rebuilt-before-the-screen-tests.md) | `dist/` is rebuilt before the screen tests, not taken stale | [preuve.md](harnais/preuve.md) |
| [AD-avancement-1](../adr/ad-avancement-1-tests-avancement-report-declared.md) | `tests.avancement` declares the progress report | [niveaux.md](harnais/niveaux.md) |
| [AD-avancement-2](../adr/ad-avancement-2-one-unit-is-one-test-file-written.md) | One unit is one test file, written whole when it ends | [niveaux.md](harnais/niveaux.md) |
| [AD-avancement-3](../adr/ad-avancement-3-one-node-test-per-file-and-a.md) | One `node --test` per file, and a reporter as the writer | [niveaux.md](harnais/niveaux.md) |
| [AD-avancement-4](../adr/ad-avancement-4-faits-is-a-path-to-a-list.md) | `{faits}` is the path of a list of files not to play again | [niveaux.md](harnais/niveaux.md) |
| [AD-avancement-5](../adr/ad-avancement-5-the-slice-declares-nothing-about-socle-liste.md) | The declaration rules of the chain are proved by a script test | [niveaux.md](harnais/niveaux.md) |
| [AD-installation-1](../adr/ad-installation-1-tests-installation-declared.md) | `tests.installation` holds what needs the network or a toolchain | [niveaux.md](harnais/niveaux.md) |
| [AD-installation-2](../adr/ad-installation-2-ecrans-installed-key.md) | `ecrans:` and `rejouer:` pass `--installe` | [niveaux.md](harnais/niveaux.md) |
| [AD-installation-3](../adr/ad-installation-3-rejouer-installed-key.md) | `tests.fichiers` prints the file of each named test | [niveaux.md](harnais/niveaux.md) |
| [AD-installation-4](../adr/ad-installation-4-tests-installed-key.md) | `tests.outillage` names the scripts that judge | [niveaux.md](harnais/niveaux.md) |
| [AD-niveau-1](../adr/ad-niveau-1-a-screen-is-a-file-frontend-src.md) | A screen is a file of `frontend/src/ecrans/`, a screen test is a file of `src/e2e/` | [niveaux.md](harnais/niveaux.md) |
| [AD-niveau-2](../adr/ad-niveau-2-the-files-base.md) | The touched files come from the diff, their screens from the import graph | [niveaux.md](harnais/niveaux.md) |
| [AD-niveau-3](../adr/ad-niveau-3-a-touched-file-that-no-page-reaches.md) | A touched file that no page reaches touches every screen unless declared off-screen | [niveaux.md](harnais/niveaux.md) |
| [AD-niveau-4](../adr/ad-niveau-4-a-screen-test-names-its-screens-in.md) | A screen test names its screens in its first line | [niveaux.md](harnais/niveaux.md) |
| [AD-niveau-5](../adr/ad-niveau-5-ecrans.md) | `ecrans:` plays the screen tests of the touched screens, `fiche:` the suite minus the others | [niveaux.md](harnais/niveaux.md) |
| [AD-niveau-6](../adr/ad-niveau-6-rejouer.md) | `rejouer:` stands alone in a fresh extraction | [niveaux.md](harnais/niveaux.md) |
| [AD-niveau-7](../adr/ad-niveau-7-the-tag-s-build-asks-for-the.md) | The tag's build asks for the level | [niveaux.md](harnais/niveaux.md) |
| [AD-rejeu-1](../adr/ad-rejeu-1-replay-plays-whole-files.md) | `rejouer:` plays the whole file of each named test | [niveaux.md](harnais/niveaux.md) |
| [AD-rejeu-2](../adr/ad-rejeu-2-a-title-is-compared-by-its-value.md) | A test title is compared by its value, not its source text | [niveaux.md](harnais/niveaux.md) |
| [AD-rejeu-3](../adr/ad-rejeu-3-one-argument-is-one-name.md) | One argument is one name | [niveaux.md](harnais/niveaux.md) |
| [AD-outillage-1](../adr/ad-outillage-1-tests-tooling-from-main.md) | Only the scripts that judge are taken from `main` | [niveaux.md](harnais/niveaux.md) |
| [AD-socle-1](../adr/ad-socle-1-the-socle-is-computed-by-the-level.md) | The socle is computed by the level `socle` of `scripts/niveaux-tests.mjs` | [niveaux.md](harnais/niveaux.md) |
| [AD-socle-2](../adr/ad-socle-2-a-screen-test.md) | A screen test is in the socle exactly when the screen levels choose it, except for a common file (AD-temoin-1) | [niveaux.md](harnais/niveaux.md) |
| [AD-socle-3](../adr/ad-socle-3-an-off-screen-test-file-is-in.md) | An off-screen test file is in the socle when one of four things holds | [niveaux.md](harnais/niveaux.md) |
| [AD-socle-4](../adr/ad-socle-4-read-run-and-served-by-literal-path.md) | Read, run and served, by literal path | [niveaux.md](harnais/niveaux.md) |
| [AD-socle-5](../adr/ad-socle-5-what-prepares-a-test.md) | What prepares a test | [niveaux.md](harnais/niveaux.md) |
| [AD-socle-6](../adr/ad-socle-6-what-touches-no-test.md) | What touches no test | [niveaux.md](harnais/niveaux.md) |
| [AD-socle-7](../adr/ad-socle-7-jouer.md) | `jouer:` plays a list of files after the build and the typecheck | [niveaux.md](harnais/niveaux.md) |
| [AD-socle-8](../adr/ad-socle-8-an-empty-list-is-a-green-with.md) | An empty list is a green with no test | [niveaux.md](harnais/niveaux.md) |
| [AD-socle-9](../adr/ad-socle-9-the-declaration-is-made-together-and-read.md) | The socle declaration is made together and read on `main` | [niveaux.md](harnais/niveaux.md) |
| [AD-socle-10](../adr/ad-socle-10-a-trap-is-a-test-of-the.md) | A trap of the socle is a test of the script | [niveaux.md](harnais/niveaux.md) |
| [AD-doc-lue-1](../adr/ad-doc-lue-1-a-screen-test-that-reads-a-page-plays-when-it-changes.md) | In the socle, a documentation path also chooses the screen tests that read it | [niveaux.md](harnais/niveaux.md) |
| [AD-doc-lue-2](../adr/ad-doc-lue-2-a-deleted-page-plays-the-tests-that-name-it.md) | In the socle, a deleted documentation page chooses the tests that read it | [niveaux.md](harnais/niveaux.md) |
| [AD-sous-systeme-1](../adr/ad-sous-systeme-1-an-application-literal-is-a-read-only-in-a-path.md) | An application literal is a read of the repository only where it builds a path | [portee.md](harnais/portee.md) |
| [AD-sous-systeme-2](../adr/ad-sous-systeme-2-the-tool-registry-is-posed-not-imported.md) | The tool registry is posed at startup, never imported with its modules | [portee.md](harnais/portee.md) |
| [AD-sous-systeme-3](../adr/ad-sous-systeme-3-a-server-test-mounts-the-routes-it-exercises.md) | A server test mounts the routes it exercises, through the same composition as the application | [portee.md](harnais/portee.md) |
| [AD-sous-systeme-4](../adr/ad-sous-systeme-4-the-stub-world-is-seeded-by-subsystem.md) | The stub world is seeded by subsystem, and the whole world stays the same | [portee.md](harnais/portee.md) |
| [AD-sous-systeme-5](../adr/ad-sous-systeme-5-a-test-reads-the-repository-by-a-literal.md) | A test reads the repository by a literal path | [portee.md](harnais/portee.md) |
| [AD-sous-systeme-6](../adr/ad-sous-systeme-6-the-tests-played-for-every-change-are-named.md) | The tests played for every change are named, and a guard keeps the others narrow | [portee.md](harnais/portee.md) |
| [AD-sous-systeme-7](../adr/ad-sous-systeme-7-a-shared-outillage-carries-no-tool-subsystem.md) | A shared test outillage carries no tool subsystem of its own | [portee.md](harnais/portee.md) |
| [AD-sous-systeme-8](../adr/ad-sous-systeme-8-a-core-file-imports-no-character-service.md) | A core file imports nothing from the character service | [portee.md](harnais/portee.md) |
| [AD-ecrans-liste-1](../adr/ad-ecrans-liste-1-screen-list-tests.md) | `tests.ecrans_liste` names the screen tests without playing them | [ecrans.md](harnais/ecrans.md) |
| [AD-ecrans-liste-2](../adr/ad-ecrans-liste-2-it-needs-no-build-no-playwright-and.md) | The list needs no build, no Playwright and plays no test | [ecrans.md](harnais/ecrans.md) |
| [AD-ecrans-ui-1](../adr/ad-ecrans-ui-1-the-choice-may-read-the-base-version.md) | The choice may read the base version of a touched file | [ecrans.md](harnais/ecrans.md) |
| [AD-ecrans-ui-2](../adr/ad-ecrans-ui-2-package.md) | `package.json` touches no screen when only keys that build nothing changed | [ecrans.md](harnais/ecrans.md) |
| [AD-ecrans-ui-3](../adr/ad-ecrans-ui-3-a-barrel-is-read-by-its-export.md) | A barrel is read by its export statements | [ecrans.md](harnais/ecrans.md) |
| [AD-ecrans-ui-4](../adr/ad-ecrans-ui-4-a-module-is-read-by-its-top.md) | A module is read by its top-level declarations | [ecrans.md](harnais/ecrans.md) |
| [AD-ecrans-ui-5](../adr/ad-ecrans-ui-5-ui.md) | `ui.css` is read rule by rule | [ecrans.md](harnais/ecrans.md) |
| [AD-ecrans-ui-6](../adr/ad-ecrans-ui-6-the-traps-are-tests-of-the-script.md) | The traps of the interface-library choice are tests of the script | [ecrans.md](harnais/ecrans.md) |
| [AD-ecrans-ui-7](../adr/ad-ecrans-ui-7-measured-on-real-changes-said-in-the.md) | The interface-library choice is measured on real changes and said in the README | [ecrans.md](harnais/ecrans.md) |
| [AD-touches-1](../adr/ad-touches-1-the-graph-is-read-by-the-typescript.md) | The import graph is read by the TypeScript parser | [ecrans.md](harnais/ecrans.md) |
| [AD-touches-2](../adr/ad-touches-2-a-named-import-links-the-symbols-it.md) | A named import links the symbols it names, not the folder | [ecrans.md](harnais/ecrans.md) |
| [AD-touches-3](../adr/ad-touches-3-a-type-only-import-creates-no-link.md) | A type-only import creates no link | [ecrans.md](harnais/ecrans.md) |
| [AD-touches-4](../adr/ad-touches-4-import.md) | `import.meta.glob` is an edge to every file its patterns match | [ecrans.md](harnais/ecrans.md) |
| [AD-touches-5](../adr/ad-touches-5-a-rust-module-is-a-node-of.md) | A Rust module is a node of the graph, reached by the page that loads it | [ecrans.md](harnais/ecrans.md) |
| [AD-touches-6](../adr/ad-touches-6-a-screen-test-with-no-ecrans.md) | A screen test with no `// ecrans:` line is refused | [ecrans.md](harnais/ecrans.md) |
| [AD-touches-7](../adr/ad-touches-7-a-trap-is-a-test-of-the.md) | A trap of the choice is a test of the script | [ecrans.md](harnais/ecrans.md) |
| [AD-touches-8](../adr/ad-touches-8-measured-on-diffs-said-in-the-readme.md) | The choice is measured on real diffs and said in the README | [ecrans.md](harnais/ecrans.md) |
| [AD-touches-9](../adr/ad-touches-9-the-client-registry-of-the-tools-is.md) | The client registry of the tools is split by what each screen needs | [ecrans.md](harnais/ecrans.md) |
| [AD-temoin-1](../adr/ad-temoin-1-a-common-file-takes-its-tests-and-the-witnesses.md) | In the socle, a common file takes the tests it is the subject of and one witness per screen | [niveaux.md](harnais/niveaux.md) |
| [AD-temoin-2](../adr/ad-temoin-2-a-screen-test-says-it-is-a-witness-or-whose.md) | A screen test says in its header which screens it is the witness of, and what its subject is | [niveaux.md](harnais/niveaux.md) |
| [AD-temoin-3](../adr/ad-temoin-3-a-screen-that-has-tests-has-a-witness.md) | A screen that has tests has a witness, and a guard keeps the frame's choice small | [niveaux.md](harnais/niveaux.md) |
| [AD-inventaire-1](../adr/ad-inventaire-1-the-inventory-lots-are-not-common-docs.md) | The inventory lots `lot-*.md` are not common docs, and the guide is read by the product | [guide](../guides/tests-ecran/README.md) |
