# AD-carte-5 — The panel, the dialog and the states

## Status

In force.

## Context

Binds: E-23, AD-142, the gardien's verdict.

## Decision

a body is selected by click or Enter and its **panel** (component `Panneau`, existing; at E-21 the same role is `gx-panneau`, reused as is for the name / type / place rows) shows: the illustration (4/3, `role="img"`, blurred then sharp; if the image does not arrive, the blurred version stays with « Illustration indisponible. » and « Réessayer » — `Alerte` with action), its name or « Astre sans nom », the type, « Orbite 4 · 7 h » and « Hexagone q, r », its description (plain text; none while no write exists), and « Voir l'illustration » (`Bouton`) opening a `Fenetre` of the large image kind (spec added to the charte) with the high-definition image from the route of AD-carte-2 at the side that fits the window (maximum 2048), zoom buttons and Esc to close. The panel is at the right of the map at desktop and **below** it at 390 px. No GM action in this slice (« Déplacer », « Modifier… », « Lier à une fiche… », « Illustrer la fiche », « Retirer » are the following tranches'; the panel of a GM and of a Player are the same). States are those of `docs/systemes/carte-spatiale.md` E-23 for this slice. The core failing to load (the fetch of the artifact fails or `WebAssembly` is absent): `Alerte` « La carte ne peut pas s'afficher ici. » and the lists of `-systeme` take the place of the canvas, with the panel opening from a row. The core loads **once** per page (the loader of the socle caches it).

## Consequences

The rule is written in the page of the spatial map that cites this decision.
