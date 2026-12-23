# Quick opening

Screen details and decisions `AD-ouverture-1` to `6` of the quick opening E-44. Needs and journeys: [navigation.md](navigation.md).

## Screen details for `kanevas-navigation-univers-ouverture-rapide`

Slice 2 of `kanevas-navigation-univers` (2026-12-11): the quick opening **E-44**, opened by `/` outside a field and by the search button of the top bar, on every screen of a universe. Needs B-160, B-166 (documents: the choice navigates), journey P-45; architecture AD-navigation-univers-3 and AD-ouverture-1…6 (`docs/systemes/outils/navigation.md`, « Design of `kanevas-navigation-univers-ouverture-rapide` »). It builds on slice 1 (`-menu`): the pure function `lignesMenu` and the line `recherche` of `menu.ts` (AD-menu-3, AD-menu-4), the documents top bar and its search button. **Out of this slice**: opening a sheet **beside** on a surface (slice 4, `-annexe`, with E-43; slice 5 for the galaxy and the system map) and the pill's button (slice 3, `-surfaces`); until then every screen of a universe is in the documents frame and every choice navigates. No action in the list (create a sheet…): out of scope.

**Format**: web, desktop and phone (and the iPad's web view, `kanevas-ios`: no keyboard assumed, the button is the way in); keyboard, mouse and touch.

### Information architecture

| Object (the user's word) | What it is in E-44 |
|---|---|
| **Outil** (tool) | a line of the menu's left column (« Outils de l'univers », « Autres outils du système ») the account reaches: name, its one-line sentence, its icon |
| **Fonction** (function) | a line of the menu's right column the account reaches, **that leads to a page**: the universe block (« Médiathèque », « Bibliothèque d'images », « Sons », « Membres », « Paramètres », « Accès par API », « Historique ») and « Mes univers », the instance block (« Systèmes de jeu », « Sonothèque », « Administration », and what later epics register there), the account's « Mes jetons d'API ». Not listed: the theme and « Se déconnecter » (gestures, not places: an action in the list is out of scope), « Changer d'univers » (a disclosure; « Mes univers » stands for it) |
| **Fiche** (sheet) | a sheet of the universe the account reads, as the full search E-17 finds it (title, alias, readable section; AD-63) |
| **« Chercher « … » dans tout l'univers »** | the last line once something is typed: E-17 with the same words |

Vocabulary: « Outils », « Fonctions », « Fiches » are the group titles; the dialog is « Ouvrir… » (its accessible name), the bar's button stays « Rechercher » (slice 1).

### Opening and closing

- **`/`** outside a field, an editor or an open dialog, with no modifier (`saisieEnCours`, unchanged), on any screen of a universe that has the frame (not E-30, `diffuser`): E-44 opens **empty**, the field focused. `/` no longer navigates to E-17 (it did until this slice); E-17 keeps its address and is reached by the last line of E-44 and by its links.
- **The search button** of the top bar (« Rechercher », `Search`, hint `/`; slice 1) opens the same E-44 by click or tap; it no longer navigates to E-17.
- **Closing**: Escape, a click or tap on the veil, the « Fermer » button (phone), or a choice. Focus returns to the element that had it before (the button, or the page). Closing keeps nothing: E-44 reopens empty (no recent list, no remembered words, B-160).
- E-44 is **modal** (`role="dialog"`, `aria-modal="true"`, `aria-label="Ouvrir…"`): focus stays inside; the page behind does not scroll. While it is open, `/` types a slash in the field.

### Layout (from 760 px)

A floating panel centred at the top (84 px from the top, width `min(600px, 100% - 24px)`), over a veil (`--voile`), `--surface`, `--ombre-flottant`, `--rayon-panneau`:

1. **The field** (52 px): `Search` icon, the input (placeholder « Outil, fonction ou fiche… », `maxlength` 100 — the route's ceiling, B-11), the `Échap` hint on the right.
2. **The list**, scrolling on its own (`max-height: min(480px, 100dvh - 200px)`), in groups with their titles, in this order: **Outils**, **Fonctions**, **Fiches**, then the full-search line (no title). A group with no line is absent with its title.
3. **The foot** (from 760 px, fine pointer only): « ↑↓ choisir · ↵ ouvrir · Échap fermer ».

**Lines** (40 px min, 44 px under `pointer: coarse` and below 760 px):
- a **tool**: its 16 px icon, its name (`--texte`, weight 500), its sentence (`--texte-2`, 13 px, one line then « … »);
- a **function**: its icon and its name;
- a **sheet**: its type's icon, its title, then in `--texte-2` the type's singular label (« Personnage », « Lieu »…) and, when only an alias answered (`aliasTrouve`), « alias : <alias> »; a sheet the GM alone reads carries nothing more (no badge: E-44 is a way in, E-17 keeps the details);
- **the full-search line**: `Search` icon, the text `Chercher « <words> » dans tout l’univers` (French quotation marks with their spaces and the typographic apostrophe, as every quoted word of the product's texts; words cut at 40 characters with « … »).

The typed words are marked (`<mark>`, `--accent-texte`, no background) in tool and function names; a sheet's title is marked where a word of the title starts with a typed word. Long names and titles are cut with « … » and carry their whole text as a tooltip (`title`).

**The active line** (`--accent-fond`, `--accent-texte` on its name) is the one Enter opens: the first line of the list after each keystroke; arrows move it.

### What is listed

- **Empty field**: Outils, then Fonctions — every line the account reaches, as the menu shows them (`lignesMenu`, same role, same mode, same tool entries) — and **nothing else**: no sheet, no recent list, no full-search line (B-160).
- **Typed words**: tools and functions whose **name** contains the typed text, case and accents ignored (« para » finds « Paramètres »; « ARTES » finds « Cartes »); sheets from the existing route (`GET /api/univers/:id/fiches?q=<words>`, with `&mode=joueur` for a GM in Player mode), its first **8** in its order; then the full-search line, **always** (it is how one sees more than 8, or the details). No count, of found or hidden sheets.
- The sheets are asked **150 ms after the last keystroke**; an answer that arrives after newer words is dropped. Tools and functions are filtered at once, with no request.

### Keyboard and touch

The field is a `combobox` (`aria-expanded="true"`, `aria-controls` the listbox, `aria-activedescendant` the active line); the list is a `listbox`, each group a `group` named by its title, each line an `option`.

| Key | Effect |
|---|---|
| ↓ / ↑ | next / previous line, across groups, wrapping from last to first and back; the list scrolls to keep it seen |
| Enter | opens the active line (nothing when the list is empty) |
| Escape | closes (the field is never just cleared) |
| Tab / Shift+Tab | stay in the dialog: the field and, on the phone, « Fermer » |
| Home / End, ← / → | move in the field, as in any text field |

A click or a tap on a line opens it; hovering only highlights (nothing needs a hover). **Opening**: a tool or a function **navigates** to its address (the menu's link, `?mode=joueur` kept for every line of the universe tools block while the GM is in Player mode, Cartes and Base included, which the menu opens without it); a sheet **navigates** to its page E-9 (`/univers/<u>/fiche/<id>`, `?mode=joueur` kept); the full-search line to E-17 (`/univers/<u>/recherche?q=<words>`, `mode=joueur` kept). In every case E-44 closes first. (Slice 4 makes a sheet open beside on a surface: the frame decides, AD-navigation-univers-3.)

### States

| State | What the account sees | What it can do |
|---|---|---|
| *empty* (just opened) | the field, Outils and Fonctions | type, choose a line, close |
| *loading* (sheets asked, no answer yet) | the tools and functions matching at once; under them the « Fiches » title with a thin indeterminate bar (`role="progressbar"`, `aria-label="Recherche des fiches"`) in place of its lines; the full-search line. When no tool and no function match, the same without their groups: the « Fiches » title and its bar, then the full-search line, active; « Aucun résultat. » shows only once the answer is in and empty | choose any line already there (Enter on the active line works) |
| *no result* (no tool, no function, no sheet) | « Aucun résultat. » (`--texte-2`, in the list, `role="status"`), then the full-search line, active | Enter leads to E-17 |
| *error* (the route failed, or the connection is lost) | the matching tools and functions still listed; under the « Fiches » title « La recherche a échoué. » (`--danger`, `role="status"`); the full-search line | choose a tool, a function or E-17; typing asks again. No « Réessayer » button: the full-search line is the retry with the same words (E-17 asks the same route and shows its own error), and one more keystroke asks again |
| *denied* | a sheet the account cannot read is never listed nor counted (the route's guards, AD-63); a tool hidden from the role, a disabled tool, a function out of the role (« Membres » for a player, « Historique » in Player mode only, « Administration » for a non-administrator) are absent, as in the menu. No universe, no role: there is no frame of a universe, hence no E-44 (`/` and the outside frame do nothing, as today outside a universe) | — |
| *long content* | an 80-character title or name cut with « … » and its tooltip; 8 sheets at most; a long list (an administrator's functions, many tools) scrolls inside the panel; 100 characters typed at most (`maxlength`) | scroll, or the full-search line |

### Roles

| Role | Outils | Fonctions | Fiches |
|---|---|---|---|
| GM | its tools | the universe block whole, its instance block, « Mes univers », « Mes jetons d'API » | the sheets it reads, GM-only ones included |
| GM in Player mode | a player's (the menu's lines in Player mode) | a player's, as the menu shows them in Player mode: « Médiathèque », « Bibliothèque d'images » under the player's rule (next line), « Mes univers », « Systèmes de jeu », « Mes jetons d'API », plus the instance block if he administers the instance; no « Historique »; « Membres », « Paramètres », « Accès par API » stay, as in the menu (E-42) | as a player (`mode=joueur`) |
| Player (Léa) | the tools her role may use (not a tool hidden from players) | « Médiathèque », « Bibliothèque d'images » when the asset library's tool (`battlemap/assets`, E-25, which a player reads) is enabled in the universe and not hidden from players — the menu's rule (the server lists it, `groupe: 'fonction'`), absent otherwise, « Mes univers », « Systèmes de jeu » (the menu shows it to everyone), « Mes jetons d'API »; **no « Membres »**, « Paramètres », « Accès par API », « Historique » | the sheets she reads only |
| Instance administrator and member | as its role | its role's, plus the instance block | as its role |
| No role in the universe (administrator or not) | no E-44: the outside frame | — | — |

Every refusal is **hidden** (absent), never shown and refused: as the menu (B-158) and the route (AD-63).

### Phone (below 760 px)

E-44 is **full width at the top**: `position: fixed; top: 0; inset-inline: 0`, with `env(safe-area-inset-top)`; no veil margin. The field row holds the `Search` icon, the input (16 px text, so iOS does not zoom) and a 44 px `BoutonIcone` « Fermer » (`X`) instead of the `Échap` hint; no foot. The list's height is the **visible viewport** below the field (`window.visualViewport.height`, followed on `resize`), so the phone's keyboard covers the end of the list, which scrolls, and **never the field**, which sits at the top. Lines are 44 px. The same on the iPad's web view from 760 px: the desktop panel at the top, which the keyboard never reaches.

### Criteria (Given / When / Then)

1. *empty* — Given Antor, GM of « Essai Kanka » in the stub, on a sheet, when he presses `/`, then E-44 opens with the field focused, the groups « Outils » (« Base de connaissance », « Cartes »…) and « Fonctions » (« Médiathèque », « Membres », « Paramètres »…), and no sheet and no full-search line.
2. *typed* — Given E-44 open, when Antor types « a », then « Base de connaissance » and « Cartes » among the Outils, « Médiathèque », « Paramètres » and « Accès par API » among the Fonctions (every tool and function whose name holds an « a », none other) and « Anse-aux-Sels » among the Fiches are listed, then `Chercher « a » dans tout l’univers`.
3. *keyboard* — Given that list, when he presses ↓ until « Anse-aux-Sels » is active and Enter, then E-44 closes and the sheet's page opens; Escape on an open E-44 closes it and gives the focus back.
4. *full search* — Given « a » typed, when he chooses the last line, then E-17 opens with « a » in its field.
5. *no result* — Given E-44 open, when he types « zzqx », then « Aucun résultat. » and the full-search line are shown.
6. *loading* — Given the sheets' answer delayed, when he types « a », then « Cartes » and « Paramètres » show at once and the « Fiches » group shows its bar.
7. *error* — Given the sheets' route failing, when he types « a », then « Cartes » and « Paramètres » are still listed and « La recherche a échoué. » is shown.
8. *player* — Given Léa, player, with a tool hidden from players, when she opens E-44, then neither that tool nor « Membres » is listed, which Antor's E-44 lists; typing a word of a GM-only sheet lists no line for it.
9. *touch, phone* — Given Léa on a 390 px screen, when she taps the bar's search button, then E-44 opens full width at the top with « Fermer », and a tap on a line opens it; with E-44 open and the visible viewport reduced to 390 × 420 (the keyboard, simulated by the viewport's height), the field stays wholly in view at the top and the list ends inside the visible viewport, scrolling.
10. *long* — Given a sheet titled with 80 characters, when it is listed, then its title is cut with « … » and its tooltip holds it whole.
11. *GM in Player mode* — Given Antor on a sheet with `?mode=joueur`, when he presses `/`, then « Membres », « Paramètres » and « Accès par API » are listed as in the menu, « Historique » is not, and typing a word of a GM-only sheet lists no line for it.
12. *no universe* — Given an account on « Mes univers » (outside any universe), when it presses `/`, then no E-44 opens (no `dialog` named « Ouvrir… »); and given an instance administrator with no role in « Essai Kanka », at the universe's address (which answers as an unknown universe), when he presses `/`, then no E-44 opens either.
13. *loading, nothing matching at once* — Given the sheets' answer delayed, when Antor types « sel », then neither « Outils » nor « Fonctions » is shown, the « Fiches » title shows its bar (`role="progressbar"`), the full-search line is active, and « Aucun résultat. » is not shown until the answer is in.

### Components (verdict of the design-system guardian)

Eleven elements judged (2026-12-11): six existing, three new, two folded into the new palette's spec; no token added. The specs are in `docs/charte.md`, « Components of `kanevas-navigation-univers-ouverture-rapide` ».
- **New — Quick opening** (`frontend/src/ui/ouverture-rapide.tsx` and its CSS): the modal frame (veil, floating panel, `dialog`), the field, the list and its lines. Neither `BoiteDialogue` (an `alertdialog` confirmation) nor `Menu` (`role="menu"`, no field): it takes `BoiteDialogue`'s frame tokens and focus trap (`FOCALISABLES`), `ChampCompte`'s combobox contract and `Menu`'s lines.
- **Existing, adapted — the field**: the combobox pattern of `ChampCompte` (`ui/champ-compte.tsx`: `role="combobox"`, `aria-expanded`, `aria-controls`, `aria-activedescendant`, `autocomplete="off"`, a late answer dropped), borderless, 52 px; its 150 ms delay differs from `ChampCompte`'s 200 ms, so the « last request wins » contract is copied or extracted into a shared hook, not `ChampCompte` reused as is.
- **Existing — tool and function lines**: the `Menu` entry and the *Navigation item* (icon `--texte-3`, hover `--surface-2`, active `--accent-fond` with the name in `--accent-texte`), 40 px (44 px under `pointer: coarse` and below 760 px), the tool's sentence `--texte-2` 13 px on one line; part of the palette's spec. The full-search line is the same line with `Search` and no group title.
- **Existing — sheet lines**: the type icons and their mapping of `LigneFicheLiee` (`ui/ligne-fiche-liee.tsx`), not its layout.
- **Existing — group titles**: the `Menu`'s group title (12 px, `--texte-3`), `role="group"` with an accessible name.
- **Folded into the palette — the match mark**: a `mark` rule scoped to the palette's CSS (`--accent-texte`, no background); never a global `mark` style.
- **New — Waiting band** (`frontend/src/ui/bande-attente.tsx`, or inside the palette's file while it has no other use): the indeterminate bar of *loading*.
- **Existing by tokens — « Aucun résultat. » and « La recherche a échoué. »**: a `<p role="status">` in the list, `--texte-2`, or `--danger` for the failure, the text doubling the colour (WCAG 1.4.1); not `EtatVide`, `ErreurChargement` nor `Alerte`.
- **New — Key** (`<kbd>`): the `Échap` hint and the foot; the `/` of the bar's « Rechercher » button takes the same style; the three local `kbd` styles (`accueil.css`, the battle map editor's, `creer-univers.tsx`) reduce to it later, not migrated by this slice.
- **Existing — « Fermer » on the phone**: `BoutonIcone` with `X`, at 44 px below 760 px and under `pointer: coarse` (a size added to the button's spec, charter § 5).

### Mockup

`docs/maquettes/ouverture-rapide.html`: E-44 over a sheet (documents frame), empty and typed, its loading, no-result and error states, GM and player, at 1280 and 390 px, dark and light (`?theme=clair`).

### Completion of `kanevas-navigation-univers-ouverture-rapide`

- B-166 (documents) → E-44, P-45 steps 1 to 3; B-160 → E-44 *empty*; P-45 failure paths → *no result*, *loading*, *error*, *denied*. Holds.
- E-44 is reached by P-45. Holds.
- Every role has its column (Roles above), E-44 its line in the epic's matrix. Holds.

## Design of `kanevas-navigation-univers-ouverture-rapide`

Slice 2 of `kanevas-navigation-univers`: the quick opening E-44 on every screen of a universe, the choice navigating (documents frame). It applies AD-navigation-univers-3 and builds on slice 1's `menu.ts` and top bar (AD-menu-3, AD-menu-4). No migration, no new route, no change of an existing answer. Screen: `docs/systemes/outils/navigation.md`, « Screen details for `kanevas-navigation-univers-ouverture-rapide` ».

| ID | Decision |
|---|---|
| **AD-ouverture-1** | **E-44's tools and functions are the menu's lines, filtered.** `frontend/src/cadre/ouverture.ts` (pure) exports `lignesOuverture(lignes)` (a `{gauche, droite}` pair of lists): from the lines `lignesMenu` returns (AD-menu-3: same role, mode, tool entries, registry), it keeps the tool blocks (`outils-univers`, `outils-systeme`) as « Outils » and, as « Fonctions », the lines of the blocks `univers` and `instance` and the account's « Mes jetons d'API » and « Mes univers » — the lines that **lead to an address**; it drops the theme, « Se déconnecter », the « Changer d'univers » disclosure and the line `recherche`. `filtrer(lignes, saisie)` matches on the name, case and accents ignored (`normalize('NFD')`, combining marks removed, `toLocaleLowerCase('fr')`), a substring. **Prevents**: a second list of tools or functions, a second visibility rule (B-158: what the menu hides, E-44 hides). **Proof**: unit tests per role on a fixed world (GM, GM in Player mode, player, admin member): `lignesOuverture` ⊆ `lignesMenu`, no « Membres » for a player, no tool hidden from players, accent and case folding. *Rejected*: matching on the sentence too (the slice promises tools by name; a sentence match lists tools the reader did not name). |
| **AD-ouverture-2** | **Sheets come from the existing route, through one function.** `chercherFiches(universId, saisie, {joueur, signal})` (in `ouverture.ts`) is E-44's only call to the server: `GET /api/univers/:id/fiches?q=<saisie>` (`&mode=joueur` for a GM in Player mode), through `lire` (`api.ts`), its first page kept to 8 sheets; the answer's `Fiche` type is E-17's (`ecrans/fiche/types.ts`). Asked 150 ms after the last keystroke; each new keystroke aborts the previous request (`AbortController`) and an older answer is dropped. **Binds**: AD-63 (one search, guards unchanged), AD-navigation-univers-3 (no new route, no count). **Prevents**: a palette-specific search route; a count of hidden sheets. **Proof**: a route-level test that `GET …/fiches?q=` with a GM-only sheet answers it to the GM and not to Léa (existing guard, re-asserted for E-44's query); a source-scan test that `frontend/src/ui/ouverture-rapide.tsx`, `frontend/src/cadre/OuvertureRapide.tsx` and `ouverture.ts` name no `/api/` path but `…/fiches?` and call no `fetch` (only `lire`). |
| **AD-ouverture-3** | **A choice is `{outil}` or `{fiche}`, opened by the frame.** `type Choix = { nature: 'ligne'; ligne: Ligne } \| { nature: 'fiche'; id: number } \| { nature: 'recherche'; saisie: string }`. E-44 never navigates itself: it calls `ouvrir(choix)` given by the frame that mounts it. The documents frame's `ouvrir` navigates (a line: its link; a sheet: `/univers/<u>/fiche/<id>`; the full search: `/univers/<u>/recherche?q=…`; `mode=joueur` kept for every line of the `outils-univers` block — Cartes and Base included, which the menu opens without it — and for a sheet and the full search, E-17 and E-9 keeping it too). Slice 4 gives the surface frame its own `ouvrir` (a sheet beside, in E-43) without touching E-44. **Proof**: unit test of the documents frame's `ouvrir` for the three natures, in GM and Player mode. |
| **AD-ouverture-4** | **One E-44, mounted by the frame of a universe, opened by one state.** `cadre/OuvertureRapide.tsx` (the frame's mount: the lines, `chercherFiches`, `ouvrir`) renders the design system's *Quick opening* (`ui/ouverture-rapide.tsx`, which knows no route and no address: docs/charte.md) and is mounted once by the universe frame (beside `MenuUnivers`, AD-menu-4), never by a screen; `useOuverture()` (a context of `cadre/`) gives `ouvrirPalette()` to the bar's search button (the line `recherche`, which no longer navigates to E-17) and to the `/` shortcut: `useRaccourciRecherche` keeps its guards (`saisieEnCours`, modifiers, a universe, E-30 excluded by its nature) and opens E-44 instead of navigating. **Prevents**: a second `/` listener; a screen mounting its own palette. **Proof**: screen test (criteria 1, 3, 9 of E-44); a source-scan test that `keydown` for `/` is listened to in one file. |
| **AD-ouverture-5** | **E-44 is a modal combobox dialog, closed on a choice, reopened empty.** `role="dialog"`, `aria-modal`, focus trapped and returned to the opener; the field a `combobox` with `aria-activedescendant`, the list a `listbox` of `group`s; nothing of the words or the list survives the closing (B-160: no recents, no memory; nothing written to storage). The active line resets to the first on each keystroke. Order: Outils, Fonctions, Fiches, the full-search line — the lines filtered locally come first so that an answer arriving late never moves what Enter would open. **Proof**: screen test of the keyboard (criteria 3 and 6); a unit test of the active line's moves (wrap, across groups, reset). *Rejected*: the sheets first, as the epic's surface mockup draws them (`nav-surface.html`): a late answer would push the active line under the finger or the Enter key. |
| **AD-ouverture-6** | **The phone keeps the field above the keyboard by the top.** Below 760 px E-44 is fixed at the top, full width, with `env(safe-area-inset-top)`; the list's height follows `window.visualViewport.height` (a `resize` listener while open), so the keyboard only shortens the list. No new breakpoint (760 px, AD-navigation-univers-7), 44 px lines under `pointer: coarse` and below 760 px. **Proof**: screen captures at 390 px, dark and light, and criterion 9. |
