# AD-sous-systeme-4 — The stub world is seeded by subsystem, and the whole world stays the same

## Status

In force. Keeps AD-55 (the stub's starting world, seeded through the services).

## Context

`semerBouchon` (`src/bouchon/depart.ts`) seeds the whole starting world in one function that imports the services of every subsystem (sheets, maps, media library, sounds, adventures, star map, tools, battle map). 254 server tests imported it to get two accounts and a universe; each reached every service it imports.

## Decision

The seed is split into one file per subsystem under `src/bouchon/semis/` (`comptes.ts` — accounts, universes, members, systems —, then one per subsystem that has stub data: `fiches.ts`, `cartes.ts`, `mediatheque.ts`, `aventures.ts`, `sons.ts`, `carte-spatiale.ts`, `outils.ts`, `battlemap.ts`, …), each importing only the services it calls and returning the ids it creates for the next. `semerBouchon` composes them in today's order and returns what it returns today; the stub world (`KANEVAS_STUB=1`), its ids, keys and contents, are unchanged, which `src/bouchon/depart.test.ts` proves by comparing a full dump of the seeded base (every table, every column, rows ordered by primary key) with the one of `main` before the split, kept as a fixture; the values that differ from one run to the next on `main` itself (a clock, a drawn key, a stored file name) are masked in both, and the test names the masked columns. A test imports the seeds it needs (`semerComptes`, then its subsystem's), never `depart.ts`, except the tests of the stub world itself, which are named (AD-sous-systeme-6).

## Rejected options

Fixtures written in SQL (AD-55 and AD-2: the world is seeded through the services). One seed per test file (the same accounts copied three hundred times). Keeping `semerBouchon` whole and making its imports lazy (an `import()` is an edge, AD-touches-4; nothing would change).

## Consequences

A test that read an id or a count of the whole world asks its subsystem's seed for it; a test that truly needs the whole world (an end-to-end journey of the stub) keeps `semerBouchon` and is named with that reason.
