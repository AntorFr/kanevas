# AD-surcharge-1 — One service writes `surcharge_de`: `services/surcharge.ts`

## Status

In force.

## Context

Customising is copy-on-write (AD-153); the link between a copy and its original must have one writer.

## Decision

`personnaliser`, `revenir`, `detacherCopiesDe` and `detacherCopiesDeUnivers` are the only code that sets or clears the column; a source-scan test fails on any other write. `personnaliser` and `revenir` take the GM guard of the universe (`exigerMJ`, outside player mode), compose `creerFiche`, `insererSection` and `supprimerFiche` and run in `ecrire(...)` (AD-147).

## Rejected options

A route doing the copy (AD-2); a trigger doing it (the copy goes through key drawing, link extraction and the public content of AD-114).

## Consequences

Binds AD-153, AD-158, AD-119, AD-147.
