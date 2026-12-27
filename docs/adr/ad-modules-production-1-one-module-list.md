# AD-modules-production-1 — One module list; the trial module is the only one declared stub-only

## Status

In force; the list lives in `src/outils/modules.ts` and is posed in `registre.ts` at startup since AD-sous-systeme-2.

## Context

A module delivered to the product must be visible in production. A production list kept apart from the list the stub-played recipes read let two delivered modules (`swn`, `battlemap`) ship invisible: nothing exercised the second list.

## Decision

`src/outils/registre.ts` keeps **one** list of every module of `src/outils/`. `DeclarationModule` has `reserveBouchon?: true`, set only by `essai`. `modulesActifs()` returns the whole list under `KANEVAS_STUB=1` or `NODE_ENV=test`, otherwise the modules without `reserveBouchon`. Adding a module to the list activates it everywhere; keeping it out of production takes a declared, reviewable flag.

Adding a tool module: create `src/outils/<name>/index.ts` and add the module to the list in `src/outils/modules.ts`; nothing else.

## Rejected options

A second list kept in step by a test (the same two lists, one more place to forget); a per-environment variable (a deployment gesture, the very thing removed).

## Consequences

Tests (`src/outils/declaration.test.ts`): every directory of `src/outils/` holding an `index.ts` is in the list; the modules flagged `reserveBouchon` are exactly `['essai']`, so a new reservation is a conscious edit of the test; the server launched as the image (`NODE_ENV=production`, no `KANEVAS_STUB`) lists every unflagged module and not `essai`; in that same process the system's tools screen offers at least one tool of every unflagged module, which proves that no other filter hides a delivered module.
