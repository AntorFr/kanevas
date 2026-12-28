# Battlemap — asset library and art direction

Screens E-25 (asset library) and E-26 (art direction), the needs B-96 to B-98, the journey P-26. Maquettes: `docs/maquettes/e25-bibliotheque.html`, `e26-direction.html`. The model and tables are in `cadre.md`.

## Needs

- **B-96** — Each universe has an **asset library**: pictures of a **category** (object, vessel, scenery, floor texture, wall texture) that a map knows how to place. An asset carries a name, its category, its **footprint in cells** (width × height, whole cells; a floor or wall texture has none), whether it is **seen from above** (an asset that is not top-down is flagged and still usable), free tags, and is a file of the media library (B-54), so it keeps its visibility rule. The GM and the players read the library (a player sees the assets the GM left visible); only the GM writes it. *(P-26)*
- **B-97** — The GM **adds assets by hand**: dropping images in the library (several at once, each named from its file and given the category chosen for the drop), picking images already in the media library, then correcting any property one by one or by selection. Removing an asset used by maps first says on how many maps it is placed. *(P-26)*
- **B-98** — Each universe has an **art direction**: a text (Markdown: style, palette, mood, what to avoid) and **reference images** (media-library files). The GM edits it by hand; the assistant can propose and write it on request, the previous text being kept one step for « Annuler ». Players do not see it: its reference images and the draft files are GM-only files of the library. *(P-26)*

(B-99 and B-100 are in `generation.md` and `editeur.md`; B-110, the registry, is on the main page.)

## Rules

- **AD-151 — An asset is a library file plus a row.** `ajouterFichier` (AD-117) stores the bytes; `bm_assets` adds what a map must know. The type is sniffed (`typeParSignature`); only images are assets; SVG is refused (script risk, AD-66). Visibility `mj` makes the asset GM-only. A second store for asset bytes is rejected (two upload paths, AD-65).
- **AD-152 — The art direction is a plain text and files**, written by the GM or on his request. The assistant tool writes it under the GM guard, keeps `texte_precedent` and returns an `evenement` for « Annuler » (AD-76). Proposals (AD-79) are rejected: a proposal is for a section others read, here one GM owns one text.
- Module layout and routes: AD-battlemap-assets-1. Two add origins `{ou:'bibliotheque'}` (visibility `joueurs`) and `{ou:'direction'}` (visibility `mj`), deduced by `ajouterFichier`, never sent by the client; `effacerFichier` refuses a file backing an asset (`conflit`, `detail: 'fichier_bibliotheque'`): AD-battlemap-assets-2. Reads and counts: AD-battlemap-assets-3. Refusal codes: AD-battlemap-assets-5. Stub seed: AD-battlemap-assets-4.
- A player's list is filtered in the query (`valide` and file `joueurs`), counts included; the GM in player mode reads as a player. « Utilisé sur N carte(s) » (« 0 carte », « 1 carte », « 3 cartes ») is `usagesAsset`, which reads the universe's map documents through the core's `compterUsages` (a map counts once).
- A write of the library or the direction by a non-GM answers `introuvable`, by a GM in player mode `refuse`; the direction is `introuvable` to a non-GM and to a GM in player mode; a tool the role may not use answers like an unregistered path. `GET assets/fichiers-disponibles` is for the GM outside player mode only. `bibliotheque_pleine` (conflit) is the code of the 5 001st asset.
- Art direction: `source` (`mj` or `assistant`); `ecrireDirection` takes an origin; the assistant's call sets `texte_precedent` and `source = 'assistant'`; the GM's « Enregistrer » sets `source = 'mj'` and also keeps `texte_precedent`. `annulerDirection(db, universId, compteId, version)` (GM outside player mode; stale version → `conflit` / `version`) puts `texte_precedent` back, empties it, sets `source = 'mj'` and raises `version`: one step, no redo (`POST …/battlemap/direction/annuler`). The banner of E-26 is read from the server (`source = 'assistant'` and a non-null `texte_precedent`), so it survives a reload (AD-battlemap-assistant-3).
- Routes (guarded scope, C-5, under `/api/univers/:id/outils/battlemap/`): `GET assets` (filters category, search, tags), `POST assets` (one image per request, multipart), `POST assets/depuis-fichier`, `PATCH assets` (a selection, one transaction), `GET assets/:aid/utilisation`, `DELETE assets` (a selection), `GET assets/fichiers-disponibles`, `GET|PUT direction`, `POST|DELETE direction/images`, `POST direction/images/depuis-fichier`, `PATCH direction/images/:fid` (caption), `POST direction/annuler`.

