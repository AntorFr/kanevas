# Media library, attachments and file deletion

The media library of a universe (E-19), the « Pièces jointes » block of a section (E-9), the two ways to add a file, the deletion of a used file, and the import of files. Rules: AD-111, AD-117, AD-fichiers-suppr-1; storage: AD-65; serving: AD-66.

## The model in one paragraph

Every file of a universe is a row of `fichiers`, with its own visibility (« Visible des joueurs » or « Réservé au MJ »). A sheet never holds bytes: it **references** a file, in the text (`![légende](fichier:<id>)` for an image, `[texte](fichier:<id>)` for any file), as an attachment of a section, or as its illustration (see `illustrations.md`). A reader sees a file in a sheet only when its container (section, GM block, sheet) **and** the file are both readable.

## E-19 — Media library

Address `/univers/<id>/mediatheque`, the sidebar entry « Médiathèque » below « Cartes », for any member. Mockup: `docs/maquettes/e19-mediatheque.html` (states `#etat-joueur`, `#etat-image`, `#etat-document`, `#etat-documents`, `#etat-supprimer`, `#etat-reserver`, `#etat-choisir`, `#etat-averti`, `#etat-vide`, `#etat-perdue`); this page takes precedence over it where they differ (the drop overlay, errors, upload progress, « Afficher les N autres » and the empty picker are not drawn).

**Top of the page.** Title, a count (« 1140 fichiers », the files the reader sees) and, for a GM, « Ajouter des fichiers » (several at once, or drag and drop onto the page: overlay « Déposez les fichiers pour les ajouter. »). A segmented toggle « Tout · Images · Documents ». A filter row: name search (« Chercher par nom »); for a GM, « Visibilité » (« Toutes », « Visibles des joueurs », « Réservées au MJ »); « Usage » (« Tous », « Utilisés », « Non utilisés ») computed from the usages the reader can read (for a player, « Non utilisés » means used nowhere they read, never used in a closed sheet); order (« Plus récents », « Nom »).

**Grid.** An image is a thumbnail (`cover` crop, loaded as it approaches); a document is a same-size tile with its type icon (`file-text` PDF, `file-spreadsheet` spreadsheet, `file-archive` archive, `file` otherwise), an extension chip and its size (« 2,4 Mo »); the name below; for a GM, the « MJ seul » (`lock`) chip on a reserved file. 100 files, then « Charger la suite ».

**File panel** (right on desktop, full screen on a phone). The large image or, for a document, its large icon and its type (« Document PDF », « Tableur XLSX », « Archive ZIP »); « Télécharger » for documents only (an image has no such button); the name (editable inline for a GM, 1 to 200 characters); the visibility as a segmented « Visible des joueurs » / « Réservé au MJ » toggle (GM only; a player does not see this setting); type, size, « ajouté par lea le 12 oct. 2026 », the origin key (GM, if imported); **« Utilisé dans »**; for a GM, « Supprimer le fichier » (`--danger`). No embedded PDF preview.

**« Utilisé dans ».** The usages **the reader can read**: for each sheet they see, the illustration (if the sheet is visible to them) and only the sections they read, with their title (« Histoire » (in text), « Pièces jointes de Description ») and a link. For a non-GM (E-19 has no player mode) there is never a usage in a section they cannot read nor inside a GM block; a file with no readable usage has no « Utilisé dans » block. Ten usages, then « Afficher les N autres ».

**Reserve for the GM** a file read by players elsewhere: dialog « Réserver « plan-du-repaire.png » au MJ ? Les joueurs ne le verront plus dans : Les Docks — « Histoire » ; Port-Sel — « Description » (jointe). » with « Réserver au MJ » / « Annuler », then the toast « Fichier réservé au MJ. ». With no such usage: no dialog, same toast. Making a file visible and renaming give no toast. Empty name: « Erreur : le nom est obligatoire. »; beyond 200: « Erreur : 200 caractères au plus. ».

**Delete.** Dialog « Supprimer « Carte des Sphères » ? Elle est utilisée dans 3 fiches : Port-Sel (illustration), Val-Fortin (« Description »), Maître Aldric (pièces jointes de « Apparence »). Elle disparaîtra de ces fiches. » (« Il est utilisé… Il disparaîtra… » for a document); with no usage: « Supprimer « Carte des Sphères » ? »; buttons « Supprimer le fichier » (`--danger`) and « Annuler »; toast « Fichier supprimé. ». Afterwards the GM reads « Fichier supprimé de la médiathèque. » where the file was referenced in a text, a player reads nothing. Only a GM deletes; a file used by the battle map's asset library stays refused (409 `fichier_bibliotheque`).

