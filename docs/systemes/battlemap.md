# Battlemap

The battlemap tool (`src/outils/battlemap/`): the asset library, the art direction, image generation, the editor of a composed map, play at the table, distances, its assistant skills and its API, screens E-25 to E-30. A map is a composition of library assets: the image engine makes assets only, never a whole map.

## Pages

| Page | Covers |
|---|---|
| `battlemap/cadre.md` | the module and its three tools, the Rust core, the map document, the `bm_` tables and their rules, limits, security, stub, tests |
| `battlemap/assets.md` | asset library (E-25), art direction (E-26), B-96 to B-98, P-26 |
| `battlemap/generation.md` | batch generation (E-27), the prompt and keying, the engine trial script, B-99 |
| `battlemap/editeur.md` | map editor (E-28), the assistant's tools, skills and blocks, E-10 and E-20 pieces, B-100 to B-104, P-27 |
| `battlemap/jeu.md` | play (E-29), table display (E-30), fog, live stream, remote play, B-105 to B-109, P-28, P-29 |
| `battlemap/api.md` | the tool by token, B-battlemap-api-1 to 3, P-battlemap-api-1 |
| `battlemap/recipes.md` | hand-run recipes in stub mode: asset library, generation, map editor, table, remote play, assistant, battle map by token |

## Needs

B-96 to B-109 are in the pages above. The tool follows the registry:

- **B-110** — The GM enables the tool per universe (E-20), sets who sees it (hiding the library from a role hides its entry and panel, not the maps, which stay readable by whoever sees them), the assistant tools disappear when it is disabled, and « Supprimer les données de l'outil… » counts what it will erase. *(P-26, P-21)*

| Need | Journey | Screens | Page |
|---|---|---|---|
| B-96, B-97 | P-26 | E-25 | assets |
| B-98 | P-26 | E-26, E-12 | assets |
| B-99 | P-26 | E-27 | generation |
| B-100 | P-26, P-27 | E-12 | editeur |
| B-101, B-102 | P-27 | E-28 | editeur |
| B-103 | P-27 | E-12, E-28 | editeur |
| B-104 | P-27 | E-10, E-28, E-29 | editeur |
| B-105 to B-107, B-109 | P-28 | E-29, E-30 | jeu |
| B-108, B-109 | P-29 | E-29 | jeu |
| B-110 | P-21, P-26 | E-20 | this page |
| B-battlemap-api-1 to 3 | P-battlemap-api-1 | E-23 | api |

## Journeys

- **P-26** — Fill a library in the universe's style (`assets.md`).
- **P-27** — Compose a map (`editeur.md`).
- **P-28** — Play at the table (`jeu.md`).
- **P-29** — Play remotely (`jeu.md`).
- **P-battlemap-api-1** — A script plays the battle map without a screen (`api.md`).

## Screens

Addresses: `/univers/:id/outils/battlemap/assets` (tabs `?onglet=direction` and `?onglet=generation`), `/univers/:id/outils/battlemap/cartes/:cid` (editor), `…/:cid/jeu` (E-29), `…/:cid/affichage` (E-30). All follow the charte (`docs/charte.md`, both themes, 1440 / 768 / 390 px); GM-only content uses the amber hatching; touch targets are 44 px on a phone. The screens answer only when the tool is enabled and visible to the role (otherwise « Page introuvable. »).

| Screen | What | Page |
|---|---|---|
| E-25 | Asset library | assets |
| E-26 | Art direction | assets |
| E-27 | Asset generation (tab of E-25) | generation |
| E-28 | Map editor | editeur |
| E-29 | Play (GM view, player view) | jeu |
| E-30 | Table display | jeu |