## E-25 — Asset library

Address `/univers/:id/outils/battlemap/assets`; the screen answers only when the tool is enabled and visible to the role (otherwise « Page introuvable. »). Tabs « Assets », « Direction artistique » (GM only) and « Génération » (`generation.md`).

**Content.** The categories as segments (Tous, Objets, Vaisseaux, Décors, Sols, Murs) with counts, a search box (name and tags, substring, case and accents folded) and tag filters (AND); a grid of cards: picture on a checkered background, name, footprint « 2×1 », a « Vue de dessus » mark absent when the asset is not top-down, « Brouillon » on a draft, « MJ » for a GM-only asset (the mark is the file's `mj` visibility).

**GM.**
- « Ajouter des images »: a drop zone and « Choisir dans la médiathèque » (lists the library images that back no asset; the chosen files keep their visibility). A dialog lists the files and asks the category once (default: the active segment). Each image becomes an asset named from its file (extension removed, 80 characters), visible to players, with footprint `1×1` for `objet`, `vaisseau`, `decor` and none for `sol`, `mur`. Files go one request each: a refused file (not an image, SVG) gives « <nom> n'est pas une image. » and does not stop the others; a toast counts the added ones.
- Selection: check boxes and shift-click; the bar edits the selection at once (category, footprint, top-down, tags, visibility; a footprint on a `sol` or `mur` is refused: « Un sol ou un mur n'a pas d'empreinte. ») and « Retirer… ». Removal confirms with « Utilisé sur N carte(s) »; on confirm the rows are deleted and the files stay in E-19. Placed elements become placeholders for the GM and vanish for players.
- The card of one asset opens a side panel: name, category, footprint, tags saved with « Enregistrer »; its visibility switch and « Retirer… » act at once. Changing visibility goes through `modifierFichier`.
- A draft card (left by a batch) offers « Accepter » and « Écarter » only, no selection box, no panel; « Retirer… » on a draft is « Écarter ». The GM sees a « Brouillons » segment (count) after the five, only when one exists; drafts are absent from a player's list and counts.

**Player.** The grid, search, filters and counts of what she sees; no tab bar, selection, add button or panel; GM-only assets and drafts are absent, not refused.

**Phone and tablet.** One column, 2-column grid, 44 px targets, the panel as a full-screen sheet, the selection bar sticky at the bottom; at 768 px the panel overlays the grid.

| State | Text |
|---|---|
| empty (GM, generation available) | « Aucun asset. Déposez des images ou lancez une génération. » |
| empty (GM, no generation) | « Aucun asset. Déposez des images. » |
| empty (player) | « La bibliothèque est vide. » |
| one category empty | « Aucun asset dans cette catégorie. » |
| loading | « Chargement de la bibliothèque… » |
| error | « Impossible de charger la bibliothèque. » + « Réessayer » |
| search without result | « Aucun asset ne correspond. » + « Effacer les filtres » |
| refused file | « <nom> n'est pas une image. » |
| full | « Bibliothèque pleine (5 000 assets). » (the add buttons are disabled) |
| failed add, save, removal | `Alerte` « Impossible d'ajouter <nom>. », « Impossible d'enregistrer. », « Impossible de retirer. » + « Réessayer », the selection kept |
| offline | the shell `Banner` « Connexion perdue », write controls disabled |

A name of 80 characters is cut with an ellipsis on the card and whole in the panel; 10 tags wrap.

## E-26 — Art direction

GM only (`?onglet=direction`); a player, a GM in player mode and a non-member get « Page introuvable. ».

**Content.** A Markdown text area (up to 5 000 characters; the counter turns to the danger tint at 5 000 and typing stops); the reference images (at most 8, dropped or chosen from the media library, with captions; a file chosen from the library becomes GM-only through `services/fichiers.ts` and the screen says so); « Enregistrer »; « Demander à l'assistant » (next to the title; opens E-12 with a prefilled request, `editeur.md`); after an assistant change a banner « Texte modifié par l'assistant » with « Annuler » (`BandeauAnnulable`).

- « Enregistrer » writes the text with the version read; a stale version shows « Ce texte a changé depuis que vous l'avez ouvert. » + « Recharger ». The ninth reference is refused: « 8 images au plus. ». Removing a reference (icon button « Retirer la référence <légende> ») acts at once with a toast.
- Banner states: loading, « Annuler » disabled and labelled « Annulation… »; done, « Texte précédent rétabli. »; error, « L'annulation a échoué. Réessayez. » with « Annuler » enabled; stale, the stale-version message and « Recharger »; offline, « Annuler » disabled with « Connexion perdue : « Annuler » est désactivé. ». A hand save also removes the banner.
- States: empty « Aucune direction artistique. La génération et l'assistant travailleront sans style. » (both fields are offered as they are); no reference « Aucune image de référence. »; loading « Chargement de la direction artistique… »; error « Impossible de charger la direction artistique. » + « Réessayer »; offline, the typed text is kept and « Enregistrer » is disabled.

## Roles

| | GM | GM in player mode | Player | Instance admin (not a member) |
|---|---|---|---|---|
| E-25 | grid, search, filters, segments; add, select and edit, panel, remove; sees GM-only assets and drafts | as a player; no tab bar | grid, search, filters, counts of what she sees; no write control, GM-only assets and drafts absent | « Page introuvable. » |
| E-26 | everything above | « Page introuvable. » | « Page introuvable. » | « Page introuvable. » |

Vocabulary: « Bibliothèque » is the screen, an *asset* an image of it, the *direction artistique* the E-26 tab.

## P-26 — Fill a library in the universe's style (Antor, GM, Sunday evening, office)

*« Éneria » is dark science fiction, painted, worn metal; he wants a library for his ship interiors.*

1. **E-26**: he writes the art direction (or asks the assistant — « Demander à l'assistant » opens E-12 with the request — which writes a text from the universe's sheets; E-26 shows « Texte modifié par l'assistant » with « Annuler »), corrects the text or cancels it, and adds three reference images from the media library.
2. **E-25**: he drops fifteen images he already owns: each lands with the category of the drop, and he fixes footprints in a selection (« 2×1 » for the bunks).
3. For what is missing he opens **E-27** (`generation.md`): twelve lines (« Couchette », « Console de commande »…), « Lancer » — twelve drafts arrive one by one, each shown on a neutral grid; he accepts nine, regenerates two with a remark (« plus usé »), discards one.
4. The next day the assistant, asked for « dix décors de station abandonnée », drafts the list through the dedicated skill: the answer carries « Lot préparé : 10 assets » and « Ouvrir »; in E-27 the batch waits as « Préparé » and he starts it there.
5. Léa (player) opens **E-25** and finds the assets Antor left visible; nothing to write, no art direction.

*Highlight*: step 3, the drafts that appear one by one in his style.

*Failure paths*: no image engine — the generation entry is absent, steps 1 and 2 stand; a batch is already prepared or running — the assistant answers « Un lot est déjà préparé ou en cours. Ouvrez-le dans la génération. »; the art direction was changed elsewhere — « Ce texte a changé depuis que vous l'avez ouvert. » and « Recharger »; offline — « Annuler » is disabled; the cancellation fails — « L'annulation a échoué. Réessayez. »; the assistant is unavailable (no token) — « Demander à l'assistant » is absent, steps 1 to 3 stand by hand; one asset fails — its line says « Échec » with « Réessayer », the others go on; the batch is interrupted by a restart — the running line is marked « Interrompu » and « Reprendre » restarts it; a file that is not an image — refused with its name; removing an asset says on how many maps it is placed; a ninth reference — refused; the library holds 5 000 assets — « Bibliothèque pleine »; the library fails to load — « Impossible de charger la bibliothèque. » and « Réessayer »; the library is empty — « La bibliothèque est vide. ».
