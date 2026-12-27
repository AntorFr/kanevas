# AD-sous-systeme-7 — A shared test outillage carries no tool subsystem of its own

## Status

In force. Completes AD-sous-systeme-3 and AD-sous-systeme-4 for the helpers shared by several test files.

## Context

The migration lots wrote shared outillages so that their tests stop importing `src/app.ts` and `src/bouchon/depart.ts`: `src/routes/monde-routes-api.ts` (imported by 135 test files), `monde-routes-instance.ts` (86), `src/outils/monde-outils.ts` (66), `src/outils/semis-outils.ts` (44), `src/routes/monde-semis.ts` (16), `monde-lot-ecrans.ts` (18), `serveur-lot-vaisseaux.ts`. Each mounts a fixed list of registrars that includes `enregistrerImportOutils` (`src/routes/import-outils.ts`, which imports the star map's galaxy, atlas and ship-design imports beside the catalogue's), poses the `swn` module or seeds `bouchon/semis/swn.ts`. Measured on `4820b83a` with the script's run rule fixed (AD-sous-systeme-1): a change of `src/services/swn/galaxies.ts` alone still chose 469 off-screen tests, 276 of them through `import-outils.ts` alone, 211 of which never name the star map. The whole world came back through the helpers.

## Decision

A shared outillage imports, mounts, poses and seeds nothing of the star map by default, the one exception being the helper whose tests are about it (`monde-lot-cartes.ts`); the trial module and the battle-map module, which weigh little in the reach, may be posed by a helper. `src/routes/import-outils.ts` is split: the catalogue import (`appliquerCatalogueParJeton`, `apercuCatalogueParJeton`) stays there, the star map's imports (galaxy, atlas, ship designs) move to a registrar of their own beside it (`import-carte-spatiale.ts`), which `buildApp` mounts in today's order. A helper that mounts routes takes the tool parts and modules from its caller (a test passes the star map's import registrar, the `swn` module, its seed); a helper that seeds composes the star map's seed only when the caller asks. A test that exercises the star map names those imports itself, so its reach is read in its own file. Production and the stub are unchanged: `buildApp` mounts every part, `semerBouchon` seeds the whole world (AD-sous-systeme-4).

## Rejected options

One helper per subsystem combination (it multiplies the helpers and each grows a fixed list again). Lazy imports inside the helpers (an `import()` is an edge, AD-touches-4). Raising the ceiling of AD-sous-systeme-6 (the need asks for a few dozen tests, not four hundred).

## Consequences

The tests that exercised the star map through a helper's default now ask for it; the others lose a reach they never used. A new shared helper follows the same rule, which the ceiling of AD-sous-systeme-6 holds: a helper that brings a tool back by default puts its importers over the ceiling of `galaxies.ts`.
