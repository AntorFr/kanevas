# AD-sons-7 — Sound entries of a section: two guards, a missing sound computed

## Status

In force.

## Context

Concerns B-132, B-133; E-36.

Where it lives: `services/sons.ts` (`sonsDeSection`, `poserSonsDeSection`), `services/sections.ts` (read only), `services/markdown.ts`.

## Decision

`sections_sons` is written only by `services/sons.ts`: `poserSonsDeSection` (the list), the purge (`son_id` null, `manquant_nom`) and the deletion of a section's rows by `supprimerFiche`/`supprimerUnivers` and by the deletion of a single section; the first replaces the whole ordered list in one `ecrire` (AD-147; a section's entries leave no history line), under the right of writing the section; an entry carries a `son_id` or, if null, a missing sound (`manquant_description`, `manquant_ou`). A reader sees an entry only if he reads the section **and** the sound (invariants 1 and 4); for a GM of the section's universe a sound he does not read is a missing sound under its name, computed at read (no write on removal; the purge alone stores `manquant_nom`); a player sees no missing sound and no name he cannot read. A section of a system's space may carry only sounds of that system's library. **Placing a sound the universe does not hold**: a sound the universe holds, in its own library or its system's (invariant 1's exception), is placed as it is, by reference, with the visibility it has there (no import, no copy); a sound the GM sees in the global library but that neither holds is **imported into the universe's library in the same transaction**, « GM only », no own tag, empty Notes (nothing opens to the players without a gesture); a sound he does not see and an unknown key are the same `introuvable` (a script's entry included; a different answer would tell a private sound of another library from an absent one) — a script deposits (`PUT /sons/:cle`) **before** it places; on a section of a system's space the import goes into the system's library and needs the system's GM, else `section_systeme`. The import is counted in the batch like any import of a sound. `son:cle:K` in a text is read from the markdown tokens (as `[[…]]`, AD-116, never by pattern) and rendered through `rendreMarkdown` with a resolver in `options.sons`: a reader without the right sees what a hidden file link shows (AD-100); without the resolver it stays as written. « Used in » is a read of `sections_sons` per reader (50 per page, never a count of the sections he does not read).

## Rejected options

A sound id in the section's Markdown only (no order, no mode); a foreign key from `sections_sons` to `sons` with cascade (the missing sound must survive).

## Consequences

Proof: a player reads two sections of one sound, one of them hidden: one entry; the removal leaves a missing sound with the name.
