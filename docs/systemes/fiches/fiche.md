# Fiches — The sheet and its screens

A sheet and its sections: creation, audience of a section, concurrent writes, title, deletion, and the screens E-3 (overview of a universe), E-8 (list of a type) and E-9 (the sheet). The text of a section is in [contenu.md](contenu.md), the tree in [hierarchie.md](hierarchie.md), the types in [types.md](types.md), relations in [relations.md](relations.md), search and aliases in [recherche.md](recherche.md), keys and history in [cles-historique.md](cles-historique.md).

## Needs

- **B-7** — A GM creates typed sheets from the list of a type (E-8), among the types enabled for their universe (the list is in [types.md](types.md)). *(P-3, P-4, P-13)*
- **B-8** — A sheet consists of sections that the GM adds, reorders and removes on the sheet (E-9); for each, the GM chooses whether players may read or write it, and which player is its author with their own permissions. The GM reads and writes everything. *(P-3, P-7)*
- **B-9** — When an account opens a sheet it sees only the sections it may read, with no titles or traces of the others; a sheet with nothing readable does not exist for it. *(P-6)*
- **B-11** — A search in the list of a type returns only the sheets the account may read, titles included. *(P-6; the search itself is in [recherche.md](recherche.md))*
- **B-12** — A GM switches their reading to Player mode on a sheet or map to see what a player at their table who authors no section would see. *(P-3)*
- **B-39** — A GM changes a sheet's **title**, **type** and **parent** after creation, from its header (E-9). A session report's type cannot change and a sheet cannot become a session report. *(P-14)*
- **B-40** — A GM **deletes a sheet** from its header (E-9), after a confirmation naming what goes with it (sections and their file references, relations targeting it, placements on maps; the files stay in the media library); its children move up under its parent; links targeting it become broken links. A deletion leaves a history line (90 days) with the content readable 30 days ([cles-historique.md](cles-historique.md)). A deleted imported sheet **returns** on the next replay if the script still sends it: to keep it away, delete it from the export. *(P-14)*
- **B-41** — A GM **deletes a universe** from its settings (E-14), typing its name to confirm; all its content and tokens go, its members lose access, and its address answers like an unknown one. An attached game system remains. *(P-10)*
- **B-57** — A GM sees at a glance, in GM mode, which sheets the players cannot see: a sheet none of whose sections is readable by players (or with no section at all) carries the amber « MJ seul » badge on its card (E-8), on its tree line and in its header (E-9); the GM filters the list by visibility (« Toutes », « Visibles des joueurs », « Réservées au MJ »). Nothing is stored: the state is read from the sections, and opening one section to the players removes the badge. A player, and the GM in Player mode, see neither badge nor filter. *(P-3)*

## Journeys

### P-6 — Catch up before the session (player, Wednesday evening, phone)

1. **Home** (E-1) → the universe's **overview** (E-3): the latest reports, the visible maps.
2. They browse the **character list** (E-8), a grid of illustrated cards, and recognise Aldric by his portrait — or search for his name; on the place list they filter by **sub-type** (« Taverne ») among those of sheets they see; then open the **sheet** (E-9): only what the table knows.
3. They open the **map** (E-11), tap a token, reread the sheet.
4. Or ask their **assistant** (E-12) « que sait-on d'Aldric ? ».
5. On « Port-Sel » (E-9) Léa reads « S'y trouvent : Personnages (1) » (see [relations.md](relations.md)), and in the grid the « mort » mark on a portrait.
6. **Aventures** (E-8): they see « La Couronne brisée », « En cours », and read what its sheet shows to players — its « Présentation », never the scenarios beneath it, whose sections are closed.

*Failures.* They ask to read « Vérité »: the assistant answers « Introuvable. », like the interface; the assistant is unavailable or fails: the panel says so and the sheet stays readable. An illustration does not load (phone network): the card shows the fallback thumbnail, never a broken image, and the sheet « Image indisponible. »; a sheet the GM has since closed to players disappears from the grid, and its illustration's address answers like an unknown address.

