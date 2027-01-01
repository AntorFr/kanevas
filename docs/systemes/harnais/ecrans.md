# Harnais — the choice of screen tests

A change plays the screen tests of the screens it touches, not every screen test. `scripts/niveaux-tests.mjs` makes the choice from the sources; `tests-attestes.mjs` plays it. The levels that use it are in [niveaux.md](niveaux.md).

## Screens and screen tests

A screen is a file `frontend/src/ecrans/<nom>.tsx` (the registry's own glob in `frontend/src/registre.ts`; sub-folders hold components, not screens); its name is the file stem. A screen test is a test file under `src/e2e/`; every other test is off-screen ([AD-niveau-1](../../adr/ad-niveau-1-a-screen-is-a-file-frontend-src.md)).

A screen test declares its screens on its first line, `// ecrans: fiche, arbre`, names of screens separated by commas ([AD-niveau-4](../../adr/ad-niveau-4-a-screen-test-names-its-screens-in.md)). A name that is no screen is an error and a screen test with no such line is refused, at every level, for every changed file, chosen or not ([AD-touches-6](../../adr/ad-touches-6-a-screen-test-with-no-ecrans.md)); `scripts/proposer-ecrans.mjs` proposes the line. A test that opens no screen of the registry names a screen it touches through its harness. A changed screen test file is selected whatever it declares. Two optional lines, `// temoin:` and `// sujet:`, serve the socle alone ([niveaux.md](niveaux.md), « A common file »).

## From a touched file to touched screens

The files `{base}..HEAD` touches come from `git diff --name-only <base> HEAD` (committed work only). A touched file touches the screens whose page reaches it through the import graph ([AD-niveau-2](../../adr/ad-niveau-2-the-files-base.md)): static imports, `export … from`, dynamic `import('…')`, CSS imports, with relative paths resolved with `.ts`, `.tsx`, `.css` and `/index.*`, and the `../../src/…` imports of the frontend into the server's pure modules. The graph is read from the sources, never kept in a file.

A touched file that no page reaches touches every screen unless a product rule declares it off-screen ([AD-niveau-3](../../adr/ad-niveau-3-a-touched-file-that-no-page-reaches.md)). The single list `HORS_ECRAN` holds those rules, matched by path: `docs/`, `README.md`, `ARCHITECTURE.md`, `CLAUDE.md`, `.agent/`, `.github/`, `.sdlc.yaml`, `.env.example`, `scripts/`, `rust/` when no `wasm:*` node links it, `frontend/src/wasm/essai/`, `src/**` that no page reaches and that is not `src/e2e/`, and every `*.test.ts` other than a screen test. The harness `src/e2e/harnais*.ts` and its `fixtures/` touch every screen, and so does any unknown path. A screen test that names a touched `.sdlc.yaml` or `.env.example` plays.

### What the graph reads

| Rule | Decision |
|---|---|
| The parser reads the graph (`ts.createSourceFile`), so a comment, a string or a template is no import | [AD-touches-1](../../adr/ad-touches-1-the-graph-is-read-by-the-typescript.md) |
| A named import reaches the modules that export the names, followed down `export *` and `export { … } from`; a namespace import, a default import, an undeclared symbol or an unenumerable re-export reaches the whole chain; a touched barrel touches every page reaching it | [AD-touches-2](../../adr/ad-touches-2-a-named-import-links-the-symbols-it.md) |
| A type-only import (`import type`, `import { type T }` for every specifier, `export type { … } from`) is no edge; a test fails if a tsconfig sets `verbatimModuleSyntax` or `importsNotUsedAsValues: preserve` | [AD-touches-3](../../adr/ad-touches-3-a-type-only-import-creates-no-link.md) |
| `import.meta.glob` is an edge to every file its literal patterns match (`!` subtracts); a non-literal pattern is an edge to every file under the importing file's folder | [AD-touches-4](../../adr/ad-touches-4-import.md) |
| A Rust module `rust/modules/<m>/` is the node `wasm:<m>`, reached by a file that imports `…/rust/pkg/<m>/…` or calls `chargerModule('<m>')` with a literal; the Cargo files touch the screens that reach any `wasm:*`; a non-literal `chargerModule(name)` links to every `wasm:*` | [AD-touches-5](../../adr/ad-touches-5-a-rust-module-is-a-node-of.md) |
| The client registry of the tools is split in `registre.ts` (`OUTILS_CLIENT`), `outils/sections.ts` (managed-section components and banner wording) and `outils/lignes.ts` (the post-mask sentence), so a screen reaches only the tools it opens | [AD-touches-9](../../adr/ad-touches-9-the-client-registry-of-the-tools-is.md) |

## Reading inside the shared files

A file of the design system that every page reaches would touch every screen by its name alone. The choice reads what changed inside it, from the base version (`git show <base>:<path>`) and `HEAD`, and keeps « when in doubt, we play » for whatever it cannot bound ([AD-ecrans-ui-1](../../adr/ad-ecrans-ui-1-the-choice-may-read-the-base-version.md)): a rule bounds a file only when both versions are readable and parse; a new, deleted or unparsable file takes the graph's answer. `lireGraphe` returns per screen what it demands of each file (`demandes`: a set of names, or `true` for « all »).

| File | What is read | Decision |
|---|---|---|
| `package.json` | the changed top-level keys and `scripts` entries; only `name`, `description`, `keywords`, `license`, `author`, `repository`, `homepage`, `bugs`, `private` and the `scripts` `test`, `typecheck`, `controle-langue`, `tests:*`, `import:*` touch no screen; any other key, a dependency field, `engines`, `type`, `exports`, `build*`, `start`, `dev*` or an unparsable file touches every screen | [AD-ecrans-ui-2](../../adr/ad-ecrans-ui-2-package.md) |
| a barrel (`ui/index.ts`) | the `export * from` and `export { … } from` statements added, removed or re-targeted give the names those modules export; a screen is touched when its demand is `true` or holds one of them; any other difference touches every screen reaching it | [AD-ecrans-ui-3](../../adr/ad-ecrans-ui-3-a-barrel-is-read-by-its-export.md) |
| a module (`composants.tsx`, `ui/*`) | each top-level statement compared by its source text; changed names propagate to the declarations that mention them; the touched names are the changed exports; a statement that binds no name, a changed `export default` with a `true` demand, `export =` or an unparsable file touches every screen reaching the module | [AD-ecrans-ui-4](../../adr/ad-ecrans-ui-4-a-module-is-read-by-its-top.md) |
| `ui.css` | cut into rules; a moved rule, a global selector (`*`, `html`, `body`, an element, `:root`), an at-rule (`@keyframes`, `@font-face`, `@property`, `@layer`, `@import`), a custom property outside a class, a class no frontend source mentions or that a server source mentions touches every screen; otherwise a rule is relevant to a screen when all the classes of one selector are possibly used by the files its page reaches (a name built at run time counts through its hyphen prefixes) | [AD-ecrans-ui-5](../../adr/ad-ecrans-ui-5-ui.md) |

## The list command

`tests.ecrans_liste` is `npm ci --ignore-scripts --loglevel=error >/dev/null && node scripts/niveaux-tests.mjs --liste ecrans {base}` and nothing else ([AD-ecrans-liste-1](../../adr/ad-ecrans-liste-1-screen-list-tests.md)). It prints the chosen files, one per line, and nothing else on stdout; an empty output means no screen test to play; errors go to stderr with a non-zero status, never a partial list. The chain's `jouer-ecrans` tool reads it to know whether a new screen run is due. A commit that touches only `docs/`, `README.md`, `ARCHITECTURE.md`, `CLAUDE.md` or `.agent/` selects nothing.

It needs no build and no Playwright and plays no test ([AD-ecrans-liste-2](../../adr/ad-ecrans-liste-2-it-needs-no-build-no-playwright-and.md)): only `npm ci --ignore-scripts`, then the script over `node:` modules, `git` and the `typescript` package. A test plays it in a copy where only that install ran and fails if the declared command contains `build`, `playwright` or a test.

## Proof

The traps are tests of the script, on a scratch git repository: `src/scripts-tests/niveaux-ecrans-choix.test.ts` (barrel, type-only import, `import.meta.glob`, the Rust rule; [AD-touches-7](../../adr/ad-touches-7-a-trap-is-a-test-of-the.md)) and `niveaux-ui-index.test.ts`, `niveaux-ui-css.test.ts`, `niveaux-ui-declarations.test.ts` (one test per rule and per doubt; [AD-ecrans-ui-6](../../adr/ad-ecrans-ui-6-the-traps-are-tests-of-the-script.md)). The choices measured on real diffs are in the README, « Screens touched » ([AD-touches-8](../../adr/ad-touches-8-measured-on-diffs-said-in-the-readme.md), [AD-ecrans-ui-7](../../adr/ad-ecrans-ui-7-measured-on-real-changes-said-in-the.md)); a diff is replayed on the first tip that holds it, never invented.

## Rejected

A hand-kept map module to screens, class to screens or component to screens (it drifts from the code); the bundler's own graph (it needs a build before choosing); a per-test list of screens kept in a separate file; treating `src/**` as touching every screen; skipping a screen test instead of not launching it (a skipped test turns the level red); treating `package.json` as « no screen » whatever changed.
