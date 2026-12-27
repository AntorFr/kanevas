# Fiches — Types

The product's list of sheet types, its two levels of activation (game system, universe), the free-text sub-type, the change of a sheet's type, and the panels « Types de fiche » of E-14 and E-15. The sheet itself is in [fiche.md](fiche.md).

## Needs

- **B-7** — A GM creates typed sheets, from the list of a type (E-8), among the types enabled for their universe. The list is the product's, in order: character (PC or NPC), place, faction, family, item, event, quest, creature, race, ship, knowledge (« Savoir »), story (« Récit »), rule, note, adventure, and the session report, which is created from an adventure. *(P-3, P-4, P-13)*
- **B-42** — Sheet types are a product list, extended by a Kanevas release, never created by a user. A GM of an attached universe **enables or disables** each type for the system (E-15); a GM **overrides** a type to enabled or disabled for their universe, or lets it **follow the system** (E-14); a universe without a system follows the product default (every type enabled). A disabled type leaves the sidebar, the creation (E-8) and the search chips (E-17); its sheets remain reachable through links, search or the tree. The session report is not configurable. *(P-13)*
- **B-52** — A GM gives a sheet a free-text **sub-type**, specific to its type (« Savoir · Ressource », « Lieu · Planète », « Vaisseau · Frégate »), at creation (E-8) or from its header (E-9), by typing it; E-9 suggests the sub-types already used for that type in the universe. Whoever sees the sheet sees its sub-type on its card (E-8), in its header (E-9) and in search (E-17), which finds it; a type's list filters by sub-type among those of the sheets the reader sees. Labels stay cross-cutting ([recherche.md](recherche.md)). *(P-12, P-14)*
- **B-66** — « Famille » is a type of the list (reglable, enabled by default, icon `users`): a family is a sheet like a faction; its members are characters linked to it by the nature « membre de » ([relations.md](relations.md)). *(P-17)*

## Journeys

### P-13 — Choose a system's and universe's types (GM)

*Antor plays « CoF Mini » in « Lame d'Ébène », except his universe has ships.*

1. **Game system** (E-15), tab « Types de fiche »: he disables « Vaisseau » and « Note » for the system; Mira, GM of another universe that uses the system, sees those types leave her bar.
2. **Settings** of « Lame d'Ébène » (E-14), panel « Types de fiche »: each type says « Système · activé » or « Système · désactivé »; he overrides « Vaisseau » to **« Activé »**.
3. The sidebar of « Lame d'Ébène » shows « Vaisseaux », not « Notes ».
4. Later the system enables « Note » again: « Lame d'Ébène », which follows it, shows « Notes » on the next load; « Vaisseau », overridden, does not change.

*Failure.* He disables « Lieu » while the universe holds 201 places: the confirmation says « Les 201 lieux restent ; on les atteint par un lien, la recherche ou l'arbre. ». A player does not see the E-14 panel (« Page introuvable. ») and reads E-15's tab as « Lecture seule » with inert switches.

## Screens

Mockup: `e14-types-de-fiche` (E-14 panel, E-15 panel, `#etat-sans-systeme`, `#etat-confirmer`, `#etat-joueur`, `#etat-supprimer-univers`) and `e09-fiche-importee` (`#etat-changer-type`, `#etat-sous-type`, `#etat-sous-type-survol`, `#etat-sous-type-focus`, `#etat-changer-sous-type`, `#etat-changer-sous-type-echec`). This page takes precedence over the mockups. Icons are Lucide names read from the server's list.

### E-15 — tab « Types de fiche »

A tab after « Règles », « Créatures », « Objets ». One row per configurable type: icon, name and an **« Activé » switch** (column « Système »). Below: « Utilisé par N univers. Un univers peut forcer un type à activé ou désactivé dans ses paramètres. » (« Utilisé par 0 univers », « … 1 univers » in the singular). Toggling saves at once, toast « Vaisseau désactivé pour CoF Mini. » or « … activé pour … »; every universe that follows the system sees it on the next load. A player reads the list with read-only switches (« Lecture seule »). An 80-character system name wraps in the header.

