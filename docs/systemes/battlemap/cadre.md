# Battlemap — the module, the core, the data

The shape of the tool: one module, three tools, the Rust core, the map document and the tables, the limits, security and tests. Screens and journeys are in the other pages of the subsystem (`docs/systemes/battlemap.md`, « Pages »).

## Shape

- One module `battlemap` in the tool registry (`src/outils/battlemap/`, `modulesActifs()`, registered in every deployment). Three tools, tables prefixed `bm_`, no service of its own: one Node process, one SQLite, one pod. **AD-150 — One module, three tools**:
  - `battlemap/assets` (type *aide*): the library and the art direction. Its entry « Bibliothèque » is in the bar.
  - `battlemap/generation` (type *generateur*, depends on `assets`): absent when `choisirAdaptateur()` says `aucun` (AD-88), decided at each read, never stored.
  - `battlemap/cartes` (type *carte*): composed maps listed in E-10, the editor, play and the display. It uses the library but declares no dependency (`dependances` is empty).
- Hiding `assets` from a role hides the library entry and panel only: maps stay readable, their images being served by `fichierLisible`.
- **Data removal** (D-1 to D-8): the module's `donnees` / `compter` / `effacer` count and delete the `bm_*` rows only, before any library file is touched (so `RESTRICT` is never hit, also at `supprimerUnivers`); library files stay, no managed section is involved. Order: generation's rows first, the table and its owners before `bm_cartes`, the library's rows last.
- Rejected for AD-150: a single tool (generation or the play table could not be disabled alone; generation is optional), and a third `forme` in `cartes` (it would rebuild a foreign-keyed table for no gain, AD-155).
- A composed map is **not** a row of `cartes` (its `forme` stays `illustree` or `graphe`): it is a tool map that E-10 lists through `DeclarationCarte.cartes()` (AD-155).

## Registry settings (E-20)

- `battlemap/cartes`: « Taille de case par défaut » (integer 20 to 300 px, default 70, read at creation only, a map keeps its own); « Jeu à distance » (boolean, default on, universe level only; off: players have no move command, only the GM moves tokens). The switch is saved on the flip and carries the helper « Les joueurs déplacent eux-mêmes leurs pions sur la table. ».
- `battlemap/generation`: none.

## The Rust core

`battlemap-core` (AD-153) is a member of the Cargo workspace of the socle. It owns the map model: the document types, the **commands** and their inverses, validation and limits, snapping and hit-testing, the table module (state, commands, fog, `vue_joueur`) and the player filter (AD-156). The browser draws with Canvas 2D from the document and applies each command locally with the same Wasm; the server loads the same Wasm (`src/outils/battlemap/coeur.ts`, the only loader: one instance, pure functions, no I/O) and runs the same functions on every write. TypeScript has no second implementation of a rule: types are generated from the core.

- Beyond the model, the core exposes `alphaPng(bytes)` (colour type, tRNS or alpha channel of a PNG and a pixel scan) and `detourerFondUni(bytes)` (edge flood removal of a plain background), used by generation (AD-158).
- Rejected: the core drawing everything (the cost of a Wasm raster for no gain at 200 × 200 cells); rules in TypeScript with a Rust copy (two sources of truth).

## The map document

`bm_cartes.document` (AD-154) is one versioned JSON document, at most 2 MB, written by command batches with `version` (optimistic: `conflit` and « Recharger », as sections, AD-59). It holds:

