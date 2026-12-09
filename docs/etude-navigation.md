# Navigation study — how comparable tools organise their interface

> Input of the `kanevas-navigation` framing. Sources are public documentation and community
> posts read on 2026-12-09; what could not be read (HTTP 403/404, no result) is marked
> **[unverified]** and carries no weight in the framing. This is a study of *structures*, not
> of looks.

## 1. What each tool does

| Tool | Organising principle | Structure observed | Source |
|---|---|---|---|
| **Roll20** (VTT) | One screen at the table; everything else is a tab | Right sidebar with tabs: Text Chat, Art Library, Journal, Compendium, Jukebox, Collections, My Settings; 4 to 6 shown depending on GM/player; collapsible. The Journal is the "central repository" of characters and handouts. | wiki.roll20.net/Sidebar, Roll20 forum (via search results; page itself returned 403) |
| **Foundry VTT** (VTT) | Canvas + one sidebar of "directories" | Sidebar of tabs per document family (Chat, Combat, Scenes, Actors, Items, Journal, Tables, Cards, Playlists, Compendiums, Settings; Settings is always rightmost); collapsible, tabs can be popped out as windows. GMs hide tabs from players through a module (default hidden: Scenes, Items, Tables, Cards, Playlists, Compendiums). | foundryvtt.com/api (Sidebar, tabs), package `hide-sidebars` |
| **Kanka** (campaign wiki) | One entity model, a configurable sidebar | Sidebar of five sections — Bookmarks, World, Time, Game, Other — plus fixed system links (Dashboard, Relations, Gallery, Recent, Settings). Entity types can be switched off per campaign; premium: custom sections, drag-and-drop, **one layout per role**, empty sections hidden, "layouts never override permissions". Dashboard is separate (premium: several, per role). Campaign switcher moved to the top right in 2023. | docs.kanka.io (sidebar), blog 1.38 |
| **World Anvil** (world-building) | Dashboard + left sidebar of tools | Left sidebar (collapsible) linking "various parts and tools"; a world dashboard reached from the monogram; an Articles & World Manager. A late-2025 redesign drew mixed-to-negative community feedback (requests for the old layout/editor). Widget dashboard claim is single-source **[unverified]**. | World Anvil blog, community suggestions (interface guide itself: 403) |
| **D&D Beyond** | Mega-menu by activity | "New Navigation" released to make *play tools, personal library, game listings* easier to reach; forum split: animated sliding menus judged slower, structure judged more intuitive. | dndbeyond.com roadmap, forums |
| **Shard Tabletop** | Guided tours instead of helper text | 2024 refresh: dark pages, larger text, phone-readable character sheet, tours replacing scattered hints. Top menu Home/Play/Learning/Marketplace. | shardtabletop.com blog |
| **Owlbear Rodeo** | Light table + extensions | Extensions are iframes embedded in the shared space; fancy features are opt-in. Navigation specifics not found **[unverified]**. | extensions.owlbear.rodeo, press |
| **Alchemy RPG** | Storytelling-first VTT | Handouts, music levels, scene backgrounds flipped from one GM surface; GM-side audio. Layout specifics not found **[unverified]**. | press reviews |
| **Demiplane, LegendKeeper** | — | Nothing usable found **[unverified]**. | — |

## 2. Patterns worth carrying

1. **Two modes, not one tree (Roll20, Foundry).** The table (a live canvas) and the
   library (documents) are different places; the sidebar is *the library, kept at hand during
   play*. Neither puts "prepare" and "run" on one flat list.
2. **Navigation by document family (Foundry, Kanka).** Entry points are nouns (Actors, Scenes,
   Locations) — fine for a wiki, but it gives no answer to "what do I do next in my session".
3. **A per-role layout, and permissions win (Kanka).** Same menu structure, different content
   per role; an item the viewer cannot read is simply absent (Kanka hides empty sections —
   the same rule Kanevas applies to hidden sheets: no count, no placeholder).
4. **Hiding what players should not see is an afterthought in VTTs (Foundry needs a module).**
   Kanevas decides it by the role read in `membres`: a structural advantage.
5. **Collapsible, popped-out panels during play (Roll20, Foundry).** Play wants the canvas
   large and a few tools in reach; preparation wants room for a list and a document.
6. **Heavy redesigns are punished (World Anvil, D&D Beyond forums).** Familiar addresses and
   a way to find the old entry points matter more than novelty.
7. **Guided tours rather than helper text (Shard).** Orientation after a regrouping should be
   taught once, not explained everywhere.

## 3. Limits of this study

The two largest VTTs' help pages were not readable from this environment (403/404), so the
Roll20 and Foundry rows rest on API documentation, a community wiki and search summaries.
Structure claims above are reliable at the level of tab families; label-level detail is not.
