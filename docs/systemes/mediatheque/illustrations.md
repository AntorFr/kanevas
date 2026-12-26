# Illustrations

A sheet's illustration, the card grid of the sheet list (E-8), the illustration in the sheet header (E-9), and the universe cards of « Mes univers » (E-1). Rules: AD-93 (the illustration), AD-111 (it is a library file). B-30 is the need.

## The rules, one sentence each

A sheet has **zero or one** illustration, a PNG, JPEG, GIF or WebP image (recognised by its contents, not its name). It is a media library file referenced by the sheet (`fiches.illustration_fichier_id`), not an attachment: it belongs to no section, and an image attached to a section never becomes the illustration automatically. It is visible wherever the sheet **and** the file are visible; a player who sees the sheet but not the file reads « Image réservée au MJ. » in the header and sees the fallback thumbnail in E-8. **Only the GM** sets, replaces or removes it, in GM mode, from the E-9 header, through the two add paths (`fichiers.md`): a new image from the device, or one chosen in the library (images only). A player's own writes never set an illustration.

Same six states and common texts as the first sheet (loading, error, connection lost, refusal « Page introuvable. », write in progress, failed write), same toasts as the rest of the interface. Mockups: `e08` (grid) and `e09` (header); this page takes precedence.

## E-8 — the card grid

The sheets of a type, in case-insensitive alphabetical order and with the list's read rule, appear in a **card grid**. A card is a link to E-9:

- the **thumbnail**, a 4:3 frame with `--rayon-champ` corners, the image cropped without distortion (`object-fit: cover`, `object-position: 50% 30%` to keep a face); decorative (`alt=""`) because the title follows;
- the **title**, at most two lines, truncated with « … » and the full title in a tooltip;
- for a character, the **PJ** or **PNJ** badge; other types have no badge.

**Fallback thumbnail**, for a sheet without an illustration (never a grey hole or a broken image): a `--surface-2` fill dotted with `--bord-fort` (one dot every 12 px), the title's **initial** with the article omitted (« Le Gué-aux-Saules » → « G ») in Fraunces 56 px (44 on phones) `--texte-3` at the centre, and the **type icon** (the sidebar's Lucide icon) in a chip at the top left. It also serves when an image fails to load: the card never shows an error. The dots do not use hatching, which is reserved for secrecy.

*Layout.* A column at most 1 120 px wide, `repeat(auto-fill, minmax(176px, 1fr))`, 24 px between cards (16 px between rows below 1 080 px). Below 760 px: **two columns** (12 px between them, 16 px between rows), 13 px title, the badge below the title. Images load as they approach (`loading="lazy"`) in a frame already at its final size. The illustration address carries its token (`/fichiers/<id>?v=<jeton>`), so a replaced image reloads while an unchanged one comes from the cache.

*Hover and focus.* The card rises one level (`--surface-2` behind it, a `--bord-fort` outline around the thumbnail); with the keyboard the focus ring surrounds the whole card. No shadow (the only shadow is for floating elements).

*Search.* Kept above the grid (field, « Chercher », « Effacer la recherche », `?q=` address); the results are cards in the same order.

| State | What is shown | Available actions |
|---|---|---|
| Empty | GM: « Aucun personnage pour l'instant. » and « Nouveau personnage »; player: « Aucun personnage à voir pour l'instant. » (the text follows the type); a search without result: « Aucun résultat pour « Vérité » dans les personnages. » | GM: create; « Effacer la recherche » |
| Loading | Ten skeleton cards (`--squelette`, 4:3 frame and a line; two rows on desktop) and « Chargement des fiches… » (`role="status"`); a search: « Recherche… »; a thumbnail not yet loaded keeps its frame in `--squelette` | — |
| Error | « Impossible de charger les fiches. » or « Impossible de lancer la recherche. »; an image that fails to load: the fallback thumbnail, no message | « Réessayer » |
| Connection lost | Banner; « Nouveau … » and « Chercher » disabled; displayed cards and their loaded images remain; an image not yet loaded: the fallback | Open a sheet |
| Refused | Unknown type: « Page introuvable. »; an unreadable sheet is absent from the grid and its illustration address returns 404 like an unknown address | — |
| Long content | A 120-character title: two lines then « … » with a tooltip; more than 100 sheets: « Charger la suite » below the grid; a very tall or wide image: cropped to 4:3; an animated GIF animates | Same |

## E-9 — the illustration in the header

On desktop the sheet header has two columns: on the left the **illustration**, a 176 × 220 px frame (4:5, `--rayon-panneau`, `--bord` outline), the image cropped as in E-8; on the right, bottom-aligned, the type badge and the title. Clicking the illustration opens the whole image in a new tab; its alternative text is « Illustration de « Maître Aldric » ». **Without an illustration the header is type then title, full width**: no fallback thumbnail on the sheet (the fallback belongs to the grid). On phones the illustration (96 × 120 px) stays to the left of the badge and title; a long title wraps to its right.

*GM actions* (GM mode only):

