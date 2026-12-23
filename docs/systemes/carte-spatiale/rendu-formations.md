# Zones, routes and jump points

Zones, routes, jump points, previews, the illustration of a formation and full screen.

Part of the [spatial map](../carte-spatiale.md).

## Zones and routes of the galaxy

Slice of the epic: B-118 for the galaxy's zones and routes. **No migration** (the column `swn_zones.affichage_defaut` is the epic's single migration, carried by `-galaxie-systemes`), **no new route**; the reads and writes of zones gain one field. Identifiers: `AD-zonesroutes-n` (they detail AD-rendu-2 and AD-rendu-6).

**Proof.** (1) Node, by `inject` on the zone routes: `POST` and `PATCH` write and reread `affichage_defaut` (default `true`; non-boolean → `invalide`, `champ`), a Player gets the refusal of today, `PATCH` with a stale `version` is `conflit`, the blocks read and `lireZone` carry it, a zone the Player does not read is absent with its switch (the answer equals the one without it), the import writes it, a replay with the same value reports « inchangée », with another it reports « modifiée », an absent key keeps the stored value; the source-scan of AD-edition-1 stays green. (2) Browser, pure functions: `zonesAffichees` on literal values (the three choices, the selected zone kept), `STYLE_ZONE` (six names plus an unknown one, fill and outline each), `STYLE_ROUTE` (the four types and the non-public mark, pairwise distinct strokes), `ancreDeZone` on a concave polygon and on a hexagon set, `rectDansZone` (inside, straddling, outside), then `placerEtiquettes` and `rectDansZone` together on two neighbouring zones: each kept name inside its own polygon and no rectangle meeting another name or a system's disc, a name that does not fit hidden. (3) Screen (E-21, a neutral fixture of two zones, one `affichage_defaut` false, one pirate zone true, a pirate route and a GM-only route): opens without the first, « Toutes » shows it, « Aucune » hides both and keeps the routes in the list, the pirate zone is red, a click in the void of a zone opens nothing; a GM edits the switch in the zone form and reopens the map; each with its line in a `docs/guides/tests-ecran/lot-*.md`.

**Rules amended by name.** AD-rendu-6 « the tint of a zone … are data and are not tokens »: the tint of a zone stays chosen by the GM from the six names of `COULEURS` (data), but each name now maps to a pair of tokens (`STYLE_ZONE`, AD-zonesroutes-3), so the dark theme is covered; the two names that had none gain `--neutre-fond` and `--clair-fond` (gardien's verdict); only a free `#rrggbb` (the `voile`, a system's `couleur`) stays raw data. T-4 « there is no list and no colour per type » (already by `-habillage-sorties`: the type stays free text, the colour and the stroke come from `typeDeRoute`; the galaxy reads the same four tokens). E-21 « a click on a zone selects it » : a click in its void selects nothing (a click on its **outline** or its name still does).

## Jump points and the transition halo

Slice of the epic: B-115 for the exits and the transition zone. **No migration, no new route**; one read gains two fields. Identifiers: `AD-sorties-n` (they detail AD-rendu-1, AD-rendu-4 and AD-rendu-6).

