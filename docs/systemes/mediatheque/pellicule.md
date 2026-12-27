# Film strip in a text

A block of a text whose images read one at a time (the viewer, E-pellicule-1) and the editor's way to write it (E-pellicule-2). Rules: AD-pellicule-1 to AD-pellicule-6.

## Needs

B-pellicule-1 is stated in `../mediatheque.md`. No table, no column, no route: the block is text of a section, stored and exported with it. The README's « Film strip recipe » plays the notation and the reading gestures in stub mode; its tests are `src/services/markdown-pellicule.test.ts`, `frontend/src/ui/pellicule-logique.test.ts`, `frontend/src/ui/editeur-pellicule.test.ts` and the screen tests `src/e2e/pellicule-lecture.test.ts`, `src/e2e/pellicule-editeur.test.ts` and `src/e2e/pellicule-ensemble-besoin.test.ts`.

## Code

Server: the `markdown-it-container` rule of `services/markdown.ts` (marker `+`, `mdSection` and `mdScenario` only). Browser: `Markdown` (`frontend/src/ui/markdown.tsx`) mounts one `Pellicule` (`ui/pellicule.tsx`, `ui/pellicule.css`) per `div.pellicule` through a portal; its pure rules are in `ui/pellicule-logique.ts`. Editor: `blocPellicule` and `dansPellicule` (`ui/editeur-logique.ts`), the `multiple` mode of `SelecteurFichier` (`ecrans/fiche/fichiers.tsx`).

## Recipe

Recipe for B-pellicule-1 and E-pellicule-1, in stub mode, on the seeded universe « Lame d'Ébène ».

