# AD-sous-systeme-2 — The tool registry is posed at startup, never imported with its modules

## Status

In force. Amends the place of the list of AD-modules-production-1 (one list, same flag).

## Context

`src/outils/registre.ts` imported every module (`essai`, `swn`, `battlemap`), and the core services consult it at run time (`services/outils.ts`, `outils/blocs.ts`, `services/outils-donnees.ts`, through `sections-gerees-etat.ts` and `droits.ts`). So the import graph led from `comptes.ts`, `fiches.ts`, `sections.ts` or `univers.ts` to every file of every tool, and any test opening an account reached the whole star map.

## Decision

The one list of the modules (AD-modules-production-1) lives in `src/outils/modules.ts` (`TOUS_LES_MODULES`), which nothing in `src/services/` imports. `registre.ts` imports no module: it holds the modules posed by `poserModules(liste)` — which adds to what is already posed, in the order of first posing (`buildApp` poses `TOUS_LES_MODULES` whole, so production keeps its order), a module posed twice being held once, so that several seeds or parts posing their own module end with the union and never replace one another — and `modulesActifs()` filters that posed list exactly as before (`reserveBouchon` outside stub and test, unavailable tools removed). `buildApp` poses `TOUS_LES_MODULES` before anything else, and so does `semerBouchon`, unconditionally (the whole stub world holds every tool, in production's order); `verifierRegistre` checks the posed list. A test poses the modules it exercises (`poserModules([swn])`), or none: with none posed, `modulesActifs()` is empty, which is the state of a universe with every tool disabled. Adding a tool module: create `src/outils/<name>/index.ts` and add it to `src/outils/modules.ts`; nothing else.

## Rejected options

Keeping the static import and teaching the script that `registre.ts` reaches no module (a script that lies about an import is a trap the next change falls into). Splitting the core services so that none consults the registry (the registry is the tools framework's single door, C-5, AD-121; moving it changes product code for a test concern).

## Consequences

`src/outils/declaration.test.ts` checks the list of `modules.ts` instead of `registre.ts` (every `src/outils/*/index.ts` is in it, `reserveBouchon` exactly `['essai']`) and that `buildApp` serves every unflagged module in production. A test of the core that relied on a tool being present without saying so now poses it.
