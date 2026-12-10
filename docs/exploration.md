# Exploration — global navigation by domains of use (`kanevas-navigation-domaines`)

Status: in progress (draft 3: starting data, sibling epics, first competitors, eneria). The epic stops at mockups submitted to the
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
| LegendKeeper | Landing images only (artwork, no interface) | Not usable: no interface image accessible this turn; not described from memory. |
| World Anvil, Roll20, Owlbear Rodeo, Obsidian Portal, Notion-like, Linear, Discord | none accessible this turn | To be redone next turn, or said missing. |

Reading so far: Kanka groups a flat list into themed sections and lets each role have its own bar
(D2, D3, D4); Foundry drops site navigation while playing and keeps a small tabbed side panel
(D1, D6). Neither has a "domain" switcher at the top level.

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

## Next steps (not done yet)

1. Remaining competitors, by their screens (Kanka and Foundry done above): Kanka, World Anvil, Foundry VTT, Roll20, Owlbear Rodeo,
   Obsidian Portal, LegendKeeper, Notion-like tools, and an app shell reference (Linear,
   Discord). Only what an image or a live page shows; a competitor with no accessible image is
   said so.
3. At least three approaches that differ on D1/D2/D6 (always-visible domain rail; on-demand
   domain switcher; context-driven shell), the current form being one of them, sketched in
   `docs/maquettes/esquisses/`; recommendation marked `[À TRANCHER]`.
4. Journeys (`docs/parcours.md`), screens, mockups, then `relire-cadrage`.