### P-7 — Maintain a character's story (player)

1. The GM has created the PC's sheet and entrusted a section to the player as author (E-9).
2. The player writes it on the **sheet** (E-9), uploads a portrait, or asks their **assistant** (E-12) to add a paragraph.

*Failures.* Writing in a section they can read but cannot write: « Vous ne pouvez pas modifier cette section. », nothing is written. Upload failure (empty file, section already at its limit of 100 attachments, interrupted upload, write permission lost): the file is not attached, the section explains why, no partial operation remains.

### P-12 — Read the imported collection (Antor, GM, then Léa, Player, on a phone)

1. Antor opens **« Lieux »** (E-8), switches the list **to a tree**: « Les Sphères » (« Lieu · Sphère ») expanded shows « Port-Sel » (« Lieu · Port »), which expanded shows « La Taverne du Kraken » and « Les Docks »; he filters by sub-type « Port ».
2. He opens « Port-Sel » (**E-9**): the breadcrumb « Lame d'Ébène › Lieux › Les Sphères › Port-Sel »; Markdown text (sub-headings, a district table, an inserted image); links to « Maître Aldric » and « La Guilde des Brumes »; amid « Histoire », a **GM block** hatched in amber; at the bottom « Contient » and « Mentionnée dans »; beside the type its sub-type « Lieu · Port »; below the title its aliases and labels.
3. He switches to **Player mode**: the GM block has disappeared without a gap; the link to « La Guilde des Brumes », a GM-only sheet, has become text; « Mentionnée dans » has lost « Rapport secret de l'amirauté » and « La Guilde des Brumes ».
4. Léa, on her phone, opens **search** (E-17): « sous-main », a word found only in the GM block, gives no result; « guilde » finds « Port-Sel » but never the sheet « La Guilde des Brumes »; she finds « Port-Sel » by its alias « Salport »; she taps the label « Côte des Brumes » and sees sheets she reads.
5. She opens « Maître Aldric » through a link, then returns through the breadcrumb.
6. She asks her **assistant** (E-12) « que sait-on de Port-Sel ? »: it cites nothing from the GM block.
7. Antor, back on « Port-Sel », puts the caret in the port's image, opens « Image » (E-9, « Écrire ») and chooses « Moyen » then « À droite »; he saves. In reading, the text of « Histoire » wraps the image on the right; on Léa's phone the image is a centred, readable block.
8. Antor opens « Maître Aldric », a PNJ with four portraits stacked in « Description ». In « Écrire » he removes the four lines, leaves the caret there, opens « Pellicule », ticks the four portraits in the order he wants (the tiles show 1, 2, 3, 4) and confirms « Insérer 4 images »; he saves. In reading, Léa sees the first portrait, « 1 / 4 », and four thumbnails; she goes to the third by its thumbnail, to the fourth by « Image suivante », back to the third by swiping right on her phone, and taps it: it opens enlarged, Escape brings her back to the strip on the same image. Antor's « Aperçu » shows the same viewer, as does a compte-rendu, an adventure's section, a game system's element and a proposal's « Rendu » (E-12). Details: [pellicule.md](../mediatheque/pellicule.md).

*Highlight*: the same sheet read by Antor then Léa — the secret is neither shown, findable, nor hinted at. *Failures*: an inserted image does not load — « Image indisponible. » in its place; a link to a removed sheet — plain text for Léa, « lien cassé » for Antor; a sheet with nothing readable by Léa since the last import — absent from the tree, search and « Mentionnée dans ». Image setting: « Image » is greyed out while the caret is not in an image; if saving fails, the written title stays in the field with the section's save message. Film strip (step 8): an image ticked in « Pellicule » and deleted meanwhile is left out, « 1 image n'existe plus : elle n'a pas été insérée. »; an image that does not load shows « Image indisponible. » on the strip's stage, the slide still counted.

