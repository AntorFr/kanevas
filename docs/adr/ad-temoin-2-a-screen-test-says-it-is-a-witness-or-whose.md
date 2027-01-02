# AD-temoin-2 — A screen test says in its header which screens it is the witness of, and what its subject is

## Status

In force.

## Context

The socle needs to know which few tests stand for a screen, and which tests are about the frame or a shared component (AD-temoin-1). `// ecrans:` only says which screens a test opens.

## Decision

Two optional lines follow `// ecrans:` in the same leading comment block of a file of `src/e2e/`, each at most once:

```
// ecrans: fiche, cartes
// temoin: fiche
// sujet: cadre, ui/dialogue
```

- `// temoin:` names screens among those of the test's own `// ecrans:` line. A witness opens the screen on its nominal content and looks at its display; a test of an error, of a refusal or of one dialogue is no witness. A screen may have several witnesses, a test may be the witness of several screens; the shortest test that shows the whole screen is preferred.
- `// sujet:` names what the test is about: `cadre`, the whole frame (any frame file of AD-temoin-1 takes it), or `ui/<name>`, every file of `frontend/src/ui/` whose name up to its first dot is `<name>` (`ui/dialogue`, `ui/tokens`, `ui/ui`).

An empty name, a repeated line, a screen absent from `// ecrans:`, or a subject that matches no tracked file is an error of `--liste socle` (non-zero exit, no partial list), whatever the change. The levels `ecrans` and `fiche` do not read these lines.

## Rejected options

A table of witnesses kept in a separate file (it drifts from the tests, as AD-niveau-4 already says); deriving the witnesses by a set cover at each run (the choice would move with every new test, and no one would have judged that the witness shows the screen).

## Consequences

Changing a header changes the file, so the test plays in that change.
