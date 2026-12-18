# Fiches — Relations

Relations between sheets and the views built on them: the relation (carried by a section, with a nature and a qualifier), the block « Relations » and its form on E-9, the block « Fiches liées », the advanced search of E-17, the « gone » mark, and the graph labels of E-11. « Mentionnée dans » (links and free relations) is in [contenu.md](contenu.md); the plain search is in [recherche.md](recherche.md); the tree in [hierarchie.md](hierarchie.md).

## Needs

- **B-10** — A GM connects a sheet to another with a relation carried by a section: it has that section's visibility, and an unreadable target is never named. A relation has a nature and a free qualifier (B-63). *(P-3, P-9)*
- **B-63** — A relation carries two things: a **nature**, chosen in the product's list, specific to the pair (type of the source sheet, type of the target sheet), whose meaning Kanevas knows in both directions — « se situe à » read from the place as « s'y trouvent », « membre de » read from the organisation as « membres » — or no nature (a free relation); and an optional free **qualifier** (« habite », « capitaine », « en exil ») that says more and decides nothing. The GM picks the nature when linking (E-9); the list offered is the one of the two types. A relation keeps its section, its audience and the two guards (AD-64). *(P-3, P-17)*
- **B-64** — On the sheet of a place, an organisation or a family — any sheet that natures can target —, GM and players see the **linked sheets**, grouped by nature read backwards and by type (« S'y trouvent : Personnages (12), Créatures (3) », « Membres : Personnages (8) »), each as a card line with its qualifier; on a place, « sous-lieux compris » adds what is linked to its descendants in the tree, saying from which sub-place; a reader sees only the relations they read (the section and the source sheet). *(P-17, P-6)*
- **B-65** — The **advanced search** (E-17) finds the sheets linked to a given sheet by a given nature (or any relation), « sous-lieux compris » when that sheet is a place, combined with the type, the label, the words and, for the types that can be gone, the state filter; the result is E-17's list under the same rights. *(P-17)*
- **B-66** — « Famille » is a type of the list ([types.md](types.md)). *(P-17)*
- **B-67** — A sheet can be **gone**: a character or a creature is dead, a faction destroyed, a family extinct, a place, an object or a vessel destroyed. One mark, a word per type. The GM sets it from the header of E-9 and reverses it; it shows by a sober mark on the image of the cards and by a badge in the header, visible to whoever sees the sheet, with a filter per list. No date, no cause: the text says the rest. *(P-17, P-6)*
- **B-68** — The import API pushes the nature and the qualifier of a relation, the « gone » mark (`disparu`) of a sheet whose type carries it, and families; the free `type` of a relation is the qualifier. *(P-10)*
- **B-69** — The graph (E-11) and « Mentionnée dans » (E-9) read the nature where there is one: a graph link shows the nature's label with the qualifier after it; « Mentionnée dans » keeps the free relations and the links, the natured ones are in « Fiches liées ». *(P-6)*

## Journeys

### P-17 — Prepare a scene in a district (Antor, GM, Friday evening, office)

1. **Place** (E-9): he opens « Port-Sel ». « Fiches liées » says « S'y trouvent : Personnages (12) »; he ticks **« sous-lieux compris »**: « Les Docks » and « Le Pendu Joyeux » add theirs, each with its district in grey and its qualifier (« habite », « tient la taverne »). He spots those he has not played in a long time.
2. **Advanced search** (E-17): « lié à Port-Sel », « s'y trouvent », sub-places included, type character, « Vivants »: the port's living; he narrows with the label « contrebande ».
3. **Sheet** (E-9) of a smuggler: he links « membre de » → « La Guilde des Brumes », qualifier « passeur »; on the Guilde's sheet « Membres : Personnages (9) » counts him; the Guilde's leader is « membre de » there with the qualifier « dirige » (« dirige » is not a nature). He creates the **family** « Les Corvalis » (E-8, type Famille) and links Bran and Dame Ombeline to it by « membre de » (« aîné », « veuve »); the family sheet says « Membres : Personnages (2) ».
4. An NPC died at session 12: on its sheet **« Marquer mort »**; its card carries the mark in the grid and in « S'y trouvent », and « Vivants » no longer lists it. In the characters' grid (E-8) the filter « Vivants / Morts / Tous » (kept in the address) lists the dead only; if he picked the wrong NPC, **« Marquer vivant »** undoes it.

*Highlight*: step 1, the place that shows at a glance who is there, sub-places included.

*Failures.* If « Marquer mort » fails, the sheet stays as it was and a message says so. He links « se situe à » an **object**: the nature is not offered for that pair, the form shows only the natures of the pair (or « sans nature »). A relation whose section is closed to players does not appear in « Fiches liées » for Léa, nor in her search, nor in the count.

The reading side of the same ideas is a step of P-6 (the player's catch-up): on « Port-Sel », Léa reads « S'y trouvent : Personnages (1) » — Maître Aldric, whose relation is in « Apparence », which she reads; the Prieur, linked from « Secret — MJ seul », is neither counted nor named — and the « mort » mark on a portrait in the characters' grid. The journey is in [fiche.md](fiche.md).

## Screens

Mockups: `e09-fiche` (the « Relier » form), `e09-lieu-liees` (« Port-Sel » for the GM: « S'y trouvent » folded, « sous-lieux compris », a dead mark on a line; `#etat-volet` draws the side-panel alternative, not built; `#etat-joueur`), `e17-recherche-avancee` (the disclosure open), `e09-marque-disparu` (the mark: header badge, « ⋯ » entry, desaturated illustration, E-8 filter). This page takes precedence over the mockups. A nature's label never says « type » (that word names the type of sheet): « nature » for the finite kind, « qualificatif » for the free text.

### The natures

The product's list, in code like the types (`services/natures.ts`); a nature is added by a line, never removed once used (its label may change):

| Nature (key) | Read from the source | Read from the target | Source types → target types |
|---|---|---|---|
| `se_situe` | se situe à | s'y trouvent | personnage, créature, objet, faction, famille, vaisseau → lieu |
| `membre` | membre de | membres | personnage, créature → faction, famille |
| `detient` | détient | détenu par | personnage, faction, famille, lieu → objet, vaisseau |
| `allie` *(symmetric)* | allié de | allié de | faction, famille, personnage ↔ faction, famille, personnage |
| `ennemi` *(symmetric)* | ennemi de | ennemi de | faction, famille, personnage ↔ faction, famille, personnage |

A **symmetric** nature reads the same from both sides and is stored once, on the side that entered it: both sheets list the other in « Fiches liées », under the audience of the section that holds it. A relation without a nature is « sans nature » (free). Place in place is the tree, never a nature (« se situe » is not offered for place → place). An adventure takes no nature: its form has « Qualificatif » alone, required, and « Type de fiche » lists every enabled type.

### E-9 — the block « Relations » and « Relier à une fiche »

In each section, below its content, a block **« Relations »** (registered in the section-block registry) lists the relations **carried by that section**: « se situe à · **Port-Sel** — habite » (nature read from the source, target, qualifier in grey), with the target's badge (« PJ » or « PNJ » for a character) and a link to the target's sheet; a free relation reads its qualifier alone. A relation is directed: it goes from the section to the target; incoming relations are read in « Fiches liées » and « Mentionnée dans ». The lines carry the « gone » mark of a target that bears it.

| Role | Reads a section's relations | Relates, removes |
|---|---|---|
| GM | all those of their sections | yes |
| Player | those whose section **and** target they read | no: the buttons are absent |
| GM in Player mode | as a player who authors no section | absent |
| Instance admin without a role | none (« Page introuvable. ») | no |

An unreadable relation is **absent**: no row, no space, no counter, no « cachée ». The block does not appear for a player with no visible relation; the GM sees every section's block, even empty.

*The form.* « Relier à une fiche » opens a form below the list:
1. **« Nature »**: the natures whose source types include this sheet's type, read from the source, plus « Sans nature » (the first nature is preselected; « Sans nature » alone when the list is empty). Choosing a nature restricts « Type de fiche » to the nature's target types.
2. « Type de fiche » (by default « Personnage »), then the sheet picker: the list and search of E-8, not another one (a search on « Chercher » or Enter; « Chargement des fiches… », « Impossible de charger les fiches. » with « Réessayer », « Charger la suite » beyond 100). The selection shows a filled dot; changing the nature keeps the pick if its type still fits, else empties it.
3. **« Qualificatif »** (1 to 80; optional with a nature, **required without one**: « Le qualificatif est obligatoire sans nature. »; placeholder « habite, capitaine… »).
4. « Relier » (disabled until a sheet is chosen), « Annuler ».

A sheet can be related to any sheet of its universe except itself. A section carries at most 100 relations; two relations of the same nature and qualifier to the same sheet cannot coexist, and a symmetric one entered from the other side with the same qualifier is `relation_existante`. « Retirer » deletes the relation without confirmation; removing a section removes its relations. Each button has the accessible label « Retirer la relation membre de · Lames Grises — trésorier ». The picker's list is a bounded frame (176 px, scrolling) with a border on all four sides, the selected row highlighted.

| State | What is shown | Actions |
|---|---|---|
| empty | GM: « Aucune relation pour l'instant. » and « Relier à une fiche »; player: no block | relate |
| loading | « Chargement des relations… » in the block alone; the form's « Nature » field shows « Chargement… » while the natures load | — |
| error | « Impossible de charger les relations. » in the block alone; natures: « Impossible de charger les natures. » with « Réessayer », the form usable with « Sans nature » alone; a failed write « L'action n'a pas abouti. Réessayez. », input kept | « Réessayer » |
| no nature for the type | a sheet whose type is the source of no nature (event, quest, race, knowledge…): the « Nature » field is absent, the qualifier is required | relate without a nature |
| refusal | « Erreur : le qualificatif est obligatoire sans nature. », « Erreur : 80 caractères au plus. » (spaces alone count as empty), « Erreur : choisissez une fiche. »; above the form: « Cette relation existe déjà. » (`relation_existante`), « Une fiche ne se relie pas à elle-même. » (`auto_relation`), « Cette section porte déjà 100 relations. » (`limite_relations`), « Cette nature ne relie pas ces deux types de fiches. » (`nature_incompatible`; the screen never offers it) | correct |
| empty picker | « Aucune fiche pour cette recherche. » (« Aucune fiche de ce type. » when the type has none), « Relier » disabled | change type or search |
| connection lost | the banner; « Relier » and « Retirer » disabled, the list stays | follow a link |
| long content | 100 relations scroll with the section; an 80-character qualifier and a 120-character title wrap | same |

*Criteria.*
- Given Antor who related « Apparence » of « Maître Aldric » to « Lames Grises » (« membre de ») and to « Cercle des Cendres » (no section readable by players), Léa sees « membre de → Lames Grises » and nothing else: no « Cercle des Cendres », counter or empty row; Antor in Player mode sees the same, without « Relier » or « Retirer ».
- Given Léa, when « Lames Grises » loses its last section readable by players, the relation disappears from Aldric's sheet without any other trace.
- Given Antor relating « Apparence » to « Maître Aldric », he reads « Une fiche ne se relie pas à elle-même. » and nothing is written. Removing the « Apparence » section removes its relations everywhere.
- Given Antor on « Dame Ombeline de Val-Fortin », linking « se situe à » → Port-Sel with « habite » gives the line « se situe à · Port-Sel — habite »; linking « Sans nature » without a qualifier gives « Le qualificatif est obligatoire sans nature. » and writes nothing.

### E-9 — the block « Fiches liées »

On every sheet whose type is the target of at least one nature: a sheet block placed after « Contient » and **before** « Mentionnée dans » (a row with a grey label like theirs, not a framed panel). One group per nature read backwards, in the natures' order, each with its counts by type (« S'y trouvent : Personnages (12), Créatures (3) »; counts of what the reader reads), folded beyond five lines per group (« Afficher les 12 »; pages of 50, the button then reads « Afficher les N suivants »). A line is the card line of E-8 (thumbnail, title, badge, sub-type, the gone mark) and the qualifier in grey. On a **place**, a toggle **« sous-lieux compris »** (off by default, remembered per browser; « sous-lieux compris (50 niveaux au plus) » at the depth bound) adds the sheets linked to its descendants in the tree, each line saying its sub-place in grey (« — Les Docks »). Each group has a link **« Chercher parmi »** to E-17 with the filters pre-filled (lié à, nature, sous-lieux). A group with nothing readable is absent; the block is absent when every group is. The block is not a side panel: one place to read a sheet, the same on a phone.

| State | What is seen | Actions |
|---|---|---|
| empty | nothing readable either way: the block is absent; nothing at the place's own level but something below: the block shows with « sous-lieux compris » checked and disabled and « Rien à ce niveau ; N fiches dans ses sous-lieux. » | — |
| loading | « Chargement… » in the block, the sheet readable; also while the universe's type list loads, so no group is drawn under a raw type | — |
| error | « Impossible de charger les fiches liées. » with « Réessayer », the rest of the sheet readable | « Réessayer » |
| connection lost | the banner; loaded content readable; the toggle and « Afficher les 12 » disabled | read |
| refusal | a player: only the relations whose section and source sheet they read, counts included; no trace when nothing is readable; the toggle shows to every role on a place; in Player mode the GM sees the same | — |
| re-reading | after the toggle or « Afficher les N »: the previous content stays dimmed, controls disabled; a failed re-read keeps it, puts the toggle back to the state the shown content answers and shows « Impossible de charger les fiches liées. » with « Réessayer » | « Réessayer » |
| long content | a place with 300 characters: « Personnages (300) », five shown, « Afficher les 300 » pages by 50 | same |

*Criteria.* Given Antor, GM, and « Port-Sel » where « Maître Aldric » and « Le Prieur masqué » are located: « S'y trouvent : Personnages (2) » with two cards; ticking « sous-lieux compris » adds « Suie » (« — Les Docks ») and « Le Kraken des Cales » (Créatures (1), « — La Taverne du Kraken »). Léa reads « Personnages (1) »: Maître Aldric; the Prieur, whose relation is in « Secret — MJ seul », is neither named nor counted. On « La Guilde des Brumes » Antor reads « Membres : Personnages (2) » with « Maître Aldric — trésorier » and « Dame Ombeline de Val-Fortin — dirige ». On the family « Les Corvalis »: « Membres : Personnages (2) » with « Bran Corvalis — aîné » and « Dame Ombeline de Val-Fortin — veuve ».

### E-17 — the advanced search

Under the field and the two filter rows, a disclosure **« Recherche avancée »** (open when the address carries one of its parameters): **« Lié à »** (a sheet picker, the E-8 list; a chip « Port-Sel ✕ » once chosen), **« Par »** (the natures whose target types include the chosen sheet's type, read backwards — « s'y trouvent », « membres », « détenu par » —, the symmetric ones whichever side holds them, plus « toute relation » by default; five natures at most), **« sous-lieux compris »** (when the chosen sheet is a place) and the gone filter of the type (shown when the type chip is one that carries the mark). Address: `&lie=<id>&nature=<key>&descendants=1&etat=la|disparu`. The results are E-17's list, same order, same rights: a relation counts only if its section, the sheet that holds it and the sheet it points to are all readable by the searcher (a hidden sub-place such as « Le Repaire » does not count for Léa). « sous-lieux compris » descends only through sheets of the same type as the chosen one. With « Lié à » set the words are optional (the field reads « Cherchez un nom, un alias ou un mot — facultatif avec « Lié à ». »). A row found through a sub-place says it in grey under the title (`via`, the place the relation points to, never an intermediate place).

| State | What is seen | Actions |
|---|---|---|
| empty | « Aucune fiche liée à « Port-Sel » pour ces critères. » (it wins over « Aucune fiche ne correspond. » when « Lié à » is set); without « Lié à » and without words E-17 asks for a word | remove a filter |
| loading | as E-17; the picker shows « Chargement… » | — |
| error | as E-17; a failed picker call: « Impossible de charger les fiches. » inside the picker; the chip « Impossible de charger la fiche. » or « Par » « Impossible de charger les natures. », each with « Réessayer », the list still runs | « Réessayer » |
| connection lost | as E-17; the picker disabled, « Hors connexion » in its field | read |
| parameters that do not fit | a `nature` whose target types exclude the chosen sheet, or `sous-lieux` on a person: the address is cleaned by `replace` and the list runs without them | — |
| empty picker | « Aucune fiche. » under the field | edit the input |
| refusal | `?lie=` on a sheet the caller does not read (a player, or the GM on a deleted sheet or one of another universe): the chip reads « Fiche introuvable » (✕ kept) and the list says « Aucune fiche liée pour ces critères. »; « Par » offers « toute relation » only and « sous-lieux compris » is hidden | — |
| long content | a tree deeper than 50 levels is searched down to the 50th without a word about it; the filters wrap on two rows under 760 px; a 120-character picked title is cut in the chip and in the empty sentence | same |

*Criterion.* Given Antor searching « lié à Port-Sel », « s'y trouvent », sub-places included, type character: the list holds Aldric, the Prieur and Suie; with « Vivants » the Prieur (dead) leaves. Léa opening the same address gets Aldric and Suie, and no mode switch.

### The « gone » mark (E-8, E-9, E-17)

One mark, `disparu`, carried by the types that can be gone, each with its word:

| Type | Word (badge) | Menu entry | Filter | Glyph |
|---|---|---|---|---|
| personnage | Mort | Marquer mort · Marquer vivant | Vivants / Morts / Tous | `skull` |
| créature | Morte | Marquer morte · Marquer vivante | Vivantes / Mortes / Toutes | `skull` |
| famille | Éteinte | Marquer éteinte · Marquer vivante | Vivantes / Éteintes / Toutes | `skull` |
| faction | Détruite | Marquer détruite · Marquer active | Actives / Détruites / Toutes | `shield-off` |
| lieu, objet, vaisseau | Détruit | Marquer détruit · Marquer intact | Intacts / Détruits / Tous | `flame` |

Every other type carries no mark. The grammatical gender follows the type's label, never the sheet's content.

- **Header of E-9.** For the GM outside Player mode the menu entry sits in the « ⋯ » menu (the reverse entry when gone); the header then carries the badge with the word and the type's glyph next to the type badge. A player sees the badge, never the entry.
- **On the image.** On the thumbnail of a card (E-8, E-17, « Fiches liées ») and on the illustration of E-9: the image desaturated at 60 % and the type's glyph in a small round chip at the bottom-left of the frame (`aria-label` the word, with a `title`); on the drawn fallback, the glyph alone. Never a cross over a face, never a red overlay. « Contient » and the relation lines are text lines and carry no mark.
- **Filter.** On E-8 for the types that carry the mark, next to « Sous-type », kept in the address as `?etat=la|disparu` (the same two values for every type; `la` is « there »). A filtered state renders the grid. Empty: « Aucun personnage mort. », « Aucune créature morte. », « Aucune faction détruite. », « Aucune famille éteinte. », « Aucun lieu détruit. », « Aucun objet détruit. », « Aucun vaisseau détruit. » (the other state: « Aucun personnage vivant. », « Aucune créature vivante. », « Aucune faction active. », « Aucune famille vivante. », « Aucun lieu intact. », …) with « Voir tous les <pluriel>. » that clears `etat`. On E-17 the filter is offered once the chosen type carries the mark; with a type and a state and nothing found the screen's « Aucune fiche pour ces critères. » shows.
- **Import.** `disparu: true|false` on a sheet of a type that carries the mark; refused with `champ_inconnu` on another type.

| State | What is shown |
|---|---|
| marking, waiting | the entry is disabled while the write is in flight; no optimistic badge |
| marking, done | the badge, the mark on the illustration and the reverse entry appear together, with the toast « Fiche marquée : Mort. » (the word of the type; « Marque retirée. » for the reverse) |
| marking, failed | an inline `role="alert"` message under the header, « Impossible de modifier la fiche. Réessayez. », the sheet unchanged, until the next attempt or a reload; if the sheet was deleted meanwhile « Fiche introuvable. » and the screen leaves for E-8; if the GM role was lost, the same sentence and the entry is gone |
| GM in Player mode | the entry is absent |
| offline | « ⋯ » is disabled as for every write of E-9 |
| filter, loading | the grid keeps its skeleton cards under the control, which stays usable |
| filter, no sheet of the type | the control stays and the list shows the type's usual empty state |
| filter, load error | the control stays, the grid is replaced by the screen's error line with « Réessayer », the filter chosen is kept |
| long content | a 120-character title is cut on the card, whole in the tooltip; the chip never covers more than the frame's corner |

*Criteria.* Given Antor on « Bran Corvalis » (alive in the seed), « Marquer mort » gives the header badge « Mort », the portrait mark and the card's mark at the next list read; « Vivants » no longer lists him, « Morts » does; Léa sees the mark but not the entry; Antor in Player mode has no entry. On « Le Phare aux Sels » (place) « Marquer détruit » gives « Détruit » with the flame; on a quest the menu has no entry; on « La Guilde des Brumes » the entry is « Marquer détruite » (badge « Détruite », `shield-off`); on « Les Corvalis » « Marquer éteinte ». « Marquer vivant » undoes it. A failed `PATCH` shows the inline message and leaves the sheet without badge or mark.

### E-11 — the graph labels

A graph link is labelled with the nature's label read from the source (« se situe à ») and the qualifier after a dash; a free relation keeps its qualifier. The label is cut at 40 characters with an ellipsis, whole in the tooltip. Placement is one rule at every width: each link is drawn once as its own stroke, parallel links between the same two nodes spread by a perpendicular step (18 px, tightened to 26/(n−1) px from three links on a pair) once; a stroke runs from the edge of its source node's disc to the edge of its target's disc; a label starts centred just above the middle of its own stroke on a halo of the background colour and slides along it (steps of 2 %, up to 40 % of its length) until it meets no pill and no other label, then moves off the stroke in steps of 20 px on either side; a node's pill sits above or below its disc, whichever is crossed by fewer strokes. The graph itself is in `cartes.md`.

## Data

| Table | Columns (excluding keys) | Constraints |
|---|---|---|
| `relations` | `id`, `section_id` (the carrying section), `cible_fiche_id`, `nature` (a key of `services/natures.ts`, `''` = free), `qualificatif`, `cree_le` | `section_id` → `sections` ON DELETE CASCADE; `cible_fiche_id` → `fiches` ON DELETE RESTRICT (safety net: `supprimerFiche` removes the sheet's placements first); `qualificatif` 0 to 80 characters after trimming (the service requires it non-empty without a nature); `UNIQUE (section_id, cible_fiche_id, nature, qualificatif)`; no `CHECK` on the nature keys (the list is the product's); indexes `relations (section_id)`, `relations_par_cible`, `relations_par_cible_nature (cible_fiche_id, nature)` |
| `fiches.charge` (the `disparu` key) | boolean, absent = there | on the seven types that carry the mark (`personnage {v, pj, disparu?}`, `creature`, `faction`, `famille`, `lieu`, `objet`, `vaisseau {v, disparu?}`); the schemas are strict, the key is refused elsewhere |

What the service enforces: the target is in the same universe as the section's sheet and is not that sheet; a section carries at most 100 relations; the nature is allowed for the pair of types; only a GM creates or removes a relation.

Reading, evaluated for the caller's account and mode: a relation is returned if the carrying section is readable **and** the target sheet is (at least one readable section; a GM outside Player mode reads every sheet of the universe). Otherwise it is absent, with no count and no placeholder. The `cible` of a relation carries `id`, `titre`, `type` and, for a character, `charge: {pj}` (the badge reads only that; more would leak data of the target sheet); the block never fails on a target without `charge` (the type's label then).

Routes (`/api/univers/:id/…`, guarded scope):

| Route | Role |
|---|---|
| `GET /natures` | the product's natures, with their labels and the types they allow |
| `GET\|POST /sections/:sid/relations` | the readable relations of a section `{relations: [{id, nature, qualificatif, cible: {id, titre, type, charge?}}]}`; link `{cibleFicheId, nature?, qualificatif?}` (201; 400 `nature_incompatible`) |
| `DELETE /fiches/relations/:rid` | remove (204); GM only, 404 for a player |
| `GET /fiches/:fid/liees` (`?nature`, `?descendants=1`, `?curseur`, `?mode=joueur`) | `services/liees.ts`: `{profondeurAtteinte, groupes: [{nature, libelle, types: [{type, total, totalAvecDescendants}], fiches: [{…E-8 line, qualificatif, via?}], suivant}]}`; five lines per group, or 50 after the numeric offset `curseur` with `nature`; an unreadable sheet 404; `descendants` on a place only |
| `GET /fiches?lie=<fid>&nature=<key>&descendants=1&etat=la\|disparu` | the list with the linked-sheet conditions, combined by AND with `type`, `sousType`, `etiquette`, `q`, `parent`; symmetric natures match either direction; `lie` on a sheet the caller does not read, or of another universe, answers 200 with an empty page; `nature` or `descendants` without `lie`, an unknown nature or a `descendants` other than `1`: 400 |
| `PATCH /fiches/:fid` `{disparu}` | GM outside Player mode; 400 on a type that does not carry the mark |
| `POST /fiches/:cle/relations` (import scope) | entries `{section, cible, nature?, qualificatif?}` (`type` accepted as `qualificatif` and documented deprecated); an unknown or incompatible nature is a counted refusal (`nature_incompatible`), never a free relation; `disparu` and `type: famille` go through `PUT /fiches/:cle` |

Refusal codes: `auto_relation` and `nature_incompatible` (`invalide`), `relation_existante` and `limite_relations` (`conflit`); the service puts the code in `ErreurService.detail` and the route sends it as `code` in the body.

## Invariants

- **Two guards** (AD-64). A relation is read only through `lireRelations`: the carrying section and the target sheet must both be readable by the reader and mode. « Fiches liées », the advanced search, « Mentionnée dans » and the graph links (derived on read, never stored) go through the same guards; a count never reveals a relation the reader cannot read.
- **One search function.** The linked-sheet filters are conditions of `listerFiches`, never a second function (AD-63, AD-130).
- **A bounded descent.** The descent of the tree for « sous-lieux compris » is a recursive CTE bounded to 50 levels (`PROFONDEUR_MAX`) on `fiches_par_parent`, descending only through sheets of the same type; intermediate places are never named.
- **The direction carries the meaning.** Reading backwards is the target's label, never a stored mirror; a symmetric nature is stored once.
- **One word per type for « gone »,** in the type list (`disparu: {oui, non, menuOui, menuNon, filtre, icone}`) and nowhere else; the mark hides nothing.
- **The counts and groups of « Fiches liées » are built by one route;** the screen draws and decides from the totals whether the block, the toggle or the line « Rien à ce niveau » shows.

## Decisions

- **AD-20 — A relation is carried by a section and inherits its visibility; its target must also be readable.**
- **AD-64 — A relation is read under two guards.** The carrying section **and** the target sheet must be readable by the reading account (and mode); otherwise the relation is absent, with no placeholder or count. Only the GM creates and removes it; its target is in the same universe, never its own sheet; removing a section removes it. A relation carries a nature and a qualifier (AD-136). Rejected: a marker for a relation to a hidden sheet (it reveals that the sheet exists). Incoming relations are shown on the target through AD-100 and AD-131, both under the guards. The `cible` carries `charge: {pj}` for a character, so the block shows PJ or PNJ exactly.
- **AD-130 — The search knows the links and the tree.** `lie=<fid>` adds an `EXISTS` on a relation whose target is that sheet (or, with `descendants=1`, one of its descendants), whose section the reader reads and whose source is the candidate sheet; `nature` restricts to a nature and `etat=la|disparu` reads the mark; the descent of the tree is a recursive CTE bounded to 50 levels (the ascent stays walked one level per read, as it traverses unreadable ancestors one by one); `lie` on a sheet the reader does not read answers as if it did not exist. Rejected: a loop per level in the application (fifty round trips); naming the intermediate places in the result (a path through a hidden place).
- **AD-131 — « Fiches liées » is a block of the sheet, read backwards from the natures.** One route builds the groups (nature read backwards × type, and both sides for a symmetric nature) with their totals with and without descendants under the two guards; the block sits before « Mentionnée dans », which keeps the links and the free relations; a block, not a side panel (a panel stays a drawn evolution). Rejected: extending « Mentionnée dans » with groups (it lists sources of links, the new block lists sheets by meaning); computing the counts in the browser from the full list.
- **AD-132 — « Gone » is a charge of the sheet: one key, a word per type.** `charge.disparu`, boolean, absent = there, on seven types; written by `PATCH {disparu}` (GM outside Player mode) and by the import; read by whoever reads the sheet; `?etat=la|disparu` filters; the mark on the image is a rendering rule, never a change of the image file. Rejected: a status with more values (the text says the rest); one key per type (three filters, three import fields for one notion); hiding gone sheets from players (a death or a ruin is a fact of the world; the audience of the sections decides what is read).
- **AD-133 — « Famille » is a type of the list.** See [types.md](types.md). Natures: member, ally, enemy as target; « se situe », « détient », ally, enemy as source; « dirige » is a qualifier, never a nature.
- **AD-134 — The import carries natures, qualifiers, families and the « gone » mark.** Entries `{section, cible, nature?, qualificatif?}`; an unknown or incompatible nature is a counted refusal; uniqueness on (section, target, nature, qualifier); `disparu` and `type: famille` go through `PUT /fiches/:cle`; the existing relations are not migrated, the import is redone. Rejected: mapping free words to natures at import (the script says the nature).
- **AD-136 — A relation has a nature from the product's list, and a qualifier.** One list of natures in code (`services/natures.ts`) with a key, a label read from the source, a label read from the target and the source and target types it allows, served by `GET …/natures`; a relation carries `nature` (`''` = free) and `qualificatif` (0 to 80); the service refuses a nature the pair does not allow; the meaning lives in the direction source → target; a symmetric nature reads the same both ways and is stored once. Rejected: free text only, parsed (a meaning guessed from words is wrong in two languages and three spellings); one table per kind of link (each new meaning costs a table, a route and a screen); a mirrored copy (two rows to keep equal for one fact); a nature per sub-type of sheet (the pair of types is enough).