- **Add**: on a sheet without an illustration, above the type badge, a ghost button « Ajouter une illustration » (`image-plus`) followed by the help text « Visible de tous ceux qui voient la fiche. » (12 px, `--texte-3`); they appear on header hover and focus, and always on a screen without hover. Choosing the file is enough: the upload starts at once (one file; the picker offers `image/png, image/jpeg, image/gif, image/webp`, the server decides).
- **Replace** and **Remove**: on an illustrated sheet, two icon buttons at the bottom right of the illustration, on a `--surface` chip with `--ombre-flottant`: « Remplacer l'illustration » (`image-up`) and « Retirer l'illustration » (`trash-2`, danger); they appear on hover and focus, always without hover. The help text is the « Remplacer » tooltip and shows below the illustration during an upload. Replacing keeps the old image until the new one is saved.
- **Confirm removal**, inline below the illustration: « Retirer l'illustration de « Maître Aldric » ? L'image sera perdue. » with « Annuler » and « Retirer l'illustration » (danger). Removing does not touch any attachment.

*Texts.* Upload: inside the frame (just below it on phones), a 2 px `--accent` bar and « Envoi… 42 % » (`role="status"`) with « Annuler »; a cancelled upload changes nothing and shows the toast « Envoi de « portrait.png » annulé ». Success toasts: « Illustration de « Maître Aldric » ajoutée », « … remplacée », « … retirée ». Failures show inline below the header (never a toast) with « Ignorer »: an interrupted upload « « portrait.png » : l'envoi n'a pas abouti. » (and « Réessayer »); a file that is not an image (400 `pas_une_image`) « « plan.pdf » n'est pas une image. Choisissez un PNG, un JPEG, un GIF ou un WebP. »; an empty file « « portrait.png » est vide. »; a failed removal « L'action n'a pas abouti. Réessayez. » (the confirmation closes and the image stays; « Réessayer » retries); permissions lost meanwhile (403) « Vous ne pouvez plus modifier l'illustration de cette fiche. », then the sheet reloads and the actions disappear; an image that fails to load: the `--surface-2` frame with the `image-off` icon and « Image indisponible. » (the GM keeps « Remplacer » and « Retirer »).

| State | What is shown | Available actions |
|---|---|---|
| Empty | A sheet without illustration: the plain header; a GM in GM mode: « Ajouter une illustration » and the help text | GM: add |
| Loading | Sheet skeletons with a 4:5 frame left of the title; an image not yet loaded: its frame in `--squelette`; an upload: « Envoi… 42 % » in the frame | Cancel the upload |
| Error | Interrupted upload, non-image file, empty file, failed removal: the inline message above; unreadable image: « Image indisponible. » | « Réessayer », « Ignorer » |
| Connection lost | Banner; « Ajouter une illustration », « Remplacer », « Retirer » disabled; a loaded image remains; an upload that fails becomes the « l'envoi n'a pas abouti » error | Read, open the image |
| Refused | A GM demoted during the action: « Vous ne pouvez plus modifier l'illustration de cette fiche. »; an unreadable sheet: « Page introuvable. » (its illustration answers 404); a player: actions absent | Reload |
| Long content | A large file: percentage progress; a tall or panoramic image: cropped to 4:5; a 120-character title wraps right of the illustration | Same |

## Who sees what

| | GM | Player | GM in player mode | Instance admin without a role |
|---|---|---|---|---|
| Sheet thumbnail (or fallback) in E-8 | Every sheet of the universe | The sheets they see | Not applicable: E-8 has no mode | « Page introuvable. » |
| Illustration in the E-9 header | Yes | Yes, on a sheet they see (and the file readable) | Yes, if the sheet is visible to players | — |
| Open the whole image | Yes | Yes | Yes | — |
| « Ajouter une illustration », « Remplacer », « Retirer » | Yes | **Absent** | **Absent** | — |
| Illustration address of a sheet they cannot see | Not applicable | **404**, the body of an unknown address | Actual permissions | 404 |
| `PUT` / `DELETE` of the illustration through the API | Yes | **403** on a sheet they see, otherwise 404 | Yes (the mode only changes the screen) | 404 |

## E-1 as cards