**Long upload.** One row per uploading file, « plan.png — Envoi… 42 % » (`role="status"`) with « Annuler »; cancelling writes nothing. The grid keeps its place; the file joins it when its upload completes.

**Added by the assistant.** A generated image (`generer_image`, see `images.md`) enters the library like any upload, attributed to the requesting GM, its visibility deduced from where it is added.

### States

| State | What is seen | Available actions |
|---|---|---|
| Empty | GM: « Aucun fichier pour l'instant. Ajoutez-en, ou posez-en un dans une fiche. » and « Ajouter des fichiers »; player: « Aucun fichier à voir pour l'instant. »; filter without results: « Aucun fichier ne correspond. » | GM: add |
| Loading | Skeleton tiles; a loading thumbnail keeps its frame | — |
| Error | « Impossible de charger la médiathèque. »; failed thumbnail or preview: « Image indisponible. » (icon and text, no button); failed download: « L'action n'a pas abouti. Réessayez. »; an empty file in a multiple upload: « « notes.txt » est vide. » below the grid, the other files are added; interrupted upload: « L'envoi n'a pas abouti. » with « Réessayer » and « Abandonner »; failed deletion or change: « L'action n'a pas abouti. Réessayez. », nothing changed | « Réessayer » |
| Connection lost | Banner; « Ajouter des fichiers », the visibility toggle and « Supprimer » disabled | View what is loaded |
| Refused | A GM-only file the player did not add does not exist for them (absent; its address answers « Page introuvable. »); players have no visibility setting, deletion or add action on E-19 (**absent**; they add through a writable section on E-9); role removed while viewing: « Vous ne pouvez plus modifier ce fichier. »; an instance admin without a universe role forcing the address: « Page introuvable. » | « Mes univers » |
| Long content | 1,140 files: 100 then more; a 200-character name truncated with « … » and a tooltip; a file used in 40 sheets: 10 then « Afficher les 30 autres »; a 30 MB image: the preview loads, nothing is resized; a 300 MB document: tile and « Télécharger », nothing loaded ahead | Same |

### What each role sees on E-19

| | GM | Player | GM in player mode | Instance admin without a role |
|---|---|---|---|---|
| The page | Every file | Player-visible files, and those they added | Not applicable: E-19 has no player mode | « Page introuvable. » |
| Add, rename, visibility, delete | Yes | **Absent** | Not applicable | — |
| « Utilisé dans » | Every usage | Usages they can read | — | — |

## The picker, « Choisir dans la médiathèque »

Opened from E-9: the same grid in a « Choisir un fichier » dialog, « Ajouter depuis l'appareil » at the top, filtered to the files the account reads and to « Images » when an illustration is set. Choosing inserts the reference and never changes the file's visibility. States: *empty* — « Aucune image à choisir. » (illustration) or « Aucun fichier à choisir. » (a player with no readable file), with « Ajouter depuis l'appareil » for whoever may add; *error* — « Impossible de charger la médiathèque. » with « Réessayer »; a failed device upload shows « « notes.txt » : l'envoi n'a pas abouti. » inside the dialog, which stays open; *offline* — banner, « Ajouter depuis l'appareil » disabled, the loaded grid still selectable; a file deleted or no longer readable between opening and choosing: « Ce fichier n'existe plus. » and the grid reloads.

## The two ways to add a file to a sheet

Both are offered by the editor's toolbar « Fichier » (`paperclip`) button while editing, and by « Joindre un fichier » at the foot of the attachments block (outside editing, for whoever writes the section), through the same menu.

1. **« Ajouter depuis l'appareil »** (or drag and drop onto the section). In **one action** the file enters the library (added by the account) **and** is integrated into the sheet. From the toolbar, an image is inserted in the text at the insertion point (`![nom](fichier:<id>)`) and a document puts a link there (`[nom](fichier:<id>)`), each reference on **its own line** (a newline is added before and after when the insertion point touches text or a `:::` fence; after a table row a blank line separates the reference from the table; it never sticks to a closing fence, so it never falls into the GM block). From the block, the file is attached to the section. From the header (« Poser » or « Remplacer » the illustration, GM), an image becomes the illustration. A failure adds nothing to the library or the sheet. **The visibility follows where the file is added**: inside a GM block, or in a section not all players read, « Réservé au MJ »; elsewhere « Visible des joueurs »; an illustration enters as « Visible des joueurs » if the sheet has a section read by players.
2. **« Choisir dans la médiathèque »**: the picker above. Nothing enters the library, and the visibility does not change.

