# Screens and frames of the navigation

Needs B-157…B-174, journeys P-43…P-49. Direction: `docs/charte.md` (existing tokens, dark and light; the tokens and components that are new are judged by the design-system guardian when each slice is designed, « Components » below).
**Accepted by Monsieur on 2026-12-11** (branch at `398f4f31`); his nine decisions are carried by « Needs and journeys » above and by this section.
**Exploration**: the structure (universe menu, four natures, two floors) is decided by Monsieur's session (mandate letter), so no alternative approaches are explored here; the rail of four domains of the abandoned `epic/kanevas-navigation` is the one alternative rejected (ARCHITECTURE, AD-navigation-univers-1).
The mockups `docs/maquettes/nav-*.html` are painted in the current charter (its tokens, Fraunces, Inter and Newsreader, Lucide icons copied from the existing mockups) and their **look was judged and accepted** by Monsieur (2026-12-11) **as the look of the navigation's concepts** — the frames, the universe menu, the pill, the commands, the shared gestures —, **not as a detailed vision of each screen**: a slice draws its screens in the charter without taking up the mockups' detail, and the mockups are not retouched. Where they differ from this text (the tree shows sheets under their type; the galaxy's panel carries the sheet; the 1100 px threshold), **this text wins**. They share `nav-commun.css` (tokens and the frame's pieces) and `nav-icones.js` (the icon sprite), and every frame answers its own width (container queries on the charter's 760 and 480 px breakpoints, plus 1100 px for the iPad's 44 px targets — a threshold the build does **not** take up: 44 px targets follow `pointer: coarse`, AD-navigation-univers-7), so a window of 1280, 834 or 390 px shows the desktop, iPad or phone form. Captures in `docs/maquettes/captures-nav/`: each mockup in a real window of 1280, 834 and 390 px, dark and light (`nav-<name>-<width>-<theme>.png`); the phone-only states of `nav-telephone.html` count at 390 px. On the galaxy the map stays night-coloured in both themes; the pill, the commands and the panels follow the theme.

