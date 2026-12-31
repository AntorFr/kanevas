# Fiches — Content

The text of sections: Markdown rendered on the server, the GM block and the public copy of a section, `[[…]]` links and their resolution at read time, the view per reader, « Mentionnée dans ». The sheet and its sections are in [fiche.md](fiche.md); search is in [recherche.md](recherche.md).

## Needs

- **B-32** — Any section text is Markdown. When an account saves it, Kanevas displays it formatted (headings, bold, italics, lists, quotes, tables, links, images of the media library) and never interprets HTML typed in the text, which is shown as written. The editor has a preview. *(P-12, P-14)*
- **B-33** — A writer who types `[[` gets a list of the sheets they may read and inserts a link to the chosen one. A reader whose rights cover the target opens it; a link to a sheet the reader cannot see reads like the surrounding text, with no mark; a link whose target does not exist reads as text for a player and « lien cassé » for a GM. In the text of a game-system entry (shared between universes) `[[…]]` stays text. *(P-12, P-14)*
- **B-34** — A GM places a **GM block** in a section (button « Bloc MJ » or the import). Unless the reader is a GM outside Player mode, Kanevas delivers none of it: not on the sheet, not through the assistant, not through search (a word found only in a block does not find the sheet), not through incoming links (a link written in a block does not count), not through the images it holds. A section that contains a block is written by a GM only. A file added from a GM block enters the media library as « Réservé au MJ ». *(P-12, P-14)*
- **B-36** — A sheet shows the sheets that mention it, through a link in a section the reader reads (outside GM blocks unless the reader is a GM) or through a relation the reader reads, and nothing from sheets the reader cannot read (« Mentionnée dans »). *(P-12)*
- **B-43** — Any Markdown text (section, session report, system entry, proposal) holds up to 100,000 characters; beyond that the write is refused. *(P-10, P-14)*

## Journeys

Reading and writing the text of a sheet are steps of P-12 (read the imported collection) and P-14 (maintain the collection), kept in [fiche.md](fiche.md).

## Screens

The text is shown and written on E-9 (sections), E-12 (proposal areas) and E-15 (system entries). A GM block exists on E-9 only. Mockup: `e09-fiche-importee` (`#etat-edition`, `#etat-apercu`, `#etat-liens`, `#etat-joueur`). This page takes precedence over the mockup.

### What is formatted

Paragraphs (a single newline stays a line break), headings `#` to `####`, bold, italic, strikethrough, bulleted and numbered lists, quotations, code, rules, tables, web links (`http`, `https`, `mailto` only, opened in a new tab), media library files (`![légende](fichier:…)`, `[nom](fichier:…)`), sheet links (`[[…]]`) and GM blocks (`:::mj` … `:::`). What stays text: any HTML, an image from another address (its alternative text is shown), a link with another scheme.

| Text | `[[…]]` | Files | `:::mj` |
|---|---|---|---|
| Section (and session report) of a sheet | yes, resolved in the sheet's universe | yes | yes |
| Text of a system entry (E-15) | stays text, no button, no list | stays text | stays text |

A system entry has no `contenu_public`. Subheadings are shifted down so they never rise above the section title (`#` and `##` become the highest subheading level, `###` the next, deeper ones the lowest). A wide table scrolls inside its frame, never the page.

### The editor

Above the text field, a toolbar: « Gras », « Italique », « Lien vers une fiche », « Fichier » and, for a GM, « Bloc MJ »; then the toggle « Écrire / Aperçu » and, below the field, the counter « 12 480 / 100 000 ». Shortcuts: Ctrl/⌘+B, Ctrl/⌘+I, Ctrl/⌘+K (sheet link), Ctrl/⌘+Enter saves, Escape cancels.

- **Preview** renders the same function as reading and replaces the field; the typed text returns with « Écrire ». States: « Aperçu en cours… » (the toggle is disabled), « Rien à prévisualiser. », « L'aperçu n'a pas abouti. Réessayez. » with « Réessayer » (the field is intact; also the message for an expired session or a server refusal); beyond 100,000 characters no call is made and « Erreur : 100 000 caractères au plus. » shows below the field.
- **Who receives the source.** The editing field receives the Markdown source only if the account may write the section; a reading player, or a GM in Player mode, never receives it. In Player mode the toolbar, preview and counter follow the role imitated.
- **Limit.** The ceiling is `MAX_CONTENU_SECTION`, 100,000 characters, read by the screen from `limites.contenuSection` of `GET /api/moi`; the server refuses more with 400 « Contenu trop long : 100 000 caractères au plus. ».
- **E-12.** Above the « Actuel » and « Proposé » areas two buttons « Rendu » (default) and « Source » show the rendering or the raw Markdown of both areas; the choice survives « Appliquer » and « Abandonner ». The conversation thread stays text.

