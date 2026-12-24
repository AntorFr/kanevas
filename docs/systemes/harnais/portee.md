# Reach of a server test

How a server test (`src/`, outside `src/e2e/`) keeps its reach to the subsystem it tests, so that the socle of a change ([niveaux.md](niveaux.md), « The socle ») plays what the change can really reach. Decisions [AD-sous-systeme-1](../../adr/ad-sous-systeme-1-an-application-literal-is-a-read-only-in-a-path.md) to [AD-sous-systeme-8](../../adr/ad-sous-systeme-8-a-core-file-imports-no-character-service.md).

## What a server test mounts

- **Routes**: `monterApp(parts)` (`src/app-socle.ts`) mounts the database, the decorations, the cookie, the error handler, the health route, the session guard and the token guard of `/api/v1`, with only the registrars it receives. A test imports `monterApp` and the registrar modules of its subsystem (`routes/fiches.ts`, `routes/cartes.ts`, an import registrar of `routes/import*.ts`, a tool module's `routes`). `buildApp` (`src/app.ts`) is `monterApp` with every part, the only mount of production and of the stub; a test imports it only when the whole application is its subject ([AD-sous-systeme-3](../../adr/ad-sous-systeme-3-a-server-test-mounts-the-routes-it-exercises.md)).
- **Tools**: `src/outils/registre.ts` imports no module. `buildApp` poses the one list `TOUS_LES_MODULES` (`src/outils/modules.ts`); a test poses the modules it exercises with `poserModules([…])`, or none, which reads as every tool disabled ([AD-sous-systeme-2](../../adr/ad-sous-systeme-2-the-tool-registry-is-posed-not-imported.md)).
- **Stub data**: the starting world is seeded by subsystem, one file per subsystem under `src/bouchon/semis/` (`comptes.ts` first: accounts, universes, members, systems). A test calls `semerComptes` and the seeds of its subsystem; `semerBouchon` (`src/bouchon/depart.ts`) composes them all, in the same order, for the stub server and the screen tests, and its world is unchanged ([AD-sous-systeme-4](../../adr/ad-sous-systeme-4-the-stub-world-is-seeded-by-subsystem.md)).
- **Shared outillages**: a helper shared by several test files (`src/routes/monde-*.ts`, `src/outils/monde-outils.ts`, `src/outils/semis-outils.ts`, `src/routes/serveur-lot-vaisseaux.ts`) mounts, poses and seeds no tool subsystem of its own: the import registrar of the star map is apart from the catalogue's, and a test that exercises a tool asks the helper for its parts and its seed ([AD-sous-systeme-7](../../adr/ad-sous-systeme-7-a-shared-outillage-carries-no-tool-subsystem.md)).
- **Core files**: a service outside `src/services/swn/`, and `src/routes/import.ts`, import nothing from the character service (`src/services/swn/personnages.ts`): a read that needs its guard lives with the tool ([AD-sous-systeme-8](../../adr/ad-sous-systeme-8-a-core-file-imports-no-character-service.md)).
- **Files of the repository**: a test that reads, lists or runs them names them, or the folder its computed paths stay under, by a literal ([AD-sous-systeme-5](../../adr/ad-sous-systeme-5-a-test-reads-the-repository-by-a-literal.md)). No off-screen test is in doubt.

## How the script reads an application source

In the application's own sources (`src/`, `frontend/src/`, tests, `src/e2e/` and `src/scripts-tests/` excepted), a string literal is an edge only when it builds a path that a read, a listing, a run or an `import()` receives: `join(import.meta.dirname, 'migrations')` is a read of `src/db/migrations/`, the attribute name `'src'` is not a read of `src/`, and `RE.exec(…)` of a regular expression is not a run ([AD-sous-systeme-1](../../adr/ad-sous-systeme-1-an-application-literal-is-a-read-only-in-a-path.md)). Tests, harness files and `scripts/` keep the rule of AD-socle-4.

## Ceilings

`src/scripts-tests/socle-portee-lisible.test.ts` measures on the head, with `choisirSocle`:

| Change | Off-screen tests chosen, not counted: the rows of the table below |
|---|---|
| `src/services/swn/galaxies.ts` alone | at most 80, also not counted: the tests that exercise the star map |
| `src/services/swn/personnages.ts` alone, once it exists | as `galaxies.ts` |
| one server test file alone | that file only |

A test exercises the star map when it imports, itself, a file of `src/outils/swn/`, of `src/services/swn/` or `src/bouchon/semis/swn.ts`: the change is its subject, however many such tests there are. The ceiling counts the tests that reach the star map through something else (a shared helper, a core service, a literal), which is what a regression adds.

The measure of the delivery (the same two changes, plus `src/services/swn/personnages.ts` when it is on the measured head) is said in the README beside the durations, with the counts of `main` at `14edb196` before this work: 537 and 537 server tests.

## Played for every change

One row per test file that the socle chooses for any change of the build (served built), that imports `src/app.ts`, `src/bouchon/depart.ts` or `src/outils/modules.ts`, or that a change of another off-screen test file chooses (a broad reader of a folder holding other tests, by design), with its reason. A broad reader whose scan stays under a narrower folder names that folder and has no row. The guard test fails on a file missing here and on a row naming a file that no longer needs one ([AD-sous-systeme-6](../../adr/ad-sous-systeme-6-the-tests-played-for-every-change-are-named.md)). A test in doubt has no row: it is made readable.

| Test file | Reason |
|---|---|
