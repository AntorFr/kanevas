# Kanevas as the source: reads, fingerprints, targeted writes, export

Part of [API](../api.md). Kanevas holds the truth (AD-138). The tools around it — an import script, an agent working with the GM — remember what they sent; Kanevas tells them that something moved, lets them write one thing at a time, and refuses a write made on a stale read. The batches and the whole-sheet `PUT` are in [import](import.md); tokens in [jetons](jetons.md).

## Reads

All reads are under the token routes of [the API page](../api.md), need the `contenu` permission and read as the token's account (AD-144): a player's token reads what that player reads, GM blocks never reach it, and one 404 covers unreadable, unknown and foreign. A page holds a thousand rows by id, cursor `?apres=<id>`, response field `suivant`.

| Route | Gives |
|---|---|
| `GET /fiches` (`?apres`, `?depuis=<date>`) | the universe's sheets: `{id, cle \| null, creee_via, type, titre, empreinte, empreinte_entete, modifie_le}`; `creee_via` is `import` or another origin, so « born in Kanevas » is every value but `import` (B-105) |
| `GET /fiches/:cle`, `GET /fiches/id/:id` | one sheet in import form, by key, former key (answered under the current key) or id: the header fields (typed ones, the fields its type carries in its charge — an adventure's `statut`, the mark `disparu` —, PJ, creation date), its sections (key, title, Markdown content, audience, keys of the joined files, managed by a tool or not, fingerprint), the relations of its sections (id, section, target, nature, qualifier, fingerprint), the sheet's fingerprint and its header fingerprint (B-106) |
| `GET /fichiers` (`?apres`) | the media library's files: id, origin key or none, name, visibility, size, SHA-256, fingerprint (B-90) |
| `GET /fichiers/:cle/contenu` | a file's bytes, under the file's visibility; the key is the script's or, when all digits, the file's id |
| `GET /cartes` (`?apres`) | the universe's maps: id, origin key or none, title, form, visible, attached sheet, text, background SHA-256 (null without a background), fingerprint (B-90) |
| `GET /historique` (`?fiche`, `?compte`, `?jeton`, `?action`, `?depuis`, `?apres`) | the history of the universe, for a token whose account is the universe's GM (403 for a player's token); in a line, `compte.username` is the displayed name, not the login (AD-connexion-4) |

`?depuis` that is not a date is 400 `invalide`, `champ: depuis`. The content is in **import form**: a link or a file whose target has an origin key is written with that key (`[[cle:…|…]]`, `fichier:cle:…`); a target without a key keeps its id.

The **date of last change** of a sheet (`modifie_le`) moves on every write to anything its read returns — header, sections, relations, aliases, labels, parent, illustration, joined files —, whoever writes; a false alarm is allowed (a waiting link that resolves), a missed change is not. A sheet deleted in Kanevas is found by comparing ids with the list: no tombstone exists.

## Fingerprints

A fingerprint is the SHA-256 (hex, first 32 characters) of the canonical JSON (keys sorted, no spaces) of what the read returns (AD-139), computed at read time by `services/empreintes.ts`, never stored and never `modifie_le`. It exists per section, relation, sheet (and its header alone, `empreinteEnTete`), map and file; the rules are in AD-139. It changes when, and only when, something the read returns changes: a waiting link that resolves does not change it. A script compares the fingerprints of its last run with the lists, reads what moved, and carries it where it belongs.

## Preconditions

Every import write may carry `If-Match: "<fingerprint>"` (AD-140): the fingerprint of the object written — a section, relation, map or file: its own; the **header fingerprint** for a `PATCH` of a sheet, so a moved section does not block it; the sheet's for a whole `PUT`. If it is stale the answer is **412** `empreinte_perimee`, nothing is written, the batch counts the refusal with its key and « modifiée depuis la lecture ». A write without the header applies: last writer wins, so a script that wants safety sends it. Adding a relation takes none (an identical one is `inchangee`). `If-None-Match: *` on a creation makes it create-only: a 412 when the key, or a former key, exists, so a script never overwrites a sheet born in Kanevas that took the same key. Rights are checked first, then the precondition, inside the write's transaction. Every write answers with the new fingerprints, so a script chains its writes without rereading.

## Targeted writes

Each is one call, one transaction, through the existing services (AD-141); each accepts `?lot=` and the precondition.

