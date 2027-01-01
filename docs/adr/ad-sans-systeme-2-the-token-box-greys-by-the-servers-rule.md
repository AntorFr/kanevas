# AD-sans-systeme-2 — The token box knows every tool and greys by the server's rule; a refusal names its tools

Status: in force; refines AD-jeton-unique-1 and AD-jeton-permissions-1.

## Context

The box offered every tool available in one of the account's universes, whichever were chosen; the server refused the others with a 400 that the box turned into « Impossible d'enregistrer. ».

## Decision

- `outilsOffrables` returns every tool a token may carry to an account that is GM of a universe, with `univers` (the ids where it is available) and `demande` (`null`, `[]` for any system, or names). The box decides with one pure function of `frontend/src/ecrans/jetons/format.ts` from these and from the accesses being chosen; no request at each change.
- The rule is the server's: available in one universe reached whose GM the owner is. `outilsChoisis` stays the guard and names the tools refused: « Indisponible dans les univers choisis : … . ».
- On a 4xx the box shows the server's sentence; on a network failure or a 5xx, « Impossible d'enregistrer. ».
- Activation in the universe does not count: a script may prepare a catalogue before the tool is enabled (K-4).

## Rejected options

- Hiding the unavailable tools: the reader would not learn that another universe opens them.
- A route that validates the choice while it is made: a request per click for what the list already says.
- Dropping silently the tools that do not apply: the token would do less than what was asked.

## Consequences

See `docs/systemes/api/jetons.md` (E-23, E-5) and `docs/systemes/outils/catalogue.md` (K-6).
