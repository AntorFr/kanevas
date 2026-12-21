# AD-image-astre-3 — The fallback is silence for a reader and one sentence for the GM; nothing leaks that a live image exists

## Status

In force.

## Context

Binds: AD-liens-2, rules 3 and 6 of the permission rules in `docs/systemes/socle/donnees.md`.

Prevents: « Image réservée au MJ. » revealing that a sheet hides a body of a hidden system, a GM left with an empty frame he cannot explain.

## Decision

when the tool resolves nothing for a sheet whose pair is set, `illustrationVue` returns `null` to a Player and to the GM in Player mode — the same sheet as one never illustrated (no closed frame, no padlock, no count) — and, to the GM outside Player mode only, `{orpheline: true, message: « L'astre de cette illustration n'est plus lié à la fiche. »}` (body unlinked, removed, or tool disabled: one sentence for all). The pair is not cleared by the map: unlinking, removing a body or a galaxy writes no row of `fiches` (AD-edition-1 keeps one writer per table), and relinking the same body brings the image back. The GM clears it by « Retirer l'illustration ».

## Consequences

The decision binds the spatial map; its index is in `docs/systemes/carte-spatiale.md`.
