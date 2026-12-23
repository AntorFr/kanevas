# AD-pleinecran-1 — Detail built by `kanevas-carte-rendu-plein-ecran`: full screen is one pure state and one hook; the zoom range is the reference map's

## Status

In force.

## Context

Binds: B-120, AD-rendu-7, AD-rendu-9, AD-echelle-1, AD-galaxie-systemes-3.

Prevents: a page left locked after Escape, a full screen that only works where the API exists, a zoom cap that is a magic number, a body that grows to "show detail".

## Decision

`frontend/src/ui/plein-ecran.ts` is pure: `type EtatPlein = 'page' | 'natif' | 'fenetre'`; `basculer(etat, apiDisponible)` returns `'page'` from `'natif'` or `'fenetre'`, else `'natif'` if the API is available and `'fenetre'` if not; `apresRefus(etat)` turns a `'natif'` the browser refused (the `requestFullscreen` promise rejects, or the API is missing) into `'fenetre'`; `apresSortieNative(etat)` turns `'natif'` into `'page'` (the browser left full screen by itself: Escape, a system gesture); `hauteurPage(hauteurFenetre, hauteurEntete)` is the height of the map in the page, `max(HAUTEUR_PAGE_MIN, hauteurFenetre - hauteurEntete)`, where `hauteurEntete` is the top of the container in page coordinates (`getBoundingClientRect().top + scrollY`) with `HAUTEUR_PAGE_MIN = 320`. The controller `creerPleinEcran(env)` (`frontend/src/ui/usePleinEcran.ts`, `env` = `{document, window}`, so a fake plays it without a browser) is the only place that touches the DOM, and the hook `usePleinEcran()` is a thin React shell around it (`{etat, basculer(cible?), sortir}`; the button calls `basculer(conteneur)`; the unmount calls `detruire`). Entering calls `cible.requestFullscreen()` (or the `webkit` prefixed one; refusal, absence or `fullscreenEnabled === false` feeds `apresRefus` / goes straight to `'fenetre'`), listens to `fullscreenchange` and to `keydown` Escape on the document (ignored when the event is `defaultPrevented` or when a `[role=dialog|alertdialog]` is open, so the dialogue closes first). Every state sets the class `plein-verrou` on `document.body` (a marker only: no CSS rule reads it; scroll is held by `plein-fenetre` in `'fenetre'`, and by the browser in native mode); `'fenetre'` also sets `plein-fenetre` on **`body`**, and the CSS `body.plein-fenetre .conteneur-carte` makes the map's container `position: fixed; inset: 0` at layer 45 of the charte (the two screens give their container the class `conteneur-carte`); the container's padding for the safe areas is that of `CommandesCarte`. **Scroll**: entering saves `window.scrollY`; every way out (button, Escape, native exit, **unmount of the screen**, a change of route) removes the classes and restores `window.scrollTo(0, saved)` — one cleanup function, called from all four. The button is `aria-pressed`, named « Plein écran » / « Quitter le plein écran », and keeps the focus through the change. Under `prefers-reduced-motion` nothing animates. The state is **not** in the address and not stored: full screen is never restored on load (a browser forbids it without a gesture). *Zoom.* The galaxy: the lowest size is the reference's, `ZOOM_REFERENCE_MIN` = 0,08 of its zoom (`S` px per unit) once the view is framed, else the one of `zoomDecouverte` (`carte-cadrage.ts`); the highest is `ZOOM_GALAXIE_MAX` = 3 (`ciel-galaxie.ts`), the wheel multiplying the zoom by `exp(−deltaY × ROUE_GALAXIE)`; `Carte.tsx` and the wheel, pinch and « + » / « − » read these two. The system: the zoom runs from `ZOOM_REF_MIN` = 0,12 to `ZOOM_REF_MAX` = 6 of the reference's camera (`ciel-systeme.ts`; `zoomMin` and `zoomMax` of `CarteSysteme.tsx` take them to the fitted view `ajusteReference`, bounded by 1 on the other side), a view asked for an address opens at `ZOOM_CIBLE_REF` = 2,6; **a body's radius grows slower than the zoom** (`loupe`, `k^0,7`: `rayonEcran`), its sprite asked at the side the zoom needs (AD-carte-3, up to the cap of `coteDemande`). « Recentrer » returns to the fit. **Amends** AD-carte-3 and AD-rendu-9's 0.5×–4× by name (the table below already lists it).

## Rejected options

the API alone (an iPhone refuses it on a `div`); a library; scaling a body by the zoom to « show it at full » (the very defect); keeping the page header and the controls above the map in full screen.

## Consequences

The rule is written in the page of the spatial map that cites this decision.
