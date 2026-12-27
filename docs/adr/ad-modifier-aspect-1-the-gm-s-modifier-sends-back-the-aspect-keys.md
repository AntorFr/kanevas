# AD-modifier-aspect-1 — The GM's « Modifier… » sends back the aspect keys it does not edit; the service keeps replacing the aspect it is sent

## Status

In force.

## Context

Binds: AD-elements-1 (amended by carte-allure: `amas`, `aspect.materiaux`, `aspect.photo`), `modifierElement` (`src/services/swn/ecriture-elements.ts`), `FormulaireModifierElement` (`frontend/src/outils/swn/galaxie/FormulairesElements.tsx`), `aspectEnvoye` (`frontend/src/outils/swn/galaxie/aspect-envoye.ts`, also used by the route test `src/outils/swn/elements-routes.test.ts`).

Prevents: a field of asteroids losing its rocks and the settings of its photograph (set by the atlas import) as soon as the GM renames it, or changes its description, icon or colour; a second meaning of `aspect` on `PATCH …/elements/:cle`.

## Decision

(1) `modifierElement` is unchanged: the `aspect` it receives replaces the stored one, a missing `icone`/`couleur` takes the kind's default, a missing `materiaux`/`photo` is absent after the write — the import (`importerElement` calls `modifierElement`), the assistant's tool and the instance routes keep that meaning. (2) The form composes the aspect it sends with one pure function of the screen (`aspectEnvoye`): `{icone, couleur}` from the picker, plus the `materiaux` and `photo` of the aspect it read, unchanged, when the kind it sends is `amas`; for any other kind, `{icone, couleur}` only, so a field moved to another kind is written without rocks or photograph and without the refusal « … pour un champ d'astéroïdes seulement ». (3) The server's read of an aspect (`aspectLu`, `src/services/swn/elements-aspect.ts`, which the screen receives as `element.aspect`) passes the `materiaux` (bounded by `materiauxValides`) and the `photo` (bounded by the core on write, `photoValide` of `ecriture-elements.ts`) of a field of asteroids back as they are: a field saved by « Modifier… » without a change of kind reads the same `materiaux` and `photo` through the API. (4) The form edits neither the rocks nor the photograph.

## Rejected options

Merging the stored keys into the sent aspect in `modifierElement`: it changes the import's replay and the assistant's writes, for a defect of the screen.

## Consequences

The rule is written in the page of the spatial map that cites this decision (`docs/systemes/carte-spatiale/elements.md`, « Modifier… » of an element).