> **Decided by Monsieur (2026-12-11), the two choices with `kanevas-carte-rendu`** (`kanevas-carte-rendu-modes`, in build). (1) *Modes of the galaxy*: two modes, « Explorer » (its Consulter) | « Éditer » (its Créer-modifier), and « Voyage » a button among Explorer's commands, all at the top right with the commands; the pill keeps the top left; `?mode=` keeps `consulter`, `voyage`, `edition`. (2) *Click on a system*: carte-rendu's panel stays as it builds it (portrait, « Entrer dans le système »; the double click enters the system), **without the sheet**: the annex consultation does not apply to the galaxy (nor the system map, whose panels are carte-rendu's too) for now; a sheet is consulted beside there through the quick opening only.

### The frames

| Nature | Frame | Used by |
|---|---|---|
| **documents** | top bar (universe ▾ · tool · breadcrumb · search · [Mode MJ/Joueur] · assistant) over the screen; **the knowledge base's tree on the left** for the knowledge base only; the reading column (`main`, 1000 px as today) | the knowledge base and every list or settings screen of the other tools |
| **surface** | the whole viewport; **pill** top left (universe ▾ · tool · search); **commands** top right (Mode toggle, the tool's controls, assistant); the tool's panels float over | the maps (E-11, E-28, E-29; the galaxy and the system map from slice 5) and the ship designer |
| **object** | the documents' top bar, no tree, one thing and its actions — **described, not built in this epic** (B-164) | none; built with its first screen |
| **broadcast** | nothing | E-30 |

**« Retour à … »** (B-168) is the top bar's control after « Ouvrir la fiche » (before the search); it exists on the documents frame only, never on a surface. The player bar of `kanevas-sons` (E-33) stays at the foot of every frame but broadcast (on a surface **temporarily**, Monsieur 2026-12-11: reworked later, outside this epic); the banners (lost connection, Player mode) stay under the top bar, and over a surface they sit under the pill.

### Every current screen: its nature and the menu line that leads to it

(`main` already gives two screens the same number: **E-23** is both the system map and « My API tokens », **E-24** both the generator settings and the History; the table names them by title.)

| Screen | Nature | Reached by (menu line, then…) |
|---|---|---|
| E-1 Home, E-2 Create a universe, E-16 Game systems, E-15/E-40/E-41 system spaces, E-5 Administration, E-23 My API tokens (`/compte/jetons`) | **outside a universe**: unchanged frame, the account at the top right | « Mes univers », « Systèmes de jeu » (universe menu, universe block: « Changer d'univers »; instance block), the account block |
| E-3 Overview, E-8 Sheet list, E-9 Sheet, E-13 Session reports, E-17 Search | documents **with the tree** | tool « Base de connaissance »; the tree; the quick opening; the search of the bar |
| E-10 Maps (gallery) | documents, no tree | tool « Cartes » |
| E-11 Map (illustrated, graph), E-28 Map editor, E-29 Play | **surface** | tool « Cartes » → the gallery → the map (E-28 and E-29: the « Préparer \| Jouer » control) |
| E-21 Galaxy map, E-23 System map | **surface** from slice 5 (`-surfaces-systemes`); until then **documents, no tree**, as built | « Cartes » → the gallery → the map (the gallery lists tool maps and battle maps as today) |
| E-22 Ship designer | **surface** | tool « Concepteur de vaisseaux » |
| E-24 Generator settings (`…/reglages`) | documents, no tree | the galaxy's commands, as today |
| E-19 Media library | documents, no tree | right: « Médiathèque » |
| E-25, E-26, E-27 Asset library, art direction, generation | documents, no tree | right: « Bibliothèque d'images » |
| E-4 Members, E-14 Settings (with « Outils », E-20), E-18 API access, E-24 History | documents, no tree | right: « Membres », « Paramètres », « Accès par API », « Historique » (GM) |
| E-12 Assistant | panel, any frame | the button (B-171) |
| E-30 Table display | broadcast | E-29 « Écran joueurs » as today |
| `kanevas-sons`: E-31 Sounds (universe), the sonothèque (instance), E-33 bar | documents, no tree; the bar is global | left: « Sons »; right, instance block: « Banque de sons » |

Old sidebar entries: « Rechercher » → the bar's search, `/` and E-17 (« Chercher … dans tout l'univers ») · « Vue d'ensemble », « Comptes-rendus », « Lore » types → the knowledge base's tree · « Cartes » → left tool ·
« Médiathèque » → right · « Outils » section → the left tools (a tool the server lists with `horsBarre` stays out, as today, and is reached from « Cartes ») · « Univers » section → right · « Administration » → right,
instance block · the account → right, account block · the selector → « Changer d'univers » · « Mes univers » and « Systèmes de jeu » → right.

### New screens

| Screen | Reached from | Purpose | Journeys |
|---|---|---|---|
| **E-42 Universe menu** | the universe's name, on every screen of a universe (bar or pill) | the tools (left), the rare functions and the account (right); closes on Escape, on a click outside, on a choice | P-43, P-47, P-48 |
| **E-43 Annex panel** (not built yet: slice 4) | the « Fiche » button of a selected element of a surface that has a readable sheet (a battle map's token or element, a pin or a graph node of a map of E-11), in every mode — a click only selects (B-167); a sheet chosen in E-44 on a surface (the galaxy and the system map included) | the sheet in read form (E-9's, same guards, GM blocks only for the GM), links navigating inside, a back arrow, « Ouvrir la fiche », close | P-44 |
| **E-44 Quick opening** | `/` outside a field; the bar's or pill's search button (the bar's search field is that button) | one field; tools by name, the functions of the menu's right column the account reaches (B-166), sheets by title / alias / section; keyboard (arrows, Enter, Escape) and touch; a last line to E-17 | P-45 |

The frames themselves are not screens (no address, no state of their own): they are drawn once (`nav-*.html`), and each existing screen keeps its own states.

### States

**E-42** — *empty*: never (the knowledge base is always there); a block with no line is absent. *loading*: the fixed lines at once, the tool entries when the server answers (corrected for slice 1: « Screen details for `kanevas-navigation-univers-menu` »), the list of universes « … » · *error*: « Impossible de charger vos univers. » + « Réessayer », the rest works ·
*lost connection*: the banner, the menu works from what is loaded · *denied*: on « Page introuvable. » (no universe, no role) there is no universe name, hence no menu: the outside frame · *long content*: an 80-character name is
truncated with « … » and a tooltip, 100 universes scroll in their own list.
**E-43** — *empty*: n/a (opens on a sheet) · *loading*: skeleton of the title · *error*: « Impossible de charger la fiche. » + « Réessayer » · *lost connection*: the sheet already shown stays, the banner · *denied / unknown*: « Introuvable. » ·
*long content*: scrolls in the panel.
**E-44** — *empty*: the tools and functions only · *loading*: tools and functions instantly, a thin indicator for sheets · *no result*: « Aucun résultat. » + the full-search line · *error*: the tools and functions still listed, « La recherche a échoué. » · *denied*: a sheet the reader cannot read is never listed ·
*long content*: titles truncated with « … ».

### Matrix

| Role | E-42 | E-43 | E-44 | Pill / bar |
|---|---|---|---|---|
| GM | tools and functions of its role | sheet with its GM blocks (outside Player mode) | tools, functions of its role and sheets | Mode toggle shown |
| GM in Player mode | exactly a player's (corrected for slice 1: « Screen details for `kanevas-navigation-univers-menu` ») | as a player | the menu lines (E-42: « Membres », « Paramètres », « Accès par API » kept, no « Historique ») and a player sheets | toggle shown |
| Player | the tools she may use; « Changer d'univers », account | readable sheets, no GM block | her tools, her functions, readable sheets | no toggle |
| Instance admin with no role in the universe | the **outside** frame, as today, on every universe address (the old `?type=mj` / `?type=outils` ones included): the universe's own screens (tools, « Paramètres », « Membres ») answer « Page introuvable. » to it, as today; the admin manages members from E-5, never through a universe address | — | — | — |
| Instance admin and member | the instance block in addition | as its role | as its role | as its role |
| Account with no role, not an admin | as the instance admin with no role (outside frame, « Page introuvable. »; slice 1: « Screen details for `kanevas-navigation-univers-menu` ») | — | — | — |
| Table account (E-29 / E-30) | a player (an ordinary member; same reference) | as a player | as a player | as a player; E-30 has no frame |

### Phone and tablet

Below 760 px: the bar is the seal, the tool's name and the search button; E-42 over the whole screen in one column (tools, then functions, then the account), 44 px lines; the tree is a drawer from a button of the bar; a surface's
pill is the seal and the tool's name, its commands one « Commandes » menu, its panels and E-43 **bottom sheets**; E-44 full width at the top. From 760 px (iPad): the desktop frame, with 44 px targets under `pointer: coarse` (no width threshold, AD-navigation-univers-7); E-42 on two columns; the tree
keeps its column (it is a drawer only below 760 px: no new breakpoint); safe areas (`env(safe-area-inset-*)`) apply to the pill, the commands and the floating panels because `kanevas-ios` draws the page edge to edge, with no swipe-back gesture and no assumed keyboard: « Retour à … » and the search button are
buttons. Browser full screen is unavailable in that web view: `kanevas-carte-rendu`'s « Plein écran » already falls back to the container taking the window.

### The assistant

Its button leaves the floating bottom-right corner (B-171). On documents it is the **last control of the top bar** (and on the object frame when it is built); on a surface the **last of the commands**; on a phone it is in the bar / the commands menu. Its panel
(380 px, full screen below 760 px, `docs/charte.md`) is unchanged and opens over the right edge of any frame, above a surface's panels. Broadcast has none.

### Neighbouring epics

`kanevas-sons`: « Sons » (left, GM), « Banque de sons » (right, instance block) and the bar E-33 are lines and a global element by registration; `kanevas-agentique`: the agentic library is a line of the instance block, its assistant tools are
unaffected; `kanevas-carte-rendu`: the galaxy's commands column keeps « Plein écran » last-but-assistant; the epic's own screens register their nature. `kanevas-ios` pins the web version (`KANEVAS_WEB_VERSION`) and adds no
chrome: the frame is the web's only; nothing in it needs the app to change, only the page to honour safe areas. Branches carry colliding identifiers (E-41, B-156, P-42 on `main`): the epic's branch catches up with `main` as they enter.

### Components

New or amended, **to be judged by the design-system guardian before construction** (delegated: the guardian's verdict is reported in each slice's design, not decided here): the universe button (seal, name, arrow), the menu (two columns, blocks, line with its sentence), the top bar variant with search button, the
pill, the tool-commands cluster, the floating panel (annex, tool panels) and the bottom sheet, the quick-opening list, the tree of the knowledge base (the existing sidebar items reused: types only), the mode control (« Préparer | Jouer »),
the « Retour à … » control. Reused as they are: the account menu's items, the theme toggle, the cards, the banners, the assistant panel.

### Mockups

`docs/maquettes/nav-menu.html` (the universe menu, GM and player; one column over the whole screen at 390 px), `nav-documents.html` (the documents frame with the tree — drawn with sheets under their type, which the build does not do: types only —, a tool's documents without the tree — the « Cartes » gallery —, and the object frame, not built), `nav-surface.html` (the galaxy with its pill, commands and legend; the annex panel — drawn inside carte-rendu's system panel, which the build does not do: E-43 opens from a « Fiche » button on the battle map and the maps of E-11 —; the battle map in « Préparer » with the « Fiche » button of the selection; the return; the quick opening over a surface; panels as bottom sheets at 390 px), `nav-telephone.html` (phone-only states: the tree as a drawer, a surface's commands folded into one menu). The iPad form is every mockup at 834 px.