### E-14 — panel « Types de fiche »

A panel after « Créer un système ». One row per configurable type: icon, name, the number of sheets of that type in the universe (« Aucune fiche », « 1 fiche », « 201 fiches ») and a **three-option segmented toggle**: « Système · activé » (or « Système · désactivé »; « Par défaut · activé » for a universe without a system), « Activé », « Désactivé ». An override carries an accent dot left of the name; when it contradicts the system the row says « Le système le désactive. » (or « Le système l'active. »). Saved on change, toast « Vaisseau : activé dans Lame d'Ébène. » (« désactivé », « suit le système »). Disabling a type that has sheets, by override or by inheritance, asks first: « Désactiver « Lieu » dans Lame d'Ébène ? Les 201 lieux restent ; on les atteint par un lien, la recherche ou l'arbre. » (singular « Le seul événement reste ; … »), with « Désactiver » and « Annuler ».

The page ends with the panel « Supprimer l'univers » (see [fiche.md](fiche.md), « Deleting »).

| State | What is seen | Actions |
|---|---|---|
| empty | not applicable: the list is never empty; a universe without a system shows the column « Par défaut · activé » | override |
| loading | a skeleton of the panel; the other panels load independently | — |
| error | a failed change: « L'action n'a pas abouti. Réessayez. » above the panel, the toggle reverts | « Réessayer » |
| connection lost | the banner; the toggles and switches disabled | read |
| refusal | E-14: a player gets « Page introuvable. »; E-15: a player reads only; a GM who lost the role: « Vous ne pouvez plus modifier ces paramètres. » | — |
| long content | thirteen or more configurable types fit on a desktop without scrolling; one column on a phone (the toggle moves below the name) | same |

*Criteria.*
- Given « CoF Mini » disabling « Vaisseau » and « Lame d'Ébène » overriding it to « Activé », Antor's sidebar in « Lame d'Ébène » lists « Vaisseaux » and Mira's in « Les Landes grises » (following the system) does not.
- Given « Lame d'Ébène » following the system for « Note », when the system enables « Note », « Notes » appears on the next load.
- Given a universe whose GM disables « Lieu », « Lieux » leaves the sidebar and the creation, and a link to a place still opens its sheet.

### Sidebar, creation, filter

- **Sidebar.** The « Lore » section is built from `GET /api/univers/:id/types`: the enabled types, in list order. Loading: three skeleton rows; error: « Impossible de charger les types. » and « Réessayer » in place of the list, the rest of the sidebar unchanged; every type disabled: « Aucun type de fiche activé. » and, for the GM, the link « Régler les types » to E-14. With the connection lost the sidebar keeps the last list read (without one it is the error state). After a setting change in another tab the sidebar updates on returning to the tab or on the next load, never in the middle of an input. An instance admin without a role has no « Lore » section.
- **E-8 creation.** The « Type » list of the dialog offers only enabled types; « Sous-type » is optional (at most 60 characters, « Erreur : 60 caractères au plus. ») and suggests, while typing, the sub-types already used for the chosen type (title « Sous-types de lieu déjà employés »); changing the type clears it. If another GM has just disabled the type, « Créer » answers « Ce type est désactivé dans cet univers. » in the dialog and nothing is created. A failure: « L'action n'a pas abouti. Réessayez. », input kept. A player has no creation.
- **E-8 sub-type filter.** « Sous-type » beside the search (« Tous », then the sub-types of the sheets of this type the reader sees, alphabetical, each with its readable count; « Port (9 999+) » beyond 9,999). It appears only if at least one readable sheet of the type has a sub-type; disabled while loading (« Sous-type : … »); « Sous-types indisponibles. » replaces it on failure and the grid stays usable. A filtered sub-type with no sheet left (renamed meanwhile): « Aucune fiche de ce sous-type. » with « Voir tous les lieux ». A filter returns the grid, not the tree. A card and a tree row show the sub-type under the title in `--texte-3`. Forty distinct sub-types scroll in the list; a 60-character one is truncated with its full text in a tooltip.
- **A disabled type's address** still opens its list, with « Ce type est désactivé dans cet univers. » and no creation button.

### E-9 — the sub-type in the header

The badge carries the sub-type: « Lieu · Port ». For a GM outside Player mode it is a button: it takes the `--surface-3` background (4 px radius) and a pencil icon (12 px, decorative, its room counted in the badge's width) on hover and on keyboard focus (with the 2 px focus ring); without hover (`(hover: none)`) the pencil is always visible; the tooltip is « Modifier le sous-type », the accessible name « Sous-type : Port. Modifier le sous-type » (« Ajouter un sous-type » when empty). A sheet without a sub-type shows the GM the label « Sous-type » in `--texte-3`, nothing to a player. A player, or a GM in Player mode, reads plain text: no background, no pencil, no stop on Tab.

Clicking opens an inline field with a completion list (title « Sous-types de lieu déjà employés », case-insensitive; the list scrolls beyond eight entries and does not appear when the type has none: the field stays free-form; help « Entrée enregistre · Échap annule » and « Champ vide : plus de sous-type »). 1 to 60 characters. Saving disables the field; saved: toast « Sous-type enregistré. » (« Sous-type retiré. » when emptied); failure: « Le sous-type n'a pas été enregistré. Réessayez. » below the field, the value kept. Connection lost: the banner and the sub-type is disabled (no background, no pencil, Tab does not stop).

### E-9 — « Changer le type… »

For a GM outside Player mode, from the « ⋯ » menu; absent for a session report and for a player. The dialog « Changer le type de « Port-Sel » » holds a single-choice list of types — the enabled ones first, then under « Autres types » the disabled ones (« désactivé » in `--texte-3`) — with the current type checked and marked « (actuel) »; the 15-type list scrolls (bounded height; on a phone the dialog fills the screen). Choosing « Personnage » opens « PJ / PNJ » (NPC by default; shown only when **becoming** a character, an existing character's status is not changed here). The field « Sous-type » is empty for another type, with the sub-types already used for the chosen type; if the sheet has one the dialog says « Le sous-type « Port » sera retiré. » until the field is filled. After confirming: the sheet reloads under its new type, toast « Type changé : Note → Savoir. », the breadcrumb and the sidebar follow; its sections, relations, map placements and proposals are untouched.

*Sub-type alone.* On opening, the current type is checked and « Sous-type » holds the sheet's sub-type with the completion of the current type. While the type stays the same the box does not announce a removal and the PC / NPC choice is not shown; the button stays « Changer le type » (the sub-type is part of the type), disabled while the trimmed field equals the current sub-type (case counts) and enabled as soon as it differs, an emptied field included. It sends `PATCH …/fiches/:fid` `{sousType}` (the trimmed text, or `null`); on success the box closes, the header reloads and the toast is the one of the in-badge edit. Choosing another type then coming back restores the field and the disabled button.

States: saving — the button reads « … » and the box is frozen; types not yet read — « Chargement des types… », the field is present and editable and the button stays disabled until the list is read; list failure — « Impossible de charger les types. » with « Réessayer », button disabled; `PATCH` failure — « Le type n'a pas changé. Réessayez. » (« Le sous-type n'a pas changé. Réessayez. » for the sub-type alone), the box stays open with the input; 403 — the box closes and « Vous ne pouvez plus modifier cette fiche. » shows; 404 — « Introuvable. » in the box; connection lost — the banner « Connexion perdue. Ce que vous voyez peut être dépassé ; rien n'est enregistré tant qu'elle ne revient pas. », button disabled, input kept; more than 60 characters — « Erreur : 60 caractères au plus. » under the field, nothing sent; a 120-character title wraps in the dialog title.

*Criteria.*
- Given an NPC « Capitaine », « Changer le type… » opens with the field « Capitaine », the button disabled and no removal warning; Antor replaces it by « Amiral », clicks « Changer le type »: the box closes, the toast says « Sous-type enregistré. » and the badge reads « PNJ · Amiral », still an NPC under « Personnages ». Emptying the field gives « Sous-type retiré. » and the badge « PNJ ».
- Picking « Lieu » empties the field and shows « Le sous-type « Capitaine » sera retiré. »; going back to « Personnage » restores « Capitaine », disables the button and removes the warning.
- Given « Les Cristaux d'Ombre » (« Savoir · Ressource »), changing it to « Note » lists it in « Notes » without a sub-type, as the dialog announced.
- Given « Note » disabled, « Changer le type… » lists it under « Autres types » and choosing it works.
- Léa, a player, sees the sub-type as text: nothing changes on hover and Tab does not stop on it.

## Data

| Table | Columns (excluding keys) | Constraints |
|---|---|---|
| `fiches` (type columns) | `type`, `sous_type` (1 to 60 characters, optional), `charge` (versioned JSON) | no `CHECK` on `type`: `creerFiche` refuses a type outside the list (« Type de fiche inconnu. »); `sous_type` is written only by `services/fiches.ts` and is specific to the type |
| `types_systeme` | `systeme_id`, `type`, `active` | primary key `(systeme_id, type)`; → `systemes_jeu`; no row: the product default (enabled) |
| `types_univers` | `univers_id`, `type`, `active` | primary key `(univers_id, type)`; → `univers`; no row: the universe follows its system |

The payload (`charge`) of each type is a versioned contract validated in code (AD-6): `{"v":1}` for most types; a character `{"v":1,"pj":true|false}`; a session report `{"v":1,"campagne_id":…}`; an adventure `{"v":1,"statut":"en_preparation"|"prete"|"en_cours"|"terminee"}`; the types that can be gone carry `disparu` ([relations.md](relations.md)).

Routes (`/api/…`, guarded scope):

| Route | Role |
|---|---|
| `GET /api/univers/:id/types` | the product list read for this universe, in list order, with each type's labels, icon, `reglable` and the computed activation |
| `PUT /api/univers/:id/types/:type` | `{etat}`: `active`, `desactive` or `suivre`; GM; 400 for an unknown or non-configurable type |
| `PUT /api/systemes/:sid/types/:type` | `{active}`: enables or disables the type for the system; GM of the system |
| `GET /api/univers/:id/sous-types?type=` | `[{sousType, nb}]` for the sub-types of the sheets the reader sees, case-insensitive alphabetical order |
| `POST /api/univers/:id/fiches/:fid/type` | `changerTypeFiche`: the new type, its default payload, and the sub-type kept only if supplied |
| `PATCH /api/univers/:id/fiches/:fid` | `{sousType}` among the other fields |

Distinct sub-types are grouped case-insensitively (`lower()`), displaying the most-used spelling, the oldest on a tie. A sub-type is never secret (at title level, like aliases and labels) and the E-8 filter suggests only those of readable sheets. The import carries `sousType`; the import writes a type that is disabled and the batch records a `type_desactive` warning per written sheet.

## Invariants

- **One list.** `services/types-fiche.ts` (no dependency, no SQL) carries, per type: `type`, `slug` (the plural address: `personnages`, `lieux`, `factions`, `familles`, `objets`, `evenements`, `quetes`, `creatures`, `races`, `vaisseaux`, `savoirs`, `recits`, `regles`, `notes`, `aventures`, `comptes-rendus`), `singulier`, `pluriel`, `nouveau`, `aucun`, `icone` (Lucide name), `reglable` (false for the session report) and its payload. `TYPES_FICHE`, `TypeFiche` and the payload schemas (`CHARGES`) derive from it; nothing copies it. The frontend keeps only the table `icone` → component (unknown: `FileText`) and reads the rest through `GET …/types`, once per universe.
- **One activation.** `typeActif(db, universId, type)` and `typesDeLUnivers(db, compteId, universId)` are the only functions computing the effective state: the universe's override if any, else the attached system's setting if any, else enabled. `reglerTypeSysteme` and `reglerTypeUnivers` write `types_systeme` and `types_univers` (following the system deletes the universe's row). Attaching, detaching or deleting a universe's system does not touch its `types_univers` rows.
- **A disabled type hides no data.** `creerFiche` refuses a disabled type (`invalide`, `detail: 'type_desactive'`); the import accepts it with a warning; changing a sheet's type to a disabled one is allowed; the sheets stay readable, linkable, searchable.
- **A type change moves nothing else.** `changerTypeFiche` sets, in one transaction, the type, the new type's default payload (`{v:1}`; `{v:1, pj}` for a character, `pj` false by default) and clears `sous_type` unless the caller supplies one; the id, sections, relations, placements and proposals stay.
- **A migration may rebuild a table.** A migration whose first line is `-- migrate: sans-cles-etrangeres` runs with foreign keys off (the pragma is set before the transaction opens) and `foreign_key_check` before the commit; a returned row rolls everything back (`db.ts`).
- **Roles.** A player reads the sub-type, gets no « Changer le type… », no « Sous-type » field at creation and no « Régler les types » link.

## Decisions

- **AD-6 — A sheet type is a versioned payload contract, validated in code, never a new table or new columns.**
- **AD-17 — Empty v1 payload for all types except the character (PC | NPC) and the session report (its campaign); the content is in sections.**
- **AD-52 — The sheets table knows its types from creation** (retired as a rule: AD-102 removes the type constraint and the service is the guard).
- **AD-102 — Sheet types: a product list, configured at two levels.** A single list shared by the server and the screens; the sheets table has no type `CHECK`; the activation is the universe's override, else the system's setting, else enabled, computed by one function; a disabled type is neither offered at creation nor listed in the sidebar and hides no data. « Savoir » carries the general knowledge of a world (history, phenomena, resources, flora, chronology, canon); there is no « monde » type. The types « Règle » and « Créature » of a universe do not mix with the « Règles » and « Créatures » tabs of a system (a sheet belongs to the universe, an entry to the system). Rejected: types created by a user; a per-campaign selection; keeping the `CHECK` and rebuilding it for each new type (one rebuild migration per type); rewriting the `CHECK` through `PRAGMA writable_schema` (possible corruption, unsupported).
- **AD-110 — Sub-type: free text, specific to the type.** An optional text column (1 to 60 characters), never an entity; cleared when the type changes; the completion suggests the distinct sub-types of the same type, the E-8 filter only those of readable sheets with their count; searched by E-17 with the title. Rejected: a sub-type table per type (an entity and a screen to manage for free text); sub-types as labels (labels are cross-cutting).
- **AD-120 — Types in practice: the list lives on the server, the frontend reads it.** The server's list is the only one; the activation functions are services; the migration that removes the `CHECK` rebuilds `fiches` and creates `types_systeme` and `types_univers` (copying ids, recreating the search indexes, checking `foreign_key_check`); only `services/fiches.ts` writes `sous_type`. Rejected: a module imported by both sides (`tsconfig` confines the API to `src/`, the frontend is another project, and the activation is computed on the server anyway); the title `PATCH` in the type route; rebuilding the table in TypeScript instead of a numbered SQL file; disabling foreign keys for every migration (only the file that declares it).
- **AD-133 — « Famille » is a type of the list.** `famille` / `familles`, « Famille », « Nouvelle famille », « Aucune famille », icon `users`, reglable, payload `{v:1}` plus `disparu`; its natures are in [relations.md](relations.md). Rejected: a family as a sub-type of faction (a family and a faction answer different questions at the table, and a character belongs to both).