- `calques[]`: id, `nom`, `type` (`sol`, `mur` or `objet`), `visible` (the editor's eye, never read by a player), `verrouille`, `mj_seul`;
- `sols`: per layer, a sparse list of cells with `asset_id`;
- `murs[]`: cell-edge segments with `asset_id`, `porte` and `calque` (a layer of type `mur`);
- `elements[]`: `asset_id`, x and y in cells with a fraction, `rotation` 0, 90, 180 or 270, `miroir`, `echelle`, `calque`, optional `fiche_id`.

It never carries bytes or HTML (names are text). The table state is separate (`bm_tables`): it changes at the pace of play, the document at the pace of preparation. Rejected: normalised tables per floor, wall and element (hundreds of rows per edit, the core would need SQL), and a CRDT (a single GM writer).

## Tables

Every row is in a universe; deleting the universe or the tool's data removes them. The files stay in the media library unless the GM removes them.

| Table | Columns (excluding keys) | Constraints |
|---|---|---|
| `bm_assets` | `id`, `univers_id`, `fichier_id` → `fichiers`, `nom`, `categorie` (`objet`, `vaisseau`, `decor`, `sol`, `mur`), `largeur`, `hauteur` (cells, null for `sol` and `mur`), `vue_dessus` (bool), `tags` (JSON array, at most 10 × 30 chars), `etat` (`valide` or `brouillon`), `cree_le` | `nom` 1–80; footprint 1–20; a file backs one asset only; at most 5 000 per universe; the visibility is that of the file (AD-117), `mj` makes the asset GM-only; `fichier_id` is `ON DELETE RESTRICT` |
| `bm_direction` | `univers_id` (primary), `texte`, `texte_precedent`, `version`, `source` (`mj` or `assistant`), `modifie_le` | `texte` at most 5 000 chars |
| `bm_direction_images` | `univers_id`, `fichier_id`, `legende`, `rang` | at most 8 per universe; `fichier_id` is `ON DELETE CASCADE` |
| `bm_lots` | `id`, `univers_id`, `cree_par`, `etat` (`prepare`, `en_cours`, `termine`), `cree_le`, `modifie_le` | at most one batch not `termine` per universe; a batch is `termine` when every line is `accepte` or `ecarte`; a `termine` batch is never reopened |
| `bm_lots_lignes` | `id`, `lot_id`, `rang` (from 1), `nom`, `categorie`, `largeur`, `hauteur` (1 by default for `objet`, `vaisseau`, `decor`; null for `sol` and `mur`), `indice` (hint, at most 200), `remarque` (at most 500), `etat` (`attente`, `en_cours`, `brouillon`, `echec`, `interrompu`, `accepte`, `ecarte`), `asset_id` (the draft asset, the only link between a line and its asset), `code_echec` | at most 20 lines per batch; `(lot_id, rang)` unique; `code_echec` is a fixed code, never an engine message; `asset_id` is `ON DELETE SET NULL`, `lot_id` `ON DELETE CASCADE` |
| `bm_cartes` | `id`, `univers_id`, `titre`, `visible`, `largeur`, `hauteur` (cells, at most 200), `taille_case` (px of the reference raster, 70 by default), `document`, `version`, `cree_le`, `modifie_le` | `titre` 1–80; `document` at most 2 MB, validated by the core |
| `bm_tables` | `carte_id` (primary, → `bm_cartes` `ON DELETE CASCADE`), `etat` (JSON), `version`, `modifie_le` | one per map; at most 200 tokens; the fog is a bitmap of the map's cells |
| `bm_pions_proprietaires` | `carte_id` (→ `bm_cartes` `ON DELETE CASCADE`), `pion` (token id in `etat`), `compte_id` | `compte_id` is a member of the universe; the owner of a token is read only here; removing a token or resetting the table deletes its rows in the same transaction; a row without a token in `etat` is ignored at read |

Readers and writers (AD-2, no SQL in routes or tools): `src/services/battlemap-assets.ts` (`bm_assets`), `battlemap-direction.ts` (`bm_direction`, `bm_direction_images`), `battlemap-lots.ts` (`bm_lots`, `bm_lots_lignes`), `battlemap-cartes.ts` (`bm_cartes`), `battlemap-tables.ts` (`bm_tables`, `bm_pions_proprietaires`). `battlemap-generation.ts` is the runner and owns the prompt, `battlemap-flux.ts` the in-memory fan-out of the stream, `battlemap-donnees.ts` the data removal.

## Rules of the data

1. Only the GM outside player mode writes a map, the library, the art direction or a batch, and moves any token; a player moves only the tokens of `bm_pions_proprietaires` whose `compte_id` is hers, within the map.
2. A player's read of a map or of the table state is **filtered on the server by the core** (AD-156): GM-only layers and elements, hidden tokens, GM-only assets and everything under the fog are absent; no count says what was filtered. A GM in player mode gets the player view.
3. An `asset_id` or `fiche_id` in a document belongs to the same universe; a `fiche_id` reaches a player only if the sheet is readable (the id is dropped otherwise, AD-64).
4. Removing an asset leaves its references in the documents and in `pions[].asset_id`: the GM sees a placeholder « Asset retiré », players nothing; a visible token whose asset is GM-only shows the players a plain disc with its name. A library file still backing an asset cannot be deleted from E-19 (« Ce fichier est utilisé par la bibliothèque d'assets. »); `bm_assets.fichier_id` is `RESTRICT`, so `bm_*` rows are always deleted before library files (AD-150).
5. A draft asset (`brouillon`) is offered neither by the editor, nor by the assistant, nor to players.
6. `bm_tables.version` and `bm_cartes.version` rise at each accepted write; a write with an older version is refused `conflit`.

## Limits and security

- **AD-163 — Limits**: a map is at most 200 × 200 cells, 5 000 elements, 2 MB of document and 20 layers; at most 200 tokens, 5 000 assets per universe, 25 MB per asset file (library rule), 20 lines per batch, 8 reference images, 5 000 characters of art direction. Checked in the core and answered with fixed codes (`carte_pleine`, `limite_depassee`, `table_pleine`, `bibliotheque_pleine`).
- **AD-164 — Security**: bytes only through `stockage.ts`; assets served by `fichierLisible`; no HTML anywhere in a document; sheet titles of a token are resolved at read under the reader's guards; the stream and the commands carry the session and the universe role read at each request (AD-9); a token owner must be a member (checked on write and on read).
- **AD-162 — Stub**: `KANEVAS_STUB=1` seeds, in « Éneria d'essai » (the universe with a game system), the tool switched on for its system, eleven flat generated PNGs (four objects, three pieces of scenery, three floors, one wall, one GM-only), an art direction with one reference, one composed map « Cantine de la station » (30 × 20) and its table state. `KANEVAS_SANS_SEMIS_BATTLEMAP=1` skips the seed. No live engine is needed by any test. Details: AD-battlemap-assets-4, AD-battlemap-editeur-8, AD-battlemap-table-8.
- **AD-165 — Testing**: core by native `cargo test`; the same fixtures (`battlemap-core/tests/fixtures/`) played through the Wasm loader in `node --test`; services on a temporary database with a role matrix and a secrets search (the bytes of every player answer are searched for each secret string of the fixture); live play with two clients on a test server; screens captured in both themes at 1440, 768 and 390 px.

## Deployment

No pod, port, secret or volume of its own: assets are library files, the engine is the existing Codex adapter. The image carries the Wasm artefact of the socle.
