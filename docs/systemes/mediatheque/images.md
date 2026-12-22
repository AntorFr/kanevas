# Images in a text, attached images, generated images

How an image appears in a sheet's text (size and placement, E-taille-1), the image attached by the assistant (the « Image attachée » block of E-12), and the rules every image follows. Rules: AD-taille-1 to AD-taille-3, AD-44, AD-89, AD-66.

## Needs

B-taille-1 (size and placement of an image in a text) and B-25 (an image generated and attached in one action) are stated in `../mediatheque.md`. The assistant's engine and tool are described in `moteur-image.md`.

## Size and placement of an image in a text (E-taille-1)

**Notation.** The image's own Markdown *title*: `![alt](fichier:12 "moyen-droite")`. The title is `<size>-<placement>`, size in `petit`, `moyen`, `grand` and placement in `gauche`, `droite`, `centre`, written exactly so (lowercase, one hyphen). Anything else in the title (a real tooltip, a typo, a size alone) is **not a setting**: the image shows with no setting and the text is left as written. With no title the image shows at the full column width of its natural size, in the flow. The address stays `fichier:<id>`, so references, the import's `fichier:cle:` rewriting, the export and the assistant's `[…](fichier:<id>)` form carry the setting as plain text. The parser is one pure function of `services/markdown.ts`; the editor has its twin in `editeur-logique.ts` with the same table (AD-taille-1).

**Reading.** A set image is `<img class="img-<size> img-<placement>">`, added by the `fichiers` rule of `rendreMarkdown` (AD-taille-2). `gauche` / `droite` float the image to that side, the paragraph text wraps it with a `--e-4` gap; `centre` is a block centred between two paragraphs, no wrap. Widths, as a share of the text column, capped at the file's natural width (an image is never enlarged): `petit` 25 %, `moyen` 40 %, `grand` 60 %. **Phone** (up to 760 px): no float, every placement becomes a centred block, `petit` 40 %, `moyen` 70 %, `grand` 100 %. A float never leaves its section (the `.md` container clears it). Closed, deleted and waiting references keep their frames; a setting on them is ignored. The setting applies in a **section** or a compte-rendu, preview of its public text included (`rendreApercu`); the standalone scenario and system-entry text natures do not interpret `fichier:`.

**Editor (E-taille-1).** In « Écrire », when the caret is inside an `![…](fichier:N…)` reference, the toolbar button « Image » (icon `image`) is enabled. It opens a `Menu` (trigger variant `outil`) with two single-choice groups, « Taille » (Petit, Moyen, Grand) and « Placement » (À gauche, À droite, Centrée), and a « Sans réglage » action. Choosing writes the title in the text at once (both groups are needed: the first choice completes the other with `moyen` / `centre`); « Sans réglage » removes it. Keyboard: ↑ ↓ cross the choices, Échap closes and focus returns to the field. Icons: `align-left` / `align-right` / `align-center`, and three `square` of growing size. The text is the single source: the menu reads the title back from the reference at the caret, so a hand-typed setting shows selected. « Aperçu » renders it as reading does.