« Mes univers » is a **card grid**, like E-8 and the game systems list. The header (« Mes univers », « Connecté en tant que antor », « Créer un univers » for who may create, AD-connexion-6), the « 2 univers » count and the ordering by name are those of the first screen; the E-2 states stay. Grid: a column at most 1 120 px wide, `repeat(auto-fill, minmax(288px, 1fr))`, 24 px between cards; one column on phones. **The whole card leads to E-3.** Each card (the « Carte d'univers » component of `docs/charte.md`):

- a **drawn header** at 2:1 (3:1 on phones), computed from the name by the frontend: two hills in contour lines (a territory), the peak ink-tinted, and the universe **seal** (its initial, article omitted) at the bottom left; the role badge (« MJ » amber, « Joueur » green) at the top right;
- the **name** (Fraunces 18 px, one line, « … », tooltip);
- the **description**, two lines at most (Newsreader 15 px), absent if the universe has none;
- in `--texte-3`, the attached **game system** (`dices`, its name truncated with « … ») or « Sans système de jeu », and the **member count** (`users-round`, « 2 membres »).

`GET /api/univers` returns, per universe, `systeme: {id, nom}` or `null` and `nbMembres`.

| State | What is shown | Available actions |
|---|---|---|
| Empty | « Aucun univers pour l'instant. » and the identifier to give the GM, plus « Créer un univers » for who may create | « Créer un univers », for who may create |
| Loading | Three skeleton cards (header, name, two lines) and « Chargement de vos univers… » | — |
| Error | « Impossible de charger vos univers. » | « Réessayer » |
| Connection lost | Banner; the loaded grid remains; « Créer un univers » disabled | Open a universe |
| Refused | Not applicable: the page only shows the account's universes | — |
| Long content | 100 universes: the grid scrolls; an 80-character name: one line, « … », tooltip; a long description: two lines and « … »; an 80-character system name: truncated, full name in a tooltip | Same |

## Data

`fiches.illustration_fichier_id` → `fichiers` `ON DELETE SET NULL`; null means no illustration; the file is in the same universe as the sheet and is an image (enforced by the service). Bytes are never in the database; they are served by the files route (`fichiers.md`, AD-66), the cache rule being AD-93's: with the current token `Cache-Control: private, max-age=31536000, immutable`, otherwise `private, no-store`. The list and the sheet return `illustration: null` or `{jeton}`, the token being the disk name (it changes with each replacement). Nothing is resized on the server.

Routes (under `/api/univers/:id/fiches/:fid`): `PUT …/illustration` (multipart to add, or `{fichierId}` to choose) and `DELETE …/illustration` (204, even if there was none). Refusals: unknown or invisible sheet → 404 with the body of an unknown id; a reader who is not a GM → 403; empty file → 400 `fichier_vide`; unrecognised signature → 400 `pas_une_image`.

## Acceptance criteria

- Given Léa, a player, who cannot see « Le Prieur masqué » (no section read by players) and on which Antor set an illustration, when she requests its illustration by address she receives 404 with the body of a sheet id that never existed; the sheet is absent from her grid.
- Given Antor on « Maître Aldric » without illustration, in GM mode, hovering over the header shows « Ajouter une illustration » and « Visible de tous ceux qui voient la fiche. »; choosing « portrait-aldric.png » shows « Envoi… », then the illustration left of the title and the toast « Illustration de « Maître Aldric » ajoutée ».
- Given Léa on the character grid after that, the « Maître Aldric » card shows the portrait; the « Bran Corvalis » card shows the fallback (« B » and the character icon), never an empty frame.
- Given Antor replacing the portrait, Léa sees the new one without a forced reload (the token changed).
- Given Antor choosing « plan.pdf » (or an « image.png » that holds HTML), he reads « « plan.pdf » n'est pas une image. Choisissez un PNG, un JPEG, un GIF ou un WebP. », the previous illustration remains and nothing is written.
- Given Antor removing the illustration and confirming, the header returns to its plain form, the card shows the fallback and the old image address returns 404 for the sheet's readers.
- Given Léa on a sheet she sees that has an illustration, she sees the image and none of the three actions; a `PUT` from her receives 403. Given Antor in player mode, he sees the illustration and none of its actions.
- Given Antor choosing an empty « portrait.png », he reads « « portrait.png » est vide. » with « Ignorer », the previous illustration remains and nothing is written.
- Given Antor confirming removal when the server fails, the confirmation closes and he sees below the header « L'action n'a pas abouti. Réessayez. » with « Réessayer » and « Ignorer »; the illustration stays on the sheet and in the grid.
- Given an illustration whose image fails to load, Antor (GM mode) sees « Image indisponible. » and keeps « Remplacer » and « Retirer »; Léa sees the same frame with no action and, in the grid, the fallback thumbnail.
- Given an upload in progress when the connection drops, the banner appears, the illustration actions are disabled and the upload becomes « « portrait.png » : l'envoi n'a pas abouti. » with « Réessayer » and « Ignorer ».
- Given Antor demoted to player while uploading, he reads « Vous ne pouvez plus modifier l'illustration de cette fiche. » and the actions disappear.
- Given the grid on a phone (390 px), it has two columns and no title overflows.
- Given Antor, « Mes univers » shows two cards by name: « Lame d'Ébène » (« MJ », « CoF Mini », « 2 membres ») and « Les Cendres de Vaëlis » (« Joueur », « Chroniques Oubliées Fantasy », « 2 membres »); clicking anywhere on a card opens its overview. Teo, a new account, sees the empty state with two paths.

## Stub seed

Under the stub (`KANEVAS_STUB=1`), at startup and only if the database has no universe, the seed sets demo illustrations (a few PNG and WebP files versioned with the code) through the real setting function, with a « plan.pdf » and an empty file for the failures. Stub rules, registered only under the stub and never in a service: removing the illustration of a sheet whose title contains « échec » returns a server error and removes nothing (« Le Portrait de l'échec », an NPC of « Lame d'Ébène » with an illustration); « La Fresque effacée » (a place) has an illustration row whose file is missing from disk, so reading it fails, E-9 says « Image indisponible. » and the grid shows the fallback.