**Proof.** (1) Node: `lireSorties` gives `distance` and `type_lien` of a readable neighbour; for a Player a private route or a hidden neighbour leaves no entry (the answer equals the one without it, no count); the route `GET …/interieur/:q/:r/sorties` by `inject` for the same, and a hidden origin answers the very `introuvable` of an unknown id. (2) Browser, pure functions: `pointsDeSaut` on literal values (12 h and 3 h on a circle of 100 px, the cap, the pushing apart of two close exits and of a chain of three, order independent of the input's), `libelleDistance`, `typeDeRoute` on the forms above. (3) Screen: one test of E-23 on a neutral fixture (a system with a transition radius and a neighbour 3 cases away by a route typed « pirate »): the arrow, « 3 cases », the pirate colour read from the computed style of the arrow equal to the token's value, the transition circle, its glow and its legend « zone de transition (sauts) », in both themes; its line in a `docs/guides/tests-ecran/lot-*.md`.

**Rules amended by name.** T-4 « there is no list and no colour per type »: the colour per type now exists, **by four tokens and `typeDeRoute`, still no list in the data** (the type stays free text, 1 to 40 characters). E-23 « the sky colours are tokens only »: the sky still is; the jump points add the four route tokens.
**AD-nuit-1 — The night side is drawn from three keys of the table, by the pass that already shades the body, and no body without them changes.** *Binds*: B-124, AD-rendu-3, AD-aspects-reliefs-1 and -2. *Prevents*: lights that show on the lit side, a second pass that re-lights the picture, a cache that moves for bodies with no light, a « force » that has no measurable effect.
*Rule*: `villes`, `lueur` and `force_lueur` (`docs/systemes/carte-spatiale.md`, « The night side ») are rows of `NOUVELLES` (kinds `tellurique`, `verrouillee`); they are drawn in the shading pass of `rendu/corps.rs` as an **emission** added with the surface's own `emis`, weighted by the night amount already computed there (`1 − eclair`: the terminator's band and the ring's shadow count as night and fade the lights in), so a **fully lit pixel** (`eclair` = 1) gets a zero term and is the same bytes as without the keys; « lit side » in the tests means these pixels, « night side » the pixels where `eclair` is 0; the core's tests approximate both by zones of the disc (`x` ≤ −0.75 for the night, ≥ 0.55 for the day) and never read `eclair`. A locked world has no sea (its level is finite-low in the pass), so its cities and glow cover all of its surface. The cities lie on land only (the height field above the sea level), the glow on land and shallows; both read the seed after every draw that exists. `force_lueur` multiplies both emissions; a neutral value (`villes` 0, `lueur` 0, or absent keys; `force_lueur` has default 1 and changes nothing without `villes` or `lueur`; at 0 it draws neither light) leaves the bytes untouched. `VERSION_RENDU` is **not** raised: a body that carries none of the keys draws as before, and a body that carries one changes its aspect and so its cache key (AD-aspects-socle-1); the previous « lights stay out » was a choice of the port, lifted by Monsieur on , and the slice's release note says that the core's behaviour changes (B-124) for bodies that carry the keys. The slice's tests are of the image (a mean luminance of the night side, nothing of the lit side), never of a reference picture.
*Rejected*: a pass of its own over the finished picture (it would not know the terminator's fade and would light fully lit pixels); one setting for the cities and one for the glow (the reference has one `force_lueur`); a colour key (out of the slice); raising `VERSION_RENDU` (it would move the cache of every body for nothing).

## Previews and navigation (B-119)

- E-21: the panel of a system shows its **portrait** (the reference's painted thumbnail: the star's edge on the left, the bodies in a row, composed from the guarded read so a hidden body never shows) and « Enter the system »; a double click on a system does the same.
- E-23: a jump point shows its arrow, the neighbour's name, the distance (« 3 cases ») and the colour of its route; a click opens a card with the neighbour's portrait and « Enter the system ». « Galaxy » returns to the place left; « Another system » opens the search of systems.
- A body: panel with its illustration, its text and « Copier l'adresse »; the address `…/interieur/<q>/<r>/astre/<cle>` (the system's address plus the body's `cle`) opens the system with the body chosen and the panel open (P-29 « Share a place »). A system or a body the reader may not read: « Page introuvable. », byte for byte like an unknown one.

## Illustration of a formation

> Mockup: `maquettes/e23-rendu.html`, section « Click on a formation ». The mockup draws the frame as a bare `svg`; the screen takes the **existing frame** « Body illustration » (`.cs-illustration`: 4/3, border, `role="img"`, label « Illustration de <name>, <type> », the sky colour `--ciel`) and the existing panel of a formation (`PanneauFormation`, which already shows the name, the form, the place, the hexagon and the linked sheet): no new component. The colours of the three drawings are data (the zone's `parametres`), never tokens.

- **Reaching it.** A click (or a tap) on the ring or on the cloud of a formation on the canvas selects it and opens its panel; the row of the « Zones » list does the same (already so). The hit is **geometric** (`formationAuPoint`, pure): a ring answers between its two orbits (at least 3 world pixels wide (`de + 3` in `formationAuPoint`; one orbit step is 44), so a thin ring stays reachable), a cloud inside any of its centres (radius = the centre's size); a body, an element or a jump point is a button drawn over the canvas: a click on it is its own and never reaches the formation behind it; a click in the void (no formation under the pointer) clears the selection, so an open panel closes; the panel closes by the « Fermer » control of the side panel (`PanneauLateral`) or by selecting another object. A formation is reached by keyboard through its row of the « Zones » list (Tab, Enter), which opens the same panel; the canvas itself takes no keyboard focus, as for bodies. On opening, focus stays on the row that opened the panel (the panel is not modal); « Fermer » closes it and focus returns to that row, or to the « Zones » list when the panel was opened from the canvas. A formation selected is drawn with the existing selection ring; a body and a formation are never selected together.
- **The panel** gains, between the title and the facts, the **illustration of its family**, then (unchanged) the facts (name, form, place, hexagon) and the linked sheet. The panel shows no text of the formation. Nothing is added to what a reader may read: the panel is built from the formation of `lireInterieur`, under the guard of the system.
- **Families.** *Belt*: a `anneau`; a fixed number of grains over an arc of a band round a partial star; the drawing does not read the ring's orbits or spacing, nor a cloud's centres. *Nebula*: a `nuage` with no `lentille`; translucent layers over the cloud's centres, tinted by its `voile` (colour, strength; with no `voile`, the neutral haze `#8899aa`, the constant `COULEUR_VOILE_NEUTRE`). *Anomaly*: a `nuage` whose `parametres` carry a `lentille`; a dark centre holding the veil's layers (no halo around it: the stars and the edge stay readable), a ring at the edge whose colour is the lens colour, the stars behind it displaced away from the centre by an amount that grows with the lens strength.
- **Settings read, defaults and bounds are those of `-atlas-format`** (`docs/systemes/carte-spatiale.md`, « Atlas format »): `voile = {couleur, force}` and `lentille = {force, couleur}`; this slice reads them, never defines or clamps them (the core validated them on write); a key missing or not a finite number/colour is read as that table's default.
- **Click on the illustration**: nothing (the frame is a `role="img"` with no handler, out of the tab order, and opens no window, unlike the body illustration; no enlarged view: the picture is drawn at any size, there is nothing to fetch). No loading, no failure state: the drawing is made by the browser from data already in hand, the same formation gives the same picture (the stream is seeded by `<cle>:illustration`). No animation.
- **Roles.** The same for a Player, a GM and a GM in Player mode (the panel's GM gestures stay in the GM's actions, unchanged). A formation of a system the reader may not read has no panel: the system answers « Page introuvable. » before anything.

| State | What is seen |
|---|---|
| default | the panel with the illustration of the family |
| long name | wraps in the title, as every panel |
| `parametres` with no `voile`, no `lentille` | belt / nebula by its form, the neutral tint |
| a `lentille` on a ring | not a valid format (the core refuses it); read as a belt |
| formation with no text and no linked sheet | the panel shows the illustration and the facts only; no empty block, no placeholder |
| offline | not applicable: the panel is built from data already loaded, the drawing needs nothing from the network |
| very long name (80 characters) | wraps in the title; the frame keeps its 4/3 and the panel scrolls |
| loading, error | not applicable: no fetch for the drawing (see « Click on the illustration »); the panel's own loading is the system's |
| 390 px | the frame takes the panel's width, 4/3; the 44 px targets of the panel unchanged |

Criteria:

- Given the formations of a neutral fixture, a click on its belt opens its panel with a frame labelled « Illustration de <name>, ceinture »; on its cloud, « …, nébuleuse »; on a cloud with a `lentille`, « …, anomalie ».
- Given a nebula, a stronger `voile` tints the haze more, and another colour changes the tint (measured on the drawn values).
- Given an anomaly, a larger lens `force` displaces the background stars further from the centre, and its colour is the colour of the edge (measured on the drawn values).
- Given a system a Player may not read, `lireInterieur` returns nothing of its formations.

### What this part builds (B-119; AD-rendu-4, AD-apercus-1)

Mockup: `maquettes/e21-e23-apercus.html` (the document wins). **Portrait**: a 3:2 painted thumbnail, the star's edge at the left, the planets and comets in a row to its right, a moon small at the lower right of its planet; no label, no control, a decorative image (`alt=""`; the counts are in the words beside it). It is drawn from the already-read interior with the core's sprites: no image route, no stored picture.

*E-21, the panel of a system* (floating over the map; below 600 px a sheet from the bottom edge). Top to bottom: **portrait**; name (and « MJ seul » for the GM); « Enter the system » (primary, a link to its map) and, under it, the existing « Trajet depuis ici » / « Trajet vers ici »; rows: **Star** (its class as the map draws it, « Tirée de la clé » for a drawn one), **Hexagon** (`q, r`), **Zone** (the readable zone(s) the hexagon lies in, names; absent when none), **Distance** (« 3 cases depuis Sol »: from the **reference**, which is the system just left through « Galaxy » and otherwise the one the panel already used), **Routes** (one line per route the reader reads: neighbour's name as a link that selects it, type with its colour swatch, « 3 cases · 4 jours » — the duration is the one-leg trip at engine 2, the `Trajet` rule `longueur ÷ moteur + 1`, and « Moteur 2 » said once under the list), **Notable places** (the bodies of the system that carry a sheet the reader reads: sheet title as a link, 5 at most then « + n »; absent for a drawn system and when none). A **drawn star's** panel (no record) keeps « Système non défini » and gains **« Defined systems nearest »**: the 5 nearest defined systems the map has loaded, by distance then name, each « Name · 3 cases » selecting it; « Aucun système défini à proximité. » when none. Double click (mouse) or double tap (two taps within 350 ms and 10 px) on a system **or a drawn star** does what « Enter the system » does; on an empty hexagon, nothing.

*E-23, the jump point.* A click or tap on a jump point's arrow opens a **card** (floating, the same panel as the body's) instead of leaving at once: the neighbour's name, **portrait**, « 3 cases » and its route type with swatch, « Enter the system » (primary) and « Fermer ». Escape and a click elsewhere close it. A neighbour no Player reads has no arrow, hence no card. The bottom bar of the map holds **« Galaxy »** (back to the view left, see AD-apercus-1) and **« Another system… »** (the search of readable systems opens over the map; choosing a result opens its map; Escape closes it).

*E-23, the panel of a body.* Illustration (as today), name, type, place, then **Summary** (the linked sheet's public summary, 280 characters at most, « Lire la fiche » as a link) for everyone who reads the sheet, then the **text** (`description`) for the writing GM only. A player reads the summary of what she reads and nothing of the GM's text; with no readable sheet the panel has neither, and says nothing about it.

| State | Text and behaviour |
|---|---|
| portrait loading | the 3:2 frame on the `--ciel` background (dark in both themes) with the star's edge only, `aria-busy`; no spinner |
| portrait not arriving (404 or network) | the card or panel shows the name and the distance only, no frame, no message of error (E-23 « error ») |
| core not loaded | the frame stays with the star's edge; the rest of the panel is whole |
| a system with no body | the star's edge alone; the card says « Aucun astre. » |
| more than 8 bodies | 8 in the row, « + n astres » under the portrait |
| neighbour not readable | no arrow; the address answers « Page introuvable. » |
| « Galaxy » with no record | the opening view with the system left selected |
| distances with no reference | « Distance » row absent (as today) |
| offline | reads fail as everywhere (« Connexion perdue. »); « Enter the system » stays a link |
| long content | a neighbour's name cut with « … » at one line (tooltip: the full name); 20 routes: the list scrolls inside the panel, the portrait stays |

Targets are 44 px on a phone. The portrait is not focusable; « Enter the system », the route links and the card's buttons are, in reading order, and focus returns to the arrow that opened a card when it closes.

## Full screen and floating controls

Mockup: `docs/maquettes/e23-rendu.html` (Player, phone, full screen; Consult with floating controls and card). It is in English and draws the tool row and the card only: the zoom column, « Recentrer », the card's close button and the 360 px width are specified here, and **this section prevails** where the two differ: the labels are the French ones below (the mockup's « Full screen » / « Leave full screen » are « Plein écran » / « Quitter le plein écran »), and it shows full screen at 390 px only, the desktop layout being the one described here (the mockup puts « Full screen » in the tool row, this section in the top-right column; it puts « Galaxy » and « Another system » at the bottom left and « Leave full screen » at the left at 390 px, this section the first two under the mode switch at the top left and the third in the top-right column; the English words of the Modes table above name the controls, their labels are the French ones here; its card carries « Copy the address » and « Enter the system », which belong to `kanevas-carte-rendu-liens-profonds` and the previews, not to this slice). The slice adds no screen and no wording beyond what follows. The same controls for everyone who reads the map: « Plein écran », the zoom and the panel are identical for a Player, a GM and a GM in player mode (no right is involved; the content of the panel keeps its own guards, B-97); an account with no role in the universe never reaches the map (« Page introuvable. », unchanged), and the GM's writing controls stay reachable in full screen, their dialogues opening over the map.

**In the page.** The map container of E-21 and E-23 takes the window below the page header: height `hauteurPage`, never under 320 px, the width of the main area, **no horizontal scroll at 1440 and 390 px**. it floats over the map (right, 360 px at most; a bottom sheet at 390 px). The control columns sit in the map's corners through `CommandesCarte`.

**Places.** Top left: the mode switch (rubric « Modes ») and, on E-23, « Galaxy » and « Another system » under it (**not built in this slice**: `-modes` and the later tranches fill `hautGauche`; this slice puts only the « Connexion perdue. » line there); the tools of the Consult mode (search, names, orbits, hours, zones, routes) are `-modes`' content of this corner and sit in a row under them, never in the top-right column, which holds the four controls below and nothing else. At 1440 px the panel floats at the left of that column (8 px from the top, 64 px from the right edge) and does not cover it; at 390 px the sheet takes the bottom. Top right, one column from top to bottom: « + », « − », « Recentrer » (`Crosshair`; disabled while loading or empty), « Plein écran ». The line « Connexion perdue. » (full screen only, when offline) is the one of the top-left corner (`hautGauche`). Bottom left: nothing on the galaxy (it has no legend). At 390 px the same corners are kept, stacked under the safe areas.

**Full screen.** « Plein écran » (`bouton-icone` of `ColonneZoom`, icons `Maximize` / `Minimize`, `aria-pressed`) is the last control of the top right column. Pressed: the map container takes the whole window (the browser's own full screen; on a browser that refuses it, the container takes the window by layout, with safe-area margins); the page header and the sidebar are covered, the controls and the panel stay on the map; the label becomes « Quitter le plein écran » (`Minimize`). Escape (a dialogue open takes it first), the button, the browser's own exit, leaving the screen: the page is as it was, **at the same scroll position**. Never restored on load.

**Zoom.** « + » / « − », the wheel and the pinch go from the fit of the known zone to the detail of a body: on the galaxy, from the fit of the zone as the reader reads it to one hexagon filling the window; on a system, from the fit of the whole system (zoom 1; « Recentrer » returns there) to a body and the gap to its nearest orbit filling the window. A body's drawn size never changes with the zoom (B-113). « + » is disabled at the top of the range, « − » at the bottom.

| State | What the reader sees |
|---|---|
| page | the map under the header, controls and panel floating on it |
| full screen (native) | the container fills the screen; « Quitter le plein écran » |
| full screen (by layout) | same, the container is `position: fixed` over the page, body scroll locked |
| refused and no layout possible | cannot happen: the layout way always works; no error text exists |
| empty (no known system, no body) | the zone fit has nothing to fit: the view is the default one, « + », « − » and « Recentrer » are disabled (`aria-disabled`: the click is ignored, the button stays focusable), and the empty sky is said under the map in the words of the States table above (« Le ciel est vide ici. » / « Ce système est vide. »); « Plein écran » still works |
| loading | the controls are drawn at once, the zoom and « Recentrer » disabled until the map is read; « Plein écran » is available |
| error (the map does not load) | « La carte ne peut pas s'afficher ici. » and « Réessayer » fill the container; in the page « Plein écran » is absent; if the error arrives while the map is already in full screen, the container stays in full screen and the button stays as « Quitter le plein écran », so the reader can leave |
| offline | in the page, the shell's banner alone speaks and the map adds no line; in full screen, the shell's « Connexion perdue » banner is covered with the header: the map shows its own « Connexion perdue. » line at the top left until the connection returns (the writing controls are disabled) |
| refusal | the GM in player mode, in the page or in full screen, has no writing control (absent, not greyed); an account with no role never reaches the map |
| extreme content | a single hexagon or body: the minimum and maximum zoom coincide and both « + » and « − » are disabled; a very long name is cut on one line with its full text in the title, the panel scrolls inside itself (a 2,000-character text at 390 px stays in the 55 % sheet) |
| 390 px | corners stacked under the safe areas, 44 px targets, panel a bottom sheet with a close button |
| `prefers-reduced-motion` | no transition on the panel or the zoom |

Criteria:
- Given a system map, when Léa presses « Plein écran » then Escape, the label goes « Quitter le plein écran » and back, the page is at its earlier scroll and the focus is on « Plein écran » (P-27).
- Given a browser that refuses the full-screen API, when she presses it, the container takes the window by layout and the same exit works.
- Given a body's panel open, when she presses Escape, the panel closes first and the focus returns to the body's control; a second Escape leaves full screen.
- Given the zoom at the top of its range, « + » is disabled; at the fit, « − » is.
- Given a Player, a GM and a GM in player mode on the same map, the three see the same controls (the GM's writing ones apart).

- Given a map with no system or body, « + » and « − » are disabled, the empty-sky text is under the map and « Plein écran » works.
- Given the map still loading, the controls are drawn, « + », « − » and « Recentrer » are disabled and « Plein écran » is enabled.
- Given the read of the map failing in the page, the container shows « La carte ne peut pas s'afficher ici. » and « Réessayer », there is no « Plein écran », and « Réessayer » reads the map again; failing while in full screen, « Quitter le plein écran » is still there and works.
- Given the GM in player mode, no writing control exists in the page nor in full screen.
- Given `prefers-reduced-motion`, opening the panel and zooming have no transition.
- Given a view away from the fit, « Recentrer » returns to it.
- Given the maps at 1440 px, nothing scrolls horizontally and the panel does not cover the top-right column.
- Given the connection lost in the page, only the shell's banner shows.
- Given the connection lost in full screen, « Connexion perdue. » shows at the top left, and the writing controls are disabled.
- Given a body name of 200 characters and a 2,000-character text at 390 px, the name is cut on one line with its full text in the title, the sheet stays at 55 % and scrolls inside itself.
- Given the maps at 390 px, the panel is a bottom sheet with a close button, every target is at least 44 px and nothing scrolls horizontally.

Accessibility: every floating control is a real button with a name; the canvas keeps `role="application"` and its list below as the text alternative (not shown in full screen, still in the DOM); the focus stays on « Plein écran » when it toggles and returns to it after Escape; the panel's close button is the first stop inside it.
