# AD-carte-4 — Map labels are placed in one pass, in the browser, tested on a fixture

## Status

In force.

## Context

Binds: B-89 (done-when: no overlap at 390 px), E-23.

Prevents: a label hiding a body or another label, the cost of discovering it at the recette.

## Decision

`frontend/src/outils/swn/galaxie/etiquettes.ts`, a **pure** function `placerEtiquettes(corps, vue, mesurer, obstacles = []) → [{cle, x, y, largeur, hauteur, texte, visible}]` (no DOM): bodies and labels are rectangles in screen pixels (text width from the `mesurer` passed in). A body may carry a `halo` (a star's glow, wider than its disc: `PORTEE_COURONNE` = 0.9 of its sprite's half-side) that a label must clear too. `obstacles` is what the map draws and a label must not touch either: the hour marks (`rect`), the transition circle (`anneau`: crossing it is meeting it) and each comet's two tails (`queue`, a chord from the head with a width at each end, computed by `obstaclesDeTrace` in `ciel-systeme.ts` from the traced tail and the comet's aspect). Priority: the star, planets, comets and anomalies, companions, then moons, then zones; a lower-priority label that cannot be placed without covering a body or a placed label tries the four sides of its body (or of its halo) at three distances (4, 14, 28 px), then **shortens** (« … », the whole name in the `title` of its list row), then **collapses** (hidden; the body stays, the list names it). Labels of moons and zones collapse first on zoom-out. Names cut at 80 characters. Deterministic: the same arguments, the same placement. The unit test plays it on a fixture of 12 bodies with 4 moons, 5 companions and a belt, at 390 px and at 1280 px wide, and asserts that no placed rectangle intersects a body disc, a halo, an obstacle or another rectangle (`carte-queue.test.ts` covers the tails); the browser test asserts the same on the real canvas by reading the placement through the test hook `window.__carteSysteme()` of `CarteSysteme.tsx`, which returns the drawn bodies, their labels and the exits (`pret`, `corps`, `etiquettes`, `sorties`, view size and zoom); it exists only while the component is mounted and is read once `pret` is true, not by pixels.

*Amended:* labels can overlap. A star's and a planet's name is written whole (cut at 80 characters), below its body when no place is free, even over a body, a label or an obstacle. A cloud's name and the « zone de transition (sauts) » legend are centred on their point, always written, and the other labels do not keep clear of them. Only the remaining labels move off, shorten or hide, clear of the bodies, the obstacles and the labels placed before them. On the system map a moon's name (and that of an element round a body) shows past the reference zoom 0.7 (`ZOOM_NOMS_LUNES`), an element on an orbit hides under 0.75 of the fitted view, and a cloud's name never hides.

## Consequences

The rule is written in the page of the spatial map that cites this decision.
