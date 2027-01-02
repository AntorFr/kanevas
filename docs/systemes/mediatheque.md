# Médiathèque

Files of a universe: the media library E-19 (`services/fichiers.ts`, `ajouterFichier`, `fichierLisible`), storage on the volume (`services/stockage.ts`), attachments and illustrations of sheets, the size setting `fichiers_max_mo`, and the image engine (`services/images/`, `codex` adapter, `generer_image`).

## Pages

| Page | Covers |
|---|---|
| [fichiers.md](mediatheque/fichiers.md) | The media library E-19 and its picker, the « Pièces jointes » block of E-9, the two ways to add a file, reserving and deleting a used file, the import of files, P-16, the tables `fichiers`, `fichiers_sections`, `fichiers_attente` |
| [illustrations.md](mediatheque/illustrations.md) | A sheet's illustration, the card grid of E-8, the illustration in the E-9 header, the universe cards of E-1, the demo illustrations of the stub seed |
| [images.md](mediatheque/images.md) | Size and placement of an image in a text (E-taille-1), the image attached by the assistant (the « Image attachée » block of E-12) |
| [pellicule.md](mediatheque/pellicule.md) | The film strip block of a text: notation, viewer (E-pellicule-1), editor button and multiple picker (E-pellicule-2) |
| [moteur-image.md](mediatheque/moteur-image.md) | The `GenerateurImage` port and its adapters, the `generer_image` tool, connecting the engine from the administration screen (E-5) |
| [recipes.md](mediatheque/recipes.md) | Hand-run recipes in stub mode: image size, media library, image engine connection, image by the assistant |

## Needs

- **B-24** — When an account writing a section drops a file onto it (E-9), in one action it becomes a section attachment: a media library file referenced by the section, its visibility following where it was added (« Réservé au MJ » inside a GM block or in a section not all players read). A file is served only through a route that rechecks permissions. *(P-3, P-7)*
- **B-25** — When a GM asks the assistant (E-12) for a section image, the image is generated and attached in one action; a failure attaches nothing. *(P-3)*
- **B-30** — A GM sets, replaces or removes a sheet's **illustration** (a PNG, JPEG, GIF or WebP image only, from its header, E-9); anyone who sees the sheet sees it at the top and as a thumbnail in the type's list (E-8), where a sheet without an illustration has a drawn fallback thumbnail; a player cannot set it, and anyone who cannot see the sheet gets nothing from it (its address responds like an unknown address). *(P-3, P-6)*
- **B-44** — Every file on a sheet (its illustration, a section attachment, an image or file link in a text) is a file in the universe's **media library** (B-53), **referenced**, never copied. A reader sees it if both the container (the section and, within a GM block, the block) **and** the file are accessible; if the section is accessible but the file is not, « Image réservée au MJ. » (« Fichier réservé au MJ. » for a document) takes its place; a file within a GM block disappears with the block. The illustration follows the same double guard (sheet and image). *(P-12, P-16)*
- **B-53** — Each universe has a **media library** (E-19) holding **all** its files, images (PNG, JPEG, GIF, WebP) and documents (PDF and any other file), each with its **visibility**, « Visible des joueurs » (the default) or « Réservée au MJ ». A GM adds files, changes their names and visibility, deletes them; any member sees the accessible files there (a player: the player-visible ones, and those they added), filtered into **« Images »** or **« Documents »**, and for each the sheets **they read** that use it. *(P-16, P-10)*
- **B-54** — When a GM deletes a file in use (E-19), Kanevas asks for confirmation listing the sheets using it; afterwards those sheets stop showing it (« Fichier supprimé de la médiathèque. » for a GM, nothing for a player). When a GM makes a file GM-only while it is used in a player-readable section (E-19, or the attachment menu on E-9), Kanevas likewise warns them, listing those sections. *(P-16)*
- **B-55** — An account writing a section puts a file there through **two paths**, on E-9 (when editing, from the toolbar, or through « Joindre un fichier » in the « Pièces jointes » block): (1) **add a file** from their device, in one action: the file enters the library **and** integrates into the sheet (image in text, section attachment, or illustration for a GM); its visibility **follows where it is added**; (2) **choose from the library** a file they see, through the picker: its visibility does not change. Whoever added a file **always sees it**, in the library and on the sheet. If the inserted file is GM-only while the section (or the sheet, for an illustration) is player-readable, the editor warns: « Ce fichier est réservé au MJ : les joueurs qui lisent cette section ne le verront pas. » *(P-16, P-3, P-7)*
- **B-56** — The import API pushes files into the library, images and documents, with an origin key and an explicit visibility (« Visible des joueurs » by default), then sheets reference them; exported files unused by any sheet enter it too. The script **must** send « Réservée au MJ » for a file the source only uses in GM content. *(P-10)*
- **B-taille-1** — When a GM, or a player who may write a section, has an image in its text (`![…](fichier:N)`, E-9), they set its **size** (small, medium, large) and its **placement** (left or right with the text wrapping it, or centred without wrapping) from the editor's « Image » button. In reading the image shows at that size and placement, on desktop and on a phone where it stays a readable centred block; an image with no setting shows with none. The setting is the image's Markdown title (`"moyen-droite"`), so the import and the export carry it as text. *(P-12)*
- **B-pellicule-1** — When a text holds several images, its author (a GM, or a player who may write the section) can put them in a **film strip** (« pellicule ») instead of stacking them: from the editor's « Pellicule » button they pick several images of the media library, in the order they want, and they enter the text as one block. In reading, the block shows **one image at a time**, with a strip of thumbnails, two arrows, a swipe of the finger on a tablet or a phone, and a click (or tap) that enlarges the image shown; at 1280, 834 and 390 px. A text without the block shows its images one under the other. Wherever the text of a sheet is formatted: a section, a compte-rendu, a scenario, an element of a game system, and the editor's « Aperçu ». The block is text (`+++pellicule` … `+++`), so the import, the export and the assistant carry it as text. *(P-12)*