| Route | Writes |
|---|---|
| `PATCH /fiches/:cle` | **only the header fields sent**: title, type, sub-type, PJ, parent (key), aliases, labels, illustration, creation date, and the `charge` fields of its type (an adventure's `statut`, « disparu »); the others stay (B-107) |
| `PUT /fiches/:cle/sections/:scle` | create or rewrite one section: `{titre, contenu, joueursLisent, joueursEcrivent, fichiers?, position?}` (B-108) |
| `DELETE /fiches/:cle/sections/:scle` | delete one section, its relations and its file joins; the files stay in the media library (B-108) |
| `POST /fiches/:cle/relations` | add relations; the answer returns each relation's `id` (B-109) |
| `PATCH /relations/:rid` | change `nature` and `qualificatif` of the relation the read named by id (B-109) |
| `DELETE /relations/:rid` | remove it (B-109) |

Every section has a key (generated at creation, stable across renames), so any section is addressable; a section managed by a tool is refused (`section_geree`). A `parent` that is unknown or would make a cycle is a counted 400 `invalide`, `champ: parent`, nothing written. Nothing is removed by omission: a whole `PUT` writes what it carries and leaves what it does not name (B-111); removal is a targeted gesture or a `DELETE` of a sheet.

## Export

`GET /export` (AD-148, AD-export-1) streams NDJSON from one snapshot, so a copy never mixes two instants (B-92): `entete`, then every `fiche`, `fichier` and `carte` line in the read forms above, then `fin` whose `lignes` counts what was written; a stream without `fin` was cut. `?depuis=<date>` keeps the sheets changed since a date (files and maps are always all listed); `?empreintes=1` gives the fingerprint list alone. A `lecture` token suffices. A file's bytes are downloaded apart, one by one, with `GET /fichiers/:cle/contenu`.

## Needs

- **B-90** — A script reads the media library's files and the universe's maps, a thousand at a time, with fingerprints.
- **B-91** — A replay of a file writes only the fields it sends; a file's visibility is `joueurs` at creation only, so a file reserved to the GM never reopens by omission.
- **B-92** — A script exports a whole universe in one call, one line per sheet, file and map, as at one instant, closed by a line that counts the lines.
- **B-105** — A script reads the list of the universe's sheets with id, key, origin, type, title, fingerprint, header fingerprint and date of last change, only those changed since a date, in a stable order.
- **B-106** — A script reads one sheet by key or id in import form with fingerprints.
- **B-107** — A script changes only the header fields it sends.
- **B-108** — A script creates, rewrites or deletes one section named by its key; a section managed by a tool is refused with its code.
- **B-109** — A script adds, modifies or removes one relation, named by the id the read gave.
- **B-110** — Every import write may carry the fingerprint the script read; a stale one is refused (412) and counted; creation may require a new key.
- **B-111** — Nothing is removed by omission.

## Journey

**Bring Kanevas up to date from the Éneria base** (Monsieur, GM, a Saturday, Mac).
1. The script opens a batch (`POST /lots`), reads the lists of sheets, files and maps and compares each fingerprint with the one it kept at its last run. A file sent again without its visibility keeps the one Kanevas holds.
2. A sheet whose fingerprint moved: the script reads it, sees what the GM changed in Kanevas (« Velarion LUMA-7 » renamed, its Description rewritten), and tells Monsieur, who carries it into the base. A sheet born in Kanevas is listed too, with its key, marked « née dans Kanevas »; a sheet missing from the list was deleted (its line is in the history).
3. For what changed in the base, the script writes only that: a renamed header field (`PATCH`), the section « Relations » deleted on 130 sheets, a relation whose nature changes — each with the fingerprint it read.
4. A write refused because the sheet moved meanwhile: the script reads it again and retries, or leaves it to Monsieur. Nothing was written.
5. The 17 « map » sheets of the base become maps (`PUT /cartes/:cle`), each attached to its place, ship class or adventure, with its caption as text; the batch is closed and E-18 shows its counts, maps included. *Failure*: a background over the instance's limit is refused with its key, the rest goes on.

## Rules

1. The fingerprint is computed at read time from what the read returns; no write path keeps a version counter for it.
2. Every write of the token API is a call to the services of the screens' writes under the token's account and the guards of AD-jetons-1; the precondition never replaces a right.
3. The history line of a write names the token and the batch (origin `import` or `mcp`); the history itself belongs to the sheets subsystem.
4. The export holds no rule of its own about what a reader sees.
5. The MCP door (`/mcp`) is the assistant's tool catalogue behind the same guard and the same preconditions; its tools are in the assistant subsystem.
