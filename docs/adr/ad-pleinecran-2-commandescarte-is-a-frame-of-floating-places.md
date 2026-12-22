# AD-pleinecran-2 — `CommandesCarte` is a frame of floating places, filled by whoever owns the control; the panel floats

## Status

In force.

## Context

Binds: B-120, B-121, AD-rendu-7, AD-carte-3.

Prevents: controls re-laid by each tranche, a panel that shrinks the map (CS-27), a fourth way to place a button.

## Decision

`frontend/src/ui/commandes-carte.tsx` (generic: the battlemap canvas may reuse it; verdict of the guardian, `docs/charte.md`) renders four named places over the map, **absolute inside the map container** (never in the page header): `hautGauche` (`-modes` puts its mode switch here), `hautDroite` (zoom column « + » / « − », « Recentrer », « Plein écran »; built here), `basGauche` (the legend / the status line / « Galaxie » and « Autre système… » of later tranches), `bas` (reserved for the travel bar of `-modes`). It takes each place as a prop (`ReactNode`), draws nothing in an empty one and never wraps: on a phone the places stack under the safe-area insets, every control is 44 × 44 px minimum, and the whole frame has `pointer-events: none` except the controls themselves (the map stays draggable under it). The two screens mount it with what they show today: both maps put in `hautDroite` **one** column of `bouton-icone` buttons (`ColonneZoom`: « Zoom avant », « Zoom arrière », « Recentrer », « Plein écran » with `Maximize` / `Minimize`; not `BoutonIcone`, which reads the connection store and these controls never write), replacing `.gx-zoom` and the three buttons of `CarteSysteme.tsx` (no fourth realisation), the legend button goes to `basGauche`, the two checkboxes of the system map stay where they are; **the write buttons of the galaxy header (« Placer un système »…) stay in the header** until `-modes` moves them — this slice moves nothing it does not own. The **panel** of a system, a body, a formation or a route is the `PanneauLateral` in its variant « anchored to a container » (`docs/charte.md`; no panel class of its own): over the map, right side, `min(360px, 40vw)` wide and at most the container's height minus 16 px, scrolling inside; at 390 px a bottom sheet of at most 55 % of the container's height with its « Fermer »; it never changes the map's width (`.gx-colonne` and the `.cs-zone` column are gone), and while it is open the map keeps its pan and zoom. On the system map the panel opens **without taking the focus** (`garderFocus`): the focus stays on the chosen body, so the GM's arrow keys keep moving it (AD-edition-1's keyboard move) and Escape reaches the panel through the map; on the galaxy the focus enters the panel as everywhere else. The map's size is that of its container: in the page `hauteurPage`, in full screen the container's, read by the existing `ResizeObserver`.

## Rejected options

a slot per tranche's own control in `CommandesCarte` (it would be re-edited by each); a modal panel (it would hide the map the user is reading).

## Consequences

The rule is written in the page of the spatial map that cites this decision.
