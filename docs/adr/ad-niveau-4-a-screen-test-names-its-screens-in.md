# AD-niveau-4 — A screen test names its screens in its first line

## Status

In force.

## Context

Deriving the screens of a test at run time from the URLs it opens is not reliable (helpers, redirects).

## Decision

A screen test's first comment line is `// ecrans: fiche, arbre` (names of AD-niveau-1, comma-separated). A name that is no screen is an error, and a screen test with no such line is refused (AD-touches-6). The declarations were derived once from the addresses each test opens, matched against the registry's `chemin` patterns, then kept by hand: a new screen test writes its own line. A changed screen test file is itself selected, whatever it declares.

## Rejected options

A per-test list of screens kept in a separate file (it drifts from the tests; the header travels with the file).

## Consequences

`src/scripts-tests/` fails on a header that names no screen.
