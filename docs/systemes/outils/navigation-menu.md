# Universe menu and shell

Screen details and decisions `AD-menu-1` to `7` of the universe menu E-42, the documents frame and the broadcast frame. Needs and journeys: [navigation.md](navigation.md).

## Screen details for `kanevas-navigation-univers-menu`

Slice 1 of `kanevas-navigation-univers` (2026-12-11): the universe menu E-42, the **documents** frame (top bar, tree, reading column) and the **broadcast** nature; the sidebar leaves the universe. Needs B-157…B-162, B-165, B-170, B-171 (documents), B-172 (documents and E-42), B-174 (by registration); journeys P-43 (steps 1, 2 up to the gallery, 2 bis on the gallery, 3), P-48, P-49 steps 1-2; architecture AD-navigation-univers-1, 2, 8, 9, 10 and AD-menu-1…7 (`docs/systemes/outils/navigation.md`, « Design of `kanevas-navigation-univers-menu` »). The framing above stays the reference; this section fixes what it left to the slice. **Until slice 3** (`-surfaces`), the screens the table « Every current screen » calls surfaces (E-11, E-21, E-23, E-28, E-29, E-22) are drawn in the documents frame **without the tree**; they keep their own content and controls (the assistant's button included: in the bar). **Until slice 2** (`-ouverture-rapide`), the bar's search button and `/` lead to E-17 as `/` does today.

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
| « Compte » | the account's head: initial, displayed name, « Votre nom affiché » | — | everyone |
| | « Thème » with « Clair », « Sombre », « Système » (today's choice, the current one marked) | — | everyone |
| | « Mon compte » (`UserRound`, E-connexion-2) | `/compte` | everyone |
| | « Mes jetons d'API » (`KeyRound`) | `/compte/jetons` | everyone |
| | « Se déconnecter » (`LogOut`) | today's sign-out | everyone |

Right-column lines have **no sentence** (rare functions: a name is enough). The links of the tool lines keep `?mode=joueur` while the GM is in Player mode (today's `garderMode`); the other lines do not (as today). Lines of later epics (« Sons », « Banque de sons », the agentic library) enter by registration — a tool entry with its `groupe`, or a line of `menu.ts` with its condition (AD-navigation-univers-2) — and none is built here.

**« Changer d'univers »** is a disclosure (`aria-expanded`): opened, it lists under itself the account's universes as today's selector did (seal, name truncated with « … » and its tooltip, role pill, a check on the current one; the list scrolls inside its own box past 8 lines, so 100 universes never push the account block away), then « Mes univers » (`Library`, `/`). Loading: one line « … »; error: « Impossible de charger vos univers. » and « Réessayer » (`Bouton petit`), the rest of the menu works.

**The current line** carries `aria-current="page"`: the line the screen declares as its tool (`outil`, AD-menu-1), e.g. « Base de connaissance » on a sheet, « Cartes » on a map or the galaxy, « Membres » on E-4.

### E-42 — behaviour

- **Opening**: the universe button of the top bar (seal, universe name truncated, role pill as today, `ChevronDown`), `aria-haspopup="dialog"`, `aria-expanded`. The menu is a non-modal dialog (`role="dialog"`, `aria-label="Menu de l'univers"`), so `/` does nothing while it is open (`saisieEnCours`).
- **From 760 px**: a panel hung under the button, two columns (left 320 px, right 280 px, gap `--e-6`), `max-height: calc(100dvh - 72px)`, each column scrolling on its own; `--ombre-flottant`, `--rayon-panneau`, background `--surface`. Focus goes to the current line (else the first); Tab walks left column then right; **Escape**, a click outside, or choosing a line close it and give the focus back to the button.
- **Below 760 px**: over the whole screen (`position: fixed; inset: 0`, safe areas), one column — the left blocks, then the universe and instance blocks, then the account —, a head with the universe's seal and name and a close button « Fermer » (`X`, 44 px); every line 44 px high; the page under does not scroll.
- **Lines**: icon 16 px, name (`--texte`, weight 500) and, for the left column, the sentence under it (`--texte-2`, `--t-13`, on two lines at most, then « … »); 40 px high from 760 px with a fine pointer, **44 px under `pointer: coarse`** (AD-navigation-univers-7) and below 760 px. Long names truncate with « … » and a tooltip.
- **Roles**: GM — every line of its role; player — no « Membres », « Paramètres », « Accès par API », « Historique »; GM in Player mode — see the correction above; instance admin and member — the instance block's « Administration » in addition; instance admin with no role — no menu (outside frame, « Page introuvable. » on the universe's screens, as today).
- **States**: *empty* never (« Base de connaissance » is always there) · *loading* the fixed lines at once, the tool entries when they come (no placeholder: a group appears whole) — this replaces the framing's « tools of the registry at once »: the tools are listed by the server (AD-navigation-univers-2), so they cannot be there before its answer · *error* of the tool entries: the fixed lines only, no message — deliberate, as today's sidebar, which shows no tool section on the same failure (principle: what the product does already); the filtering of the entries is proven by the route's tests, not on the screen · *error* of the universes: inside « Changer d'univers » as above · *lost connection*: the banner « Connexion perdue. Ce que vous voyez peut être dépassé ; rien n'est enregistré tant qu'elle ne revient pas. » under the bar (the common banner); the menu stays open and works from what is loaded, its links navigate (the screen they open shows its own lost-connection state) · *denied*: no menu (outside frame) · *long content*: truncation and own scroll as above.

### The documents frame (top bar, tree, reading column)

**Top bar** (`header.haute`, 56 px, `--surface`, bottom rule `--bord`), left to right:
1. the **tree button** (`PanelLeft`, icon only — no visible label, the mockup's « Arbre » is superseded —, `aria-label` « Arbre de la base de connaissance », `aria-expanded`), **below 760 px and on screens with the tree only** (from 760 px the tree is a column);
2. the **universe button** (opens E-42); below 1100 px without its role pill, below 480 px the seal and the chevron only (the name heads the full-screen menu), so the tool name keeps its room;
3. the **tool name**: the libellé of the line the screen declares (`outil`), a link to that line's address (« Base de connaissance » → the overview); absent if the screen declares none;
4. the **breadcrumb**: today's crumbs **minus the universe's** (the universe is the button), same folding rules; from 760 px on the bar, **below 760 px on a second row under the bar** (today's phone folding kept: nothing of the breadcrumb is lost, B-170);
5. space;
6. the **search button**: « Rechercher » with the hint `/` (`Search`; below 1100 px the icon only, 44 px, `aria-label="Rechercher"`); until slice 2 it opens E-17 (keeping `?mode=joueur`), and `/` does the same as today;
7. the **Mode MJ / Mode Joueur** toggle (GM only, unchanged: `BasculeMode`);
8. the **assistant slot** `#assistant-bouton` (AD-navigation-univers-8): E-12's button, a 36 px icon button (44 px under `pointer: coarse`), **last** of the bar. The floating bottom-right button is gone.

**States of the bar**: *universe loading* (before `GET /api/univers/:ref` answers): the universe button shows a skeleton seal and « … », disabled; the tool name and the search are there at once · *universe error* (the account's universes, `GET /api/univers`, failed): the screen keeps its own content or error, as today; the universe button shows « … » and **stays usable**: it opens E-42 with « Changer d'univers » unfolded on « Impossible de charger vos univers. » + « Réessayer », then « Mes univers »; the rest of the menu works as usual (its tool and role-dependent lines come from the current universe and the tool entries, not from the failed list), so there is always a way out (« Mes univers », « Se déconnecter ») · *long content*: the universe name truncates with « … » and a tooltip (max 240 px from 760 px), the tool name likewise (max 200 px from 760 px; below 760 px see the phone), the breadcrumb folds as today (middle crumbs into « … », the last kept) · *lost connection*: the bar does not change, every control stays usable; the banner says it · *no tool* (« Page introuvable. », the assistant screen): no tool name, the rest as usual.
**Phone (below 760 px)**: the bar holds, left to right, the tree button (tree screens), the universe button (seal and chevron below 480 px), the tool name, then the search button, the **Mode** toggle as a 44 px icon button (`Crown` / `User`, `aria-label` « Mode MJ » / « Mode Joueur », `aria-pressed`; GM only) and the assistant's button, all 44 px; the breadcrumb on its second row. **What shrinks first**: every control keeps its 44 px; the tool name alone takes the remaining width (`flex: 1 1 auto; min-width: 0`), truncated with « … » and its tooltip — at 390 px the GM on a sheet (four controls of 44 px — tree, search, Mode, assistant — plus the 60 px universe button, five gaps of `--e-1`, padding `--e-3` on each side: 390 − 176 − 60 − 20 − 24) leaves it about 110 px; under 48 px of room it is hidden (the current line of E-42 still names the tool). Nothing wraps, nothing overflows. Nothing is folded into a menu on documents (the « Commandes » menu is the surface's, slice 3).

Under the bar: the **banners** (lost connection, Player mode), unchanged; the stub banner stays above everything. At the foot of the frame: the **foot slot** `#pied-cadre` (the sounds' player bar `BarreLecteur` of `kanevas-sons` is mounted at the foot of the frame, B-174; the slot stays empty when nothing plays).

**The tree** (screens declaring `arbre: true`: E-3 overview, E-8 sheet list, E-9 sheet (both its addresses), E-13 reports, E-17 search): a column of 240 px on the left of the reading column from 760 px (`--fond-lateral`, today's sidebar background, right rule `--bord`, own scroll), holding, as today's sidebar did: « Vue d'ensemble » (`LayoutGrid`), « Comptes-rendus » (`NotebookPen`), then the group « Lore » with the enabled types in the server's order (« Aventures » among them, each with its icon); the open sheet lights its type, the open list its type (today's `itemCourant`). Its states are today's: loading three skeleton lines « Chargement des types », error « Impossible de charger les types. » + « Réessayer », none « Aucun type de fiche activé. » (+ « Régler les types » for the GM; a player and the GM in Player mode get the sentence alone); *lost connection*: the tree already loaded stays and works (its links navigate), the banner says it; *long content*: a type's name truncates with « … » and a tooltip, many types scroll in the column (or the drawer). « Aventures » is a sheet type (`aventure`, AD-127), so B-162's « the adventures » are that type's line, lit on an adventure. **Below 760 px** it is a drawer from the left (85 % of the width, max 320 px) with a veil, opened by the tree button, closed by Escape, the veil, or a choice (focus in, then back to the button), lines 44 px. No sheet is listed under its type (B-162).

**The reading column** is today's `main.principal` (1000 px). Screens without the tree centre it in the width the tree would have taken.

### Outside a universe (AD-navigation-univers-9)

The home, « Systèmes de jeu », the system spaces, administration and « Mes jetons d'API » keep **today's sidebar and top bar**, with one change: the **account** leaves the sidebar's foot for the **top right of the top bar** — a button (initial and name; the initial only below 760 px) opening the account menu (theme, « Mon compte », « Mes jetons d'API », « Se déconnecter »). The system spaces keep their own groups (AD-espace-systeme-1). An address of a universe the account has no role in (admin included) gets this frame, as today. States of the account button: *account loading* (`/api/moi` pending): a skeleton circle, disabled · *error*: the screen's own error, as today (without an account there is no page); the button shows a neutral `User` icon, disabled · *long name*: truncated with « … » and a tooltip (max 200 px) · *lost connection*: unchanged, its menu works (« Se déconnecter » shows the common error if the call fails).

### Broadcast (B-165)

E-30 (`…/battlemap/cartes/:cid/affichage`) declares `nature: 'diffuser'`: mounted outside every frame — no bar, no menu, no tree, no assistant slot, no banner — exactly as `sansCadre` did. Its states are those of « E-30 — Table display » (« En attente du MJ », « Reconnexion… » on a lost connection — it has no banner —, « Page introuvable. » on a hidden map), unchanged.

### Every registered screen: its declaration in this slice

| Screen file | `nature` | `arbre` | `outil` (current line) |
|---|---|---|---|
| `vue-ensemble`, `fiches`, `fiche` (both), `comptes-rendus`, `recherche` | documents | yes | `base` |
| `cartes`, `carte`, `battlemap-jeu` | documents | no | `cartes` |
| `outil`, `outil-cible`, `outil-interieur`, `outil-reglages` | documents (from the tool's client, AD-menu-1) | no | the tool's line, or the line its client names (`swn/galaxie`, `battlemap/cartes` → `cartes`) |
| `battlemap-assets` | documents | no | `battlemap/assets` |
| `mediatheque`, `membres`, `parametres`, `acces-api`, `historique` | documents | no | the line of the same name |
| `battlemap-affichage` | **diffuser** | — | — |
| `assistant`, `systeme-ancien`, and the screens outside a universe | documents | no | none |

### Mockup of the slice

`docs/maquettes/menu-univers.html` (self-contained; dark by default, light with `?theme=clair`; look at it at 1280, 834 and 390 px): E-42 opened by the GM on a sheet, by Léa (player) with « Changer d'univers » unfolded, by the GM in Player mode; « Cartes » chosen (the gallery without the tree); the states (universes loading and in error, tree loading, in error and with no type, lost connection); the phone (the menu over the whole screen, the tree drawer, the breadcrumb on its second row); the outside frame with the account top right; E-30 with no frame. It supersedes, for this slice, `nav-menu.html`, `nav-documents.html` and `nav-telephone.html`; where it and this text differ, the text wins.

### Components (verdict of the design-system guardian, 2026-12-11)

Eleven elements judged, six existing and five new; no token added. The specs are in `docs/charte.md`, « Components of `kanevas-navigation-univers-menu` ». **Existing**: the universe button (`Sceau`, `PastilleRole`, `ChevronDown`), the menu line (the charter's *Navigation item*, variant « phrase »), the block title (the *Navigation item* group title), the account block (`Avatar`, the `Menu` entries, the theme choice of today), the tree column and its drawer (*Navigation item*, `BoutonIcone` `PanelLeft`, the states of `ui/etats.tsx`), the account button of the outside frame (*Avatar* button, variant « initial only » below 760 px), E-30 without frame, the banners (`Bandeau`) and the `#pied-cadre` slot. **New**: the menu panel (not `Menu`: a non-modal `role="dialog"` of links), the « Changer d'univers » disclosure, the documents top bar (its pieces `BasculeMjJoueur`, `BoutonIcone`, `Bouton` reused as they are). Two corrections of this text, from the verdict: the lines of the **right** column carry no sentence, and every line, right or left, shows the current one with `--accent-fond` / `--accent-texte` and `aria-current`; the disclosure's icon is `ChevronsUpDown` (the mockup's `ChevronDown` is superseded). The mockup keeps its own variables; the code uses only the tokens of `frontend/src/ui/tokens.css`.


### E-5 Administration — the panels « Tags de sons » (E-37) and « Purge des sons » (E-38) (`kanevas-sons-administration`)

*Mockup*: `docs/maquettes/e37-administration-sons.html` (E-37 with a removal dialog, E-38 with its confirmation, E-23's level choice); the text prevails.
Both panels sit in E-5 under « Limites », full width, seen by the instance admin only (« Page introuvable. » for anyone else, as the
screen; the instance routes answer 404 to a session that is not the admin's, AD-86). Both read the same service as the API (AD-sons-6).

**E-37 Tags de sons.** Intro line: « Les tags génériques des sons : ceux des filtres de la bibliothèque et de la bibliothèque globale. » (the word is « tag »
here, as in the panel's name: « étiquettes » stays the sheets' labels, AD-118). One block per category, in its order: its name, the number of values (« 3 valeurs », « 1 valeur », « 0 valeur »), « Renommer », « Retirer »; under it the
values as rows (name, « N sons », « Renommer », « Retirer »). « Ajouter une valeur » at the foot of a category (a field labelled « Nouvelle valeur » and « Ajouter »),
a field « Nouvelle catégorie » and « Ajouter une catégorie » under the last block. **« Renommer »** swaps the name for a field in place, focused,
holding the current name: Enter saves, Escape or « Annuler » puts the name back; « name taken » and « empty or over 40 » read under that field, the
entry kept. The same two messages read under the add fields. A count reads « 0 son », « 1 son », « N sons ». Names are 1 to 40 characters, unique in their scope (two values of one category, two
categories), compared without case. A rename shows the new name at once in every filter of E-31 and E-33 (nothing is stored on a sound
but the value's id). **Order**: values and categories keep the order they were added; the screen does not reorder them (outside the slice).
**Removing** a value or a category opens a dialog (`Fenetre`, danger) that first reads `GET …/compte`: « Retirer la valeur « Épique »
de la catégorie « Genre » ? 14 sons la portent ; ils la perdent, rien d'autre ne change. » (a category: « …la catégorie « Genre » et ses
6 valeurs ? 31 sons portent au moins une de ses valeurs… »; zero: « Aucun son ne la porte. »). The count is read when the dialog opens,
and again when « Retirer » is pressed: if it moved, the dialog shows the new count and asks again (« Le compte a changé : 15 sons. »)
instead of removing. While the dialog reads the count it shows « Comptage… » with « Retirer » inactive. Dialog buttons: « Annuler » (focused) and « Retirer ».
After an add, a rename or a removal the list reloads with the previous rows kept readable and their buttons inactive. Removing a value deletes its `sons_tags` rows and nothing else; a sound keeps its name, file, type, own tags and Notes.

| State (E-37) | What is read | Gestures |
|---|---|---|
| loading | skeleton of two blocks | — |
| read failed | « Impossible de charger les tags. » | « Réessayer » |
| permission refused | not a screen state: the panel is absent from E-5 for anyone but the admin and the address answers « Page introuvable. » (a session that lost the admin right meanwhile reads « Page introuvable. » at its next read) | — |
| empty (every category removed) | « Aucune catégorie. Les sons n'ont pas de tags génériques. » | « Ajouter une catégorie » |
| counting (dialog) | « Comptage… », « Retirer » inactive | « Annuler » |
| a category with no value | « Aucune valeur. » in its block, under the header | « Ajouter une valeur » |
| name taken | « Ce nom existe déjà. » under the field, the entry kept | change it |
| name empty or over 40 | « Entre 1 et 40 caractères. » | — |
| count unreadable | in the dialog « Impossible de compter les sons touchés. » and « Retirer » inactive | « Réessayer », « Annuler » |
| save failed | « L'action n'a pas abouti. Réessayez. » under the row, the entry kept | repeat |
| removed meanwhile | the value was removed by another session: « Cette valeur n'existe plus. » (404), the list reloads | « Fermer » |
| connection lost | the banner; every button inactive, entries kept | — |
| filter empty | not applicable: the panel has no filter nor search, so nothing can be filtered to nothing | — |
| long content | a 40-character name is cut with a tooltip; a category with more than 30 values keeps its rows scrolling in the block (max-height) | — |

Under 760 px the row of a value stacks: name and count, then the two buttons at full width.

**E-38 « Purge des sons ».** Intro line: « Ce qui n'est plus dans aucune bibliothèque. Chaque case part décochée : cochez ce que vous effacez. » A table in two groups and a box per line (no « Tout cocher »: the owner decides sound by sound, AD-sons-6).
Column headings: « Sons sans bibliothèque » (the group's name, over the box column's neighbour), « Type », « Libère », « Sections »; the second group has « Fichiers inutilisés » and « Libère ». *Sons sans bibliothèque*: name, type, « Privé » pill when it is, the size its bytes would free, e.g. « 4,2 Mo », or « 0 Mo — fichier
partagé avec un son conservé » when another sound that stays uses the same bytes (the line is still listed, it frees nothing and says so),
and, when sections carry it, « Portée par 3 sections » (« Portée par 1 section » for one; « — » when no section carries it) (a number, the admin sees all; the sections are not named). *Fichiers inutilisés*: the
size, labelled « Fichier inutilisé » (a former file after a replacement, or what a purge of the sound alone left); no name.
Every box starts **unticked** (the admin ticks what he erases; the request names exactly the ids ticked).
Under the table the summary « 2 sons et 1 fichier cochés — 9,8 Mo libérés » and « Effacer les sons cochés » (danger, inactive while nothing
is ticked). The confirmation names what leaves: « Effacer 2 sons et 1 fichier, 9,8 Mo ? Les sons restent sous leur nom comme « son
manquant » dans les 3 sections qui les portent. Un fichier effacé ne se rattrape pas. » with « Annuler » focused and « Effacer » (danger) beside it. After success: the list reloads,
« 2 sons et 1 fichier effacés. » in a status line; a line that is no longer an orphan by then (erased by another session, or taken back into a library) is not an error (« 1 déjà effacé », in the same status line); an identifier that never named a sound or a file is `invalide` and nothing is erased; the failure texts of the table below (« partial failure », « total failure ») read in that line too.
The list shows no description nor Notes of a sound (rule 8 of `docs/systemes/outils/navigation.md`).

| State (E-38) | What is read | Gestures |
|---|---|---|
| loading | skeleton of the table | — |
| permission refused | as E-37: the panel is absent from E-5 for anyone but the admin, the address answers « Page introuvable. » | — |
| nothing orphan | « Aucun son à purger » | — |
| read failed | « Impossible de charger la purge. » | « Réessayer » |
| nothing ticked | the summary reads « Rien de coché », the button inactive | tick |
| erasing | the button « Effacement… » inactive, boxes locked | — |
| one group empty | a group with no line keeps its heading and reads « Aucun son sans bibliothèque. » or « Aucun fichier inutilisé. » under it; the summary and the button count the other group only | — |
| total failure | « L'effacement n'a pas abouti. Réessayez. » in the status line; nothing is erased as far as the screen knows, the boxes unlocked and the ticks kept | « Effacer les sons cochés » again |
| filter empty | not applicable: the panel has no filter nor search | — |
| partial failure | « 2 effacés, 1 n'a pas pu l'être. » with the lines that stay ticked | « Effacer les sons cochés » again |
| shared bytes | the line says « fichier partagé avec un son conservé », 0 Mo; erasing it removes the sound and keeps the file | — |
| connection lost | the banner; the button inactive, the ticks kept | — |
| long content | a long name is cut with a tooltip; more than 100 lines: the first 100 and « Charger la suite » (the list is read by pages, never a count of the rest) | — |

Under 760 px each line of both groups becomes a block (box and name, then type, size, sections), the mockup included; the group headings stay.

**E-23, the level « Administrateur »** (B-140). The form's segmented control « Niveau », shown for a « Tous mes univers » token, offers
« Lecture » and « Écriture »; for the instance admin only it offers a third segment « Administrateur », with the note « Écriture sur tout ce
que vous lisez, plus les tags et la purge des sons. N'ouvre aucun univers que vous ne lisez pas. » The segment is not drawn for any other
account, nor for a token tied to chosen universes or to a system. The list shows the level as « Tous les univers — Administrateur ». If the
account stops being the admin the token reads « Administrateur — inactif (compte non administrateur) » and acts as « Écriture » (AD-144); the
admin's E-5 token table shows the level the same way. Editing the accesses of an « Administrateur » token to a chosen-universes form
drops the level (the control is not offered).

| State (E-23, level) | What is read | Gestures |
|---|---|---|
| « Tous mes univers » unticked after « Administrateur » was chosen | the segment disappears and the level falls back to « Écriture », with the line « Le niveau Administrateur ne vaut que pour tous les univers. » | choose again |
| the account stops being admin while the form is open | creation refused: « Ce niveau est réservé à l'administrateur. », the segment is removed, the form keeps its other entries | pick another level |
| creation failed | the form's usual « Le jeton n'a pas pu être créé. », the entries kept | repeat |

Roles (the admin has no admin right on E-33 to E-36: there he is the GM or the player he is in each universe, nothing more):

| Role | E-37, E-38 | E-23 third level | E-5 entries « Tags de sons » / « Purge des sons » |
|---|---|---|---|
| instance admin | yes | offered | shown |
| a GM, a system's GM, a player | « Page introuvable. » | never drawn | not drawn |

In the admin's E-5 token table an inactive « Administrateur » token reads « Administrateur — inactif (compte non administrateur) » like E-23.
Player mode does not exist for these panels (the admin's own state, not the GM's).

*Components* (verdict of the design-system keeper, `docs/charte.md` « Sound administration »): `Panneau`, `Bouton`, `Champ`, `Fenetre` danger, `Case`, `Pastille`, `ChoixSegmente` (third segment), states of `ui/etats.tsx`; two new ones, the category block and the tick list.

E-35 by role: the GM outside player mode plays; a player, the GM in player mode, the instance admin who is not a GM of the universe and a GM of a system alone (no GM role in the universe): no button, 404 address.

**Mockups** (`docs/maquettes/e31-table-lecteur.html`: E-34 + E-35; `e31-bibliotheque-sons.html`: E-31 + E-32) — E-34 + E-35 (the table with the bar, the structuring screen)
and E-31 + E-32. E-36, E-37 and E-38 follow the sheet and the administration conventions already in the charter.

### What `kanevas-sons-table` builds of E-35 (and the table half of E-34)

**Who and where.** `/univers/:id/fiches/:fid/table`, reached by the « Table » button of E-9 (header actions, after the existing
ones), for a **GM outside player mode** only: the button is absent for a player and in player mode, and the address answers the
page « Page introuvable. » to them, like any unknown address (the read it makes answers `introuvable`, AD-table-1). The button is
shown on every sheet, with or without sounds: an empty table says so (below). Page title: the sheet's title and a pill « Table »;
a link « Retour à la fiche » to E-9 sits above the groups.

**Groups.** One group per section **that carries at least one entry**, in the order of the sections (the GM reads all of them); the
group's heading is the section's title. In a scenario each scene is a section, so one group per scene. A section with no sound is not
a group, and nothing counts the sections left out. Inside a group, the entries in their order, one toggle button each:
« ▶ <libellé, else the sound's name> » at rest, « ■ » on while it plays (`aria-pressed`), then, inside the button after the label, in small text the **playing mode** (fond,
musique, bruitage — the entry's `lecture` when it has one, else the sound's type) and « boucle » when it loops; the entry's
`consigne` (a GM note) is shown under the button, as text. The same sound in two entries is one sound: it plays once, and the click on
either button stops it (AD-table-2).

**Volumes.** A block « Volumes » under the groups: general, fonds, musiques, bruitages (four sliders, labelled, 0–100 %, 100 % at
opening). A volume per sound lives in the list of what plays (E-34): each playing sound has its own slider, the `Curseur` *compact* variant in its pill; `kanevas-sons-table-regles` added it to the bar built by `-bibliotheque` (which had the general and per-type volumes only). All of them are memory
only (reset at reload, AD-sons-5), and the same controls as the bar's: the table shows the block, the bar the list.

**Playing** follows B-137 (rules in AD-table-2): a click starts the sound with a 1.5 s fade-in; a second click stops it with a 1.5 s
fade-out (the button is « on » until the fade ends); a music replaces the playing music in a crossfade of 1.5 s; a background
loops and can join other backgrounds; an effect plays once, over the rest; a sound that ends by itself leaves the list. « Tout
couper » (the bar's) fades every sound out at once.

**Preload.** On opening, the table fetches and decodes the sounds of its entries whose file is at most 8 MB, four at a time, so the
click starts at once; a bigger file is not fetched: its click opens it as a streamed media element read by ranges (AD-sons-4), which
starts before the whole file is there. A preload that fails marks nothing: the click tries again. Leaving the table releases what
was decoded and does not play; what plays keeps playing (AD-sons-5).

**States.** *Loading* « Chargement de la table… » (the groups and the volumes absent). *Error* of the read: the E-9 error alert
« Impossible de charger la table. » with « Réessayer ». *No sound at all*: « Aucun son sur cette fiche. » and the link « Ajouter des sons
à une section » to E-9 (E-36). *Missing sound* (a GM's entry whose sound was removed, or never placed): a disabled button « Son
manquant : <nom> » with the description and where to find it in small text, playing nothing, and « Placer le son » that leads to the section
on E-9 (E-36). *File not found at the click* (the sound exists but its file does not answer): the button keeps « ▶ », says « Fichier
introuvable » beside it (the one text, also in « Components ») and plays nothing; the next click tries the file again, and the text leaves at the next click (« Démarrage… » then shows) and does not come back unless the file fails again, so a brief network cut does not kill the button until reload. *The browser blocks sound*: the first click starts the audio
context itself; if the browser still blocks, the bar shows « Cliquer pour activer le son » (E-34). *Starting a big file* (read by ranges) and *preload in progress*: a click on an entry whose sound is not yet playing sets the button `aria-busy` and shows « Démarrage… » beside it until the sound is heard, a second click meanwhile being ignored; after 10 s without sound, or if the ranged stream fails, or if the browser still blocks the audio (the bar's « Cliquer pour activer le son » then shows), « Démarrage… » gives way to « Fichier introuvable » and the button is usable again (a decoded sound starts at once and shows nothing); the preload itself shows nothing, the click never waits for it. *Offline* (the read, or a file, fails because the server does not answer): the table already shown stays, what plays keeps playing, a click on a sound not yet loaded shows « Fichier introuvable » like above, and a failed read shows the error alert with « Réessayer », and « Réessayer » shows « Chargement de la table… » again; a stream that breaks while it plays makes the sound leave the list like one that ends. The table shown carries no offline mark of its own: the one signal is the text at the click, and the sounds listed are the ones the GM placed, so a stale table misleads nothing. *Refused* (a player, the GM in player mode, a sheet of another universe): no state of the screen, the address answers « Page introuvable. » and the button is absent (AD-table-1). *Extreme content*: a long label wraps in its button (never cut, never wider than the screen), a scenario of 30 scenes or 100 buttons scrolls as one column of groups, and the volumes and the bar stay reachable. *Another table or sheet opened*: the
sounds keep playing, the buttons of the new table show « on » for the ones that play (identity is the sound).

**Layout.** The mockup `e31-table-lecteur.html` (frames table, table with no sound, bar blocked, light, 390 px) is the reference for the layout only; where it differs from the text above (the group title's « — fond, musique », the mode inside the button's label, the glyphs ▶ ■ ♪, a frame « rien ne joue » that belongs to E-34, the link « Retour à la fiche » absent from the frames, the « (E-36) » label that is not a text of the screen, no GM note, no missing sound), the text wins;
buttons wrap, the bar goes to the next line on a phone, targets are at least 34 px high, every control has a text label, the order of the
tab key is the groups' then the volumes' then the bar's. Colours only through the tokens.

**Components** *(verdict of the design-system guardian, `kanevas-sons-table`; the specs of the new ones are in `docs/charte.md`, « Components of `kanevas-sons-table` »)*.
- Existing, taken as they are: the « Retour à la fiche » link of the sheet screens; `Pastille` neutral for « Table » in the title (the mockup's serif `.pill` is not shipped); the group title (13 px `--texte-2`); the mode and « boucle » as 12 px text inside the button after its label (the button's accessible name stays the label), the GM's note as 12 px text (`--texte-3`) under it; `Curseur` for the four volumes (`min` 0, `max` 1, `pas` 0.05, value in percent; the mockup's bare track is ignored, no `Panneau` frame); a missing sound is a disabled neutral `Bouton` (`aria-disabled`) with its description and a small `Bouton` « Placer le son »; « Fichier introuvable » in `--danger` 12 px beside the button, the button keeping its « ▶ »; `Chargement`, `ErreurChargement` (« Réessayer ») and `EtatVide` (link « Ajouter des sons à une section ») for the states; `Bouton` neutral « Tout couper »; `Pastille` sense `mj` with the `volume-x` icon for « Cliquer pour activer le son ».
- New: **Entrée de son** (`frontend/src/ui/entree-son.tsx`, built by `kanevas-sons-table`) and **Barre du lecteur** (`frontend/src/ui/barre-lecteur.tsx`, built by `kanevas-sons-bibliotheque`, E-34, which this tranche only reuses and extends with the per-sound volume).
- Variants to register: `Curseur` *compact* (70 px, label visually hidden but read); `Pastille` sense `mj` as a button *without* chevron nor `aria-haspopup` (today any `onClick` adds both).
- The mockup's `--vis` and `--vi` are not tokens: the code takes `--accent` and `--accent-texte`; icons are Lucide (`play`, `square`, `music`), never the glyphs ▶ ■ ♪. No token is added.

## Design of `kanevas-navigation-univers-menu`

Slice 1 of `kanevas-navigation-univers`: the universe menu E-42, the documents and broadcast natures, the sidebar removed inside a universe. It applies AD-navigation-univers-1, 2, 8, 9, 10 and decides what they left open. No migration, no new route; one existing answer grows (`GET /api/univers/:id/outils/entrees`). Screens: `docs/systemes/outils/navigation.md`, « Screen details for `kanevas-navigation-univers-menu` ».

| ID | Decision |
|---|---|
| **AD-menu-1** | **A screen's frame is three fields of its registration.** `Ecran` (`frontend/src/registre.ts`) gains `nature?: 'documents' \| 'diffuser' \| ((p: Params) => 'documents')` (default `documents`; slice 3 adds `'surface'` to both forms), `arbre?: boolean` (the knowledge base's tree) and `outil?: string \| ((p: Params) => string \| undefined)` (the key of the menu line the screen belongs to: the bar's tool name and the line marked current); `sansCadre` is removed. `App.tsx` mounts the screens whose `nature` is the **value** `'diffuser'` outside the frame (as `sansCadre` did); a function form is only for screens inside the frame. `registre.ts` exports `declarationDe(pathname)` (the matched screen, its fields resolved with the route's params), the only reader of these fields. The generic tool screens (`outil*.tsx`) declare functions that read the tool's client (`OutilClient.nature?`, `OutilClient.ligne?`, AD-menu-2), so **a tool's frame is declared with its client**, never by its address nor in the shell. **Binds**: every screen file of `ecrans/`; **Prevents**: a nature table in `Cadre`, a frame derived from a path pattern. **Proof**: `registre-declaration.test.ts`: a fake screen of each nature finds its frame, E-30 is the value `'diffuser'`, no screen declares `sansCadre`, and a `diffuser` screen renders with no bar, menu, tree nor `#assistant-bouton`. *Rejected*: the screen publishing its frame through a hook at mount (the frame would flicker and AD-navigation-univers-1 wants it at registration); a separate map `chemin → outil` (a second registry to keep in step). |
| **AD-menu-2** | **A tool's menu line is declared by its module, with its icon.** `BaseOutil.ecran` (`src/outils/declaration.ts`) becomes `{ libelle, icone, phrase, groupe }`: `phrase` a string of 1 to 80 characters, `groupe` `'univers'` (left, « Outils de l'univers »), `'systeme'` (left, « Autres outils du système ») or `'fonction'` (right, « Pour l'univers »: a tool whose screen is a rare function — the asset library). Both are checked by the declaration's schema (a module without them does not register). `entreesOutils` (`services/outils.ts`) adds them to each entry; its filter is unchanged (enabled, accessible to the role, Player mode by `?mode=joueur`). Values of the existing tools: `swn/galaxie` univers « La carte de la galaxie et de ses systèmes »; `swn/vaisseaux` univers « Dessiner un vaisseau et chiffrer son coût »; `battlemap/cartes` univers « Composer une battle map et la jouer »; `battlemap/assets` **fonction**, `libelle` « Bibliothèque d'images » (B-159; `ecran.libelle` is read by the entries only), « Les assets de la battle map et sa direction artistique »; `battlemap/generation` fonction « Générer des assets dans le style de l'univers » (no client entry: absent, as today); trial `essai/a` univers, `essai/b` and `essai/g` systeme. On the client, `OutilClient.horsBarre` becomes `ligne?: string` (the menu line the tool belongs to: `'cartes'` for `swn/galaxie` and `battlemap/cartes`): such an entry is not a line of its own (today's `horsBarre`). **Binds**: every later module (« Sons » of `kanevas-sons` declares `univers`). **Prevents**: the menu naming a tool; a second visibility rule. **Proof**: route test of `GET /api/univers/:id/outils/entrees` (each entry has `phrase` and `groupe`; a disabled tool and a tool hidden from the role absent, for the GM, the player and the GM with `?mode=joueur`); declaration test: a module without `phrase` or with an unknown `groupe` is refused. *Rejected*: a fixed right-column line « Bibliothèque d'images » in `menu.ts` conditioned on the tool's entry (the menu would know a tool by name). |
| **AD-menu-3** | **`menu.ts` replaces `items.ts`, and one pure function computes the menu.** `frontend/src/menu.ts` holds `Ligne` (today's `Item` plus `cle`, `bloc: 'outils-univers' \| 'outils-systeme' \| 'univers' \| 'instance' \| 'barre' \| 'arbre' \| 'hors-univers' \| 'compte'` and `phrase?`; `lignesMenu` also takes `client`, the tool's client declaration), the fixed lines (`LIGNES_UNIVERS`: « Base de connaissance », « Cartes », « Médiathèque », « Membres », « Paramètres », « Accès par API », « Historique », « Systèmes de jeu », « Administration », and the search line `recherche`), the tree's lines (`lignesArbre(types)`: « Vue d'ensemble », « Comptes-rendus », the « Lore » types — today's `itemsLore`), the outside lines (`LIGNES_HORS_UNIVERS`: « Mes univers », « Systèmes de jeu », « Administration ») and, moved unchanged, the system spaces' items (`ITEMS_SYSTEME`…, AD-espace-systeme-1). `lignesMenu({ ref, role, mode, groupes, entrees, enregistre })` returns the blocks of E-42 in order, each filtered by today's conditions (`role`, `horsModeJoueur`, `groupe`, `ecranEnregistre`); the components only draw it. The account block is not data of the menu: it reuses today's account menu items (`Compte`). **Proof**: `menu.test.ts`, per role (GM, player, GM in Player mode, instance admin member; the admin with no role gets no menu): the lines, their blocks and order; a tool entry unknown to the client, or with `ligne`, is absent; a line without a registered screen is absent. |
| **AD-menu-4** | **The shell names no address.** `Cadre.tsx`, `Barre.tsx` and `App.tsx` carry no route literal: the breadcrumb (`maillons` and its helpers, unchanged but for the universe crumb, now the button) moves to `frontend/src/cadre/ariane.ts`; the address parsing (`refUniversDeLAdresse`, `sidDeLAdresse`, `adresseUnivers`…) lives in `adresse-univers.ts`; every link target comes from `menu.ts`; the `/` key and the search button read the line `recherche`. The menu, the bar and the tree are components of `frontend/src/cadre/` (`MenuUnivers.tsx`, `BarreHaute.tsx`, `Arbre.tsx`); `Barre.tsx` is the outside frame only, and no file of `frontend/src` keeps the universe's sidebar (`ITEMS_UNIVERS`, `itemsLore`, the `Contenu` inside branch are deleted). **Proof**: `cadre-sources.test.ts` scans the three shell files for a string or template literal beginning with `/` (imports excluded) and finds none, and finds no `items.ts`, `ITEMS_UNIVERS` nor `itemsLore` under `frontend/src`. |
| **AD-menu-5** | **The assistant's button is portalled into the slot it finds.** The assistant's root (`ecrans/assistant.tsx`, still its only mount, E-12) watches the document for `#assistant-bouton` (a `MutationObserver` on `body`, `childList`, `subtree`) and portals its button into the slot while it exists; no slot (broadcast, outside a universe): no button. The panel keeps its own root and position (380 px on the right, full screen below 760 px). **Proof**: screen test: on a sheet and on the « Cartes » gallery the button is the last focusable control of the bar, and it opens the panel. |
| **AD-menu-6** | **The registered addresses are a fixture.** `frontend/src/registre-chemins.json` is the sorted list of `chemin` of `main` at the slice's start; `registre-chemins.test.ts` compares the registry to it. A later slice or epic that adds a screen adds its `chemin` there in the same commit (a removal is a product decision, AD-navigation-univers-10). |
| **AD-menu-7** | **« Nothing is lost » is a fixture of the old lines.** `frontend/src/cadre/lignes-avant.json` holds, per role (GM, player, GM in Player mode, instance admin member, instance admin with no role), the labels and addresses today's sidebar, account menu and universe selector showed for one test world (types enabled, tools « Galaxie », « Concepteur de vaisseaux », the battle map enabled); `menu.test.ts` finds each one in `lignesMenu` ∪ `lignesArbre` ∪ the bar's search ∪ the account block ∪ « Changer d'univers » (by address; « Bibliothèque » is found as « Bibliothèque d'images », same address), and for the admin with no role in the outside lines. **Proof**: the test itself; it fails if a line of the fixture has no address in the new sets. |

**Phone and touch** follow AD-navigation-univers-7: no new breakpoint (760 px only); 44 px targets under `pointer: coarse` and below 760 px; safe areas on the full-screen menu and the drawer.
