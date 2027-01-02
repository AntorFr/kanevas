# The universe menu E-42 and the documents frame

Slice 1 of `kanevas-navigation-univers` (2026-12-11): the universe menu E-42, the **documents** frame (top bar, tree, reading column) and the **broadcast** nature; the sidebar leaves the universe. Needs B-157…B-162, B-165, B-170, B-171 (documents), B-172 (documents and E-42), B-174 (by registration); journeys P-43 (steps 1, 2 up to the gallery, 2 bis on the gallery, 3), P-48, P-49 steps 1-2; architecture AD-navigation-univers-1, 2, 8, 9, 10 and AD-menu-1…7 (`docs/adr/ad-menu-*.md`). The framing above stays the reference; this section fixes what it left to the slice. **Until slice 3** (`-surfaces`, now built: E-11, E-22 with `?fiche=`, E-28 and E-29 are drawn in the surface frame below; E-21 and E-23 too since slice 5, [navigation-cartes-rendu.md](navigation-cartes-rendu.md)), the screens the table « Every current screen » calls surfaces (E-11, E-21, E-23, E-28, E-29, E-22) are drawn in the documents frame **without the tree**; they keep their own content and controls (the assistant's button included: in the bar). Since slice 2 (`-ouverture-rapide`, built), the bar's search button and `/` open the quick opening E-44 ([navigation-ouverture-rapide.md](navigation-ouverture-rapide.md)).

*Correction of the framing's matrix* (mandatary, 2026-12-11): « GM in Player mode — E-42: exactly a player's » is read with B-159 and AD-navigation-univers-2, which keep today's conditions: in Player mode the GM's **tools** are a player's (the entries asked with `?mode=joueur`, as today), « Historique » is absent (`horsModeJoueur`), and « Membres », « Paramètres », « Accès par API » stay, as they do in today's sidebar.

*Roles the framing's matrix leaves out* (mandatary, 2026-12-11, after the UX review): an **account with no role in the universe and not an administrator** gets exactly what the instance admin with no role gets — the outside frame, « Page introuvable. » on every universe address, no menu, no tree; a **table account** (E-29 / E-30) is an ordinary member, a player in this matrix: the player's menu and tree, and E-30 has no frame for anyone. **The tree** shows the same lines to every role (the enabled types, « Vue d'ensemble », « Comptes-rendus »); only « Régler les types » under « Aucun type de fiche activé. » is the GM's, **absent** (not greyed) for a player and for the GM in Player mode, as today. **The outside frame** is the same for every account. **Hidden or denied**: a line a role lacks is absent, never greyed; its address opened directly (a link, a bookmark) answers « Page introuvable. » **inside the documents frame without the tree** for an account with a role (the bar with the universe button and the menu, no tool name, no current line), in the outside frame for an account without one. The « Mode » toggle is absent for a player.

*Journeys of this slice*: P-43 (steps 1, 2 up to the gallery, 2 bis on the gallery, 3), P-48 (with its failure paths and the administrator without a role), P-49 steps 1-2, and P-47 step 3 for the tree's drawer (the drawer is this slice's). E-30's journey is P-46 step 3: its display does not change, only its declaration (`nature: 'diffuser'`), proven by the registry test.

### E-42 Universe menu — lines

The menu is computed by one pure function, `lignesMenu` (AD-menu-3), from the universe read, the account (`/api/moi`), the mode, the tool entries of the server and the registry. **A line shows only when a registered screen answers its address** (`ecranEnregistre`), never greyed; a block with no line is absent with its title. Order is fixed as below; the tools of the server keep the server's order inside their group. The menu holds **nothing but these lines**: no list of recent sheets, nor any sheet (B-160).

**Left column**

| Block title | Line | Sentence (`phrase`) | Address | Shown to |
|---|---|---|---|---|
| « Outils de l'univers » | « Base de connaissance » (icon `BookOpen`) | « Vue d'ensemble, fiches par type, aventures, comptes-rendus » | `/univers/:ref` | everyone with a role |
| | « Cartes » (`Map`) | « Les cartes de l'univers : galaxie, battle maps, cartes illustrées » | `/univers/:ref/cartes` | everyone with a role |
| | each tool entry of `groupe: 'univers'` (today « Concepteur de vaisseaux », `Rocket`, « Dessiner un vaisseau et chiffrer son coût ») | the module's `phrase` | `/univers/:ref/outils/<module>/<outil>` | as the server lists it (enabled, visible to the role; a GM in Player mode asks with `?mode=joueur`) |
| « Autres outils du système » | each tool entry of `groupe: 'systeme'` (none outside the trial module) | the module's `phrase` | idem | idem |

A server entry whose client declares `ligne` (AD-menu-2: « Galaxie », the battle map's « Cartes ») is **not** a line: it belongs to the line it names (« Cartes ») and is reached from the gallery, as today with `horsBarre`. An entry the client does not know is absent (today's rule).

**Right column**

| Block title | Line (icon) | Address | Shown to (today's condition) |
|---|---|---|---|
| « Pour l'univers » | « Médiathèque » (`Images`) | `/univers/:ref/mediatheque` | everyone with a role |
| | each tool entry of `groupe: 'fonction'` (today « Bibliothèque d'images », `Images`: the battle map's asset library, E-25…E-27) | `/univers/:ref/outils/<module>/<outil>` | as the server lists it |
| | « Sons » (`Music`, line `sons`; the library of the universe, E-31) | `/univers/:ref/sons` | everyone with a role (the link keeps the Player mode) |
| | « Membres » (`ContactRound`) | `/univers/:ref/membres` | role `mj` (Player mode included, as today) |
| | « Paramètres » (`Settings2`) | `/univers/:ref/parametres` | role `mj` (idem) |
| | « Accès par API » (`KeyRound`) | `/univers/:ref/acces-api` | role `mj` (idem) |
| | « Historique » (`History`) | `/univers/:ref/historique` | role `mj`, outside Player mode |
| | « Changer d'univers » (`ChevronsUpDown`) | — (opens the list below) | everyone |
| « Pour l'instance », or « Systèmes » when it holds « Systèmes de jeu » alone | « Systèmes de jeu » (`Dices`) | `/systemes` | everyone (today: the selector's link) |
| | « Sonothèque » (`Music`, line `sonotheque`; the global library, E-33) | `/sons` | accounts that are a GM somewhere (`/api/moi` `mjQuelquePart`) |
| | « Administration » (`ShieldCheck`) | `/administration` | accounts of the group `parents` (B-6) |
| | « Bibliothèque agentique » (`Library`; E-39, [agentique](../assistant/agentique.md)) | `/administration/bibliotheque` | accounts of the group `parents` |
| « Compte » | the account's head: initial, displayed name, « Votre nom affiché » | — | everyone |
| | « Thème » with « Clair », « Sombre », « Système » (today's choice, the current one marked) | — | everyone |
| | « Mon compte » (`UserRound`, E-connexion-2) | `/compte` | everyone |
| | « Mes jetons d'API » (`KeyRound`) | `/compte/jetons` | everyone |
| | « Se déconnecter » (`LogOut`) | today's sign-out | everyone |

Right-column lines have **no sentence** (rare functions: a name is enough). The links of the tool lines and of « Sons » (like the bar's search) keep `?mode=joueur` while the GM is in Player mode (today's `garderMode`); the other lines do not (as today). A line enters the menu by registration — a tool entry with its `groupe`, or a line of `menu.ts` with its condition (AD-navigation-univers-2).

**« Changer d'univers »** is a disclosure (`aria-expanded`): opened, it lists under itself the account's universes as today's selector did (seal, name truncated with « … » and its tooltip, role pill, a check on the current one; the list scrolls inside its own box, 320 px high (about 8 lines), so 100 universes never push the account block away), then « Mes univers » (`Library`, `/`). Loading: one line « … »; error: « Impossible de charger vos univers. » and « Réessayer » (`Bouton petit`), the rest of the menu works.

**The current line** carries `aria-current="page"`: the line the screen declares as its tool (`outil`, AD-menu-1), e.g. « Base de connaissance » on a sheet, « Cartes » on a map or the galaxy, « Membres » on E-4.

### E-42 — behaviour

- **Opening**: the universe button of the top bar (seal, universe name truncated, role pill as today, `ChevronDown`), `aria-haspopup="dialog"`, `aria-expanded`. The menu is a non-modal dialog (`role="dialog"`, `aria-label="Menu de l'univers"`), so `/` does nothing while it is open (`saisieEnCours`).
- **Closing and focus** (every width): focus goes to the current line (else the first); **Escape**, a click outside, or choosing a line close the menu and give the focus back to the button; a field, a link or a control clicked outside keeps the focus it takes. With « Changer d'univers » unfolded, a first **Escape** folds it and leaves the menu open; closed otherwise, the disclosure stays unfolded for the next opening.
- **From 760 px**: a panel hung under the button, two columns (left 320 px, right 280 px, gap `--e-6`), `max-height: calc(100dvh - 72px)`, each column scrolling on its own; `--ombre-flottant`, `--rayon-panneau`, background `--surface`. Tab walks left column then right.
- **Below 760 px**: over the whole screen (`position: fixed; inset: 0`, safe areas), one column — the left blocks, then the universe and instance blocks, then the account —, a head with the universe's seal and name and a close button « Fermer » (`X`, 44 px); every line 44 px high; the page under does not scroll.
- **Lines**: icon 16 px, name (`--texte`, weight 500) and, for the left column, the sentence under it (`--texte-2`, `--t-13`, on two lines at most, then « … »); 40 px high from 760 px with a fine pointer, **44 px under `pointer: coarse`** (AD-navigation-univers-7) and below 760 px. Long names truncate with « … » and a tooltip.
- **Roles**: GM — every line of its role; player — no « Membres », « Paramètres », « Accès par API », « Historique »; GM in Player mode — see the correction above; instance admin and member — the instance block's « Administration » and « Bibliothèque agentique » in addition; instance admin with no role — no menu (outside frame, « Page introuvable. » on the universe's screens, as today).
- **States**: *empty* never (« Base de connaissance » is always there) · *loading* the fixed lines at once, the tool entries when they come (no placeholder: a group appears whole) — this replaces the framing's « tools of the registry at once »: the tools are listed by the server (AD-navigation-univers-2), so they cannot be there before its answer · *error* of the tool entries: the fixed lines only, no message — deliberate, as today's sidebar, which shows no tool section on the same failure (principle: what the product does already); the filtering of the entries is proven by the route's tests, not on the screen · *error* of the universes: inside « Changer d'univers » as above · *lost connection*: the banner « Connexion perdue. Ce que vous voyez peut être dépassé ; rien n'est enregistré tant qu'elle ne revient pas. » under the bar (the common banner); the menu stays open and works from what is loaded, its links navigate (the screen they open shows its own lost-connection state) · *denied*: no menu (outside frame) · *long content*: truncation and own scroll as above.

### The documents frame (top bar, tree, reading column)

**Top bar** (`header.haute`, 56 px, `--fond`, bottom rule `--bord`; under `pointer: coarse`, every link and button of the bar, its « … » menu included, is at least 44 px both ways, B-172), left to right:
1. the **tree button** (`PanelLeft`, icon only — no visible label, the mockup's « Arbre » is superseded —, `aria-label` « Arbre de la base de connaissance », `aria-expanded`), **below 760 px and on screens with the tree only** (from 760 px the tree is a column);
2. the **universe button** (opens E-42); below 1100 px without its role pill (and, from 760 px, capped at 180 px instead of 240), below 480 px the seal and the chevron only (the name heads the full-screen menu), so the tool name keeps its room;
3. the **tool name**: the libellé of the line the screen declares (`outil`), a link to that line's address (« Base de connaissance » → the overview); absent if the screen declares none, and until the account's role in the universe is known;
4. the **breadcrumb**: today's crumbs **minus the universe's** (the universe is the button), and none when the only crumb left would repeat the tool name; more than three ancestors fold the middle ones into « … »; ancestors fold into « … » as the table under « What gives way from 760 px » says; from 760 px on the bar, **below 760 px on a second row under the bar** (today's phone folding kept: nothing of the breadcrumb is lost, B-170); where the trail is short of room the ancestors give way first and the current title is then cut with « … »;
5. space (then, after a jump from a surface, « Retour à … », `RetourSurface`: see [navigation-surfaces.md](navigation-surfaces.md) and the charter);
6. the **search button**: « Rechercher » with the hint `/` (`Search`; below 1100 px the icon only, `aria-label="Rechercher"`, 44 px there with any pointer, and under `pointer: coarse` at any width); it opens the quick opening E-44, as `/` does;
7. the **Mode MJ / Mode Joueur** toggle (GM only: `BasculeMode`; from 760 px its short words « MJ » and « Joueur » below 1100 px, below 1200 px under `pointer: coarse`, and no icons from 760 to 899 px);
8. the **assistant slot** `#assistant-bouton` (AD-navigation-univers-8): E-12's button, a 36 px icon button (44 px under `pointer: coarse`), **last** of the bar. The floating bottom-right button is gone.

**States of the bar**: *universe loading* (before the list of the account's universes, `GET /api/univers`, answers): the universe button shows a skeleton seal and « … », disabled; the search is there at once, the tool name once the role is known · *universe error* (the account's universes, `GET /api/univers`, failed): the screen keeps its own content or error, as today; the universe button shows « … » and **stays usable**: it opens E-42 with « Changer d'univers » unfolded on « Impossible de charger vos univers. » + « Réessayer », then « Mes univers »; the rest of the menu works as usual (its tool and role-dependent lines come from the current universe and the tool entries, not from the failed list), so there is always a way out (« Mes univers », « Se déconnecter ») · *account with no role in the universe*: a « Page introuvable. » already shown in this frame while the account's universes were loading stays on screen when the outside frame takes over (the screen is not mounted again) · *long content*: the universe name truncates with « … » and a tooltip (max 240 px from 760 px, 180 px from 760 to 1099 px), the tool name likewise (max 200 px from 760 px; below 760 px see the phone), the breadcrumb folds (see the table below; the last crumb is kept) · *lost connection*: the bar does not change, every control stays usable; the banner says it · *no tool* (« Page introuvable. », the assistant screen): no tool name, the rest as usual.
**What gives way from 760 px.** The universe's and the tool's names are kept whole, within their caps: the trail alone gives way, the ancestors first, then the current title, cut with « … ». The type crumb gives way with the ancestors: under a fine pointer it can shrink to its chevron alone. The names give way only once the trail is down to its floor (a very long universe name is cut in any case). Ancestors fold into « … » at these widths (« one » means one or more, and folds only where the Mode toggle is there):

| Ancestors folding | Any pointer | `pointer: coarse` |
|---|---|---|
| three or more | below 1280 px | below 1366 px |
| two or more | below 1200 px | below 1240 px, and below 1100 px on a phone too |
| one | below 800 px | below 900 px |

At 480 px and below, two or more fold, or one where the Mode toggle is there, whatever the pointer. Where none of these folds apply, more than three ancestors fold the middle ones. With « Retour à … » in the bar, two ancestors or more fold at every width and the tool's name gives way (cut from 1200 px, hidden below; `RetourSurface`, the charter). From 760 to 899 px the bar tightens its gaps and padding; at those widths under `pointer: coarse` the separator after the universe goes and the type crumb is its icon alone.

**Phone (below 760 px)**: the bar holds, left to right, the tree button (tree screens), the universe button (seal and chevron below 480 px), the tool name, then the search button, the **Mode** toggle as a 44 px icon button (`Crown` / `User`, `aria-label` « Mode MJ » / « Mode Joueur », `aria-pressed`; GM only) and the assistant's button, all 44 px; the breadcrumb on its second row. **What shrinks first**: every control keeps its 44 px; the tool name alone takes the remaining width (`flex: 1 1 auto; min-width: 0`), truncated with « … » and its tooltip — at 390 px the GM on a sheet (four controls of 44 px — tree, search, Mode, assistant — plus the universe button, about 64 px, five gaps of `--e-1`, padding `--e-3` on each side: 390 − 176 − 64 − 20 − 24) leaves it about 105 px. At 390 px nothing wraps nor overflows; at 320 px under `pointer: coarse` the last button wraps to another line. Nothing is folded into a menu on documents (the « Commandes » menu is the surface's, slice 3).

Under the bar: the **banners** (lost connection, Player mode), unchanged; the stub banner stays above the bar and the page (the full-screen menu and the tree drawer of a phone cover it). At the foot of the frame: the **foot slot** `#pied-cadre` (B-174). The sounds' player bar `BarreLecteur` of `kanevas-sons` is not mounted in it under documents: it is rendered once beside the frame, at the foot of the window (only a surface receives it in its own foot), so the documents slot stays empty.

**The tree** (screens declaring `arbre: true`: E-3 overview, E-8 sheet list, E-9 sheet (both its addresses), E-13 reports, E-17 search): a column of 240 px on the left of the reading column from 760 px (`--fond-lateral`, today's sidebar background, right rule `--bord`, own scroll), holding, as today's sidebar did: « Vue d'ensemble » (`LayoutGrid`), « Comptes-rendus » (`NotebookPen`), then the group « Lore » with the enabled types in the server's order (« Aventures » among them, each with its icon); the open sheet lights its type, the open list its type (today's `itemCourant`). Its states are today's: loading three skeleton lines « Chargement des types », error « Impossible de charger les types. » + « Réessayer », none « Aucun type de fiche activé. » (+ « Régler les types » for the GM; a player and the GM in Player mode get the sentence alone); *lost connection*: the tree already loaded stays and works (its links navigate), the banner says it; *long content*: a type's name truncates with « … » and a tooltip, many types scroll in the column (or the drawer). « Aventures » is a sheet type (`aventure`, AD-127), so B-162's « the adventures » are that type's line, lit on an adventure. Under `pointer: coarse`, its lines and « Réessayer » are at least 44 px high. **Below 760 px** it is a drawer from the left (85 % of the width, max 320 px) with a veil, opened by the tree button, closed by Escape, the veil, or a choice (focus in; back to the button after Escape or the veil, not after a choice), lines 44 px. No sheet is listed under its type (B-162).

**The reading column** is today's `main.principal` (1000 px). Screens without the tree centre it in the width the tree would have taken.

### Outside a universe (AD-navigation-univers-9)

The home, « Systèmes de jeu », the system spaces, administration and « Mes jetons d'API » keep **today's sidebar and top bar**, with one change: the **account** leaves the sidebar's foot for the **top right of the top bar** — a button (initial and name; the initial only below 760 px) opening the account menu (theme, « Mon compte », « Mes jetons d'API », « Se déconnecter »). The system spaces keep their own groups (AD-espace-systeme-1). An address of a universe the account has no role in (admin included) gets this frame, as today. States of the account button: *account loading* (`/api/moi` pending): a skeleton circle, disabled · *error*: the screen's own error, as today (without an account there is no page); the button shows a neutral `User` icon, disabled · *long name*: truncated with « … » and a tooltip (max 200 px) · *lost connection*: unchanged, its menu works (« Se déconnecter » shows the common error if the call fails).

### Broadcast (B-165)

E-30 (`…/battlemap/cartes/:cid/affichage`) declares `nature: 'diffuser'`: mounted outside every frame — no bar, no menu, no tree, no assistant slot, no banner — exactly as `sansCadre` did. Its states are those of « E-30 — Table display » (« En attente du MJ », « Reconnexion… » on a lost connection — it has no banner —, « Page introuvable. » on a hidden map), unchanged.

### Every registered screen: its declaration in this slice

| Screen file | `nature` | `arbre` | `outil` (current line) |
|---|---|---|---|
| `vue-ensemble`, `fiches`, `fiche` (both), `comptes-rendus`, `recherche` | documents | yes | `base` |
| `cartes` | documents | no | `cartes` |
| `carte` (E-11), `battlemap-jeu` (E-29) | surface (by value; E-11's refusals and its hidden map in Player mode fall back to documents) | no | `cartes` |
| `outil`, `outil-cible`, `outil-interieur`, `outil-reglages` | from the tool's client (AD-menu-1): documents, but surface for a galaxy's map and inside (E-21, E-23) and the battle map editor (E-28) and a ship design (E-22, `?fiche=`); `outil-astre` (a body, E-23) likewise | no | the tool's line, or the line its client names (`swn/galaxie`, `battlemap/cartes` → `cartes`) |
| `battlemap-assets` | documents | no | `battlemap/assets` |
| `mediatheque`, `membres`, `parametres`, `acces-api`, `historique` | documents | no | the line of the same name |
| `battlemap-affichage` | **diffuser** | — | — |
| `sons`, `table` (of `kanevas-sons`) | documents | no | none |
| `assistant`, `systeme-ancien`, and the screens outside a universe | documents | no | none |

### Mockup of the slice

`docs/maquettes/menu-univers.html` (self-contained; dark by default, light with `?theme=clair`; look at it at 1280, 834 and 390 px): E-42 opened by the GM on a sheet, by Léa (player) with « Changer d'univers » unfolded, by the GM in Player mode; « Cartes » chosen (the gallery without the tree); the states (universes loading and in error, tree loading, in error and with no type, lost connection); the phone (the menu over the whole screen, the tree drawer, the breadcrumb on its second row); the outside frame with the account top right; E-30 with no frame. It supersedes, for this slice, `nav-menu.html`, `nav-documents.html` and `nav-telephone.html`; where it and this text differ, the text wins.

### Components (verdict of the design-system guardian, 2026-12-11)

Eleven elements judged, six existing and five new; no token added. The specs are in `docs/charte.md`, « Components of `kanevas-navigation-univers-menu` ». **Existing**: the universe button (`Sceau`, `PastilleRole`, `ChevronDown`), the menu line (the charter's *Navigation item*, variant « phrase »), the block title (the *Navigation item* group title), the account block (`Avatar`, the `Menu` entries, the theme choice of today), the tree column and its drawer (*Navigation item*, `BoutonIcone` `PanelLeft`, the states of `ui/etats.tsx`), the account button of the outside frame (*Avatar* button, variant « initial only » below 760 px), E-30 without frame, the banners (`Bandeau`) and the `#pied-cadre` slot. **New**: the menu panel (not `Menu`: a non-modal `role="dialog"` of links), the « Changer d'univers » disclosure, the documents top bar (its pieces `BasculeMode`, `BoutonIcone`, `Bouton` reused as they are). Two corrections of this text, from the verdict: the lines of the **right** column carry no sentence, and every line, right or left, shows the current one with `--accent-fond` / `--accent-texte` and `aria-current`; the disclosure's icon is `ChevronsUpDown` (the mockup's `ChevronDown` is superseded). The mockup keeps its own variables; the code uses only the tokens of `frontend/src/ui/tokens.css`.

