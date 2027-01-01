# AD-doc-lue-1 — In the socle, a documentation path also chooses the screen tests that read it

## Status

In force. Adds to AD-socle-2, for the level `socle` only.

## Context

A documentation path touches no screen, so it chose no screen test, although a few files of `src/e2e/` read pages: `socle-rust-doc.test.ts` (`README.md`, `docs/systemes/socle/rust.md`), `rattrapage-doc.test.ts` (`docs/systemes/fiches/`, `docs/adr/`), `preuve-tests-declaree.test.ts` (`CLAUDE.md`, `.github/workflows/`). The chain keeps as green, after a change of documentation alone, every file the socle does not choose: a screen test left out would keep a false green.

## Decision

For each touched documentation path of AD-socle-6 (`docs/`, `README.md`, `ARCHITECTURE.md`, `CLAUDE.md`, `.agent/`, `.github/`), added, modified or deleted, the level `socle` adds the screen tests that **read** it, whatever screens they declare.

A screen test reads a page when a literal names it, or names a folder that holds it (resolved as in AD-socle-4):

- in the test itself or in a helper of `src/e2e/` it imports, directly or not: any literal, the words of a text included, **except** the title of an `it`, `test`, `describe` or `suite`, and except the bare name of a documentation folder (`docs`, `.agent`, `.github`) that is only an element of a list: two tests list `docs` among the folders they copy to a temporary checkout, and no page can change their outcome;
- in an application source or a script that the test reaches (imported, or a script file it names by a literal): only a literal that builds a path received by a read, a listing or a launch (the narrow reading of AD-sous-systeme-1).

The build a screen test serves is not followed: the application ships without `docs/`.

A change that touches no documentation path chooses exactly the tests it chose before. The levels `ecrans` and `fiche`, and `ecrans_liste`, do not change.

## Rejected options

- The reach of the off-screen tests (AD-socle-3) taken as it is for the screen tests: measured on the repository, any page would choose six screen tests that read none, through the folder names and the path rules that the judging scripts hold.
- Any literal, titles included: `verif-refonte-besoin.test.ts` cites `docs/charte.md` in a title and reads nothing of it.
- A header line declaring the pages read: one more list to keep, and a forgotten line is the false green this decision removes.

## Consequences

Measured on 2027-01-01 over the 413 screen tests, three read documentation, those named above; any other page chooses no screen test. A scan of the whole repository (`git grep … -- .`, the conflict-marker test of `rattrapage-doc.test.ts`) names no page and is not a read of this rule.
