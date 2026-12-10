# Exploration — global navigation by domains of use (`kanevas-navigation-domaines`)

Status: in progress (draft 1: starting data only). The epic stops at mockups submitted to the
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

## Next steps (not done yet)

1. Competitors, by their screens: Kanka, World Anvil, Foundry VTT, Roll20, Owlbear Rodeo,
   Obsidian Portal, LegendKeeper, Notion-like tools, and an app shell reference (Linear,
   Discord). Only what an image or a live page shows; a competitor with no accessible image is
   said so.
2. Reading `AntorFr/eneria` for the tools and their entry points.
3. At least three approaches that differ on D1/D2/D6 (always-visible domain rail; on-demand
   domain switcher; context-driven shell), the current form being one of them, sketched in
   `docs/maquettes/esquisses/`; recommendation marked `[À TRANCHER]`.
4. Journeys (`docs/parcours.md`), screens, mockups, then `relire-cadrage`.