1. On a fresh clone, `npm ci && npm run build:wasm` (needs `cargo`, the `wasm32-unknown-unknown` target and the `wasm-bindgen` version of `Cargo.lock`; the README's « Rust / WebAssembly » section gives them).
2. `rm -f /tmp/k.db && npm run build && PORT=3055 DB_PATH=/tmp/k.db KANEVAS_STUB=1 npm start` (fresh seeded database).
3. Log in as `antor` in the browser, or for the API `curl -c /tmp/j -d compte=antor http://localhost:3055/connexion-bouchon` then `-b /tmp/j`.
4. A film strip is a block of the text fenced by two lines of plus signs, its images read one at a time: type it by hand (the editor's button is not part of this recipe), the opening line exactly `+++pellicule`, one image reference per line, the closing line `+++`:
```
+++pellicule
![Plan secret](fichier:11)
![Quais](fichier:<id>)
+++
```
5. Read the `<id>` of a second image from `GET /api/univers/1/fichiers` (with the cookie of step 3) (file 11, « Plan secret de la Guilde », is GM-only: a player reads « Image réservée au MJ. » under the viewer instead of a slide; use two images visible to players to see the whole viewer: « Carte des Sphères » is one, in the media library of the seed, find its id in that list and put it in the second reference). As `antor`, open « Maître Aldric » (fiche 1) ▸ a section ▸ « Modifier », paste the block, « Enregistrer ». Reading gestures to try: the stage shows one image with its caption and « 1 / 2 »; click a thumbnail, or « Image suivante » / « Image précédente » (disabled at the ends, no wrap-around), ← → Home End on the stage, a horizontal drag of 40 px or more on the stage (touch, or the mouse); a click or Enter on the stage opens the enlarged image, Escape closes it and the focus returns to the stage. An image of the block placed inside a `:::mj` block is a slide for the GM only, chipped « MJ seul »; as `lea` (or in « Mode Joueur ») it does not exist and nothing counts it. A strip with one readable image shows its stage only. At 1280, 834 and 390 px the stage is 480, 420 and 300 px high.
Feature tests: `node --import tsx --test src/services/markdown-pellicule.test.ts frontend/src/ui/pellicule-logique.test.ts frontend/src/ui/editeur-pellicule.test.ts` (after `npm ci`); the three screen tests `src/e2e/pellicule-*.test.ts` need Playwright and Chromium.

## Notation, reading and editor

Mockup: `../../maquettes/e09-pellicule.html` (reading at 1280, 834 and 390 px, the enlarged image, the editor's picker,
the GM's slide from a GM block). The text below is authoritative where they differ.

**Notation (AD-pellicule-1).** A block fenced by two lines of **plus signs**, the opening one naming it:

```
+++pellicule
![Aldric jeune](fichier:12)
![Aldric en robe de guilde](fichier:13)
![Aldric blessé](fichier:14)
![Aldric âgé](fichier:15)
+++
```

The opening line is exactly `+++pellicule` (three `+`, lowercase, nothing after but blanks); the closing line is `+++`
(three or more `+`, nothing else). The slides are the images the reading renders inside the block, in the order of the
text; one reference per line is what the editor writes, but several on one line, or text between them, are still read
(below). Unclosed, the block runs to the end of its container (the engine's rule for any container; why `+` and not `:::`: AD-pellicule-1). Inside a GM block
the film strip is a GM block's content like any other; a GM block **inside** the film strip hides its slides from
everyone but the GM (below). Where it is read: the engines that resolve `fichier:` images — a section, a compte-rendu,
a GM's preview and its public twin (`nature: 'section'` and `'scenario'`). Elsewhere (`nature: 'texte'`: the assistant
library's notes) the lines stay text, as `:::mj` does. A map's text and a sound's notes render with `nature: 'section'`
but without a file resolver: their images are their alternative text, so a film strip there has no slide and its
content reads in the flow (below, « no slide »).

**Reading (E-pellicule-1).** The block is one viewer, the full width of the text column:

- **Stage**: the current image, whole (`object-fit: contain`), centred on `--surface-2`, radius `--rayon-champ`; the stage
  keeps one height for every slide so the page does not jump: at most **480 px** (≥ 1024 px wide), **420 px** (761 to
  1023 px), **300 px** (≤ 760 px), and never more than the tallest slide at the column's width (a strip of small
  images stays small). An image is never enlarged past its natural size on the stage. A size-and-placement title
  (`"moyen-droite"`, E-taille-1) on a slide is ignored: the stage sizes every slide.
- **Caption and count**, under the stage on one line: the slide's alternative text (`--texte-2`, 14 px, cut with « … »
  on one line, the whole in `title`), and at the right « 2 / 4 » (`--texte-3`, tabular figures).
- **Arrows**: « Image précédente » (`chevron-left`) and « Image suivante » (`chevron-right`), icon buttons over the
  stage's left and right edges, vertically centred, on `--surface` at 92 % with `--ombre-flottant`, 44 px targets at
  every width. **No wrap-around**: on the first slide « Image précédente » is disabled, on the last « Image suivante »
  (`desactive`, `aria-disabled`); they never disappear, so the stage does not move.
- **Thumbnails**: a strip under the caption, one button per slide, 64 × 64 px (56 × 56 under 761 px; the target is the
  whole thumbnail, ≥ 44 px), `object-fit: cover`, radius 6 px, gap `--e-2`; the current one has a 2 px `--accent`
  outline and `aria-current="true"`, the others `--bord`. The strip scrolls sideways inside itself when it is wider than
  the column (never the page), and the current thumbnail is scrolled into view when the slide changes. Each is named
  « Image 3 sur 4 : <alternative text> » (`aria-label`); thumbnails load lazily.
- **Swipe**: on the stage, a horizontal drag of 40 px or more (more horizontal than vertical) goes to the next slide
  (towards the left) or the previous one (towards the right), at the ends nothing; the stage has
  `touch-action: pan-y`, so a vertical drag scrolls the page. A swipe never opens the enlarged view.
- **Enlarge**: a click or tap on the stage image (it is a button, « Agrandir l’image »; Enter and Space on it) opens
  `Fenetre` in its `image` variant titled by the alternative text (or « Image » when empty), the image at up to the
  window's size; Escape or « Fermer » closes it and the focus returns to the stage. The enlarged view shows that one
  image (no arrows of its own).
- **Keyboard**: the viewer is a named group (`role="group"`, `aria-roledescription="pellicule"`, `aria-label` « Pellicule,
  4 images »); Tab reaches « Image précédente », the stage, « Image suivante », then the current thumbnail (one tab stop
  for the strip, roving `tabindex`); ← and → on the stage, the arrows or the strip change slide, Home and End go to
  the first and the last. A polite live region says « Image 3 sur 4 : <alternative text> » on each change (not on load).
- **Empty alternative text**: the caption line keeps only the count, the thumbnail and the live sentence say « Image 3
  sur 4 » with nothing after, the enlarged window is titled « Image ».
- **Motion**: a 160 ms (`--duree`) fade between slides; none under `prefers-reduced-motion`.
- **One slide**: the stage and its caption — no arrows, no count, no strip; the click still enlarges.
- **No slide** (every reference closed, deleted, waiting, or no resolver): no viewer; the block's content reads in the
  flow.
- **What is not a slide** stays visible, under the viewer, in the order of the text: the frames « Image réservée au
  MJ. », « Fichier supprimé de la médiathèque. » (GM), the waiting tile (GM outside player mode), a document link, any
  paragraph written inside the block. AD-117's rules (a file the reader may not read shows its reserved frame, never a slide) decide them; a player's reserved frame is therefore
  under the viewer, not a slide.
- **GM block inside the film strip**: its images are slides **for the GM outside player mode only**, at their place in the
  order, their stage marked in its top-left corner with `Pastille sens="secrete"`, `lock` and « MJ seul » (the media
  library's GM-only chip), their thumbnail with the same chip as its `lock` icon alone (a 64 px square has no room
  for the word; « MJ seul » is in its `title` and its `aria-label`, « Image 4 sur 4 : <alt>, MJ seul »); the hatched GM frame itself is not drawn inside the viewer. For a player and a GM in player
  mode the server has removed them (AD-114): they are not counted anywhere — « 1 / 3 » not « 1 / 4 », « Pellicule,
  3 images », « Image 3 sur 3 » —, and no chip, gap or sign says one is missing.
- **Loading**: the viewer is drawn at once from the server's HTML (count, arrows, strip: no wait); until an image has
  arrived its stage shows the bare `--surface-2` ground with the `squelette` shimmer, and its thumbnail the same on its
  square; nothing moves when it arrives (the stage height is fixed).
- **Image failure, offline included**: a slide whose image does not load (an error, or the network gone before it
  arrived) shows « Image indisponible. » centred on the stage (the P-12 failure text) and the neutral thumbnail motif of
  the attachments (`.vignette.indisponible`); it stays a slide, the arrows and the count go past it, and its stage is
  not a button (nothing to enlarge). An image already shown stays shown when the network goes. A right lost while reading (the file reserved meanwhile)
  changes nothing until the text is read again, except that an image not yet loaded then fails as above. Every slide failing is
  the same, slide by slide: the viewer stays, each stage says « Image indisponible. ».
- **Without the viewer** (a reader that does not run the screen code): the server's HTML is a `div.pellicule` holding the
  images in order, so they read stacked.

**Components (`../../charte.md` « Components of the film strip »).** The viewer is
`Pellicule`; its arrows the *flottante* variant of `BoutonIcone`; the enlarged view `Fenetre` `image`; the GM chip
`Pastille sens="secrete"`; the failed slide reuses the « Image indisponible. » motif of the attachments; the picker is
`SelecteurFichier` in its *multiple* mode, whose order badge is its own; the toolbar button is one more of `.outils-md`.

**Editor (E-pellicule-2).** In « Écrire », after « Fichier », the toolbar button « Pellicule » (icon `gallery-horizontal`),
for who may write the text and wherever « Fichier » is (it needs the media library: not in a text that holds no file).
It opens « Choisir des images »: E-19's picker (« Choisir un fichier », `SelecteurFichier`) in a **multiple** mode —
images only (the nature switch hidden, as for an illustration), filtered to what the account sees, no « Ajouter depuis
l'appareil » tile (the picker takes from the library only, B-pellicule-1). A click (or Space) on a tile ticks it and shows its
**order number** (1, 2, 3…) in a corner badge; a second click unticks it and renumbers the others. The foot of the box
says « Aucune image choisie », « 1 image choisie », « 3 images choisies » and holds « Annuler » and the primary « Insérer 3 images », disabled until **two** images
are ticked, its label « Insérer des images » until then (a strip of one is an image: insert it with « Fichier »). The search and « Charger la suite » keep the ticks.
Confirming writes, at the caret and on lines of their own (the newline rules of « Fichier »'s insertion), the block of
the notation above, one `![<nom>](fichier:<id>)` per line in the ticked order, and puts the caret after the closing
`+++`. **Caret already inside a film strip** (between its fences): the same picker, the button « Ajouter 3 images »,
labelled « Ajouter des images » and disabled until **one** image is ticked, and only the image lines are inserted at the caret's line — no new fences. Choosing adds
nothing to the media library and changes no file's visibility (same rule as « Choisir dans la médiathèque »); the B-55
warning reads the references as it does for any (a GM-only image outside a GM block of a section players read). The
order is the text's: to reorder, move the lines. « Aperçu » shows the viewer as in reading.

**Placement, roles, states.** E-pellicule-1 is not a screen: it is the reading of a text on **E-9** (sections, an
adventure's sections, an element of a game system opened on E-9, the « Comptes-rendus » block's texts), on E-12
(proposals' « Rendu ») and in every « Aperçu »; E-pellicule-2 is a button of the text editor (E-9, and the compte-rendu's
editor that opens on E-9). Roles: **reading** is everyone's who reads the text, with the slides AD-117 and AD-114 leave
them (a player: readable images outside GM blocks; a GM outside player mode: all, GM-block slides chipped); **the
button** goes to a GM outside player mode and a player who may write the section (a compte-rendu's author on his own
text); a GM in player mode and a plain reader have no editor: hidden, never refused. Picker states (those of
`SelecteurFichier`): *loading* — four skeleton tiles; *empty* — « Aucune image à choisir. »; *error* —
« Impossible de charger la médiathèque. » with « Réessayer »; *offline* — the shell's existing connection banner (`Bandeau` `perdue`, « Connexion perdue. Ce que vous voyez peut
être dépassé ; rien n’est enregistré tant qu’elle ne revient pas. ») shows and « Insérer » is disabled while the
connection is lost, enabled again when it returns, the ticks kept;
*a ticked file gone meanwhile* — on confirm, each ticked id is read again (`…/fichiers/:id/detail`): the gone ones are
left out, the message « 1 image n'existe plus : elle n'a pas été insérée. » stays in the box, and the rest is inserted
only if at least two remain (one inside an existing strip), else nothing is inserted and the box stays open with the
ticks still there. A search with no result shows the single mode's « Aucune image à choisir. », (the picker does not tell a
first empty from a search's; the ticks are kept and come back when the search is cleared). Saving's error, version
conflict, offline and a right lost while editing are those of the section (E-9, « Écrire »); a reader
who may not write (a shared link, a player without the right) has no editor, so no button.
Picker's extreme content: a library of hundreds of images — « Charger la suite », ticks kept across pages,
no cap on the number ticked; a long file name — the tile's name cut. Extreme content: 40 slides — the strip scrolls, the count reads « 12 / 40 »; a very long alternative text is cut on
one line; a portrait 3:4 and a panorama 4:1 in one strip — one stage height, each image whole on `--surface-2`; two
film strips in one section are two independent viewers.

E-pellicule-1 and E-pellicule-2 are a block and a button of E-9 (and of the texts E-12 and the previews show), not screens.

| | GM outside player mode | GM in player mode | Player who may write the text | Reading player, or any reader without the right to write | Assistant, MCP door, import token (read or write) |
|---|---|---|---|---|---|
| Viewer (E-pellicule-1) | every readable image a slide, GM-block slides chipped « MJ seul » | the player's view | the player's view | the images it may read (AD-117: a file it may not read is the « Image réservée au MJ. » frame under the viewer, never a slide) outside GM blocks (AD-114: a GM block does not exist for it); nothing counts the others | no viewer: they read text, the block as its `+++` lines (`markdown` form, AD-pellicule-2), under the rules of their role for `:::mj` (AD-114) |
| « Pellicule » button (E-pellicule-2) | yes | hidden (no editor) | yes | hidden (no editor) | — (they write the notation as text) |

**Criteria.**
- Given a section players read holding a film strip of four images visible to players, when Léa reads it at 1280, 834
  or 390 px, then one stage image shows, « 1 / 4 », four thumbnails; the third thumbnail gives « 3 / 4 »; « Image
  suivante » on the fourth is disabled; on a phone a swipe to the right goes back one.
- Given the same block, when she clicks the stage image, then `Fenetre` (`image`) opens on it, and Escape returns the
  focus to the stage.
- Given a film strip whose second image sits in a GM block, when Antor reads it outside player mode, then « 1 / 4 »
  and the second thumbnail carries « MJ seul »; when Léa reads it, then « 1 / 3 » and nothing says a fourth exists.
- Given a section without the block holding two images, when anyone reads it, then both show one under the other, as
  before.
- Given Antor in « Écrire », when he opens « Pellicule », ticks three images and confirms, then the text holds
  `+++pellicule`, the three references in the ticked order and `+++`, on lines of their own; with one tick « Insérer »
  is disabled; with the caret inside that block, « Ajouter 1 image » adds one line and no fence.
- Given a film strip of three readable images whose second fails to load (an error or no network), when Léa reaches
  it, then its stage says « Image indisponible. », « 2 / 3 » shows, the stage opens nothing on click, and « Image
  suivante » leads to the third.
- Given a film strip with one readable image, then the stage and caption show, without arrows, count or strip; given
  one with none readable, then no viewer, and the block's frames read in the flow.
- Given Antor in player mode on the GM-block film strip, then he sees Léa's view, « 1 / 3 », no chip.
- Given Antor in « Écrire » while the connection is lost, when the picker is open, then the connection banner shows
  and « Insérer » is disabled, the ticks kept.
- Given a film strip whose images have not arrived yet, when Léa opens the sheet, then count, arrows and strip show at
  once and each stage and thumbnail shimmers on `--surface-2` until its image arrives, without the page moving.
- Given 40 readable images in one block, then the strip scrolls inside itself and the count reads « 12 / 40 » on the
  twelfth; a very long alternative text is cut on one line with « … ».
- Given the picker open on a library without images, then « Aucune image à choisir. »; on a failed load, « Impossible
  de charger la médiathèque. » and « Réessayer ».
- Given a ticked image deleted meanwhile, when he confirms with two others ticked, then the two are inserted and « 1
  image n'existe plus : elle n'a pas été insérée. » shows.