Whoever added a file always sees it, in the sheet and on E-19, even when it is GM-only (the third read rule, AD-111).

**Warning.** While a GM-only file stands outside a GM block in a section players read (or is the illustration of a sheet players see), the editor shows below the field « Ce fichier est réservé au MJ : les joueurs qui lisent cette section ne le verront pas. ». It prevents nothing; it disappears when the file moves into a GM block.

**Reading.** A file shown in a sheet is rendered if the reader may see it. Otherwise, in a section they read, a neutral frame (`lock`, `--texte-3`) says « Image réservée au MJ. » (with the caption, if any) or « Fichier réservé au MJ. » for a document; inside a GM block, nothing. A deleted file reads « Fichier supprimé de la médiathèque. » for a GM and nothing for a player. In player mode the GM sees what a player sees, plus the files they added.

## E-9 — the « Pièces jointes » block

Each section has a « Pièces jointes » block below its content (and below its relations), in the section block registry. It shows the files attached to that section: an **image** (PNG, JPEG, GIF, WebP, recognised by its bytes, not its name) as a thumbnail; any other file (PDF, text, archive, including SVG) as a row with name, size and « Télécharger ». Clicking a thumbnail opens the whole image in a new tab. For a GM, a reserved file carries the amber « MJ seul » chip and the GM panel border. A pending file (an import key not yet known) shows as a dashed tile for a GM outside player mode, « Fichier en attente d'import : « img:quais ». », and is invisible to every other reader; it does not count towards the limit, cannot be removed and is in no library list.

Readers without access to the section do not see its block. A player who can neither see nor attach anything has no block at all (no title, no count, no « Aucun fichier joint. »); the GM sees every section's block, even empty.

| Role | See | Attach | Visibility | Remove the reference |
|---|---|---|---|---|
| GM | All attachments of their sections, GM-only included | Any section | Yes | Yes |
| Player | Attachments of readable sections, GM-only files excluded unless they added them | A section they can write; « Joindre un fichier » is absent on read-only sections | **Absent** | On a section they can write |
| GM in player mode | Like a player, plus the files they added | Only where players can write | Absent | Only where players can write |
| Instance admin | None (« Page introuvable. ») | No | No | No |

Actions a role lacks are **absent**, never greyed out, except offline. The API refuses a write on a read-only section with 403, a visibility change by a non-GM with 403, and answers 404 for what the caller cannot read.

**Attach.** Choosing a file is enough: the upload starts at once, one file after another for multiple selections, with a « portrait.png — Envoi… 42 % » row (`role="status"`) and « Annuler » (nothing is written to the library or the sheet). A section holds **at most 100 attached files** (references of the block; references in text do not count). An empty file is refused. Each selected file is judged apart: a refusal leaves an error row with only « Ignorer » and the next files go on. A file over the instance limit is refused with « Fichier trop lourd : N Mo au plus. » (N is `fichiers_max_mo`, 413 `fichier_trop_lourd`).

