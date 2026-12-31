# Navigation of a universe: the menu, the frames and the shared gestures

The way around a universe, on the screens that already exist: the universe menu E-42 (opened from the top bar, in place of the sidebar), four frames by nature of screen (documents, surface, broadcast, outside a universe), the quick opening E-44, the annex panel E-43 and the prepare / play switch of the surfaces. **No new entity, no migration, no new route for content**: the navigation reads what the services already say (tools' entries, search, sheets). Needs B-157 to B-174, journeys P-43 to P-49, screens E-42 to E-44, decisions below. The shell it replaces inside a universe is described in [interface.md](interface.md) up to the day the epic's slices are built; the registry and the shell files are `frontend/src/registre.ts`, `frontend/src/menu.ts` and `frontend/src/cadre/`.

## Pages

| Page | Covers |
|---|---|
| [navigation-besoins.md](navigation-besoins.md) | Needs B-157 to B-174, journeys P-43 to P-49, what is out of scope |
| [navigation-ecrans.md](navigation-ecrans.md) | The framing: the frames, every current screen and its nature, the new screens E-42 to E-44, states, matrix, phone, assistant, components |
| [navigation-cartes-rendu.md](navigation-cartes-rendu.md) | The galaxy and the system map as surfaces, the return, AD-cartes-rendu-1 to 6 |
| [navigation-surfaces.md](navigation-surfaces.md) | Slice 3: the surface frame, the mode control, each surface piece by piece |
| [navigation-ouverture-rapide.md](navigation-ouverture-rapide.md) | Slice 2: layout, keyboard and touch, what is listed, states, roles, criteria |
| [navigation-menu.md](navigation-menu.md) | Slice 1: the menu lines, behaviour, top bar, tree, outside a universe, broadcast |

## Decisions

*Alternatives:* the structure (menu of the universe, four natures of screen) is the owner's decision of the session, not a choice of this framing; the one alternative studied, a rail of four domains with hubs, is rejected for it (its sheet no longer exists, only its survey of comparable tools served). The choices left to the framing (slots, modes, annex gesture) are decided in the AD below, each with its rejection.

| Decision | Rule | Record |
|---|---|---|
| AD-navigation-univers-1 | A screen declares its nature at registration | `../../adr/ad-navigation-univers-1-a-screen-declares-its-nature-at-registration.md` |
| AD-navigation-univers-2 | The menu is read from registries, not written | `../../adr/ad-navigation-univers-2-the-menu-is-read-from-registries-not.md` |
| AD-navigation-univers-3 | The quick opening composes the existing search | `../../adr/ad-navigation-univers-3-the-quick-opening-composes-the-existing-search.md` |
| AD-navigation-univers-4 | The annex panel is the sheet's read view in a panel | `../../adr/ad-navigation-univers-4-the-annex-panel-is-the-sheets-read.md` |
| AD-navigation-univers-5 | The return is the browser's history plus the view's state | `../../adr/ad-navigation-univers-5-the-return-is-the-browsers-history-plus.md` |
| AD-navigation-univers-6 | Prepare / play is a tool's declaration | `../../adr/ad-navigation-univers-6-prepare-play-is-a-tools-declaration.md` |
| AD-navigation-univers-7 | The surface frame is plain CSS over the whole viewport | `../../adr/ad-navigation-univers-7-the-surface-frame-is-plain-css-over.md` |
| AD-navigation-univers-8 | The assistant's button goes into a slot of the frame | `../../adr/ad-navigation-univers-8-the-assistants-button-goes-into-a-slot.md` |
| AD-navigation-univers-9 | Outside a universe nothing changes | `../../adr/ad-navigation-univers-9-outside-a-universe-nothing-changes.md` |
| AD-navigation-univers-10 | Every address stays | `../../adr/ad-navigation-univers-10-every-address-stays.md` |
| AD-surfaces-1 | 'surface' joins the nature, declared with the screen or the tool's client | `../../adr/ad-surfaces-1-surface-joins-the-nature-declared-with-the.md` |
| AD-surfaces-2 | The surface frame is one component with six places, filled by portals | `../../adr/ad-surfaces-2-the-surface-frame-is-one-component-with.md` |
| AD-surfaces-3 | A tool's modes are a shared constant its screens declare, and switching carries the visible rectangle | `../../adr/ad-surfaces-3-a-tools-modes-are-a-shared-constant.md` |
| AD-surfaces-4 | Commands have a priority, not a width threshold | `../../adr/ad-surfaces-4-commands-have-a-priority-not-a-width.md` |
| AD-surfaces-5 | Panels are a side panel, a selection bar or a bottom sheet, by CSS only | `../../adr/ad-surfaces-5-panels-are-a-side-panel-a-selection.md` |
| AD-surfaces-6 | E-11's blocks under the map become one panel, nothing is dropped | `../../adr/ad-surfaces-6-e11s-blocks-under-the-map-become-one.md` |
| AD-surfaces-7 | Nothing but the frame's layers over a surface | `../../adr/ad-surfaces-7-nothing-but-the-frames-layers-over-a.md` |
| AD-surfaces-8 | The bar of a screen is a variant of the surface frame, not a second frame | `../../adr/ad-surfaces-8-the-bar-of-a-screen-is-a.md` |
| AD-surfaces-9 | E-28 has E-29's code before it leaves for it | `../../adr/ad-surfaces-9-e28-has-e29s-code-before-leaving.md` |
| AD-ouverture-1 | E-44's tools and functions are the menu's lines, filtered | `../../adr/ad-ouverture-1-e44s-tools-and-functions-are-the-menus.md` |
| AD-ouverture-2 | Sheets come from the existing route, through one function | `../../adr/ad-ouverture-2-sheets-come-from-the-existing-route-through.md` |
| AD-ouverture-3 | A choice is {outil} or {fiche}, opened by the frame | `../../adr/ad-ouverture-3-a-choice-is-outil-or-fiche-opened.md` |
| AD-ouverture-4 | One E-44, mounted by the frame of a universe, opened by one state | `../../adr/ad-ouverture-4-one-e44-mounted-by-the-frame-of.md` |
| AD-ouverture-5 | E-44 is a modal combobox dialog, closed on a choice, reopened empty | `../../adr/ad-ouverture-5-e44-is-a-modal-combobox-dialog-closed.md` |
| AD-ouverture-6 | The phone keeps the field above the keyboard by the top | `../../adr/ad-ouverture-6-the-phone-keeps-the-field-above-the.md` |
| AD-menu-1 | A screen's frame is three fields of its registration | `../../adr/ad-menu-1-a-screens-frame-is-three-fields-of.md` |
| AD-menu-2 | A tool's menu line is declared by its module, with its icon | `../../adr/ad-menu-2-a-tools-menu-line-is-declared-by.md` |
| AD-menu-3 | menu.ts replaces items.ts, and one pure function computes the menu | `../../adr/ad-menu-3-menuts-replaces-itemsts-and-one-pure-function.md` |
| AD-menu-4 | The shell names no address | `../../adr/ad-menu-4-the-shell-names-no-address.md` |
| AD-menu-5 | The assistant's button is portalled into the slot it finds | `../../adr/ad-menu-5-the-assistants-button-is-portalled-into-the.md` |
| AD-menu-6 | The registered addresses are a fixture | `../../adr/ad-menu-6-the-registered-addresses-are-a-fixture.md` |
| AD-menu-7 | « Nothing is lost » is a fixture of the old lines | `../../adr/ad-menu-7-nothing-is-lost-is-a-fixture-of.md` |

**The annex panel and the return (slice 4), decisions AD-annexe-1 to 6.** Detail of the screens: `navigation-ecrans.md` (E-43), `navigation-surfaces.md` (E-11, E-28, E-29).

- AD-annexe-1: `cadre/annexe.tsx` (`AnnexeFournisseur`, `useAnnexe()` → `{ouvrir, fermer}`, `null` outside the surface frame) is mounted by `CadreSurface`, which renders `PanneauAnnexe` in its panel layer; the quick opening E-44 opens a chosen sheet there.
- AD-annexe-2: `cadre/PanneauAnnexe.tsx` reads the sheet by E-9's own `lireFiche` (`?mode=joueur` for a GM in Player mode), renders it read-only; « Ouvrir la fiche » goes to E-9 by `ouvrirFiche`.
- AD-annexe-3: `cadre/annexe-liens.ts` (`ficheDeAdresse`): a link to a sheet of the same universe stacks in the panel (50 at most), another Kanevas address leaves by `quitterSurface`, an external link opens in a tab; clicks with a modifier are never taken.
- AD-annexe-4: `cadre/retour.ts`: a surface publishes its view state (ids, tab and tool keys, never content) by `useEtatDeVue`; `quitterSurface` and `ouvrirFiche` write it in `location.state` (`history.state.usr`) and in a `sessionStorage` copy (30 entries); the surface reads it back after its own read, under the guards. The exit also keeps the expected « Retour à … » by the destination's path (`kanevas:retour-attendu`, the last exit only), so a reload before the sheet's readable address is reached still shows the return.
- AD-annexe-5: `cadre/RetourSurface.tsx`, « Retour à … » in the documents bar, present when the entry carries `state.retour`; `navigate(-1)` when the previous entry is the surface, else its address.
- AD-annexe-6: on E-11 a click or touch selects for every role; the selection bar (`ui/barre-element.tsx`) carries « Fiche » and, for the GM outside Player mode, « Retirer de la carte ».

**Rejected as a whole**: the **rail of four domains** of `epic/kanevas-navigation` (Monsieur's model has no domains: a menu of tools, frames by nature); keeping the sidebar on documents (decided: a top bar and the tree only);

a recents list; storing the nature or the menu on the server.

**Deployment, security**: none beyond the frontend build; `/api/univers/:id/outils/entrees` stays under the session guard and answers per role (AD-26); no secret, no new storage but `history.state` and a `sessionStorage` copy of a view's state (no content).

Dependencies: none on `main` but the registries; the epics of § « Neighbouring epics » catch up on `main`.

**Deployment, security**: none (frontend only; no data, no route; the view state holds a rectangle of cells, never content).

## Data

**No new entity, column, migration or route for content.** The universe menu reads the registries (the server's tool entries, each with a one-sentence `phrase` and a `groupe` declared by the module, not stored); the quick opening and the annex panel read the existing search and sheet reads under their existing guards (rule 11: no count, no placeholder for what a reader cannot read). The only things kept are in the browser: the view's state of a surface in `history.state` (position, zoom, selection ids, mode, open panels — no content), which may be copied to `sessionStorage` for a reload. A tool's `modes` (`cle`, `libelle`, `chemin`, `role`) are declared in the client's registry (`registre.ts`, B-161) with its nature and its icon, not stored; `phrase` and `groupe` are the only two declared on the server side, by the module, and travel with the tool entry the menu already reads.
