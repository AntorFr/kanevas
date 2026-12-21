# AD-avancement-4 — `{faits}` is the path of a list of files not to play again

## Status

In force.

## Context

The next attempt on the same commit must not replay what a cut attempt finished.

## Decision

`tests-attestes.mjs --faits <path>` removes the listed files (one per line) from the files it would play, whichever level chose them (whole suite, `--fiche`, `--ecrans`, `--local`). A missing or empty list removes nothing; a name in no chosen file is ignored. With nothing left to play there is no `typecheck`, no `build`, no Playwright: `resultats.tap` is `TAP version 13` then `1..0` and the exit is 0. The declaration puts `{faits}` after the other arguments, in `commande:` and `fiche:` only; `local:`, `ecrans:`, `rejouer:` and `jouer:` take none. `--jouer` plays the files the chain names, ignores `--faits` and writes the progress too.

## Consequences

`resultats.tap` of an attempt holds the files played in that attempt; the chain adds the earlier ones from the progress report.
