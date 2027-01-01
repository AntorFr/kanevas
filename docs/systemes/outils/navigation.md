# Navigation of a universe

The universe menu (E-42), the four frames by nature of screen, the annex panel and the shared gestures: needs B-157 to B-174, journeys P-43 to P-49, the screens of the framing, the data note and the framing decisions `AD-navigation-univers-1` to `10`. The menu and the quick opening are detailed in [navigation-menu.md](navigation-menu.md) and [navigation-ouverture.md](navigation-ouverture.md).

## Framing of `kanevas-navigation-univers`

Today a universe has **one flat sidebar** that mixes what a reader browses, what a GM builds and what a table plays, and every new tool adds a line to it. Monsieur designed the replacement in
session (2026-12-10); the epic builds it **on the existing screens**. Four natures of screen, set by the tool and not by the moment of the game: **documents** (jump from sheet to sheet:
the knowledge base), **surface** (stay in a space that wants the whole screen: galaxy and system maps, battle map, ship designer), **object** (stay on one thing and act on it: a ship's board
sheet, tomorrow a character's play sheet), **broadcast** (a screen with no navigation: the table display). The role never changes the frame; it decides which tools one has and what one sees there.
Two floors: **one global way to go from tool to tool**, the same everywhere (the universe menu, opened by the universe's name), and **gestures shared by tools of the same nature**.

Prior art: `origin/epic/kanevas-navigation` (2026-12-09, mockups only, no card in the store) proposed a rail of four « domains »; it is **not taken up** (Monsieur's model replaces it); only its study of comparable tools
(`docs/etude-navigation.md` there: the table and the library are two places; a role-blind structure; keep addresses; teach a regrouping once) informs this framing.

**Accepted by Monsieur on 2026-12-11** (branch at `398f4f31`), with nine decisions that this text now carries: the mockups' look is accepted as the look of the navigation's concepts, not as a detailed vision of each screen; the tree shows the types only; the galaxy's modes are « Explorer | Éditer » with « Voyage » as a command of Explorer; `kanevas-carte-rendu`'s panel of a system stays as it builds it, without the sheet (no annex consultation on its maps for now); on a surface a click selects and the sheet opens by a « Fiche » button in every mode; the sounds' player bar is admitted at the foot of the surfaces temporarily; each line of the instance block keeps today's condition of display; the quick opening reaches tools, sheets and the menu's functions; the object frame is not built in this epic.

### Needs

- **B-157** — Inside a universe there is **no sidebar**. The universe's name (its seal, its name, an arrow) is a button on every screen and opens **the universe menu**, a large menu **identical on every
  screen** of the universe and for every role; only its lines vary with the role. Outside a universe (« Mes univers », « Systèmes de jeu », the admin screens, the system spaces of `kanevas-espace-systeme`) the
  frame is unchanged, and the account stays at the top right.
- **B-158** — **Left of the menu, the tools.** First **the universe's tools**, each a line with a sentence saying what it does: « Base de connaissance » (overview, sheets by type, adventures, reports), « Cartes », « Concepteur de
  vaisseaux » when enabled, « Sons » when `kanevas-sons` is built and the account is a GM, and any later tool; then **the other tools of the system** (generators, game aids; none today). A tool the role cannot use, a
  disabled tool and a tool without a screen are **absent**, never greyed (the rule of today's sidebar); a group with no line is absent.
- **B-159** — **Right of the menu, the rarely used functions**, in three blocks. *For the universe*: « Médiathèque » (E-19), « Bibliothèque d'images » (the asset library, E-25 to E-27, when its tool is enabled and visible),
  « Membres », « Paramètres » and « Accès par API » (the GM, E-4, E-14, E-18), « Historique » (the GM, outside Player mode, E-24), « Changer d'univers » (the account's universes, then « Mes univers »). *For the
  instance*: « Banque de sons » (`kanevas-sons`), « Systèmes de jeu » (E-16), « Administration » (E-5) and the agentic library (`kanevas-agentique`): each line keeps **today's condition of display** (an administrator sees
  the block whole; an account that reaches « Systèmes de jeu » today still reaches it, the block then holds that line alone under the title « Systèmes »). *The account*: the name, the theme (Clair / Sombre / Système),
  « Mon compte » (E-connexion-2), « Mes jetons d'API » (E-23), « Se déconnecter ». The account has **no other place inside a universe**.
- **B-160** — The menu has **no list of recent sheets**, and neither has the quick opening (B-166) when opened empty.
- **B-161** — **Each screen declares its nature** when it registers (`documents`, `surface`, `diffuser` in this epic; the fourth nature, `objet`, is described in the model and registered with its first screen, B-164, AD-navigation-univers-1), in the same place as its address (AD-16): the frame follows, and **no shell file is edited** for a new screen
  or a new tool (AD-121 still holds). A tool declares its menu line (name, sentence, group, roles) in the same place as its icon and visibility; a tool with no declared line is not in the menu.
- **B-162** — **Documents**: a **top bar** — the universe ▾ · the tool · the breadcrumb · the search —, on the left **the knowledge base's tree** (the enabled types — **the types only, as today's sidebar: no sheet under its type**; the open sheet lights its type —, « Comptes-rendus », the
  adventures), the reading column. Moving through sheets stays as close to today as possible: same breadcrumb, same lists, same sheet. The tree belongs to the knowledge base: another tool's documents
  (« Cartes » gallery, « Médiathèque », « Membres », « Paramètres »…) show the top bar and no tree.
- **B-163** — **Surface**: the whole viewport belongs to the surface. Top left, a **floating pill** holding the top bar's content (the universe ▾ · the tool · the search); top right, **the tool's commands**
  (and, for a GM, the Mode MJ / Mode Joueur toggle, the assistant button); the tool's panels **float above** the surface and never push it. Nothing else is drawn but the tool's panels, its banners and the sounds' player bar (B-174; **admitted temporarily** by Monsieur on 2026-12-11: the bar belongs to some screens and is reworked later, outside this epic): no breadcrumb, no sidebar, no margin.
- **B-164** — **Object**: the same top bar as documents, **no tree**; the page is one thing and its actions. **Described in the model, not built in this epic** (Monsieur, 2026-12-11): no existing screen is an object (the ship's board sheet and the
  character's play sheet are not built: out of scope), so the frame is built with its first screen, by the epic that brings it; this epic registers no `objet` nature.
- **B-165** — **Broadcast**: the table display (E-30) has **no navigation, no pill, no assistant**, exactly as today.
- **B-166** — **Quick opening**: the `/` key (outside a field, as today) and a **button** (always present: a tablet has no keyboard) open a search that leads to **a tool, a function of the menu's right column (those the account reaches) or a sheet** (decided by Monsieur, 2026-12-11), from every screen of
  a universe. It lists the menu's lines by name and sheets by title, alias and readable section (the existing search, AD-63; the guards unchanged). On documents the choice **navigates**; on a surface a sheet opens
  **beside**, in the annex panel E-43 (B-167), and a tool or a function navigates. A last line, `Chercher « … » dans tout l’univers`, leads to the full search E-17, which stays as it is.
- **B-167** — **Annex consultation**: on a surface, **a click selects** an element, in every mode and for every role, as it does today for the GM (on the maps of E-11 a player's touch, which opened the sheet, now selects too; and the GM's selection panel there trades its « Ouvrir la fiche » for « Fiche », the whole sheet being « Ouvrir la fiche » inside the panel: one way to a sheet, not two); when the selected element has a readable sheet (a token or element of the battle map, whose existing sheet panel becomes E-43, a pin or a graph node of a map of E-11), the selection carries a **« Fiche » button** that opens that sheet **in a panel** (E-43), without leaving the surface (Monsieur, 2026-12-11: this replaces « clicking an element opens its sheet » of the mandate's letter). Links inside the sheet navigate **within the panel** (with a back arrow of its own); « Ouvrir la fiche » leads to the whole sheet (E-9). An element with no readable sheet has no « Fiche » button and does what it does today.
  **Not on `kanevas-carte-rendu`'s maps for now** (the galaxy E-21 and the system map E-23): its panel of a system or a body stays as it builds it (portrait, « Entrer dans le système »; the double click enters the system), with no sheet and no « Fiche » button (Monsieur, 2026-12-11, for the galaxy; the system map follows, its panels being carte-rendu's too). On those maps a sheet is still consulted beside through the quick opening (B-166).
- **B-168** — **Return**: after « Ouvrir la fiche » from a panel (E-43, opened by the « Fiche » button or by the quick opening on a surface), a visible **« Retour à … »** control in the top bar of the whole sheet — and the browser's back — bring back **the surface the account came from,
  in the state it was left** (view position and zoom, selection, mode, open panels). Content is never kept for that, only the view's state. It works with no keyboard and no swipe gesture (the iPad app wraps the page
  with none, `kanevas-ios`).
- **B-169** — **Prepare / play**: a tool with two uses switches **on the spot**, from one control, and names its two modes: the battle map « Préparer » / « Jouer » (E-28, E-29), the galaxy and system maps
  « Éditer » / « Explorer » (E-21, E-23; the GM; a player has the second only; **reconciled with `kanevas-carte-rendu`'s modes (B-121)**, option chosen by Monsieur on 2026-12-11: « Explorer » is its Consult mode, with its « Voyage » (travel) as a toggle among Explorer's commands; « Éditer » is its Create / edit mode; the switch sits top right with the commands, the pill keeps the top left; the address keeps `?mode=` with the values `consulter`, `voyage`, `edition`, and a player opening `?mode=edition` gets `consulter`); the maps of E-11 have **no pair of modes**: they keep their GM mode / Player mode toggle, which changes what a role sees, not the use (no « Voir » mode that would duplicate it). This epic adds no value to `?mode=`: the galaxy's values are `kanevas-carte-rendu-modes`'s, which also says how they sit beside a GM's `?mode=joueur` on its maps; any other tool's two modes are two addresses (`chemin`, E-28 / E-29). The mode is part of the view's state (B-168). The ship designer has one mode today; the second
  (« À bord », the board sheet) comes with the object frame's first user, outside this epic.
- **B-170** — **Nothing is lost**: every entry the sidebar had (and the account menu, and the universe selector's links) is reachable from the menu, from the knowledge base's tree or from the screen it opened (cross-check in
  `docs/systemes/outils/navigation.md`, « Framing of `kanevas-navigation-univers` »); **no address changes** (shareable links, `[[…]]` links and bookmarks still work) and **every tool and every sheet
  keeps its own address**, so a GM may open several in several tabs.
- **B-171** — **The assistant** (E-12) keeps its panel and its behaviour; its **button moves** from the floating bottom-right corner to **the last control of the top bar (documents) or of the tool's commands
  (surface)**, the same place on every screen of a nature, so that it never covers a surface's panels.
- **B-172** — **Phone and tablet.** Below 760 px: the top bar is the universe ▾ and the tool; the universe menu opens as **one column over the whole screen**; the tree opens as a drawer from a button of the bar; on a
  surface the pill shrinks to the seal and the tool name, the tool's commands fold into one menu, and the panels become **sheets from the bottom**. From 760 px up, on the iPad in both orientations, the frame
  is the desktop's with 44 px targets on a coarse pointer (`@media (pointer: coarse)`, not a width: no new breakpoint, AD-navigation-univers-7), no behaviour that needs hovering, and the safe areas respected (`kanevas-ios` draws the page edge to edge). Dark and light themes everywhere.
- **B-173** — **Room for the trajectory**, built none of it: the GM's session screen, a remote player's seat, a wall or table screen, the play sheet on a phone each take place as **one more tool line**, a screen of
  nature `diffuser`, and the same pill — without editing the shell (B-161).
- **B-174** — The entries that neighbouring epics add find their place **by registration** (B-161): `kanevas-sons` (« Sons », « Banque de sons », its player bar, which stays at the foot of every frame including the
  surfaces), `kanevas-agentique` (the agentic library, the assistant tools), `kanevas-carte-rendu` (its « Plein écran » stays the last of the galaxy's commands but the assistant's button, B-171).

### Journeys

### P-43 — Go from one tool to another (a GM, a player)

Antor, GM, is reading a faction's sheet in the knowledge base and wants the galaxy map; Léa, a player, wants her ship.

- **Step 1** — Antor clicks the universe's name in the top bar (E-42): the menu opens, with the tools on the left (« Base de connaissance » current), the rare functions on the right.
- **Step 2** *(the strong moment)* — He picks « Cartes »; the gallery opens (documents frame, no tree); he opens the galaxy: the screen is now a surface, the pill top left says « Univers ▾ · Cartes ». *(Until slice 3, `-surfaces`, the galaxy opens in the documents frame without the tree: the bar says « Cartes ».)*
- **Step 2 bis** — The assistant's button is the last control of the bar on the gallery and the last of the commands on the galaxy: the same place on every screen of a nature (B-171).
- **Step 3** — Léa's menu holds the tools her role has: « Base de connaissance », « Cartes », and « Concepteur de vaisseaux » while the GM leaves it visible to players (its default; the server lists it, AD-navigation-univers-2); no « Membres », no « Paramètres », no « Historique ». Same menu, fewer lines.
- **Failure paths.** A tool disabled meanwhile: its address answers « Page introuvable. » as today, the menu no longer lists it; tool entries failing to load: the menu shows its fixed lines only (« Base de connaissance », « Cartes », the right column), no tool line and no message — the tools come from the server (slice `-menu`, E-42 states); the universes failing to load: the list in « Changer d'univers » says « Impossible de charger vos univers. » with « Réessayer ».

### P-44 — Read a sheet beside the map, during play (the GM)

Antor plays on the battle map. A player asks about an NPC.

- **Step 1** — He clicks the NPC's token: it is selected, as today; he presses « Fiche » in the selection: its sheet opens in a panel (E-43), the map stays where it is.
- **Step 2** *(the strong moment)* — A link in the sheet to a place navigates inside the panel; the back arrow of the panel returns to the NPC.
- **Step 3** — « Ouvrir la fiche » takes him to the whole sheet (documents, with the tree); « Retour à la battle map » brings the map back, same zoom, same tokens selected, panel closed.
- **Failure paths.** The token has no readable sheet: no « Fiche » button. The sheet was deleted: the panel says « Introuvable. ». A player: only readable sheets, GM blocks removed as on E-9.

### P-45 — Open anything with the keyboard or a tap (a GM, a player)

Antor, GM of « Essai Kanka », reads the sheet « Anse-aux-Sels » while preparing a session and wants the « Cartes » tool, or another sheet, without going through the menu; Léa, a player, does the same on her phone between two turns.

- **Step 1** — On any screen of the universe Antor presses `/` (Léa taps the search button): the quick opening (E-44) appears over the screen, empty: the tools and the menu's functions the account reaches, no recent list.
- **Step 2** *(the strong moment)* — Typing « a » lists the matching tools, menu functions and sheets; Enter on a sheet opens it — beside on a surface, as a page on documents.
- **Step 3** — `Chercher « a » dans tout l’univers` leads to E-17.
- **Failure paths.** No result: « Aucun résultat. » with the full-search line; slow answer: the tools and functions are there at once, the sheets' group shows a waiting bar, Enter already opens the active line; the search fails: « La recherche a échoué. » in place of the sheets, the tools, functions and full-search line still there; a hidden sheet is never listed or counted.
  *(Slice 2, `-ouverture-rapide`: every screen of a universe is in the documents frame until slice 3, so Enter on a sheet opens its page everywhere; « beside » comes with slice 4. Detail: `docs/systemes/outils/navigation.md`, « Screen details for `kanevas-navigation-univers-ouverture-rapide` ».)*

### P-46 — Work in a surface and change mode (the GM, a player)

- **Step 1** — On the battle map editor the whole screen is the map; the pill holds the universe, « Cartes » and the search; the tool's commands sit top right, with the mode control « Préparer | Jouer ».
- **Step 2** *(the strong moment)* — « Jouer » switches on the spot: the commands change, the panels float over the map, the view does not jump. The galaxy and the system map do the same with « Éditer | Explorer » (B-169); the maps of E-11 keep their GM / Player toggle and have no pair of modes.
- **Step 3** — The table display, opened on a second screen, shows nothing but the map (E-30).
- **Failure paths.** A player has no « Préparer »; a map hidden from her answers « Page introuvable. ».

### P-47 — Use Kanevas on a phone or an iPad (any account)

- **Step 1** — On a phone, the top bar shows the universe and the tool; a tap opens the menu on the whole screen, one column: tools, then functions, then the account.
- **Step 2** *(the strong moment)* — On the iPad app (full-bleed page), the pill and the panels stay clear of the notch and the home bar, every target is at least 44 px, nothing needs a hover, and « Retour à … » is a button.
- **Step 3** — A sheet's tree opens as a drawer; a surface's panel rises from the bottom.
- **Failure paths.** A landscape/portrait turn keeps the view's state; the keyboard open on a phone does not hide the quick opening's field.

### P-48 — Reach a rare function and the account (a GM, an administrator)

- **Step 1** — From the menu's right side the GM opens « Membres », « Paramètres », « Accès par API » or « Historique »; the screen opens in the documents frame.
- **Step 2** — Everyone sees « Systèmes de jeu » in the instance block (headed « Systèmes » when it is alone); the administrator (group `parents`) sees « Administration » under it as well. (« Banque de sons » enters this block by registration when `kanevas-sons` is in `main`, B-174; the tester does not look for it before.)
- **Step 3** — The account block: theme, « Mon compte », « Mes jetons d'API », « Se déconnecter »; outside a universe the account is at the top right as before.
- **Step 4** — Antor goes back to « Mes univers » (« Changer d'univers »): the home has no universe menu; he opens his account from the button at the top right, switches to « Clair », and comes back into his universe.
- **Failure paths.** Léa opens a link to « Membres »: « Page introuvable. » in the documents frame, her menu still there, without « Membres ». The administrator who has no role in a universe opens its address: the outside frame, « Page introuvable. », no menu; he manages its members from « Administration ». Teo, who has no role in « Lame d'Ébène » and is not an administrator, opens one of its addresses: the same outside frame, « Page introuvable. », no menu, his account at the top right. The universes fail to load in « Changer d'univers »: « Impossible de charger vos univers. » and « Réessayer », the rest of the menu works.

### P-49 — Work in several tabs, and receive a tool that did not exist (a GM; the product)

- **Step 1** — Antor opens the galaxy in one tab and the knowledge base in another: each tool and each sheet has its own address, the menu is the same in both (B-170).
- **Step 2** *(the strong moment)* — A later epic registers a tool (a line, a nature, its modes): it shows in the menu's left column and in the quick opening, with no edit of the shell (B-161, B-173, B-174); the sounds' player bar stays at the foot of every frame.
- **Failure paths.** A tool registered with no screen answering its address: absent from the menu (B-158).

### Out of scope of `kanevas-navigation-univers`

The tools to come (the GM's session screen, a remote player's seat, dice and the play sheet, a table screen beyond today's display): the frame leaves room, none is built. **A list of recent sheets** (decided). A
**board sheet for ships** and **the object frame** itself (described, built with its first screen). **The annex consultation on `kanevas-carte-rendu`'s maps** (the galaxy, the system map: their panels stay as carte-rendu builds them, for now). **Reworking the sounds' player bar** on the surfaces (admitted temporarily). A **command palette** beyond tools, functions and sheets (no actions: « create a sheet » is not in the quick opening). A change to the system spaces' bar.
Changing a screen's own content: the screens keep what they show, only their frame changes.

## `kanevas-navigation-univers`

**No new entity, column, migration or route for content.** The universe menu reads the registries (the server's tool entries, each with a one-sentence `phrase` and a `groupe` declared by the module, not stored), the quick opening and the annex panel read the existing search and sheet reads under their existing guards (rule 11: no count, no placeholder for what a reader cannot read). The only things kept are in the browser: the view's state of a surface in `history.state` (position, zoom, selection ids, mode, open panels — no content). A tool's `modes` (`cle`, `libelle`, `chemin`, `role`) are declared in the client's registry (`registre.ts`, B-161) with its nature and its icon, not stored; `phrase` and `groupe` are the only two declared on the server side, by the module, and travel with the tool entry the menu already reads. The `history.state` of a surface may be copied to `sessionStorage` for a reload.

## Framing of `kanevas-navigation-univers`

Needs B-157…B-174, journeys P-43…P-49. Direction: `docs/charte.md` (existing tokens, dark and light; the tokens and components that are new are judged by the design-system guardian when each slice is designed, « Components » below).
**Accepted by Monsieur on 2026-12-11** (branch at `398f4f31`); his nine decisions are carried by `docs/systemes/outils/navigation.md` (« Framing of `kanevas-navigation-univers` », first paragraph) and by this section.
**Exploration**: the structure (universe menu, four natures, two floors) is decided by Monsieur's session (mandate letter), so no alternative approaches are explored here; the rail of four domains of the abandoned `epic/kanevas-navigation` is the one alternative rejected (ARCHITECTURE, AD-navigation-univers-1).
The mockups `docs/maquettes/nav-*.html` are painted in the current charter (its tokens, Fraunces, Inter and Newsreader, Lucide icons copied from the existing mockups) and their **look was judged and accepted** by Monsieur (2026-12-11) **as the look of the navigation's concepts** — the frames, the universe menu, the pill, the commands, the shared gestures —, **not as a detailed vision of each screen**: a slice draws its screens in the charter without taking up the mockups' detail, and the mockups are not retouched. Where they differ from this text (the tree shows sheets under their type; the galaxy's panel carries the sheet; the 1100 px threshold), **this text wins**. They share `nav-commun.css` (tokens and the frame's pieces) and `nav-icones.js` (the icon sprite), and every frame answers its own width (container queries on the charter's 760 and 480 px breakpoints, plus 1100 px for the iPad's 44 px targets — a threshold the build does **not** take up: 44 px targets follow `pointer: coarse`, AD-navigation-univers-7), so a window of 1280, 834 or 390 px shows the desktop, iPad or phone form. Captures in `docs/maquettes/captures-nav/`: each mockup in a real window of 1280, 834 and 390 px, dark and light (`nav-<name>-<width>-<theme>.png`); the phone-only states of `nav-telephone.html` count at 390 px. On the galaxy the map stays night-coloured in both themes; the pill, the commands and the panels follow the theme.

> **Decided by Monsieur (2026-12-11), the two choices with `kanevas-carte-rendu`** (`kanevas-carte-rendu-modes`, in build). (1) *Modes of the galaxy*: two modes, « Explorer » (its Consulter) | « Éditer » (its Créer-modifier), and « Voyage » a button among Explorer's commands, all at the top right with the commands; the pill keeps the top left; `?mode=` keeps `consulter`, `voyage`, `edition`. (2) *Click on a system*: carte-rendu's panel stays as it builds it (portrait, « Entrer dans le système »; the double click enters the system), **without the sheet**: the annex consultation does not apply to the galaxy (nor the system map, whose panels are carte-rendu's too) for now; a sheet is consulted beside there through the quick opening only.

### The frames

| Nature | Frame | Used by |
|---|---|---|
| **documents** | top bar (universe ▾ · tool · breadcrumb · search · [Mode MJ/Joueur] · assistant) over the screen; **the knowledge base's tree on the left** for the knowledge base only; the reading column (`main`, 1000 px as today) | the knowledge base and every list or settings screen of the other tools |
| **surface** | the whole viewport; **pill** top left (universe ▾ · tool · search); **commands** top right (Mode toggle, the tool's controls, assistant); the tool's panels float over | the maps and the ship designer |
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
| E-11 Map (illustrated, graph), E-21 Galaxy map, E-23 System map, E-28 Map editor, E-29 Play | **surface** | « Cartes » → the gallery → the map (the gallery lists tool maps and battle maps as today) |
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
| **E-43 Annex panel** | the « Fiche » button of a selected element of a surface that has a readable sheet (a battle map's token or element, a pin or a graph node of a map of E-11), in every mode — a click only selects (B-167); a sheet chosen in E-44 on a surface (the galaxy and the system map included) | the sheet in read form (E-9's, same guards, GM blocks only for the GM), links navigating inside, a back arrow, « Ouvrir la fiche », close | P-44 |
| **E-44 Quick opening** | `/` outside a field; the bar's or pill's search button (the bar's search field is that button) | one field; tools by name, the functions of the menu's right column the account reaches (B-166), sheets by title / alias / section; keyboard (arrows, Enter, Escape) and touch; a last line to E-17 | P-45 |
| **E-45 Character sheet** *(kanevas-personnages)* | the tool line « Personnages » of E-42 (the list of the characters the account reads, then a character); « Ouvrir le personnage » on a linked sheet of the base (E-9, the linked player and the GMs only; built by `kanevas-personnages-gerer`, not by `kanevas-personnages-socle`); E-44 (the tool by its name) | play (rolls, hit points, strain, Effort, charges), level up, equip, the identity, the creation's choices afterwards, the journal, print, delete, the GM's menu, on one page of the **object frame** (B-164, B-190) | P-50, P-51, P-52, P-53, P-54, P-55, P-57 |
| **E-46 Character creation** *(kanevas-personnages)* | « Nouveau personnage » on the characters' list of E-45 (every member) | E-45's page in creation mode (choice 19): the five steps (Attributes, Background, Class, Talents, Finishing) in a bar, the « Création » tab, the sheet's tabs filling live; « Créer » opens E-45 | P-52 |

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

## Framing of `kanevas-navigation-univers`

The universe menu, four frames by nature of screen and the shared gestures, on the existing screens. **No new entity, no migration, no new route for content**: the navigation reads what the services already say (tools' entries, search, sheets).
*Alternatives:* the structure (menu of the universe, four natures of screen) is the owner's decision of the session, not a choice of this framing; the one alternative studied, a rail of four domains with hubs, is rejected for it (its sheet no longer exists, only its survey of comparable tools served). The choices left to the framing (slots, modes, annex gesture) are decided in the AD below, each with its rejection.

Binding sources: Monsieur's session of 2026-12-10 (the mandate's letter) and `docs/systemes/outils/navigation.md` B-157…B-174. Format below: **Binds** / **Prevents** / **Proof**.

| ID | Decision |
|---|---|
| **AD-navigation-univers-1** | **A screen declares its nature at registration.** `Ecran` (`frontend/src/registre.ts`) gains `nature: 'documents' \| 'surface' \| 'diffuser'` (default `documents`); `sansCadre` becomes `nature: 'diffuser'`. `Cadre.tsx` picks one of three frames from it (the fourth nature, `objet`, is described in the model and added to the union with its first screen, by the epic that builds it: Monsieur, 2026-12-11, B-164); the documents frame adds the knowledge base's tree only when the screen declares `arbre: true`. **Binds**: a new screen or tool never edits `Cadre`, `Barre`, `App` (AD-16, AD-121). **Prevents**: a nature table in the shell, a nature derived from the address. **Proof**: a test registers a fake screen of each of the three natures and finds its frame; a source-scan finds no screen address named in the shell. *Rejected*: the nature on the server (it is a presentation fact, not a datum); a frame chosen by the tool only (a tool's gallery is a document, its work space a surface: the frame follows the screen of the tool). |
| **AD-navigation-univers-2** | **The menu is read from registries, not written.** The left column is the universe's tools: the server's `GET /api/univers/:id/outils/entrees` (existing, AD-133; each entry gains a one-sentence `phrase` and a `groupe` `univers` \| `systeme`, declared by the module with its icon and visibility) plus the client's fixed tools (« Base de connaissance », « Cartes », « Sons »). The right column is a fixed list of functions with **today's conditions of display** (role, `horsModeJoueur`, instance group, `mjQuelquePart`). The old rule stays: a line shows only when `ecranEnregistre(chemin)` answers; never greyed. `items.ts` becomes `menu.ts` (same `Item`, plus `bloc`, `phrase`). **Prevents**: a second visibility rule; the menu knowing a tool by name. **Proof**: tests per role (GM, player, GM in Player mode, admin, admin with a role) list the same lines as today's sidebar plus the new tools; a disabled tool is absent. |
| **AD-navigation-univers-3** | **The quick opening composes the existing search.** Lines from the menu's registry (tools and functions the reader reaches: the same lines as the menu); sheets from `listerFiches({recherche})` through the existing sheets route (AD-63: one search, FTS candidates then guards, aliases included). No recents, no actions, no new route, no count of hidden sheets. The result is a list of `{tool}` or `{sheet}`; the frame decides **beside** (surface, object) or **navigate** (documents). **Proof**: a service-level test of the unchanged route with a hidden sheet; a screen test on E-44 keyboard use (`/`, arrows, Enter, Escape). *Rejected*: a command palette with actions (hors périmètre). |
| **AD-navigation-univers-4** | **The annex panel is the sheet's read view in a panel.** It calls the existing `lireFiche` (read form for the viewer, GM blocks only for a GM outside Player mode, links resolved by `resolveurLiens`, AD-100) and adds no route. It opens from the **« Fiche » button of a selection** (a click only selects, in every mode: Monsieur, 2026-12-11, B-167) or from the quick opening on a surface. The id of the element's sheet comes from the surface's own read (`elements_carte.fiche_id` for a map's pins, the node's own sheet id in the graph `lireCarte` returns for a graph node, the battle map's `pions[].fiche_id` for a token and its element's linked sheet for an element), already under the guards; `kanevas-carte-rendu`'s maps (galaxy, system map) get no « Fiche » button for now, their panels stay as that epic builds them. Links inside the panel are caught by the panel and navigate **in the panel** (an in-memory stack, never the address); « Ouvrir la fiche » is an ordinary navigation to E-9. **Prevents**: a second renderer (AD-95); a sheet's content kept outside the panel's life. **Proof**: a route-level test that the panel's read equals E-9's for each role; screen: click (selects, no panel), « Fiche », link, back arrow, « Ouvrir la fiche ». The battle map's existing sheet panel (E-28 / E-29) **becomes** this panel — one panel, its « Ouvrir la fiche » entries renamed « Fiche ». *Rejected*: two sheet panels on the battle map; the click opening the sheet (it already selects and moves, B-167); a sheet inside carte-rendu's system panel (Monsieur kept that panel as built). |
| **AD-navigation-univers-5** | **The return is the browser's history plus the view's state.** `ouvrirFiche(fid, {depuis})` (the one helper that leaves a surface) writes into the current `history.state` the **view's state** the surface publishes through a hook (`useEtatDeVue`: viewport, zoom, selection ids, mode, open panels — **never content**), and the next entry carries `retour: {adresse, libelle}`; the « Retour à … » control and the browser's back both restore it (the surface reads `history.state` at mount; a `sessionStorage` copy keyed by entry guards a reload). The visible control exists because the iPad's web view has no swipe-back (`kanevas-ios`). **Prevents**: keeping a surface mounted behind the sheet; storing anything the reader may not read. **Proof**: a screen test per surface reached by « Ouvrir la fiche » (battle map, map of E-11; the galaxy through the quick opening): act, open the sheet, return, the same view; a reload; a state of a map later hidden is not shown (the surface re-reads under the guards, the state only places the view). *Rejected*: an application-level stack of screens (the address is the state, AD-16). |
| **AD-navigation-univers-6** | **Prepare / play is a tool's declaration.** A tool declares `modes: [{cle, libelle, chemin, role?}]`; the surface frame draws one segmented control from it among the commands (two modes; the galaxy's « Explorer » keeps `kanevas-carte-rendu`'s « Voyage » as a toggle of its own commands, not a third mode of the frame — option chosen by Monsieur on 2026-12-11; `?mode=` keeps `consulter`, `voyage`, `edition`; the slice that moves carte-rendu's segmented selector from the top left of the map to the commands says in its plan how it joins `kanevas-carte-rendu-modes`). Switching is a navigation that **replaces** the entry and carries the view's state (AD-5). A mode a role does not have is absent. The maps of E-11 declare no modes (their GM / Player toggle is the role's view, B-169). This epic adds no value to `?mode=`: the galaxy's are `kanevas-carte-rendu-modes`'s, which decides how they sit beside `?mode=joueur`; any other tool's modes are two paths. **Proof**: tests per tool (battle map, galaxy): GM sees two modes, a player one; E-11 has no mode control. |
| **AD-navigation-univers-7** | **The surface frame is plain CSS over the whole viewport**: `position: fixed; inset: 0` (`100dvh`), the surface under, the pill and the commands as absolutely positioned layers with `env(safe-area-inset-*)`, the tool's panels in the same layer stack (`--ombre-flottant`); keyboard order: pill, commands, panels, surface. The `main.principal` box (1000 px) is not used there. Breakpoints stay the charter's (760 px, 480 px): **no new one** — the 1100 px threshold the mockups use for the iPad's 44 px targets is not taken up (Monsieur's note of 2026-12-11; decided by the mandatary): 44 px targets come from `@media (pointer: coarse)`, which follows the device, not the width (an iPad in landscape is 1180 px or more wide, a desktop window may be narrow). **Proof**: screen captures (dark, light; 1280, 834 and 390 px) and a test that nothing but the pill, the commands, the panels, the banners and the sounds' player bar is drawn over the surface. |
| **AD-navigation-univers-8** | **The assistant's button goes into a slot of the frame.** Each frame exposes a DOM slot (`#assistant-bouton`: last of the bar, last of the commands, in the phone's menu); the assistant's own React root (`ecrans/assistant.tsx`, E-12) portals its button there and keeps its panel. No slot (broadcast, outside a universe): no button, as now. **Prevents**: editing the shell to host the assistant. **Proof**: screen: the button is the last control of each frame and the panel opens over a surface's panels. |
| **AD-navigation-univers-9** | **Outside a universe nothing changes**: `Barre.tsx` survives only as the reduced outside frame (brand, « Mes univers », « Systèmes de jeu », admin) with the account at the top right, and the system spaces keep their own bar (AD-espace-systeme-1). The inside has **no sidebar**: its code is deleted, not hidden. |
| **AD-navigation-univers-10** | **Every address stays**, every tool and sheet has its own (a GM's several tabs): a source-scan test compares the registered addresses before and after (the list of `chemin` of the registry is a fixture). The menu and the panels are state of a page, never of an address. |

**Rejected as a whole**: the **rail of four domains** of `epic/kanevas-navigation` (Monsieur's model has no domains: a menu of tools, frames by nature); keeping the sidebar on documents (decided: a top bar and the tree only);
a recents list; storing the nature or the menu on the server.

**Deployment, security**: none beyond the frontend build; `/api/univers/:id/outils/entrees` stays under the session guard and answers per role (AD-26); no secret, no new storage but `history.state` and a `sessionStorage` copy of a view's state (no content).
Dependencies: none on `main` but the registries; the epics of § « Neighbouring epics » catch up on `main`.