**Row actions.** For a GM, « Réserver au MJ » / « Rendre visible des joueurs » (it changes **the file's** visibility; the same dialog as E-19 when players read it elsewhere), « Ouvrir dans la médiathèque »; for a section writer, « Retirer « portrait.png » ». Removing only drops the reference, never the library file; inline confirmation « Retirer « portrait.png » de cette section ? Le fichier reste dans la médiathèque. ». Removing a section removes its references; the confirmation of a section with files adds « … Son contenu et son fichier joint seront retirés. » (« … ses 3 fichiers joints … »). A file is never changed in place: attach another and remove the old one.

**Texts.** Sizes: « 842 o », « 4,2 Ko », « 3,1 Mo », « 1,2 Go » (base 1024); name: the original filename without directories, up to 200 characters; thumbnail: the filename as alternative text and a caption « portrait-aldric.png · 3,1 Mo », 160 × 120 px frame. Empty block: « Aucun fichier joint. ». Failed upload: « « portrait.png » : l'envoi n'a pas abouti. » with « Réessayer » and « Ignorer ». Empty file: « « notes.txt » est vide. ». Limit: « Cette section porte déjà 100 fichiers joints. » for the GM, « Cette section ne peut pas recevoir d'autre fichier. » for a player (a count would disclose hidden files). Lost write permission: « Vous ne pouvez plus ajouter de fichier à cette section. ». Attachment already gone: « Ce fichier joint n'existe plus. ». Failed thumbnail: « Image indisponible. » with « Télécharger ». Failed visibility change or removal: « L'action n'a pas abouti. Réessayez. ».

| State | What is shown | Available actions |
|---|---|---|
| Empty | A GM or section writer: « Aucun fichier joint. » and « Joindre un fichier »; a read-only reader: no block | Attach |
| Loading | Files come with the sheet (« Chargement de la fiche… »); a loading thumbnail keeps its frame; an upload: the « Envoi… 42 % » row | Cancel the upload |
| Error | Upload: the failure row stays; an empty file or the limit: a persistent row with « Ignorer »; visibility change or removal: « L'action n'a pas abouti. Réessayez. »; thumbnail: « Image indisponible. » | « Réessayer », « Ignorer », « Télécharger » |
| Offline | Banner; « Joindre un fichier », « Réserver au MJ », « Rendre visible des joueurs », « Retirer » disabled; an interrupted upload becomes the error above; loaded thumbnails stay | View, download |
| Refused | Write permission lost: « Vous ne pouvez plus ajouter de fichier à cette section. »; attachment removed meanwhile: « Ce fichier joint n'existe plus. »; unreadable section or sheet: « Page introuvable. »; a GM-only file a player did not add: absent | Reload |
| Long content | A 200-character name wraps; 100 attachments: the full list, then the role's limit refusal; a multi-GB file: percentage progress and size in « Go » | Same |

## P-16 — Organize and share files (Antor, GM, then Léa, Player)

The media library of « Lame d'Ébène » holds 1,100 images and 40 documents, including files no sheet uses.

1. From the sidebar Antor opens « Médiathèque » (E-19), filters « Images », searches « carte-des-sphères.png » (used in three sheets) and renames it « Carte des Sphères ». He switches to « Documents »: « Règles de la Guilde.pdf » (PDF, 2,4 Mo).
2. He opens « plan-du-repaire.png » (« Visible des joueurs », inserted in « Histoire » of « Docks » and attached to « Description » of « Port-Sel ») and changes it to « Réservée au MJ »: Kanevas lists both places, where players will no longer see it; he confirms.
3. On « Port-Sel » (E-9) he edits « Description »: « Fichier » ▸ « Choisir dans la médiathèque », « Plan secret de la Guilde » (GM-only); the editor warns; he moves it into a GM block and the warning disappears. Then « Fichier » ▸ « Ajouter depuis l'appareil », « tarifs-du-port.pdf »: the document enters the library, player-visible, and attaches to the section; he saves.
4. Léa opens « Les Docks »: in place of the lair map in « Histoire » she reads « Image réservée au MJ. ». On « Port-Sel » she downloads « tarifs-du-port.pdf » from the attachments of « Description ». Her « Médiathèque » shows only player-visible files; for « Carte des Sphères » it lists only the sheets she can read.
5. Antor deletes a duplicate image: the confirmation lists « Val-Fortin — « Description » », « Maître Aldric — « Apparence » (jointe) » and « Port-Sel (illustration) ». He replaces the illustration first, then deletes the file.

*Highlight*: the same file, used in three sheets, changes permissions in one action, and Kanevas states exactly where players lose it. *Failure*: an empty file (« « notes.txt » est vide. », nothing added); an interrupted upload (« L'envoi n'a pas abouti. », nothing added or attached); a non-image as an illustration (« « regles.pdf » n'est pas une image. »); a player forcing the address of a GM-only file (« Page introuvable. »).

## Data

`fichiers` (`id`, `univers_id`, `nom` 1–200 characters, `type` the server-detected MIME type, `taille` > 0, `disque` the UUID file name on disk, unique, `empreinte` the SHA-256 or null, `visibilite` `joueurs` | `mj` default `joueurs`, `cle_origine` null or 1–200 characters, `ajoute_par` a non-null account (for an import, the token's GM), `ajoute_le`); unique index `(univers_id, cle_origine)`, index `(univers_id, ajoute_le)` for the grid. Nature (image or document) is not stored: it is deduced from `type`.

`fichiers_sections` (`fichier_id`, `section_id`, `joint`, `dans_texte`, `dans_bloc_mj`; primary key `(fichier_id, section_id)`; both foreign keys `ON DELETE CASCADE`; `CHECK (joint OR dans_texte)`). `joint` rows are the attachments (at most 100 per section, enforced by the service); `dans_texte` and `dans_bloc_mj` are recomputed on each content write, like `liens`. Indexes on `(section_id)` for rendering and `(fichier_id)` for « Utilisé dans » and deletion.

`fichiers_attente` (`id`, `univers_id`, `cle`, `section_id` null for an illustration, `fiche_id` null except for an illustration, `maniere` `texte` | `joint` | `illustration`; unique `(univers_id, cle, section_id, fiche_id, maniere)`; index `(univers_id, cle)`): the references to a key no file has yet; rows are deleted on resolution.

Same-universe rules (a reference, an illustration and a file share a universe) and the limit of 100 are the service's. Adding or removing an attachment changes neither `version` nor `modifie_le` of the section.

On disk: `<db dir>/attachments/<disque>`, one flat file per library file; uploads are written to `attachments/tmp/` then renamed; `tmp/` is emptied at startup. A row and its file go together: never a row without a file, and a file without a row cannot be reached (random name, no static route). Deleting a file removes the row first, then the bytes after commit; if the bytes' deletion fails the row is gone and the orphan is unreachable.

## Import of files

The import API (`PUT /fichiers/:cle`, `assurerFichier`, AD-104) pushes files with an origin key and an explicit visibility (`joueurs` or `mj`; a replay without it leaves the file's). The script must send `mj` for a file the source uses only in GM content; files no sheet uses enter the library too. It resolves `fichiers_attente`: the texts that named the key are rewritten to `fichier:<id>` and the waiting attachments and illustration are set, in the same transaction and without moving `version` or `modifie_le`. A `PUT /fiches` whose section names more than 100 `fichiers` keys is refused (400 `invalide`, `champ: fichiers`); if resolving would exceed 100 attachments, the extra stays pending and the batch warns « section « Notes » : 100 fichiers joints au plus, « K » reste en attente ». A key deletes a file (`DELETE /fichiers/:cle`, AD-fichiers-suppr-1), a file added on screen being addressed by its id. The sheets' origin key, token and batch rules are those of the import API.

## Acceptance criteria

- Given « plan-du-repaire.png » reserved for the GM and inserted in « Histoire » of « Docks », read by players, Léa reads « Image réservée au MJ. » in its place and her library does not list the file. Inserted inside a GM block, nothing appears for her.
- Given Antor editing a section read by players and choosing a GM-only file from the library, the warning shows; in a GM-only section it does not.
- Given Léa, author with write access to « Notes de la table » (which other players do not read), when she adds « carnet.pdf » from her device the document is attached **and** appears in the library, « Réservé au MJ », « ajouté par lea »; Léa sees it in the section and her library, Teo sees it nowhere.
- Given Antor adding « plan.png » from a GM block of « Port-Sel », the file enters as « Réservé au MJ »; added from « Description » (read by players) it enters as « Visible des joueurs »; later chosen from the library for a GM block, its visibility does not change.
- Given « Carte des Sphères » used by three sheets, when Antor deletes it the dialog lists all three; afterwards Antor reads « Fichier supprimé de la médiathèque. » in its place in « Val-Fortin » and Léa sees nothing.
- Given a player-visible file used by « Port-Sel » (readable by Léa) and by « Rapport secret de l'amirauté » (GM only), Léa's « Utilisé dans » names only « Port-Sel ». A file attached to a section Léa cannot read and inserted in a GM block elsewhere has no « Utilisé dans » block for her and appears under « Non utilisés ».
- Given Antor attaching a location map as PDF, the row offers « Télécharger » and downloads under the original name; an SVG is never rendered in the page.
- Given Antor in player mode on a sheet, he sees neither « Réserver au MJ » nor « Rendre visible des joueurs », nor GM-only files he did not add; he can only attach where players can write.
- Given an ongoing 2 GB upload, when Antor clicks « Annuler » the row disappears and no file is added.
- Given Antor removing « Apparence » with an attached portrait, the confirmation says « … Son contenu et son fichier joint seront retirés. »; afterwards the portrait is gone from the sheet and remains in the library.
- Given the toggle on « Documents », only documents appear, each with its type icon, name and size.
