# The galaxy and the system map in the surface frame

The galaxy map E-21 and a system map E-23 are **surfaces** ([navigation-surfaces.md](navigation-surfaces.md)): the map takes the whole viewport, without top bar, breadcrumb or page header. Serves B-163, B-166, B-168, B-169 and B-174, journeys P-43 and P-46. What the maps draw, their panels, states and rights are those of [the map pages](../carte-spatiale.md); this page holds where the controls sit, the two modes and the return. The gallery E-10 and the generator settings E-24 are documents. Everything is in `frontend/`: no route and no migration.

## The frame on these maps

- **Nature.** The tool client of `swn/galaxie` answers `surface` for a galaxy (`outil-cible`) and for a system or a body (`outil-interieur`, `outil-astre`), `documents` otherwise. A refusal page (« Page introuvable. », the hidden map of a GM in Player mode) is in the documents frame.
- **Pill**: universe, « Cartes » (to the gallery), the title of the galaxy or of the system, the search (E-44).
- **Commands**, in order: « Explorer | Éditer », the Mode MJ / Mode Joueur toggle, « Voyage », « Contenu » (E-23), « Commandes » (secondary), « Plein écran », the assistant. Below 760 px all but the assistant fold into « Commandes », where « Voyage » and « Contenu » are toggle lines (ticked when on). Where the row would squeeze the pill, the Mode toggle is one icon button. A pressed command has an opaque ground: it stays legible over the night map in the light theme.
- **« Commandes » in « Éditer »**: on E-21 « Renommer », « Cacher aux joueurs » / « Rendre visible », « Document MJ… », « Graine… », « Réglages du générateur… », « Supprimer la galaxie… »; on E-23 « Ancrer ce système » (a drawn system), « Ajouter un astre… », « Ajouter une zone… », « Ajouter un élément… », « Rayon de transition… ». Connection lost, the E-21 entries are inert (`aria-disabled`), as the E-23 ones are.
- **Banners** under the pill, no wider than it: « MJ seul » (a hidden galaxy, on a floating panel), refusals and conflicts, the instruction of a drawing gesture, the empty galaxy, the lost connection.
- **The map's own places** stay inside the map, below the commands row and the banners: the tools of the mode at the top left, the zoom column at the top right, status line, travel bar and « Galaxie » / « Autre système… » at the bottom, above the sounds' bar.
- **Theme.** The map and what floats over it inside the map (panels, forms) take the night palette in both themes (`carte-palette.css`); the pill, the commands and the banners follow the theme.

## The two modes and « Voyage »

| Segment | Map modes | Who |
|---|---|---|
| « Explorer » | `consulter`, and `voyage` (« Voyage » pressed) | every reader |
| « Éditer » | `edition` | the GM outside Player mode |

The control is drawn only when both are open: a player and a GM in Player mode have none. « Voyage » is a pressed / released command of « Explorer », for every reader; « Explorer » from « Éditer » gives `consulter`. A switch changes the same mounted map: same view, no history entry, and it is out of reach while a dialog is open. The address keeps `?mode=voyage` or `?mode=edition` and the browser remembers the last mode (AD-modes-1). The GM's Player mode is the frame's toggle, sent to the API only: the page's `?mode=` is the map's, and `?mode=joueur` there reads as « Explorer ».

## « Contenu » (E-23)

The system's chips (« Tiré » / « Défini », « MJ seul » on a hidden system, « Hexagone q, r »), « Corps (n) », « Éléments (n) », « Zones (n) » and the empty state live in the map's one panel. « Contenu » is pressed when the map opens from 760 px, released below. A selection takes the panel; closing it goes back to the contents while « Contenu » is pressed. The focus stays in the panel on a choice and returns, on « Fermer » or Escape, to what opened it (the line, the body on the map, or « Contenu »).

## « Plein écran »

The last command before the assistant takes the whole frame full screen (pill, commands, banners and panels included). It is absent where the browser says it has no full screen (`document.fullscreenEnabled` false) and in the map's error state (already full screen, the command stays to leave it); a browser that refuses the request leaves the frame, which already takes the window, and the command leaves that state like a full screen. The focus returns to the button on leaving (from 760 px; below, the command is a line of « Commandes »).

## The quick opening and the return

A sheet chosen in E-44 opens beside (E-43), over the map's panel; the map does not move. « Ouvrir la fiche » shows the whole sheet with « Retour à la galaxie » or « Retour à la carte du système » (« Retour » below 760 px), and that button, or the browser's back, restores the view, the map mode, the selection (system, drawn hexagon, route, zone; body, element, zone), « Contenu » and the GM's Player mode until he leaves it. A reload keeps them. Not kept: the journey of « Voyage », a gesture, a form, a dialog, E-43. The map reads again under its guards: a selection gone or hidden is dropped silently. « Galaxie » from a system keeps its own memory of the galaxy's view (`vue-retour.ts`).

In Player mode, a reload **of the sheet** loses the « Retour » button (the server redirects the sheet's address); the browser's back still returns to the map.

## Code

In `frontend/src/`: `outils/registre.ts` (the nature of the tool's screens); `cadre/surface.tsx` (`ModesSurface`, `useDernierSurface`, `useVueSurface`); in `outils/swn/galaxie/`, `index.tsx` (E-21's commands and banners), `Systeme.tsx` (E-23's commands and « Contenu »), `Carte.tsx` and `CarteSysteme.tsx` (« Plein écran », the view), `mode.ts` (`modesCadre`, `modeCadre`), `CommandesModes.tsx`, `etat-vue-cartes.ts` (the keys `systeme:`, `genere:q,r`, `route:`, `zone:`, `corps:`, `element:`); `cadre/retour.ts` (`EtatVue.modeJoueur`, read by `ecrans/outil.tsx` before its first read). Screen tests: `src/e2e/carte-modes-consulter-ecran.test.ts`, `carte-systeme-surface-ecran.test.ts`, `carte-retour-surface-ecran.test.ts`, `carte-cartes-rendu-ensemble-ecran.test.ts`. Mockup: `docs/maquettes/cartes-rendu.html` (direction only; it draws the panels in the page's theme).

## Decisions

| Decision | Rule | Record |
|---|---|---|
| AD-cartes-rendu-1 | The galaxy's tool client declares `surface` for a map | `../../adr/ad-cartes-rendu-1-the-maps-are-surfaces.md` |
| AD-cartes-rendu-2 | « Explorer \| Éditer » is the frame's control, held by `useMode` | `../../adr/ad-cartes-rendu-2-explorer-editer-held-by-usemode.md` |
| AD-cartes-rendu-3 | The page's `?mode=` is the map's; Player mode is the toggle's state | `../../adr/ad-cartes-rendu-3-the-pages-mode-is-the-maps.md` |
| AD-cartes-rendu-4 | E-23's blocks are its one panel's contents | `../../adr/ad-cartes-rendu-4-e23-blocks-are-the-panel.md` |
| AD-cartes-rendu-5 | « Plein écran » is a frame command and takes the whole frame | `../../adr/ad-cartes-rendu-5-full-screen-takes-the-frame.md` |
| AD-cartes-rendu-6 | The two maps publish their view's state; Player mode joins it | `../../adr/ad-cartes-rendu-6-the-maps-publish-their-view.md` |