### The GM block

Syntax: a line `:::mj`, text lines, a line `:::`. Everything covered is secret, whatever its form (paragraphs, list, table, quotation).

- A block never opens inside a code block: there `:::mj` is text and therefore not secret. A block never closed covers the text to the end of the section, even when opened in a list or quotation (doubt favors secrecy). A block inside a block: the outermost governs, it ends at the `:::` line that balances the openings met inside. `:::MJ`, `::: mj`, `::::mj` and `:::mj` followed by words are not blocks and are public text.
- **« Bloc MJ »** (GM only, `lock`): with a selection it wraps it with a `:::mj` line before and a `:::` line after (missing newlines added); without a selection it inserts the two lines with an empty line between and the caret on it. It removes nothing: delete the two lines to remove a block. Tooltip « Bloc MJ · entoure la sélection ». The label shows on desktop, only the icon on a phone.
- **Reading.** A GM outside Player mode sees the block hatched in amber, with a rule and the chip « MJ seul » (accessible label « Bloc MJ seul »), at its place in the text. Every other reader, and the GM in Player mode, sees nothing: no gap, no rule; the next paragraph follows the previous one, and the response holds no word of it. A section whose whole text is a block reads « Rien d'écrit pour l'instant. » for a non-GM.
- **Writing.** A player with an audience-based write right sees no « Modifier » on a section that contains a block, and says nothing about why; through the API the answer is 403 « Vous ne pouvez pas modifier cette section. » and nothing is written. A player who writes content containing a block gets 400 « Un bloc MJ ne peut être écrit que par un MJ. » below the field, the text kept (the same for the text of a session report they create). In Player mode the GM has no « Modifier » on screen; what the API accepts from them does not change, the mode restricts reads only.
- **Assistant.** `lire_fiche` and `lire_section` return the public Markdown for a player account and the whole source for a GM account (its catalogue stays the GM's while in Player mode on screen). A player's `modifier_section` and `ajouter_a_section` are refused on a section with a block and on content that contains one, without an event.
- **Search.** A non-GM, or a GM in Player mode, searches the titles and the public text only; a word inside a block returns no sheet. A GM outside Player mode searches the whole text.
- **Import.** `PUT /fiches/:cle` accepts `:::mj` in a section's `contenu`; the public copy is computed in the same transaction; a replay with identical content is `inchangee`.

| | GM | Reading player | Player writing the section | GM in Player mode |
|---|---|---|---|---|
| Sees the block | yes, hatched | nothing | nothing | nothing |
| « Bloc MJ » in the toolbar | yes | no editing | hidden | hidden |
| Writes a section with a block | yes | no | no (« Modifier » hidden, 403) | by the API yes; on screen « Modifier » hidden |
| Writes content containing a block | yes | no | refused (400) | by the API yes |
| Finds a sheet by a word in the block | yes | no | no | no |
| Assistant returns the block | yes | no | no | yes |

### `[[…]]` links

Recognised forms: `[[<id>|<texte>]]` (id an integer ≥ 1) and `[[cle:<clé>|<texte>]]` (an origin key); on write only, `[[<id>]]`. The text is 1 to 200 characters without `]`, `|` or newline. A form that breaks these rules, or sits in a code block or inline code, stays text. In a table cell the same three forms are links, in the header row as in the others ("In a table", below). A `[[<id>]]` without text is rewritten by the service as `[[<id>|<titre courant>]]` before saving, if the author reads the sheet; otherwise the write is refused (400 `lien_illisible`, « Cette fiche n'existe pas ou vous ne pouvez pas la lire. ») and the text stays in the field. A `[[<id>|<texte>]]` whose target is absent or unreadable by the author is saved (the text is the author's; nothing leaks).

*Rendering, decided by the target at read time (never by the `liens` table):*

| Target | GM outside Player mode | Any other reader |
|---|---|---|
| Readable | link (`lien-fiche`, accent colour, thin underline, type icon on hover) | link |
| Unreadable | text only, no mark | text only |
| Deleted | text with a dashed `--danger` underline, tooltip « Lien cassé : cette fiche n'existe plus. » | text only |
| Pending key | dashed `--texte-3` underline, tooltip « Lien en attente : aucune fiche n'a encore la clé « <clé> ». » | text only |

A link written in a GM block exists only for the GM outside Player mode. All links of a text are resolved in one query. The assistant receives `[texte](fiche:<id>)` for a readable target and `texte` otherwise, never an unreadable id.

*In a table.* The `|` of a `[[…|…]]` form belongs to the link and never separates two cells: a row keeps its columns whether the link was typed, chosen in the list, completed from `[[<id>]]` on save, or imported. The form with an escaped bar, `[[<id>\|<texte>]]` or `[[cle:<clé>\|<texte>]]`, is the same link in a table, and only there. The bar is held back wherever the form is written in a row, inline code included, where the form shows as text in one cell. Everything else in a table follows the engine: a `|` outside a form separates cells, and a table without a link form renders as the engine renders it. The link of a cell obeys the table above (rendering by target), counts in « Mentionnée dans », waits for its key and appears in the fingerprint like the link of a paragraph; when Kanevas rewrites one (a bare id, a known key, the import form), it writes the plain bar.

*The list opened by `[[`* (and « Lien vers une fiche », Ctrl/⌘+K) is the `ListeRecherche` component called without a type: a title search over every sheet the account reads, at most 50 rows with their type icon and label. ↑ ↓ select, Enter inserts `[[<id>|<titre>]]`, Escape closes and leaves `[[`. States: « Recherche… » while loading, « Aucune fiche. » when empty, « Impossible de chercher. » with « Réessayer » on error (input kept), the list does not open when the connection is lost, more than 50 matches end with « Affinez la recherche pour voir les autres. », a 120-character title is truncated with « … » and a tooltip.

| Role | `[[` and « Lien vers une fiche » | Reading a link | « Mentionnée dans » |
|---|---|---|---|
| GM outside Player mode | yes | link, broken and pending marked | everything they read, GM blocks included |
| GM in Player mode | hidden | like a player | like a player |
| Player, section they write without a block | yes | link if readable, else text | readable sources outside GM blocks |
| Player, section they do not write or that holds a block | hidden (no « Modifier ») | same | same |
| Player typing a link to a sheet they cannot read | refused (`lien_illisible`) | — | — |
| Instance admin without a role | « Page introuvable. » | — | — |

*Import.* `[[cle:<clé>|<texte>]]` whose key is known in the universe is saved as `[[<id>|<texte>]]`; otherwise it stays as written and a `liens` row waits with `cible_cle`. Creating the sheet that carries the key rewrites the waiting content in the same transaction (`contenu`, `contenu_public`, `liens`) without moving `version` or `modifie_le`. A replay compares the submitted text after resolving known keys, so a resolved link is `inchangee`. The batch counts « liens et références en attente » at closure.

### « Mentionnée dans »

A block of E-9 listing the sheets that cite the open one. One row per source sheet: its title (a link), its type icon and the reason: « lien dans « Histoire » » (the carrying section), the relation label (« Amiral de »), or both separated by « · ». A source counts when its sheet is readable, the section that carries the link or the relation is readable, and, for a non-GM, the link is outside a GM block. A sheet citing itself is not listed. Order: title, then id. The sheet's response carries the first 50 (`mentions`) and `mentionsSuite` (computed from what the reader sees only); `GET /api/univers/:id/fiches/:fid/mentions?apres=<n>` returns the next 50, and « Afficher les N suivants » loads them (disabled « Chargement… » while loading, « Impossible de charger la suite. » with « Réessayer » on failure, disabled when the connection is lost). The block is absent when there is nothing to show. Never a count of hidden items. Natured relations are read in « Fiches liées » ([relations.md](relations.md)); « Mentionnée dans » keeps the links and the free relations.

*Criteria.*
- Given « Port-Sel » whose « Histoire » (read by players) holds a three-paragraph GM block, Léa reads the first and last paragraphs with no extra gap and the response holds no word of the block; Antor in Player mode sees what Léa sees, and back in GM mode the block is hatched with its chip.
- Given a block inside a list, one inside a quotation and a block never closed at the end of the text, nothing they cover reaches Léa. `:::mj` in a code block reads as text.
- Given Léa, a writing player, who types `:::mj … :::` and saves, she reads « Un bloc MJ ne peut être écrit que par un MJ. » and her text is kept; on a section where Antor placed a block, her API write is 403 and her assistant's `modifier_section` answers « Vous ne pouvez pas modifier cette section. » with no event.
- Given a word found only inside a block of « Port-Sel », Léa's search in « Lieux » does not return it; Antor's does; Antor in Player mode does not find it.
- Given an `[[…]]` link from « Port-Sel » to « La Guilde des Brumes » that Léa cannot read, Léa reads plain text; Antor reads a link.
- Given 60 sheets citing « Maître Aldric » that Léa reads, « Mentionnée dans » shows 50 and « Afficher les 10 suivants ».
- Given a « Nom / Rôle / Lieu » table whose first cells hold `[[<id>|Jonas]]`, `[[<id>]]`, `[[cle:<clé>|Jonas]]` and `[[<id>\|Jonas]]`, each row shows its three cells, the link opens the sheet, and the target lists the table's sheet in « Mentionnée dans »; Léa, who cannot read the target, reads « Jonas » and neither the id nor the key, on screen, through the assistant and through the API.
- Given content with `<script>alert(1)</script>` and `<b>gras</b>`, the tags show as text and nothing runs.

## Data

| Table | Columns (excluding keys) | Constraints |
|---|---|---|
| `sections` (content columns) | `contenu` (Markdown source, at most 100,000 characters), `contenu_public` (the source without the lines of the top-level GM blocks), `version` | `contenu_public` is `NOT NULL DEFAULT ''`, so a write site that forgets it shows an empty section to a non-GM: a visible defect, never a leak; "contains a block" is `contenu_public ≠ contenu`, with no column of its own; the ceiling is checked by the service, not by a `CHECK` |
| `liens` | `id`, `section_id`, `cible_fiche_id` (null if pending or broken), `cible_cle` (null unless pending), `texte`, `dans_bloc_mj` | `section_id` → `sections` ON DELETE CASCADE; `cible_fiche_id` → `fiches` ON DELETE SET NULL (a deleted sheet leaves a broken link); `CHECK (cible_fiche_id IS NULL OR cible_cle IS NULL)`; indexes `liens (cible_fiche_id)` and `liens (cible_cle)` |
| `recherche_sections` (FTS5) | `titre`, `contenu_public`, `contenu`; `rowid` = `sections.id` | triggers on insertion, update of `titre`, `contenu` or `contenu_public`, and deletion |

The `liens` rows serve « Mentionnée dans » and the rewrite of pending keys only; they never decide a rendering.

## Invariants

- **One renderer.** `rendreMarkdown` (`services/markdown.ts`, pure, no database access) is the only place Markdown becomes HTML: `markdown-it` with `html: false`, tables and strikethrough, `breaks: true`, links limited to `http`, `https`, `mailto` and sheet links. The preview route (`POST /api/apercu`, `{texte}` → `{html}`, 400 above 100,000 characters, nothing read or written) calls it too, never a second engine (AD-95, AD-113). The container `:::mj` is known only for `nature: 'section'`.
- **One view per reader** (AD-96). Every read of content is a service function `(compte, mode, section)` returning HTML for screens or filtered Markdown for the assistant. For a non-GM or in Player mode the source read is `contenu_public`. A view returns `html` to everyone and the source `contenu` only to someone who may write the section.
- **One public copy** (AD-98, AD-114). `contenuPublic` (pure, from the engine's container tokens) is computed by `insererSection` and `poserContenu` in `services/sections.ts`, which are the only writers of `contenu`; a test scans the code for any other `INSERT INTO sections` or `UPDATE sections SET contenu`. It counts a `:::` line only at the same quote level as the opening, not when indented by 4 or more columns, and not when surrounded by whitespace other than spaces or tabs; it removes whole lines, so it may remove more than the block, never less.
- **Links on read** (AD-116). `resolveurLiens` (`services/droits.ts`) resolves all `[[…]]` of a text for one reader in one query; `rendreMarkdown` takes the resolver in `options.liens` (without it a `[[…]]` stays as written). `nature: 'scenario'` has the links without the container; a system entry has neither. `liens.ts` is the only service that writes `liens` (the data migration of AD-tableau-liens-2 also does, once, when it is applied); `extraireLiens` reads the engine's tokens, never a pattern. `preparerContenu` runs before each write, the import's replay comparison included.
- **Links in tables** (AD-tableau-liens-1). The engine's own table rule cuts the rows; the renderer only hides the bars of the link forms from it, with a mask of the same length, and restores them in the cells. A link of a cell is located in the source by its row and its cell, never by searching for its text, and its extent covers the escaping backslash when there is one. To locate it, `decouperRangee` cuts the row a second time, the way the engine cuts it: the tests of tables with links, replayed at an update of `markdown-it`, cover that second cut.
- **Ceiling** (AD-91, AD-106). One constant `MAX_CONTENU_SECTION`, 100,000, for every Markdown text; the import's JSON body is accepted up to 8 MiB.
- **The assistant** reads through the same view functions as the screens (`'markdown'` form), with the caller's account and no mode.

## Decisions

- **AD-95 — Content is Markdown, rendered on the server.** The Markdown source is stored; one server function renders it as HTML for a reader and mode (AD-96) with `markdown-it`, `html: false`; the product adds the `[[…]]` links (AD-97) and the `:::mj` container (AD-98). The browser inserts the HTML as received and the preview goes through the same function. Rejected: rendering in the browser (it needs the secret or a second server filter that understands Markdown: two engines); a rich editor (a heavy dependency and a document format to maintain); HTML allowed then sanitised (the sanitiser becomes the security boundary).
- **AD-96 — A content view per reader.** Every read is a service function returning HTML or filtered Markdown for the reader; each `[[…]]` is resolved for that reader and each file passes the media library's double guard. Rejected: filtering at write time by audience (audiences are per account; copies multiply).
- **AD-97 — `[[…]]` links.** Stored form `[[<id>|<texte>]]`, text always present; the import writes `[[cle:<clé>|<texte>]]`, rewritten to an id when the key is known and left pending otherwise, then rewritten in the transaction that creates the keyed sheet. Each section write recomputes its `liens` rows. A sheet's key is its readable slug (AD-146). Rejected: linking by title (titles change and are not unique); a phantom sheet created for a pending link (it would appear in lists).
- **AD-98 — The GM block in text.** `:::mj` … `:::` inside the text; the service computes `contenu_public` on every write; the index holds both, a non-GM queries only the public column; a link in a block is marked `dans_bloc_mj`; a section with a block is written by a GM only. Rejected: splitting each block into a GM-only section (fragmented reading); a block per player (a second who-sees-what); an HTML comment (invisible in preview, refused by `html: false`).
- **AD-113 — Markdown rendering, preview and reading.** `rendreMarkdown(source)` is pure; subheadings are shifted down; only `http`, `https` and `mailto` URLs are links, and external links carry `target="_blank" rel="noopener noreferrer"`; every read returns `html` and the source only to who may write; the assistant's read tools go through the same view function. Rejected: a preview computed in the browser; a `format` field per text; returning the source to everyone and hiding it in the browser.
- **AD-114 — The GM block, clarified.** One pure `contenuPublic` function; one write point in `sections.ts`; `contenu_public` `NOT NULL DEFAULT ''`; "contains a block" is `contenu_public ≠ contenu`; `peutEcrireSection` is false for a non-GM on such a section; the reader's view takes `contenu_public` for a non-GM or in Player mode and `contenu` rendered with the container otherwise; the editor's preview takes the context `{nature, univers_id, mode}` and shows a block only to a GM of that universe outside Player mode; the FTS5 column filter `{titre contenu_public}` or `{titre contenu}` wraps the whole query. Rejected: a has-block boolean column (a second truth to keep in sync); filtering only at rendering (search and the assistant read the source); recognising other spellings of the opening line.
- **AD-116 — `[[…]]` links: grammar, rendering by target, rewriting.** The grammar above is recognised through the engine's tokens; `rendreMarkdown` receives a resolver built by the service for the reader; rewriting a pending key is a function of the sections service in the sheet-creation transaction and moves neither `version` nor `modifie_le`. Rejected: deciding the rendering from `liens` (a stale row would decide); a resolution route called by the browser for each link.
- **[AD-tableau-liens-1](../../adr/ad-tableau-liens-1-the-bars-of-a-link-are-hidden-from-the-table-rule.md)** — The bars of a link are hidden from the engine's table rule, in force.
- **[AD-tableau-liens-2](../../adr/ad-tableau-liens-2-one-migration-recomputes-the-links-of-saved-tables.md)** — One migration recomputes the `liens` rows of the tables already saved, in force.
- **AD-100 — Incoming links.** « Mentionnée dans » lists the source sheets of the links and relations that target the sheet, each returned if its carrying section and its sheet are readable and, for a link, outside a GM block for a non-GM; no count; it travels with the sheet, 50 then a next page; indexes `liens (cible_fiche_id)` and `relations (cible_fiche_id)`. Natured relations are read in « Fiches liées » (AD-131). Rejected: a separately maintained backlinks table (it duplicates `liens` and `relations`).
- **AD-91 — Server-side content ceiling.** The `sections` service refuses over-long content on addition and on write alike (400 `invalide`); the value lives in one constant returned by `GET /api/moi` (`limites.contenuSection`), which the screen does not copy. Rejected: an `/api/limites` route (an extra round trip); a configurable limit.
- **AD-106 — Ceiling for all Markdown text: 100,000 characters.** The one constant applies to section and report text, system entries and proposed content; the import's JSON body goes up to 8 MiB. Rejected: splitting long texts on import; no ceiling (content of several MB would block the editor and the index).
