# AD-touches-9 — The client registry of the tools is split by what each screen needs

## Status

In force.

## Context

`frontend/src/outils/registre.ts` held three things with three kinds of readers, and the graph follows a lazy `import()` (AD-niveau-2), so every reader reached every tool, the battle-map editor included.

## Decision

`registre.ts` keeps `OUTILS_CLIENT` and `outilClient` alone (icon, `verifier`, lazy `import()` of each tool's page: read by `ecrans/outil.tsx`, `Barre.tsx` and `outils/entrees.ts`). `outils/sections.ts` holds `COMPOSANTS_SECTION`, `composantSection`, `MOTS_BANDEAU` and `motsBandeau` (read by `ecrans/fiche/bandeau-gere.tsx`). `outils/lignes.ts` holds `LIGNE_APRES_MASQUAGE` and `ligneApresMasquage` (no tool code, only `lire`; read by `ecrans/outils/catalogue/elements.tsx`, so by the screens that mount the catalogue block). A tool that adds a managed-section component adds it to `sections.ts`, and the sheet screen then reaches that component, never the tool's page.

## Consequences

A new file that mixes the readers again is caught by the measure of AD-touches-8.