The maintenance of the collection afterwards is P-14, in [hierarchie.md](hierarchie.md); the identifiers of keys and history are P-26, in [cles-historique.md](cles-historique.md); the choice of the types is P-13, in [types.md](types.md).

## Screens

Common states of every screen use six states — **vide**, **chargement**, **erreur**, **connexion perdue**, **refus**, **contenu long** — and these texts:

- *Loading*: « Chargement… » (`role="status"`). *Loading error*: « Impossible de charger cette page. » and « Réessayer ». *Connection lost*: the banner « Connexion perdue. Ce que vous voyez peut être dépassé ; rien n'est enregistré tant qu'elle ne revient pas. »; write buttons are disabled; it disappears when the connection returns.
- *Write in progress*: the triggering button shows « … » and is disabled until the response (a double click sends once). *Write failure*: « L'action n'a pas abouti. Réessayez. » above the affected list or panel; the displayed value reverts; input in progress is kept; failure of « Charger la suite »: « Impossible de charger la suite. » and the button remains.
- *Empty or overlong title*: « Erreur : le titre est obligatoire. » or « Erreur : 120 caractères au plus. » (80 for a section), below the field.
- *Session expired during input*: the person is taken to sign-in; a section's text in progress is kept in the browser (`sessionStorage`) and restored on returning to that section, until saved or cancelled.
- *Refusal*: always « Page introuvable. » with a « Mes univers » link — an unknown universe, a universe without a role, an unreadable sheet, an unknown address; never « accès refusé ».

Mockups: `e08-liste-fiches`, `e09-fiche`, `e09-fiche-importee`, `e09-lieu-liees`. This page takes precedence over the mockups.

### E-3 — Universe overview

The universe's name (title), its description, the role badge, then a **block region**. When no block renders anything the region shows « Rien à afficher pour l'instant. Les campagnes, les comptes-rendus et les cartes s'afficheront ici. », with no counter and no dead link. Blocks are independent: a block is a file in `frontend/src/ecrans/vue-ensemble/blocs/` whose default export is a `Bloc` (identifier, the roles that see it, rank, component); the registry `registre.ts` finds it, and a new block modifies no existing one. The blocks of the product show the active adventures, the latest session reports, the visible maps, the preparation and the game system; each belongs to its own subsystem.

| State | What is shown | Actions |
|---|---|---|
| empty | the region's message | navigate through the sidebar |
| loading | no name, « Chargement… » | — |
| error | « Impossible de charger cette page. » | « Réessayer » |
| connection lost | the banner, loaded content | navigate |
| refusal | an unknown universe or no role: « Page introuvable. » | « Mes univers » |
| long content | a 500-character description and an 80-character name wrap | — |

*Criterion.* Given Teo, with no role in « Lame d'Ébène », opening the universe's address, he sees « Page introuvable. », without the universe's name.

### E-8 — Sheet list

For a type of the sidebar (« Personnages », « Lieux »…): the sheets **the account can read**, as a grid of illustrated cards, by title (case-insensitive alphabetical order), each with its badge (for a character « PJ » or « PNJ ») and its sub-type. A card without illustration shows a drawn fallback thumbnail. One hundred at a time, then « Charger la suite ». The session report type has no list here (it is a block of the adventure sheet). The search above the list, the tree, the sub-type filter, the gone filter are in [recherche.md](recherche.md), [hierarchie.md](hierarchie.md), [types.md](types.md) and [relations.md](relations.md).

