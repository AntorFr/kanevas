# AD-sous-systeme-5 — A test reads the repository by a literal path

## Status

In force. Applies AD-socle-4 to the tests that were in doubt.

## Context

On `main` at `14edb196`, about 107 server tests and a score of frontend tests were in doubt (AD-socle-4): a read, a listing or a run with a computed path and no literal folder to explain it, in the test itself (`readFileSync(join(racine, f))` over a list built at run time) or in a script it runs (`scripts/lancer-bouchon.mjs`, `scripts/playwright.mjs`, `scripts/assembler-web.mjs`). Each was played for every change that is not documentation.

## Decision

A test that reads, lists or runs files of the repository names them by a literal the script reads: the file (`'scripts/x.mjs'`), or the folder its computed paths stay under, as a constant beside the read (`const MIGRATIONS = 'src/db/migrations'`), which AD-socle-4 already takes as the explanation. A test that serves the built application or runs a script that builds is served built (AD-socle-4) and stays so: its reach is the whole build, which is its subject. No off-screen test stays in doubt: a doubtful test is chosen by every touched path that is not documentation, a lone test file included, so one doubtful test is enough to break « a lone server test file chooses only itself ». A test served built is named, with its reason (AD-sous-systeme-6); it is not chosen by a touched test file, which the build does not hold.

## Rejected options

Marking a test « reach: none » in a header (a declaration the script trusts is the hand-kept map AD-socle-3 rejects). Teaching the script to evaluate the computed paths (it would run the test's code).

## Consequences

The doubt is empty; a new test with a computed read is caught by the guard of AD-sous-systeme-6, which allows no exception for it.