## Journeys

- **P-16** — Organize and share files (Antor, GM, then Léa, Player): rename and filter in the library, reserve a file for the GM and see where players lose it, choose a GM-only file in an editor and read the warning, add a document from the device, read it as a player, delete a duplicate with its usages listed. Told in full in [fichiers.md](mediatheque/fichiers.md).

## Screens

- **E-19 Media library** — `/univers/<id>/mediatheque`, « Médiathèque » in the sidebar for any member: grid of images and documents, filters, file panel with « Utilisé dans », reserve and delete dialogs, picker. [fichiers.md](mediatheque/fichiers.md).
- **E-9 — « Pièces jointes » block** and the file paths of the editor: [fichiers.md](mediatheque/fichiers.md). **E-9 — illustration in the header**: [illustrations.md](mediatheque/illustrations.md).
- **E-8 — the card grid** (thumbnails and the fallback thumbnail of the sheet list) and **E-1 as cards** (« Mes univers »): [illustrations.md](mediatheque/illustrations.md).
- **E-taille-1 — the « Image » button of the section editor** (a button of E-9's editor, not a screen): [images.md](mediatheque/images.md).
- **E-pellicule-1 — the film strip viewer** (the reading of a block of a text, E-9 and every formatted text) and **E-pellicule-2 — the « Pellicule » button of the text editor** (a button of E-9's editor, not a screen): [pellicule.md](mediatheque/pellicule.md).
- **E-12 — the « Image attachée » block** of the assistant panel: [images.md](mediatheque/images.md). The panel itself belongs to the assistant.
- **E-5 — the « Moteur d'images » panel** of the administration screen: [moteur-image.md](mediatheque/moteur-image.md).

Common states of every screen (loading, error with « Réessayer », connection lost banner, refusal « Page introuvable. », session expired) are those of the first sheet. An action a role lacks is absent, never greyed out, except offline. Where a page and its mockup differ, the page wins.

## Data

- `fichiers` — one row per file of a universe: server-detected `type`, `visibilite` (`joueurs` | `mj`), `disque` (the UUID name on disk), `cle_origine` (import), `ajoute_par`. Nature (image or document) is deduced from `type`, not stored.
- `fichiers_sections` — the references from sections: `joint` (an attachment, at most 100 per section), `dans_texte`, `dans_bloc_mj`; recomputed with each content write.
- `fichiers_attente` — references to an import key no file has yet.
- `fiches.illustration_fichier_id` — the sheet's illustration, `ON DELETE SET NULL`.
- Bytes under `<db dir>/attachments/` (`ATTACHMENTS_DIR`), written only through `services/stockage.ts`; uploads go through `attachments/tmp/` then a rename; `tmp/` is emptied at startup.
- The size setting `fichiers_max_mo` (instance, integer 1 to 500, default 75) bounds every file: the library, the illustrations, sounds and map backgrounds; a library file over it is refused with 413 `fichier_trop_lourd`.
- Nothing is stored for a generated image beyond its file, nor for an image's size and placement (text of the section).

Details and column constraints: [fichiers.md](mediatheque/fichiers.md), [illustrations.md](mediatheque/illustrations.md).

## Invariants

1. A file belongs to a universe and has its own visibility; it is **referenced** by sheets, never copied (AD-111).
2. **Double read guard**: a file is shown in a sheet only if its container is readable (the section; the GM block for a non-GM; the sheet for an illustration) **and** the file is readable. A readable container with a closed file shows « Image réservée au MJ. » or « Fichier réservé au MJ. »; a closed container shows nothing.
3. **One read rule**: `fichierLisible` (`services/fichiers.ts`) — a GM outside player mode reads everything; anyone else reads `joueurs` files and those they added themselves. The bytes route, the list, the panel, « Utilisé dans », the sheet view and the illustration all call it; a second hand-written `WHERE` is a defect (AD-117).
4. **One upload function** for the screens: `ajouterFichier`. The visibility is deduced from where the file is added and is never a client parameter; the right is checked before the stream is read and again in the writing transaction; a failure leaves no row, no byte, no reference. `assurerFichier` (`PUT /fichiers/:cle`, the import) is the only other writer of the library; only `services/` writes `fichiers*`.
5. Visibility by add location: inside a GM block or in a section not all players read, « Réservé au MJ »; elsewhere « Visible des joueurs »; an illustration, « Visible des joueurs » when the sheet has a section read by players. Choosing an existing file never changes its visibility. The `joueurs` default applies only to a direct addition in E-19 and to an import.
6. « Utilisé dans » and the « Usage » filter count only usages the reader can read, computed by the query and never in the browser; no hidden usage, closed section title or GM-block presence is exposed (D1).
7. At most **100 attached files** per section (409 `conflit` « Cette section porte déjà 100 fichiers joints. » for a GM, 403 `refuse` « Cette section ne peut pas recevoir d'autre fichier. » for a non-GM, code `limite_pieces`); no limit on in-text references.
8. Only a GM deletes a file; the row, its references and the illustrations targeting it go in one transaction, the bytes after commit; `fichier:<id>` references in texts stay and read « supprimé » for a GM and nothing for a player.
9. The type of a file is sniffed from its bytes, never trusted from the browser or the name. Images of the four types are served inline; everything else is a download under its original name; always `nosniff`, `Content-Security-Policy: default-src 'none'; sandbox`; no embedded preview (AD-66).
10. The bytes are never in the database nor behind a static path; the disk name is a UUID (AD-35); a file with a row has its bytes, a file without a row cannot be reached.
11. There is no attachment list route: files travel with the sheet, filtered by the reader's guard; the library list (E-19) is the only list (AD-67). What a reader cannot read answers 404 with the body of an unknown id.
12. A sheet has zero or one illustration, set only by a GM, an image file of the same universe (AD-93). Nothing is resized on the server.
13. An image's size and placement are its Markdown title and nothing else; anything but an exact `<petit|moyen|grand>-<gauche|droite|centre>` is no setting (AD-taille-1).
14. The image engine is chosen by `choisirAdaptateur()` at each read, never by a silent fallback: `bouchon` under the stub, `codex` if the executable and `$CODEX_HOME/auth.json` exist (existence only, never read), else `aucun`. One engine at a time. `auth.json`, the program's output and its errors never leave the program (AD-88, AD-90, AD-codex-2).
15. The connection routes of the engine are instance-admin only, in the guarded scope; anyone else gets the answer of an unregistered path (AD-codex-3).
16. `generer_image` is in the GM catalogue only, checks write permission **before** generating, attaches at most one image per request through `ajouterFichier`, and returns an event only on success (AD-89).
17. A key deletes a library file through `effacerFichier` with the effect of E-19's deletion: `DELETE /api/v1/univers/:u/fichiers/:cle` (AD-fichiers-suppr-1).
18. A film strip is the text block `+++pellicule` … `+++` and nothing else: its slides are the images the reading renders inside it, a GM-block slide exists for the GM outside player mode only, and no count, label or sign tells a player that a slide is missing (AD-pellicule-1, AD-114).

## Decisions

Each decision is stated in the invariants above and in the page of its topic, with what it rejects.

| Decision | Title | ADR | Status |
|---|---|---|---|
| AD-7 | **Attachments** | `adr/ad-7-attachments.md` | in force |
| AD-35 | **Filename on disk** | `adr/ad-35-filename-on-disk.md` | in force |
| AD-36 | **Attachment guard** | `adr/ad-36-attachment-guard.md` | in force |
| AD-37 | **Streamed attachments** | `adr/ad-37-streamed-attachments.md` | in force |
| AD-44 | **The image tool checks write permission before generating** | `adr/ad-44-the-image-tool-checks-write-permission-before.md` | in force |
| AD-45 | **Image generation behind a port** | `adr/ad-45-image-generation-behind-a-port.md` | in force |
| AD-50 | **`codex` adapter** | `adr/ad-50-codex-adapter.md` | in force |
| AD-65 | **File storage and upload** | `adr/ad-65-file-storage-and-upload.md` | in force |
| AD-66 | **What is served, and how** | `adr/ad-66-what-is-served-and-how.md` | in force |
| AD-67 | **No attachment list route** | `adr/ad-67-no-attachment-list-route.md` | in force |
| AD-88 | **The `GenerateurImage` port** | `adr/ad-88-generateurimage-port.md` | in force |
| AD-89 | **The `generer_image` tool** | `adr/ad-89-the-generer-image-tool.md` | in force |
| AD-90 | **The `codex` adapter run** | `adr/ad-90-codex-adapter.md` | in force |
| AD-93 | **A sheet's illustration** | `adr/ad-93-a-sheet-s-illustration.md` | in force |
| AD-108 | **An image within text is an attachment of its section** — retired → AD-111 | `adr/ad-108-an-image-within-text-is-an-attachment.md` | retired |
| AD-111 | **The media library: files with their own permissions, referenced, under a double guard** | `adr/ad-111-the-media-library.md` | in force |
| AD-117 | **The media library: its functions and routes** | `adr/ad-117-the-media-library.md` | in force |
| AD-codex-1 | **One session class, `ConnexionCodex`** | `adr/ad-codex-1-one-session-class-connexioncodex.md` | in force |
| AD-codex-2 | **What leaves the program: the address and the code** | `adr/ad-codex-2-what-leaves-the-program.md` | in force |
| AD-codex-3 | **Routes, instance admin only** | `adr/ad-codex-3-routes-instance-admin-only-in-the-guarded.md` | in force |
| AD-codex-4 | **Disconnecting** | `adr/ad-codex-4-disconnecting.md` | in force |
| AD-codex-5 | **The stub and « Génération appears once connected »** | `adr/ad-codex-5-the-stub.md` | in force |
| AD-codex-6 | **Rejected options of the connection** | `adr/ad-codex-6-rejected.md` | in force |
| AD-fichiers-suppr-1 | **A key deletes a media library file** | `adr/ad-fichiers-suppr-1-a-key-deletes-a-media-library-file.md` | in force |
| AD-taille-1 | **Size and placement are the image's Markdown title** | `adr/ad-taille-1-size-and-placement-are-the-image-s.md` | in force |
| AD-taille-2 | **Rendering stays in `rendreMarkdown`** | `adr/ad-taille-2-rendering-stays-in-rendremarkdown.md` | in force |
| AD-taille-3 | **Import and export carry the setting verbatim** | `adr/ad-taille-3-the-kanevas-synchro-import-export-carries-the.md` | in force |
| AD-pellicule-1 | **The block is a container fenced by `+`** | `adr/ad-pellicule-1-the-block-is-a-container-fenced-by.md` | in force |
| AD-pellicule-2 | **Rendering stays in `rendreMarkdown`** | `adr/ad-pellicule-2-rendering-stays-in-rendremarkdown.md` | in force |
| AD-pellicule-3 | **The viewer is a React component mounted by `Markdown`** | `adr/ad-pellicule-3-the-viewer-is-a-react-component-mounted-by-ma.md` | in force |
| AD-pellicule-4 | **The viewer's logic is pure and tested without a browser** | `adr/ad-pellicule-4-the-viewer-s-logic-is-pure-and-tested-without.md` | in force |
| AD-pellicule-5 | **The picker gains a `multiple` mode, never a second picker** | `adr/ad-pellicule-5-the-picker-gains-a-multiple-mode-never-a-seco.md` | in force |
| AD-pellicule-6 | **The notation is documented for script authors and the assistant** | `adr/ad-pellicule-6-the-notation-is-documented-for-script-authors.md` | in force |
