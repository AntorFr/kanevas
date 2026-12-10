# Exploration — global navigation by domains of use (`kanevas-navigation-domaines`)

Status: in progress (draft 7: four approaches sketched, recommendation; draft 6: analysis of the open question for the owner; draft 5: Notion and Linear from text, Owlbear and Discord refused; draft 4: World Anvil, Roll20, LegendKeeper from text sources; draft 3: starting data, sibling epics, first competitors, eneria). The epic stops at mockups submitted to the
owner; building waits for an explicit decision written in the epic's discussion.

## What the epic is asked to rethink

Today a universe has **one left sidebar** (`docs/ecrans.md`, « Navigation »; `frontend/src/items.ts`):
universe selector, search, overview, reports, maps, media library, then « Lore » (one entry per
enabled sheet type, up to 13), then for a GM « Univers » (members, settings, API access, history),
then the account. The brief: organise navigation by **domains of use** — knowledge base,
character and ship creation, running a session (with the players' synchronised screen), dice
from the sheet, battle map… — instead of that single bar, backed by a study of competitors and by
mockups.

Out of scope: the design of the tools themselves (character sheet, session screen, dice, battle
map). Some tools exist in Kanevas, others only as PoCs in `AntorFr/eneria` (read as a source).
Sibling epics: `kanevas-navigation-univers` (the universe menu, built on existing screens) and
`kanevas-navigation` — to be read for overlap before the approaches are fixed.

## Starting data (what the current form takes for granted)

| # | Datum | Today | To confront with the journeys |
|---|---|---|---|
| D1 | Visibility | The bar is permanent on desktop, a drawer under 760 px | Is permanent navigation useful while *running a session* (screen used full-width, at the table)? |
| D2 | Organising axis | By **kind of object** (sheet types, maps, reports) | The journeys are by **activity** (prepare, create a PC, run, consult the lore) |
| D3 | Scope | All items are peers, for every role | A player's activities differ from a GM's; player mode hides GM items |
| D4 | Count | One entry per enabled type, up to 13 + fixed items | Does a flat list scale as tools are added (sounds, battle map, dice, assistant)? |
| D5 | Tools | Tools appear as sheet blocks or as a few items; the assistant is a floating button | Where does a tool living across sheets (dice, ship builder) belong? |
| D6 | Context | The bar does not change with what the user is doing | Should the navigation adapt to the current domain (a session in progress)? |
| D7 | Place | Left, top bar holds only the breadcrumb and mode toggle | Alternatives: top domains bar, bottom bar on phones, command palette |

Each datum must be tied to a journey in the framing before an approach may differ on it.

## Sibling epics (read on their branches, 2026-12-10)

- `epic/kanevas-navigation-univers` (state `arbitrate`, framing only, no code): ends the sidebar. The
  universe name opens a two-column menu (tools of the universe and of the system / rare functions,
  instance admin, account). Four frames by the *nature* of a screen, declared at registration
  (`Ecran.nature`): documents (top bar + knowledge tree), object (top bar), surface (full screen,
  floating pill), broadcast (no navigation). Its owner's model explicitly has **no domains**.
- `epic/kanevas-navigation` (abandoned, study and mockups only): a 64 px rail of four domains
  (Knowledge, Workshop, Session, Universe) with a collapsible 240 px bar per domain, bottom bar on
  phones; the domain is a property of the entry, computed from the address. Its comparison of
  tools served as a source for the previous one.
- Collision to settle before any approach is fixed: all three branches reuse the same identifiers
  (B-157…, P-43…, E-42…). This epic must take the next free ones at framing time, and must say how
  domains relate to `navigation-univers` (laid over its menu, replacing it, or competing with it).
  **Open product question** for the owner, to be prepared as an analysis, not decided here.

## Competitors, by their screens

Only images actually looked at. Captures kept outside the repository in this turn (`/tmp`); to be
re-saved under `docs/maquettes/esquisses/refs/` when the approaches are sketched.

| Product | Image seen | What it does (no conclusion) |
|---|---|---|
| Kanka | Dashboard of a public campaign (`kanka.io/features`); the sidebar editor (`docs.kanka.io … sidebar-setup.png`) | Permanent left sidebar: campaign banner, Dashboard, Bookmarks, then **sections grouped by theme** (World: characters, locations, maps…; Time: calendars, timelines, events; Game: quests…). Top bar: search with `K` shortcut, a 9-dot app grid, avatar. The landing page is a **dashboard of widgets** (player questions, active quests, session notes, map, calendar). The sidebar is **customisable per role** (campaign default, Admin, Guest, Player, custom roles): sections, order, icons, labels, bookmarks; premium feature. |
| Foundry VTT | Annotated player UI (`foundryvtt.com/article/player-orientation`) | **No site navigation: the table is the screen.** Scene canvas full-screen; left: layer controls and tool strip changing with the layer; top-left: scene navigation; right: a **sidebar of nine icon tabs** (chat, combat, actors, items, journals, tables, playlists, compendium, settings), collapsed by default since v13; bottom: macro hotbar and player list. Dice are the chat input with a roll-mode selector. |
| World Anvil | **Documentation text only** (interface guide `worldanvil.com/learn/interface/interface-guide`, community forum); no image looked at | Sidebar + top menu bar + quick-creation buttons; the logo opens a global dashboard; the world name opens a switcher between worlds, characters and campaigns; user folders in the sidebar, drag-and-drop. A late-2025 interface renewal dropped the text descriptions of the old sidebar; users ask for a classic/current toggle (a signal that a terser bar costs discoverability). |
| Roll20 | **Documentation text only** (`wiki.roll20.net/Interface`, `help.roll20.net` « Roll20 Basics »); no image looked at | Four areas: tabletop, left toolbox (cursor tools, GM layers at the bottom), page toolbar (a drawer from the top for scenes), right sidebar with tabs (chat, audio, characters and handouts, settings); the GM sees all tabs, players fewer. Same shape as Foundry: the table is the screen, role changes the tabs (D1, D3). |
| LegendKeeper | **Changelog text only** (`legendkeeper.com/changelog`, 0.12 and 0.18); no image looked at | Left sidebar « project browser » always showing the directory of elements; pages, maps and boards are tab types, so one element holds several tabs; right sidebar of reorderable blocks; since 0.18 a map mode of the sidebar (regions, pins grouped). The sidebar changes mode with the object viewed (D6) but stays one bar. |
| Notion | **Help text only** (`notion.com/help/navigate-with-the-sidebar`); no image looked at | One sidebar of top-level tabs (Home, Inbox, …) each with its own icon and content; user sections (Favorites, Private, Shared, Teamspaces) that collapse; workspace name opens a workspace switcher; the sidebar hides with `cmd/ctrl+\` and resizes by dragging. Mobile not described by the page. A tab-per-purpose bar plus collapsible sections: a flat bar grouped by scope, not by activity. |
| Linear | **Blog text only** (`linear.app/now/how-we-redesigned-the-linear-ui`); no image looked at | The redesign was visual (noise, alignment, density); the team explicitly set navigation *structure* aside as too costly. Nothing usable on grouping or mobile. |
| Owlbear Rodeo, Discord | docs refused (HTTP 403) | Not described. Obsidian Portal not attempted: its documentation is not reachable without an account as far as this turn saw. Said missing, not described from memory. |

Evidence grade: Kanka and Foundry rest on images looked at; World Anvil, Roll20 and LegendKeeper on
documentation text only. The framing must not cite them as seen screens; captures to be fetched
before the approaches lean on them.

Competitor study status: seven products read (two on images, five on text), three said missing. Enough to carry the approaches as *patterns* (grouped sections, role-dependent bars, table-is-the-screen with a collapsed side panel, scope switcher); the mockups must not cite the text-only ones as seen screens.

Reading so far: Kanka groups a flat list into themed sections and lets each role have its own bar
(D2, D3, D4); Foundry drops site navigation while playing and keeps a small tabbed side panel
(D1, D6). Roll20 and World Anvil confirm both patterns (role-dependent tabs; a switcher between worlds, characters and campaigns, which is a *scope* switcher, not a domain one). LegendKeeper adapts its single sidebar to the object viewed. None of the five has a top-level "domain" switcher: domains would be a neutral or a new ground, to be justified by the journeys, not by imitation.

## `AntorFr/eneria` (read as a source, nothing modified)

Stand-alone HTML pages opened by hand, no router, no global navigation, no shared home; a session
sub-summary and the README are the only entry points. What the tools show of their own entry:

| Tool | Entry in the PoC | Navigation form |
|---|---|---|
| Character sheet | `fiches-pj/fiche-ecran.html`, opened as a file | top bar (character picker, New, Open, Print, Save) + tabs (Creation, Sheet, Talents, Psy, Equipment) + edit/print toggle |
| Dice | not a screen: roll buttons inside the sheet, a roll log at the bottom; also in the factions room (« Turn » tab) | embedded in the object that rolls |
| Factions room | `factions/salle-des-factions.html` | top bar, four ARIA tabs, a « players' view » checkbox hiding secrets |
| Galaxy / system map | `carte-interactive/` | floating buttons and a side panel; `?table=mj|joueurs` kept from page to page |
| Ship designer | `vaisseaux/concepteur-de-vaisseaux.html` | top bar of actions, one column of numbered blocks, no tabs |
| Session (GM + players' screen) | `seances/<session>/ecran-mj.html` and `ecran-joueurs.html`, from a session summary | two windows synchronised by `postMessage`; the players' window is full screen with no interface; GM buttons: black screen, loops, cut all, map |
| Battle map | none interactive (printable plans only) | — |

Reading: the PoC's tools are *reached from a session* (GM table → map, dice → sheet) or *from an
object* (sheet → dice, ship → game sheet) more than from a menu; a session is a mode of two
windows, not a place in a menu (D5, D6).

## Analysis for the owner: how do domains relate to `kanevas-navigation-univers`?

**What is missing.** `kanevas-navigation-univers` (framing done, waiting for the owner's look-and-feel
verdict) ends the sidebar and states that its model has *no domains*. This epic is asked for domains.
The two cannot both define the global shell: they must be ordered. This is a product orientation
(what the navigation is), so it is the owner's, not the mandatary's.

**Options.**

- **A. Domains laid over the universe menu.** Keep its frames (documents / object / surface /
  broadcast) and its menu; add domains as the *grouping and entry layer* of that menu (the menu's
  tools grouped under Knowledge, Create, Session) and of the quick-open. No new permanent chrome.
  Cheapest to undo; reuses a framing already reviewed three times; domain stays a property of the
  entry. Risk: domains stay hidden in a menu, so the D2/D6 questions are only half answered.
- **B. Domains replace the menu.** A domain rail or switcher becomes the first level; the frames
  survive only inside a domain. Answers D2/D6 fully, but throws away the sibling's menu and mockups,
  and the abandoned `kanevas-navigation` already explored a four-domain rail without being kept.
- **C. Compete: mock both, owner picks.** Mockups of the sibling's menu and of a domain shell on the
  same screens, compared with the competitor reading. Costs one more set of mockups; leaves the
  sibling's arbitration open until the choice.

**Recommendation: C, built from A.** The competitor study shows no product with a top-level domain
switcher (grouped sections and scope switchers only; table-is-the-screen for sessions), so domains
are a bet, and the owner should compare it with the already-framed menu on the same screens
rather than choose in the abstract. A is the base of the comparison because it costs least to
undo. What carries this: the starting data D1/D2/D6 and the evidence above. Reversed if the owner
wants domains to *replace* the menu outright (B) or drops domains (this epic then stops).

**Practical consequences, whatever the answer.** Identifiers (B-157…, P-43…, E-42…) are reused by
all three branches: this epic takes the next free ones at framing time. Nothing here modifies
`kanevas-navigation-univers`.

## Approaches (draft 7)

Monsieur's instruction of 2026-12-10 21:45: no articulation with `kanevas-navigation-univers` here
(that epic follows its own course; the comparison above stays as a note, not a precondition), at
least three approaches that differ on a starting datum, the current form at par. Four are sketched
on the same two scenes (a character sheet read by the GM; a session in progress with the players'
screen synchronised), in `docs/maquettes/esquisses/` (`*.html` + captures: dark 1280 px, light
1280 px and dark 390 px for the sheet; dark 1280 px for the session). The sketches are rough
structure drawings built from the charte tokens, not finished mockups; the domain names
(Savoir, Atelier, Séance, Univers) are working labels to be checked against the journeys.

| Approach | Differs on | Shape | Captures |
|---|---|---|---|
| **0. Current form** | — | One bar by kind of object, permanent on desktop, drawer on phones; the session would be one more item | `0-actuelle-savoir*.png`, `0-actuelle-seance.png` |
| **A. Domain rail** | D2, D4 | A 64 px rail of domains always visible, then a bar of that domain's entries (collapsible); bottom bar on phones | `a-rail-savoir*.png`, `a-rail-seance.png` |
| **B. Domains on demand** | D1, D7 | No side bar: domain tabs in the top bar, sub-tabs per domain, `Ctrl K` palette; same four domains as bottom bar on phones | `b-barre-haute-*.png` |
| **C. Activity-driven shell** | D1, D6, D5 | The bar offers « Reprendre » (recent) and « Je veux… » (run the session, create a PC, design a ship) before any list of types; entering a session turns the screen into a table: no bar, a folded menu, a right panel of tabs (chat, dice, PCs, notes) | `c-activite-*.png` |

What each shows on the captures looked at:

- **0** keeps 13 type entries plus 4 fixed ones plus 4 GM entries in one list (D4); the session has
  no place of its own.
- **A** makes the domain visible at all times and cuts the list by activity; costs 64 px of width
  permanently, and the Séance domain still shows a bar around the table unless it collapses it.
- **B** frees the width and fits the table-is-the-screen of Foundry/Roll20, but hides the other
  domains behind tabs and a palette (discoverability: the World Anvil signal), and 13 types need a
  « Plus » menu.
- **C** answers D5/D6 best (tools reached from an intent, as the eneria PoC reaches them from a
  session or an object) but is the furthest from any product studied: no competitor organises by
  intent, so it is the riskiest bet and its « Je veux… » list must be kept short.

Limits: the competitor evidence is mostly text (see the grade above); the sketches have no
GM / Player difference yet (D3 is left to the mockups); phone views of the session are not
sketched.

## Recommendation `[À TRANCHER]`

Recommended: **A as the base of the mockups, with C's session behaviour** (when a session starts,
the rail and bar fold away and the table takes the screen, as in Foundry and Roll20), B kept as the
lighter fallback.

- Against what the brief delivers: it names *domains* (knowledge, creation, running a session);
  only A makes them a visible first level, which is what the owner will judge on mockups. B hides
  them, C replaces them with intents.
- The session case (D1/D6) is solved by the competitors the same way everywhere (table is the
  screen, small tabbed panel): taking it from C costs nothing to the rest of A.
- Cheapest to undo among the ones that deliver domains: the domain is a property of an entry
  (as the abandoned `kanevas-navigation` already modelled it); the entries and screens do not move.
- Reversed if: the owner prefers to keep the screen width (B), or an intent-first start (C) after
  seeing the captures; or if the journeys show that a player has too few entries for a rail to pay.

## Next steps (not done yet)

1. Owner reads the sketches and the recommendation, and picks the approach (or a mix).
2. Then the framing: journeys (`docs/parcours.md`), screens with GM / Player states, finished
   mockups in the charte's themes and widths, identifiers taken at the next free number; then
   `relire-cadrage`. The epic stops at the mockups: no breakdown without the owner's written decision.
