# AD-avancement-5 — The declaration rules of the chain are proved by a script test

## Status

In force.

## Context

The chain refuses `avancement:` without `jouer:` and `{faits}` without `avancement:`.

## Decision

The slice declares nothing about `socle_liste:` or `jouer:`. A script test reads `.sdlc.yaml` and applies the three rules: (a) `tests.avancement` set implies `{faits}` in `commande:` (and in `fiche:` if declared); (b) `tests.avancement` set implies `jouer:` declared, its command carrying no `{faits}`; (c) `{faits}` in any command implies `tests.avancement` set.

## Consequences

A declaration the chain would refuse fails a test before it reaches the chain.
