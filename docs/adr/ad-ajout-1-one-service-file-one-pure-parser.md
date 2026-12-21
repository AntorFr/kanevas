# AD-ajout-1 — One service file, one pure parser

## Status

In force.

## Context

A second reader of the tables, or a front matter read twice, would drift.

## Decision

The writes (`ajouterElement`, `modifierElement`, `retirerElement`, `importerElement`, `retirerImport`) join the reads in `services/assistant/elements.ts`; `elements-frontmatter.ts` (pure, no database) holds `lireEnTete(source)` → `{nom?, description?, corps}`. A source-scan test fails on any other file that reads or writes `elements_agentiques*`. Every write runs in one transaction and takes the administrator's `compteId`; the caller has already proved the administrator and the service does not re-judge it (AD-86). The tables are no sheet: no `ecrire(...)` history context.
