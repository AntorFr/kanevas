# Needs and journeys of the navigation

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
  « Mes jetons d'API » (E-23), « Se déconnecter ». The account has **no other place inside a universe**.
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
  « Screens » below); **no address changes** (shareable links, `[[…]]` links and bookmarks still work) and **every tool and every sheet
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
  *(Slice 2, `-ouverture-rapide`: every screen of a universe is in the documents frame until slice 3, so Enter on a sheet opens its page everywhere; « beside » comes with slice 4, built since. Detail: « Screens » below)*

### P-46 — Work in a surface and change mode (the GM, a player)

- **Step 1** — On the battle map editor the whole screen is the map; the pill holds the universe, « Cartes » and the search; the tool's commands sit top right, with the mode control « Préparer | Jouer ».
- **Step 2** *(the strong moment)* — « Jouer » switches on the spot: the commands change, the panels float over the map, the view does not jump. The galaxy and the system map do the same with « Éditer | Explorer » (B-169); the maps of E-11 keep their GM / Player toggle and have no pair of modes.
- **Step 2a** *(slice `-surfaces`)* — From « Cartes », the GM opens an illustrated map (E-11): it fills the screen, the pill reads « Cartes · <title> », « Ajouter une fiche » and « Panneau » are top right; the floating panel is open, its tabs holding what the page listed under the map (« Sur la carte », « Texte », « Propriétés »), and « Panneau » closes it to see the whole map. Léa opens the same map: « Panneau » only, no « Propriétés ». The GM then opens a graph map (E-11 without a background): its nodes and links fill the screen, the panel's first tab is « Liens », there is no « Fond ».
- **Step 2b** *(slice `-surfaces`)* — From the ship designer's list, Léa opens one of her designs (E-22): the workshop is the surface, « Résultats » floats at the right, « Conceptions » brings her back to the list, which is a documents page.
- **Step 3** — The table display, opened on a second screen, shows nothing but the map (E-30).
- **Failure paths.** A player has no « Préparer »; a map hidden from her answers « Page introuvable. ». « Jouer » pressed while a write is refused or the server is unreachable stays on « Préparer », with the editor's alert or its « Enregistrement impossible, nouvelle tentative… » banner, or, with nothing left to send, the frame's « Connexion perdue » banner; a new press tries again (after a refused write, the next press leaves: the gesture is already rolled back). A server error or a missing code file alone keeps « Préparer » with no message; after a deployment the page must be reloaded (AD-surfaces-9). On E-29, a lost connection shows one sign under the pill (« Connexion perdue. » for the GM, « Reconnexion… » for the others), the map stays.

### P-47 — Use Kanevas on a phone or an iPad (any account)

- **Step 1** — On a phone, the top bar shows the universe and the tool; a tap opens the menu on the whole screen, one column: tools, then functions, then the account.
- **Step 2** *(the strong moment)* — On the iPad app (full-bleed page), the pill and the panels stay clear of the notch and the home bar, every target is at least 44 px, nothing needs a hover, and « Retour à … » is a button.
- **Step 3** — A sheet's tree opens as a drawer; a surface's panel rises from the bottom.
- **Failure paths.** A landscape/portrait turn keeps the view's state; the keyboard open on a phone does not hide the quick opening's field.

### P-48 — Reach a rare function and the account (a GM, an administrator)

- **Step 1** — From the menu's right side the GM opens « Membres », « Paramètres », « Accès par API » or « Historique »; the screen opens in the documents frame.
- **Step 2** — Everyone sees « Systèmes de jeu » in the instance block (headed « Systèmes » when it is alone); the administrator (group `parents`) sees « Administration » under it as well. (« Banque de sons » enters this block by registration when `kanevas-sons` is in `main`, B-174; the tester does not look for it before.)
- **Step 3** — The account block: theme, « Mes jetons d'API », « Se déconnecter »; outside a universe the account is at the top right as before.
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

