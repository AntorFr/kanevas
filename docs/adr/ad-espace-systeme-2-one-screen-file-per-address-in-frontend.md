# AD-espace-systeme-2 — One screen file per address in `frontend/src/ecrans/`

## Status

In force.

## Context

A screen is one file exporting an `Ecran` (`registre.ts`); the system space has several addresses.

## Decision

First level only: `systeme.tsx` (landing and type list), `systeme-parametres.tsx`, `systeme-membres.tsx`, `systeme-acces-api.tsx`, `systeme-univers.tsx` (with the card `ui/carte-univers.tsx` shared with the home), `systeme-ancien.tsx`, `systeme-fiche.tsx`. The blocks of the former tabs are reused by `systeme-parametres.tsx` and the type list; `puces.tsx` stays for E-16.

## Consequences

Old `?type=` and `/univers/:id/systeme` addresses redirect (B-155).