**Where it lives, who, states.** E-taille-1 is a button of the section editor of E-9 (and of a compte-rendu's editor, E-13, which opens on E-9), not a screen; reading is E-9's. A GM outside player mode and a player who may write the section get the button; a GM in player mode and a plain reader have no editor, so it is **absent**, never refused. States: *empty* — the caret is outside an image reference, the button is `desactive` and its `title` says « Placez le curseur sur une image »; *loading* — none, the choice is a local edit; « Aperçu » with a set image waits and fails like any preview (« Aperçu en cours… », « L'aperçu n'a pas abouti. Réessayez. » with « Réessayer », the field intact); *error, version conflict, offline* — those of saving the section, nothing of its own is added. A closed, deleted or waiting reference is still a reference: the button is active and writes the title, reading ignores it. Extreme content: a very long alt text or several images on one line change nothing (the caret's reference is the one between the nearest `![` and `)`); an image narrower than its share is never enlarged, so sizes may look alike; two floats in a row stack on their side. The menu says « Centrée », the notation says `centre`, the reading is a centred block: one setting, three spellings, mapped once in a shared table.

The import and the export carry the content verbatim (AD-taille-3): a setting is a content change like any other in the replay comparison, and the notation is documented for script authors.

## The « Image attachée » block (E-12)

Below the assistant's answer, like other writes, an `image_attachee` event: an « Écrit par l'assistant » block labelled « Image attachée à la section « Apparence » de « Maître Aldric » », **the image thumbnail** (at most 240 px wide, aspect ratio preserved, alternative text the requested description) and an « Ouvrir la section » link to E-9 at that section. The thumbnail is read through the authenticated files route: no public address. Same common texts and six states as the assistant panel. Mockup: `e12-assistant.html` (« Image attachée » block, generation failure).

**What the assistant does.** The **GM** catalogue has the `generer_image` tool; the player's does not. The GM asks « Fais un portrait pour Apparence d'Aldric »: the assistant describes the image, has it generated, attaches it to the section (as if the GM had added it through « Joindre un fichier ») and says so. A request attaches **only one** image; it is a media library file (E-19) attached to the section, its visibility deduced from where it is added (« Visible des joueurs » if players can read the section, « Réservé au MJ » otherwise), which the GM may reserve, remove or replace from E-9 or E-19. A player asking for an image lacks the tool: the assistant replies that it cannot, with no event and nothing attached (the wording is the model's; the check is the absence of a write). Without an available engine (neither stub nor Codex) the tool is absent from the GM catalogue too.

| State | What is shown | Available actions |
|---|---|---|
| Empty | Not applicable: the block exists only if an image was attached | — |
| Loading | A grey frame « Chargement de l'image… » (`role="status"`); label and link already present | « Ouvrir la section » |
| Error | Image removed since or unreadable: the frame says « Image indisponible. » with « Recharger l'image »; label and link remain | « Recharger l'image » (the same answer if the image was removed); « Ouvrir la section » |
| Offline | Banner; an already loaded thumbnail remains; otherwise « Image indisponible. » with « Recharger l'image » disabled until back online | Read, open |
| Refused | Role or permission removed afterwards: the thumbnail read and the link answer « Page introuvable. » (the frame says « Image indisponible. », no useful reload); otherwise not applicable, the event exists only for a GM who just wrote to this section | — |
| Long content | A 120-character sheet title and an 80-character section title wrap in the label; a very tall image fits within 240 px width and 320 px height | Same |

**During generation.** The assistant answers only at the end: « Kanevas réfléchit… » stays displayed; after 20 seconds, **for a GM only**, it becomes « Kanevas travaille toujours… Une image peut prendre jusqu'à trois minutes. » (`role="status"`); a player keeps « Kanevas réfléchit… ». The client does not abandon the request before 300 seconds; a request with an image lasts at most 270 seconds on the server, beyond which the panel shows « Je n'ai pas pu répondre — réessayer ». Closing the panel does not stop it; reloading or leaving the universe abandons it and nothing is attached.

**Failures, stated by the assistant** (an answer with no event, nothing attached): a failed or overlong generation, « Je n'ai pas pu générer l'image. »; a full section, « Cette section porte déjà 100 fichiers joints. »; write permission removed meanwhile, « Vous ne pouvez pas modifier cette section. »; a second image in one request, « Une seule image par demande. »; a description over 500 characters, « La description est limitée à 500 caractères. » (the assistant suggests a shorter one); no engine, the assistant says it cannot generate an image. In stub mode a request whose description contains « échec » gives the first case.

## Roles

| | GM | Player | GM in player mode | Instance admin without a role |
|---|---|---|---|---|
| Size and placement of an image in a text | Yes | On a section they write | Absent | — |
| `generer_image` | Yes (the tool stays in player mode) | No tool | Yes | No E-12 |
| « Image attachée » block | Yes | Never | Yes | — |

## Data

No table, no column: a generated image is an ordinary library file (`fichiers`, joined to its section through `fichiers_sections`), created by `ajouterFichier`. The requested description is stored nowhere; only the file is. The image engine's credentials live in `CODEX_HOME` on the volume, outside the database. A size or placement setting is text of a section, stored with it.

## Acceptance criteria

- Given Antor, a GM, and « Apparence » of « Maître Aldric », when he asks « Fais un portrait pour « Apparence » d'« Maître Aldric » », the thread shows « Image attachée à la section « Apparence » de « Maître Aldric » » with the thumbnail and « Ouvrir la section », and the section opened on E-9 has one more image attachment, also listed in E-19.
- Given Léa, a player, the same request makes the assistant answer that it cannot, and the section gains no attachment.
- Given Antor in stub mode, a request containing « échec » gives « Je n'ai pas pu générer l'image. », no « Image attachée » block and no extra file.
- Given a section already carrying 100 attachments, the assistant says « Cette section porte déjà 100 fichiers joints. » and nothing is attached.
- Given an image attached then removed from E-9, when Antor closes then reopens the panel the thumbnail is reread: the frame says « Image indisponible. » with « Recharger l'image », « Ouvrir la section » still leads to E-9, and « Recharger l'image » returns the same text.
- Given a loading thumbnail, the grey « Chargement de l'image… » frame precedes the image; when the connection is lost before the read, the banner appears and the frame says « Image indisponible. » with « Recharger l'image » disabled until back online. An already loaded thumbnail stays displayed when the connection is lost; when Antor's role is removed, the read answers « Page introuvable. » and the frame says « Image indisponible. ».
- Given Léa, when the assistant takes more than 20 seconds she sees « Kanevas réfléchit… » and never the image text; Antor sees the image text after 20 seconds, even for an unrelated request.
- Given a 120-character sheet title and an 80-character section title, the label wraps and a very tall image stays within 240 × 320 px.
- Given an instance without an engine, Antor's request for a portrait is answered with « cannot generate an image », without an event or attachment.
- Given a caret inside `![…](fichier:12)`, the « Image » button is enabled; choosing « Moyen » then « À droite » writes `"moyen-droite"` in the reference; « Sans réglage » removes it; with the caret elsewhere the button is disabled with « Placez le curseur sur une image ». Read on a phone, a right-floated image is a centred block.