*Creation (GM).* « Nouveau personnage » (« Nouveau lieu », « Nouvelle faction », « Nouvel objet »…, the type's own words) opens a dialog: « Titre » (1 to 120 characters), for a character « PJ » or « PNJ » (« PNJ » by default), an optional « Sous-type », and « Créer la fiche », which leads to the sheet's E-9 with no section. The list of an empty type says « Aucun personnage pour l'instant. » (GM) or « Aucun personnage à voir pour l'instant. » (player) — the type's `aucun` text — and the GM has « Nouveau personnage ».

*Visibility (B-57).* For a GM outside Player mode a card, a tree line and the results of E-17 carry the amber « MJ seul » badge (`lock`, name and tooltip « Aucune section n'est visible des joueurs. », focusable; on focus or touch the sentence is written under the title) when none of the sheet's sections is readable by players (a section readable by its player author alone does not count; a sheet with no section carries it too). A filter « Visibilité » beside « Sous-type », for the GM only: « Toutes » (default), « Visibles des joueurs », « Réservées au MJ »; it renders the grid, combines with the sub-type filter and the search, and is kept in the address (`?visibilite=joueurs` or `mj`; any other value is ignored). Empty with the filter alone: « Aucune fiche réservée au MJ. » or « Aucune fiche visible des joueurs. » with « Voir toutes les fiches » (resets the three filters); combined with another filter: « Aucune fiche pour ces filtres. ». The control exists on the grid only, is disabled under the connection-lost banner, and a switch to Player mode removes it and drops the parameter. Under 760 px the badge never squeezes the title.

| State | What is shown | Actions |
|---|---|---|
| empty | GM: « Aucun personnage pour l'instant. » and « Nouveau personnage »; player: « Aucun personnage à voir pour l'instant. » | GM: create |
| loading | « Chargement des fiches… » | — |
| error | « Impossible de charger les fiches. »; creation failed: « L'action n'a pas abouti. Réessayez. », title kept | « Réessayer » |
| connection lost | the banner; « Nouveau … » and « Créer la fiche » disabled | open a listed sheet |
| refusal | an unknown type: « Page introuvable. »; an unreadable sheet is absent; `?visibilite=` sent by a player or in Player mode: 400 from the API (the screen never sends it and ignores it in the address) | — |
| long content | more than 100 sheets: « Charger la suite »; an overlong title is truncated with « … » and a tooltip | same |

*Criteria.*
- Given « Maître Aldric », none of whose sections Léa can read, Léa's list of characters does not show him.
- Given « Le Prieur masqué », a character whose only section is « Secret — MJ seul », Antor's card for him carries « MJ seul », « Visibilité » ▸ « Réservées au MJ » lists him and not « Maître Aldric » (whose « Apparence » players read); once Antor opens the section to players on E-9, the header badge disappears without reloading and the card shows none at the next read. Léa sees neither badge nor filter, and `/univers/1/fiches/personnages?visibilite=mj` gives her the list her rights give.

### E-9 — Sheet

The header: the title, the type badge (with the sub-type) and, for a GM in GM mode, the amber « MJ seul » badge when no section is readable by players; it follows the saved state only and appears or disappears as soon as an audience setting is saved, without reloading. A 120-character title wraps and is never truncated for the badge. Then the **sections** in their order, each a panel: its title, the rendered Markdown, and a slot for **section blocks** (relations, attachments, files; blocks register in `frontend/src/ecrans/fiche/blocs/` and `registre.ts`, one file each). After the sections, the **sheet blocks**: « Contient », « Fiches liées », « Mentionnée dans » and the blocks of the sheet's type (adventures: preparation, scenarios, reports; the system block of a ship…). The common header menu « ⋯ » (GM outside Player mode): « Changer le type… », « Déplacer sous… », « Alias et étiquettes… », « Historique », the gone entry, an information row (« Importée · clé lieu:port-sel · créée le 3 mars 2021 ») and, separated, « Supprimer la fiche… » in `--danger`; the menu is absent for a player.

*The GM* sees every section. On each: « Modifier »; the **audience**, five settings saved on change — « Les joueurs la lisent », « Les joueurs l'écrivent », « Auteur » (the universe's players, or « aucun »), « L'auteur la lit », « L'auteur l'écrit »; « Monter », « Descendre »; « Retirer la section ». At the bottom « Ajouter une section » (a title of 1 to 80 characters; the section starts empty and closed to players). A GM-only section bears an amber « MJ seul » badge. **Player mode** (toggle at the top) shows the sheet as seen by a player who authors no section: no settings, no closed section, and « Modifier » only on what such a player can write.

*A player* sees the readable sections (readable by players, or by the author if it is them), with no titles or trace of the others; « Modifier » on the writable ones; no audience, order, addition or removal. To **edit**: a text field (see [contenu.md](contenu.md)), « Enregistrer », « Annuler »; saving sends the version read.

Texts: a section without content « Rien d'écrit pour l'instant. »; a sheet without a section (GM) « Cette fiche n'a pas encore de section. »; a stale write « La section a changé depuis que vous l'avez ouverte. Rechargez-la pour voir la nouvelle version ; votre texte reste ci-dessous. » with « Recharger la section »; permission removed meanwhile « Vous ne pouvez plus modifier cette section. »; removal confirmation « Retirer la section « Vérité — MJ seul » ? Son contenu sera perdu. » (with attached files « … Son contenu et ses 3 fichiers joints seront retirés. ») with « Retirer la section » and « Annuler ».

**Inline title** (GM outside Player mode): clicking the title turns it into a field with the text selected; Enter saves, Escape cancels, losing the focus saves. 1 to 120 characters after trimming; empty: « Erreur : le titre est obligatoire. »; beyond: « Erreur : 120 caractères au plus. »; the field stays open. An unchanged title sends nothing. Saved: toast « Fiche renommée. »; the descendants' breadcrumbs and the list badge follow on the next read; `[[…]]` links do not change (they target the identifier). Failure: « L'action n'a pas abouti. Réessayez. » below the title, the field stays open (Escape restores the old title). A player, or Player mode: the title is text.

**Files.** Every file on a sheet lives in the media library ([the media library](../mediatheque.md) holds its rules): inserted images, attachments, file links in the text, the illustration. A reader sees a file if they may; otherwise, in a section they read, a neutral frame says « Image réservée au MJ. » or « Fichier réservé au MJ. »; inside a GM block, nothing. A deleted file reads « Fichier supprimé de la médiathèque. » for a GM, nothing for a player. Two add paths exist — the toolbar's « Fichier » button while editing and « Joindre un fichier » at the foot of the attachments block — both offering « Ajouter depuis l'appareil » (the file enters the media library and the sheet in one action, its visibility deduced from the place: inside a GM block or in a section not all players read « Réservé au MJ », elsewhere « Visible des joueurs ») and « Choisir dans la médiathèque » (a reference, no visibility change). At most 100 attachments per section (« Cette section porte déjà 100 fichiers joints. » for the GM; « Cette section ne peut pas recevoir d'autre fichier. » for a player). A file key not yet imported shows a dashed tile « Fichier en attente d'import : « img:quais ». » to a GM outside Player mode only.

**Deleting a sheet.** « Supprimer la fiche… » opens a dialog **after** reading its summary (`GET …/fiches/:fid/suppression`): « Chargement… », « Supprimer la fiche » inactive until it arrives. The text lists nonzero items only, singular or plural (« 3 sections ; 3 relations qui la visent ; 1 place sur une carte. Ses 2 fichiers restent dans la médiathèque. Ses 5 enfants remonteront sous « Les Sphères ». Les liens qui la visent deviendront des liens cassés. »); without a parent « … remonteront à la racine de la liste du type »; a sheet alone: « Cette fiche ne porte rien d'autre. ». The numbers are the GM's, who reads everything. Summary error: « Impossible de charger le détail. » with « Réessayer »; deletion failure: the message in the dialog, which stays open and the sheet unchanged. Success: back to the type's list, toast « Fiche supprimée. ». A sheet deleted elsewhere: « Page introuvable. » on opening the dialog. A session report is deleted the same way (back to the adventure). An import `DELETE` adds « Fiches : 1 supprimée » to the batch summary; an unknown key counts nothing.

**Deleting a universe** (E-14, any GM). A panel ends the page, separated by a `--danger` rule: « Supprimer l'univers » opens « Supprimer « Lame d'Ébène » ? Tout son contenu — fiches, sections, fichiers de la médiathèque, campagnes, cartes, jetons — sera effacé, pour tous ses membres. Le système de jeu reste. » and the field « Tapez le nom de l'univers pour confirmer »; the button « Supprimer l'univers » (`--danger`) activates only when the name matches exactly, case and spaces included; the server compares again and refuses a different name (400 `nom_different`, « Le nom ne correspond pas à celui de l'univers. »; the screen says « Le nom ne correspond pas. »). During the deletion the button reads « Suppression… » until the server answers. Afterwards: E-1, toast « Univers supprimé. »; the other members get « Page introuvable. » at their next action. Failure: « L'action n'a pas abouti. Réessayez. » in the dialog, the universe intact; connection lost: the banner, the button inactive.

| State | What is seen | Actions |
|---|---|---|
| empty | an imported sheet without sections: no « Mentionnée dans »; « Contient » only if it has readable children; GM: « Cette fiche n'a pas encore de section. » and « Ajouter une section » | GM: add |
| loading | skeletons of the header and two sections (« Chargement de la fiche… »); the sheet and its sections arrive in one response, « Contient » in a second | — |
| error | « Impossible de charger cette fiche. »; an image failing to load: « Image indisponible. » in its place; a failed move, type change or deletion: « L'action n'a pas abouti. Réessayez. », nothing changed | « Réessayer » |
| connection lost | the banner; « Modifier », « Enregistrer », audience, order, removal, addition, « ⋯ » and title editing disabled; text in progress remains; links can still be followed | read |
| refusal | an unreadable sheet or nothing readable: « Page introuvable. »; an unreadable section is absent. A GM in Player mode on a sheet with no section readable by players sees « Aucune section n'est visible des joueurs. » | switch to GM mode |
| long content | a 100,000-character section is rendered in full and the editor scrolls; beyond that « Erreur : 100 000 caractères au plus. »; a 12-column table scrolls in its frame; 300 children: 50 then more; a 120-character title with a 6-ancestor breadcrumb collapses it | same |

*Criteria.*
- Given Léa, a player, opening « Maître Aldric » (« Apparence » readable by players, « Vérité — MJ seul » closed), she sees « Apparence » and nothing else: not the title « Vérité — MJ seul », not a counter, not a settings button; Antor switching to Player mode sees the same, with no settings.
- Given Antor who assigned « Notes de la table » to Léa as author with write permission, when Léa edits and saves, the section shows her text; Teo, a player, does not see it while « Les joueurs la lisent » is false.
- Given two tabs on the same section, the second to save sees « La section a changé depuis que vous l'avez ouverte… » and its text remains.
- Given Antor entering a 100,001st character, « Erreur : 100 000 caractères au plus. » shows below the field, nothing is sent and his text remains; the same text if the server refuses (400).
- Given Antor deleting « Port-Sel » (5 children, one unreadable by Léa, parent « Les Sphères »), all five children have « Les Sphères » as parent, the address of « Port-Sel » answers « Page introuvable. », and a link to it in « Maître Aldric » is « lien cassé » for Antor and text for Léa.
- Given Antor typing « lame d'ébène » in the universe's deletion dialog, « Supprimer l'univers » stays inactive; with the exact name the universe is deleted and Léa opening one of its addresses sees « Page introuvable. ».

## Data

| Table | Columns (excluding keys) | Constraints |
|---|---|---|
| `fiches` | `id`, `univers_id`, `type`, `titre`, `sous_type`, `parent_id`, `charge` (versioned JSON), `cle`, `cree_le`, `modifie_le` | no `CHECK` on `type` (the service refuses a type outside the list); non-empty `titre` of 1 to 120 characters; `parent_id` → `fiches`; `modifie_le` set by triggers |
| `sections` | `id`, `fiche_id`, `cle`, `titre`, `ordre`, `contenu`, `contenu_public`, `version` (integer, 1 at creation), `modifie_le`, `joueurs_lisent`, `joueurs_ecrivent`, `auteur_id` (account, optional), `auteur_lit`, `auteur_ecrit` | four boolean toggles, **all false at creation** (a section starts closed to players); integer `ordre` unique per sheet, renumbered 1 to n on each reorder or removal; non-empty `titre` of 1 to 80 characters; `contenu` bounded by the service alone; `auteur_id` must be a player member of the sheet's universe (service); removing a member clears their `auteur_id` |

The database in addition holds `comptes`, `univers` (`nom` 1 to 80 characters, `description`) and `membres` (`univers_id`, `compte_id`, `role` `mj` | `joueur`; primary key on both; at least one `mj` per universe enforced by the service). A role is never stored in an account and never read from the session: universe roles are read from `membres` at each request.

Reading: **a sheet with no readable section returns 404**, like an unknown id, except for the GM outside Player mode, who also opens a sheet with no section; `visibleJoueurs` is computed in the query (`SQL_VISIBLE_JOUEURS`, `services/fiches.ts`) from `sections.joueurs_lisent` and given to the GM outside Player mode only; it is never stored, never recomputed in the browser, and never counts the author's right of a player as « visible ». Player mode is computed by the service, never by the client: it reads as a player who is not the author of any section.

Routes (`/api/univers/:id/…`, guarded scope):

| Route | Role |
|---|---|
| `GET\|POST /fiches` | the list (see [recherche.md](recherche.md)); creation (GM): `type`, `titre`, `charge`, `sousType`, an optional `parent` and an optional `sections` (at most 10 `{titre, joueursLisent?}`) |
| `GET /fiches/:fid` | the sheet and its readable sections; `ancetres`, `mentions`, `mentionsSuite`; `?mode=joueur` reads as a player; 404 when nothing is readable |
| `PATCH /fiches/:fid` | `{titre}` (1 to 120, GM outside Player mode), `{sousType}`, `{parent}`, `{statut}` (adventures), `{disparu}`, `{cle}`; an unknown key, or none: 400 |
| `DELETE /fiches/:fid`, `GET /fiches/:fid/suppression` | delete (204); the impact summary `{sections, relations, places, fichiers, enfants, parent: {id, titre} \| null}` read by the dialog |
| `POST /fiches/:fid/sections`, `PUT /fiches/:fid/ordre` | add, order (GM) |
| `GET\|PATCH\|DELETE /sections/:sid` | read; title and audience (GM); remove (GM) |
| `PUT /fiches/:fid/sections/:sid/contenu` | write `{contenu, version}`; 400 above 100,000 characters (checked after permissions, before the version); 409 `section_modifiee` on a stale version |
| `DELETE /univers/:id` | `supprimerUnivers`, body `{nom}` compared exactly by the server (GM outside Player mode; 400 `nom_different`) |

## Invariants

- **The GM reads and writes every section of their universe;** a player sees only the sections that audience rules give them; a section the account cannot read is absent, with no title and no trace.
- **Audience.** A section carries four independent toggles and an author: player read, player write, author read, author write. All start false.
- **Concurrent writes.** Each section carries an integer `version`, incremented on every content write; the write sends the version it read; a stale one is refused (409 `section_modifiee`) and nothing is written.
- **One title writer.** A sheet's title is written only by `renommerFiche`; sheets and universes are deleted only by `supprimerFiche` and `supprimerUnivers`.
- **Creation is whole.** `creerFiche` takes the parent and the first sections in one transaction (a refusal of the parent, a section or the audience writes nothing); an adventure is born `en_preparation`.
- **Deletion in one transaction, files afterwards.** Disk files detached by a deletion are removed after the commit through `stockage.ts`; media library files are never removed here.
- **Content only through sections.** Every write of a section's text goes through `insererSection` / `poserContenu` ([contenu.md](contenu.md)).
- **Hidden things are not counted.** Ancestors, children, mentions and lists return readable sheets only and never a count of hidden ones.

## Decisions

- **AD-12 — retired.** AD-18 and AD-19 carry its subject (who reads and writes a section).
- **AD-18 — The GM reads and writes every section of their universe.**
- **AD-19 — Section audience.** Player read and write, author read and write: four independent toggles, all closed at creation.
- **AD-22 — A sheet with no readable section returns 404, like an unknown id.** The GM outside Player mode is the exception, as the sheet may have no section yet.
- **AD-32 — retired.** AD-52, then AD-102, carry the subject of the types ([types.md](types.md)).
- **AD-58 — retired as a format rule.** AD-95 stores Markdown instead of plain text ([contenu.md](contenu.md)).
- **AD-59 — Concurrent section writes.** The version rule above, 409 `section_modifiee`; the same mechanism guards the application of an update proposal.
- **AD-105 — Deleting a sheet, deleting a universe.** One service function per action, one transaction, GM only outside Player mode. A sheet: lift its children under its parent, remove the relations and map elements that target it, its sections (their relations, file references, links and proposals follow by cascade), the sheet; links that target it become broken (`ON DELETE SET NULL`). A universe: everything that hangs off it, tokens and batches included; the game system remains. `RESTRICT` and no-action foreign keys stay as a safety net. Disk files go after the commit. Universe deletion needs the exact name. A deletion leaves a history line ([cles-historique.md](cles-historique.md)). Rejected: a trash bin or soft deletion (an extra column and filter in every read for an undo need nobody expressed); an empty-universe action (one more flag); changing `RESTRICT` to `CASCADE` (rebuilding tables, and losing the safety net).
- **AD-119 — Deletion in practice.** `renommerFiche` is the one title write (`titre` of `PATCH`, 1 to 120 characters, GM outside Player mode; a session report likewise); `GET …/suppression` returns the summary and the dialog recounts on opening; `supprimerFiche(db, acteur, universId, ficheId)` runs in this order — children to the parent (or the root), relations and map elements that target the sheet, its sections, the sheet — then removes the disk files after the commit; the import `DELETE /fiches/:cle?lot=` calls the same function (unknown key: 204, counted « supprimée » otherwise); `supprimerUnivers(db, acteur, universId, nom)` deletes tokens, batches, preparation tasks, scenarios, campaigns, elements and maps, file connections, relations, links, proposals, sections, sheets (their `parent_id` first set to `NULL`), aliases, labels, type activations, media library files, members, the universe; file and map-background paths are collected beforehand and a disk failure is logged without rollback; the session cache carries no universe permission, so members lose access on their next request. The bilan of an adventure also counts its preparation tasks, its scenarios and the reports left without an adventure. Rejected: reading the summary only at confirmation; blanket `ON DELETE CASCADE`; a name confirmed only by the browser; deletion restricted to the creator (GMs are equal, an accepted risk).
- **AD-128 — A sheet is created whole: parent and first sections in the same call.** `POST …/fiches` accepts `type`, `titre`, `charge`, `sousType`, an optional `parent` (a sheet the GM reads, put through `deplacerFiche`) and an optional `sections`, at most 10, created empty through `ajouterSection`, the audience set by `changerAudience` when `joueursLisent` is true (default false); everything runs in one transaction; an adventure's status is born `en_preparation`; `PATCH {statut}` goes through `changerStatutFiche` (GM outside Player mode, 400 for a type with no status or an unknown value, `modifie_le` untouched); `GET …/fiches?statut=` is a condition of `listerFiches`, 400 without `type=aventure`. Rejected: a window that composes the calls (a failure between two leaves a sheet nobody asked for, and the assistant would copy the sequence); a `presentation: true` flag (it names a section of one type in a generic route); `statut` in the creation body.
