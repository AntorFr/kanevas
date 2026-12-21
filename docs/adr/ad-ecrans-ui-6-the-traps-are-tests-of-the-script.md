# AD-ecrans-ui-6 — The traps of the interface-library choice are tests of the script

## Status

In force.

## Context

Each rule that narrows the choice and each doubt that keeps it wide needs a test.

## Decision

Three files in `src/scripts-tests/` run on a scratch git repository: `niveaux-ui-index.test.ts` (AD-ecrans-ui-1 to 3), `niveaux-ui-css.test.ts` (AD-ecrans-ui-5) and `niveaux-ui-declarations.test.ts` (AD-ecrans-ui-4). One test per rule and per doubt; each test that narrows the choice fails on a script without the rule, and the doubt tests are guard rails that must keep passing. They name the doubts: a move, a global selector, a class built at run time, a server-side class, a changed side-effect import, an unparsable file, a `package.json` key not on the list.

## Consequences

A doubt is never narrowed by accident.