Other screens carry a piece of the tool: E-10 (« Nouvelle carte » ▸ « Carte composée », composed maps in the list, their deletion), E-20 (the settings of `battlemap/cartes`), E-12 (blocks for the events of the tools, the prefilled request), E-23 (the three tools among a token's permissions), the bar (the « Bibliothèque » entry). Whoever sees what: the GM everything; a player reads the library, plays the tokens that are hers (E-29 player view) and reads E-30; the instance admin and a non-member see nothing.

## Data

The tool's tables are `bm_assets`, `bm_direction`, `bm_direction_images`, `bm_lots`, `bm_lots_lignes`, `bm_cartes`, `bm_tables`, `bm_pions_proprietaires`, detailed in `battlemap/cadre.md` with the map document and the six rules of the data. The entities and who reads and writes them:

| Entity | Related to | Read by | Written by |
|---|---|---|---|
| asset (name, category, footprint, top-down, tags, state) | universe, file | the universe's members (a GM-only file: the GM) | GM; the generation, when a draft is accepted |
| art direction (style text and its previous text, reference images) | universe, files | GM | GM; the assistant on the GM's request |
| asset batch (lines: name, category, footprint, hint, state, draft) | universe, assets | GM | GM; the engine run |
| composed map (title, size, visible, document) | universe, assets, sheets | members, filtered by the core (AD-156) | GM |
| table state (tokens, fog, shared view, token owners) | composed map, accounts | members, filtered by the core | GM; a player for her own tokens |

## Invariants

- The core owns the map model; the server runs it on every write and the browser draws from it (AD-153). TypeScript has no second implementation of a rule.
- The server filters, the browser filters nothing: every player read goes through `vue_joueur`; fog applies to content; no count of what was removed (AD-156, AD-battlemap-table-4).
- Asset bytes go through `ajouterFichier` and `stockage.ts` only; an asset is a library file plus a row; the visibility is deduced from where a file is added, never sent (AD-151, AD-164).
- The services `battlemap-assets.ts`, `battlemap-direction.ts`, `battlemap-lots.ts`, `battlemap-cartes.ts` and `battlemap-tables.ts` are the only readers and writers of their tables; routes and assistant tools carry no SQL (AD-2).
- A map is one versioned JSON document written by command batches, applied whole or refused whole; the table state is separate (AD-154).
- Generation is a sequential server job, one engine at a time, one open batch per universe; a draft is never served to a player, and nothing enters a map before it is accepted (AD-157).
- Live play is an event stream carrying versions only; the client refetches the filtered state (AD-159). The display is a member's screen under the session guard (AD-160).
- A player moves only tokens she owns, with one validator for every move command (AD-battlemap-distance-1).
- The token door and the screen are one registration of the routes; the door adds no filter (AD-battlemap-api-1, AD-battlemap-api-4).
- Limits are checked in the core and answered with fixed codes (AD-163). A tool the caller cannot use answers like an unregistered path (C-5).

AD-150 (one module, three tools) and AD-151 to AD-165 set these rules; the sub-decisions `AD-battlemap-*` refine them. AD-150 is stated in `battlemap/cadre.md`.

## Decisions

AD-150 has no record of its own (the identifier names a decision of the spatial map in `docs/adr/`); its battlemap decision is stated in `battlemap/cadre.md`.

| Record | Decision | Status |
|---|---|---|
| `adr/ad-151-an-asset-is-a-library-file-plus.md` | AD-151 — An asset is a library file plus a row | in force |
| `adr/ad-152-the-art-direction-is-a-plain-text.md` | AD-152 — The art direction is a plain text and files, written by the GM or on his request | in force |
| `adr/ad-153-the-core-owns-the-map-model.md` | AD-153 — The core owns the map model | in force |
| `adr/ad-154-a-map-is-one-versioned-json-document.md` | AD-154 — A map is one versioned JSON document | in force |
| `adr/ad-155-a-composed-map-is-a-tool-map.md` | AD-155 — A composed map is a tool map | in force |
| `adr/ad-156-the-server-filters.md` | AD-156 — The server filters; the browser filters nothing | in force |
| `adr/ad-157-batch-generation-is-a-sequential-server-job.md` | AD-157 — Batch generation is a sequential server job | in force |
| `adr/ad-158-transparent-assets.md` | AD-158 — Transparent assets | in force |
| `adr/ad-159-live-play-through-an-event-stream.md` | AD-159 — Live play through an event stream | in force |
| `adr/ad-160-the-table-display-is-a-member-s.md` | AD-160 — The table display is a member's screen | in force |
| `adr/ad-161-assistant-tools-and-skills.md` | AD-161 — Assistant tools and skills | in force |
| `adr/ad-162-stub.md` | AD-162 — Stub | in force |
| `adr/ad-163-limits.md` | AD-163 — Limits | in force |
| `adr/ad-164-security.md` | AD-164 — Security | in force |
| `adr/ad-165-testing.md` | AD-165 — Testing | in force |
| `adr/ad-battlemap-api-1-one-registration-of-the-routes-two-doors.md` | AD-battlemap-api-1 — One registration of the routes, two doors | in force |
| `adr/ad-battlemap-api-2-the-guard.md` | AD-battlemap-api-2 — The guard: the token's tool, then the tool's availability for the account | in force |
| `adr/ad-battlemap-api-3-the-three-tools-are-offered-on-the.md` | AD-battlemap-api-3 — The three tools are offered on the token screens | in force |
| `adr/ad-battlemap-api-4-what-a-token-door-returns-is-what.md` | AD-battlemap-api-4 — What a token door returns is what the screen returns, filtered by the same code | in force |
| `adr/ad-battlemap-api-5-uploads.md` | AD-battlemap-api-5 — Uploads: the screen's, one file per request | in force |
| `adr/ad-battlemap-api-6-not-carried.md` | AD-battlemap-api-6 — Not carried | in force |
| `adr/ad-battlemap-api-7-listing-the-maps-is-the-one-route.md` | AD-battlemap-api-7 — Listing the maps is the one route added | in force |
| `adr/ad-battlemap-assets-1-module-layout.md` | AD-battlemap-assets-1 — Module layout | in force |
| `adr/ad-battlemap-assets-2-two-new-add-origins.md` | AD-battlemap-assets-2 — Two new add origins | in force |
| `adr/ad-battlemap-assets-3-reads-and-counts.md` | AD-battlemap-assets-3 — Reads and counts | in force |
| `adr/ad-battlemap-assets-4-stub-seed.md` | AD-battlemap-assets-4 — Stub seed (AD-162) | in force |
| `adr/ad-battlemap-assets-5-refusal-codes.md` | AD-battlemap-assets-5 — Refusal codes | in force |
| `adr/ad-battlemap-assistant-1-where-the-tools-live.md` | AD-battlemap-assistant-1 — Where the tools live | in force |
| `adr/ad-battlemap-assistant-2-tools-only-compose-services.md` | AD-battlemap-assistant-2 — Tools only compose services (AD-27) | in force |
| `adr/ad-battlemap-assistant-3-art-direction.md` | AD-battlemap-assistant-3 — Art direction: one step back, with the author kept | in force |
| `adr/ad-battlemap-assistant-4-a-map-is-built-from-assets-that.md` | AD-battlemap-assistant-4 — A map is built from assets that exist | in force |
| `adr/ad-battlemap-assistant-5-skills.md` | AD-battlemap-assistant-5 — Skills | in force |
| `adr/ad-battlemap-assistant-6-events-and-blocks.md` | AD-battlemap-assistant-6 — Events and blocks (AD-76) | in force |
| `adr/ad-battlemap-assistant-7-demander-a-l-assistant.md` | AD-battlemap-assistant-7 — « Demander à l'assistant » | in force |
| `adr/ad-battlemap-assistant-8-stub.md` | AD-battlemap-assistant-8 — Stub (AD-78) | in force |
| `adr/ad-battlemap-assistant-9-tests.md` | AD-battlemap-assistant-9 — Tests | in force |
| `adr/ad-battlemap-distance-1-a-player-s-move.md` | AD-battlemap-distance-1 — A player's move (rule of the core, `table` module) | in force |
| `adr/ad-battlemap-distance-2-jeu-a-distance-is-read-at-each.md` | AD-battlemap-distance-2 — « Jeu à distance » is read at each write | in force |
| `adr/ad-battlemap-distance-3-what-the-player-s-read-says-about.md` | AD-battlemap-distance-3 — What the player's read says about her | in force |
| `adr/ad-battlemap-distance-4-writing-a-move-from-the-player-s.md` | AD-battlemap-distance-4 — Writing a move from the player's device | in force |
| `adr/ad-battlemap-distance-5-tests.md` | AD-battlemap-distance-5 — Tests (AD-165) | in force |
| `adr/ad-battlemap-editeur-1-layout.md` | AD-battlemap-editeur-1 — Layout | in force |
| `adr/ad-battlemap-editeur-2-routes.md` | AD-battlemap-editeur-2 — Routes | in force |
| `adr/ad-battlemap-editeur-3-commands-and-undo.md` | AD-battlemap-editeur-3 — Commands and undo | in force |
| `adr/ad-battlemap-editeur-4-autosave.md` | AD-battlemap-editeur-4 — Autosave | in force |
| `adr/ad-battlemap-editeur-5-reads-filter-and-usage.md` | AD-battlemap-editeur-5 — Reads, filter and usage | in force |
| `adr/ad-battlemap-editeur-6-links-to-sheets.md` | AD-battlemap-editeur-6 — Links to sheets | in force |
| `adr/ad-battlemap-editeur-7-transparent-assets-in-the-core.md` | AD-battlemap-editeur-7 — Transparent assets in the core | in force |
| `adr/ad-battlemap-editeur-8-stub-seed.md` | AD-battlemap-editeur-8 — Stub seed (AD-162) | in force |
| `adr/ad-battlemap-editeur-9-tests.md` | AD-battlemap-editeur-9 — Tests (AD-165) | in force |
| `adr/ad-battlemap-generation-1-layout.md` | AD-battlemap-generation-1 — Layout | in force |
| `adr/ad-battlemap-generation-2-state-machine.md` | AD-battlemap-generation-2 — State machine | in force |
| `adr/ad-battlemap-generation-3-the-runner.md` | AD-battlemap-generation-3 — The runner | in force |
| `adr/ad-battlemap-generation-4-transparency-in-the-batch.md` | AD-battlemap-generation-4 — Transparency in the batch (AD-158) | in force |
| `adr/ad-battlemap-generation-5-spike-page.md` | AD-battlemap-generation-5 — Spike page | in force |
| `adr/ad-battlemap-generation-6-accept-and-visibility.md` | AD-battlemap-generation-6 — Accept and visibility | in force |
| `adr/ad-battlemap-generation-7-restart.md` | AD-battlemap-generation-7 — Restart | in force |
| `adr/ad-battlemap-generation-8-prepared-batches.md` | AD-battlemap-generation-8 — Prepared batches | in force |
| `adr/ad-battlemap-generation-9-stub.md` | AD-battlemap-generation-9 — Stub | in force |
| `adr/ad-battlemap-table-1-layout.md` | AD-battlemap-table-1 — Layout | in force |
| `adr/ad-battlemap-table-2-the-state.md` | AD-battlemap-table-2 — The state (`bm_tables.etat`, version 1 of its own schema) | in force |
| `adr/ad-battlemap-table-3-commands.md` | AD-battlemap-table-3 — Commands | in force |
| `adr/ad-battlemap-table-4-fog-applies-to-content.md` | AD-battlemap-table-4 — Fog applies to content | in force |
| `adr/ad-battlemap-table-5-routes.md` | AD-battlemap-table-5 — Routes | in force |
| `adr/ad-battlemap-table-6-the-stream.md` | AD-battlemap-table-6 — The stream | in force |
| `adr/ad-battlemap-table-7-resize-deletion-visibility.md` | AD-battlemap-table-7 — Resize, deletion, visibility | in force |
| `adr/ad-battlemap-table-8-stub-seed.md` | AD-battlemap-table-8 — Stub seed (AD-162) | in force |
| `adr/ad-battlemap-table-9-tests.md` | AD-battlemap-table-9 — Tests (AD-165) | in force |
