# AD-liens-3 — « Sur la carte spatiale » is a block a tool adds to the sheet through its declaration, computed under the reader's guards

## Status

In force.

## Context

Binds: AD-144, AD-127/128 (tool framework), E-9.

Prevents: `fiches.ts` naming a module, a hidden system, a disabled tool or an element a reader may not see showing a line, a count revealing what is hidden.

## Decision

`DeclarationOutil` gains an optional `blocsFiche?(db, acteur, universId, ficheId): BlocFiche | null` (`BlocFiche = {cle, titre, lignes: {texte, adresse}[]}`, strict zod shape added to `declaration.ts`); `outils/` collects the blocks of **the accessible tools** of `modulesActifs()` the way `catalogueDe` collects `outilsAssistant` — a disabled tool, or one hidden from the reader's role, adds nothing (disabling erases nothing, D-1). `lireFiche` returns `blocs: BlocFiche[]` (empty for most sheets; the key is generic, no module name in `fiches.ts`). `swn/galaxie` implements it in `src/services/swn/presence.ts` (`presenceDeFiche`, read-only): the bodies and zones whose `fiche_id` is the sheet, in a **system the reader reads** (the system's `secret`, the galaxy's reading level and the row filters of G-2 / AD-systeme-3, the same query helper as `lireInterieur` — not rewritten), ordered by galaxy, hexagon, then orbit; at most 50 lines, the rest simply not shown (no count). A line is `{texte, adresse}`: `texte` « <nom> — système <nom>, orbite 4 · 7 h » (a nameless body reads « Astre sans nom », a nameless drawn system « Système sans nom (q, r) », and the name a defined system stores when anchored without one, « Système (q, r) » — each exactly as E-23's header reads it (two states, two words); a moon « …, lune de <planète> » with its orbit around her; a ring « …, orbite 2,9 à 3,3 »; a cloud « …, nuage »), `adresse` the system's E-23 address. Decimals use the comma. `-elements` adds the non-celestial lines to the same function (its `secret` guard is its own). A sheet linked to nothing readable has **no block** at all (no empty heading).

## Consequences

The rule is written in the page of the spatial map that cites this decision.
