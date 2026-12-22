# AD-espace-systeme-5 — One read of the system for the bar and the screens

## Status

In force.

## Context

The bar and each screen need the same system read.

## Decision

`systeme-contexte.tsx` loads `GET /api/systemes/:sid` once per `:sid` and gives it, with `recharger`, to `Barre.tsx` and the screens. The landing rule is a pure function of that read, the admin flag and `?mode=joueur`. The type address carries the type key (`/systemes/:sid/types/:type`).

## Rejected options

Each screen fetching the system and the bar fetching it again (two reads, a bar that does not follow a switch); a server slug for system types.

## Consequences

Proof: a source-scan test (no system route outside `routes/systemes.ts`), a service test of the activity read, a screen test per role of the bar, a pure test of the landing rule.
