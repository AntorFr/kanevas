# Removing a tool's data

Disabling a tool, deleting its data at universe or system level, and the deletion of a universe. Code: `services/outils-donnees.ts` (the only caller of a module's `donnees` and of the catalogue port's `compter` / `effacer`), `services/sections-gerees.ts` (`libererSections`), `routes/outils.ts`, `frontend/src/ecrans/outils/suppression/`.

## Disabling hides, deleting erases (AD-135 (disable, then delete), B-63)

- **Disabling** touches no row. It hides the entry point, the addresses, the data and the view of system data for the universe; the managed sections remain readable in text form with the banner « Outil désactivé », with no regeneration or modification ([sections-gerees.md](sections-gerees.md)). Re-enabling gives back the same data and the same sections.
- **Deleting data** is a separate, restricted gesture whose confirmation counts what goes and, at system level, what still uses it. The responsible deletes system data, a GM deletes universe data.
- **Deleting a universe** erases its tools' data in the same transaction.

## D-1 — A module says what its data are; the core counts and erases

`DeclarationOutil` has an optional `donnees`. A tool with neither `donnees` nor `catalogue` has nothing to erase and its card shows no « Supprimer les données de l'outil… ».

```
DonneesOutil  { compter(db, portee): LigneDonnees[]            // read only, SQL through the module's own services
                effacer(db, portee): void                      // inside the core's transaction; leaves the sheets and the catalogue to the core
                utilisations?(db, systemeId): LigneDonnees[] } // system level only: what still uses the system's data
Portee        { niveau: 'univers', universId } | { niveau: 'systeme', systemeId }
LigneDonnees  { cle, singulier, pluriel, nombre }              // « conception » / « conceptions », 2
```

`StockageCatalogue` has `compter(db, cible)` and `effacer(db, cible)`: the rows of **one level**, the universe's withdrawals included for a universe. The core adds the catalogue line itself (« élément local de catalogue » at universe level, « élément du catalogue du système » at system level: the sum of the natures and of the universe's withdrawals, one line, none at 0) and sets the level's `version_catalogue` to null. Activation, visibility and settings are configuration, not data: they stay (a deleted tool is still enabled or not). A line whose `nombre` is 0 is dropped.

- `swn/galaxie`: the universe level counts `systemes`, `routes`, `zones` and erases the galaxies of the universe through `effacerGalaxie` (the body of `supprimerGalaxie` without guard, so that one place erases a galaxy). The system level has no data and no catalogue.
- `swn/vaisseaux`: the universe level counts `conceptions` and erases them with their generated rule sheets' rows; its catalogue goes through the port. `utilisations(systemeId)` returns one `conceptions` line: the designs of all the universes attached to the system where the designer is effectively enabled, counted as a whole (a deliberate overestimate). It also counts, at universe level, its generated rule sheets (« fiche de règles générée ») when above 0.
- The trial module `essai/g` declares a catalogue only, so the generic test of the core runs without SWN code; the contract of `donnees` is tested with a module injected into the registry.

## D-2 — `services/outils-donnees.ts`

- `resumeSuppression(db, acteur, portee, outilCle)` returns `{ outil: { cle, libelle }, niveau, efface: LigneDonnees[], total, sectionsGerees: number, encoreUtilise: null | { univers: { id, nom }[], lignes: LigneDonnees[] } }`. `encoreUtilise` exists at system level only: `univers` are the attached universes where the tool is effectively enabled (`resoudreOutil`), including one that forced it on; `lignes` is `utilisations` of D-1, one list for all of them together. `sectionsGerees` counts the universe's sections whose `gere_par` starts with `<module>/<outil>/` (always 0 at system level); it makes the dialog show the reassurance line when above 0.
- `supprimerDonneesOutil(db, acteur, portee, outilCle, vu)` takes `vu = { cle, nombre }[]`, the lines the user read. It recounts **in its transaction**; if the lines differ (a key or a count) it answers `conflit` with `detail: 'contenu_change'` and erases nothing: the server holds the confirmation, not only the screen. Same transaction, in order: the module's `effacer`, the port's `effacer`, `version_catalogue` set to null and, at universe level, the release of D-3. It returns the lines erased. An empty recount with an empty `vu` is a successful no-op (a second call erases zero); `vu` empty with a non-empty recount is `conflit`.
- **Guards, in order.** Unknown tool, tool unknown to the code, or a tool with nothing to erase at this level (universe level: neither `donnees` nor `catalogue`; system level: no `catalogue`) → `introuvable`. Universe level → `exigerMJ` (no role or player: `introuvable`; a GM in Player mode: `refuse`). System level → `exigerResponsable` (a GM of an attached universe who is not the responsible: `refuse`; player, foreigner, instance administrator: `introuvable`). A tool not applicable to the universe's system → `introuvable`. The tool may be disabled or invisible to the GM's role: erasing is a gesture on configuration. Both functions are the only door; the summary is a read under the same guards (`peutSupprimer`).

## D-3 — Erasing a universe's data releases its managed sections and never deletes a sheet

Sheets, their sections and their text belong to the core: erasing a tool's data touches none of them (`swn_conceptions` and `swn_fiches_generees` reference `fiches` / `sections` with `ON DELETE CASCADE` towards the module row, not the reverse). A section left managed with no design row behind it could be neither edited nor recalculated: an orphan nobody can fix. `libererSections(db, universId, outilCle)` in `services/sections-gerees.ts` (the only writer of the lock) therefore, for the universe's sections whose `gere_par` starts with `<module>/<outil>/`, sets `gere_par` and `source_version` to null **together**; `contenu`, `contenu_public`, `version`, `modifie_le`, links and search are not touched, and the pending recalculation proposals of those sections (`propositions.source_version` not null) are deleted. The sheet then shows an ordinary free section, with no banner. *Rejected*: leaving them managed (the lock would outlive the only thing that could open it); deleting the sections (a text a player already read is not the tool's data).

At system level the managed sections of the attached universes are not released: their source version moves with the null `version_catalogue`, so they read « Calculée avec d'anciens réglages » and nothing is silently rewritten.

## D-4 — Deleting a universe

`supprimerUnivers` (`services/univers.ts`) calls `effacerDonneesUniversComplet(db, universId)` right after the tokens and batches and before the scenarios, sheets and sections, because the module rows reference `fiches` and `sections` with `RESTRICT`. It runs, for **every** tool of the registry (enabled or not, applicable or not: the rows are the criterion), the module's `effacer` with `{ niveau: 'univers', universId }` and the port's `effacer`, then deletes the universe's `outils_univers` rows. No release (the sections go with the universe). A failure of a module's `effacer` rolls the whole deletion back. The universe's own confirmation dialog does not count tool data; the dialog of E-20 does, on its own.

## D-5 — Routes

Session scope, never the import scope. `GET /api/univers/:id/outils/:module/:outil/suppression` and `POST …/suppression` (body `{ vu: [{ cle, nombre }] }`), and the same under `/api/systemes/:id/outils/:module/:outil/suppression`. They are registered **beside, not behind, `garde(...)`**: they answer for a disabled tool. `GET /api/univers/:id/outils` and `/api/systemes/:id/outils` carry per tool `supprimable` (the tool has something to erase at that level), **present only for who may delete** and absent for a non-responsible GM (the hidden action leaves no trace in the body); the galaxy tool carries none on `/api/systemes/:id/outils` and its system `…/suppression` answers 404. Codes: `conflit` → 409 `contenu_change`; `refuse` → 403 (`{ message, code: 'refuse' }`, no data); `introuvable` → 404, with the body of an unknown address. A token `kvs_…` opens neither route.

## D-6 — Disabling is proved, not rebuilt

A cross-table test (`src/services/outils-retrait.test.ts`) counts the rows of every `swn_*` / `essai_*` table (the list comes from `sqlite_master`, so a later module's table is covered) and of `sections` / `fiches` of the universe, disables the tool at universe level and at system level through `poserActivation`, and counts again: equal. Re-enabling gives back the same designs and managed sections, in the state `a_jour` or `perime` as before, never `desactive`.

## D-7 — Assistant and import

The assistant offers no deletion (AD-136): its catalogue lists no `supprimer_*` tool. The import API has no route that deletes tool data; the sheet deletion route stays the only one.

## D-8 — Browser

`frontend/src/ecrans/outils/suppression/` is a dialog component mounted by `PanneauOutils` at the card's foot, the level read from the panel's `niveau`, behind no lazy registry (it belongs to the core). It reads the summary on opening (never from the list), shows the lines and, at system level, the universes and their lines; « Supprimer les données » sends `vu` back. On `contenu_change` it re-reads and shows the new lines under « Les données ont changé depuis que vous avez ouvert cette fenêtre. » with « Recharger ». After success it dispatches `kanevas:outils-modifies`.

**Security.** The summary is a read of data and sits under the same guard as the deletion; at system level it names universes to the responsible only. A player and a non-member get the same 404 as for an unknown address. Erasing logs counts only, never the data.

## E-20 — « Supprimer les données de l'outil… »

- **Where and who.** At the foot of each tool card that declares data, on the universe level and on the system level, apart from the toggle, in the destructive style, with the line « Désactiver garde tout ; supprimer efface. » above it. Universe level: any GM of the universe outside Player mode, even when the tool is disabled. System level: only the responsible (or any GM when none); another GM of an attached universe sees neither the button nor the line (hidden, not in the DOM); a player never sees the block.
- **Nothing to erase.** A card with no `donnees` and no catalogue shows no button. A card whose data are empty keeps the button active and opens the empty state, so that the user learns there is nothing.
- **Opening** reads the summary (`GET …/suppression`); while it loads, « Lecture des données de l'outil… » and no confirmation button.
- **Universe level.** Title « Supprimer les données de « Carte de la galaxie » ? »; the sentence « 14 conceptions, 3 éléments locaux de catalogue seront effacés. » (the lines comma-separated, the count first, singular for 1, no line at 0, « et » before the last line when there are three or more); the reassurance line « Les fiches et leur texte sont conservés : leurs sections ne seront plus gérées par l'outil. » only when `sectionsGerees` is above 0; « Cette action est définitive. »; the buttons « Supprimer les données » (destructive) and « Annuler ». The activation, visibility and settings are not touched.
- **System level.** The catalogue is one sum line (« 12 éléments du catalogue du système seront effacés. »); when `encoreUtilise` is not empty, a block « Encore utilisé par : » lists the universes and, after them, one line for all together (« Ensemble : 3 conceptions. »), then « Ces univers perdent les éléments du système : leurs conceptions seront à recalculer. ». The system level never erases an element of a universe, a design or a sheet: the block informs.
- **Galaxy tool.** The universe level says « Les 4 systèmes, 3 routes et 1 zone de cette galaxie seront effacés. »; its system level has no data and no button.
- **Frame.** A `trash-2` badge (danger on danger background) before the title, 440 px wide at most (`docs/charte.md`, Dialog); « Annuler » (neutral) then « Supprimer les données » (danger). Below 760 px the dialog is a full-height sheet and the buttons are 44 px high, stacked, the destructive one last.
- **Confirmation.** No typed name (the typed name is reserved for the universe itself). While it runs the button reads « Suppression… » and the dialog cannot be closed. The result replaces the content: « Données supprimées : 14 conceptions, 3 éléments locaux de catalogue. » and « Fermer »; the card refreshes its counts.

| State | What the user sees | Text |
|---|---|---|
| empty | the recount is zero everywhere | « Cet outil n'a aucune donnée à supprimer. » + « Fermer »; no destructive button |
| loading | the summary is read | « Lecture des données de l'outil… » |
| error | the summary or the deletion does not answer (5xx) | « L'action n'a pas abouti. Rien n'est supprimé. » + « Réessayer » (replays the summary read, then asks again) |
| offline | the connection drops | « Connexion perdue. », the destructive button disabled; during the deletion « Connexion perdue pendant la suppression. Rien n'est supprimé à moitié : rouvrez la fenêtre pour voir l'état. » |
| changed meanwhile | `contenu_change` | « Les données ont changé depuis que vous avez ouvert cette fenêtre. » + the new lines + « Recharger »; nothing is erased until the user confirms the new lines |
| refusal | the role was lost (not a GM any more, not the responsible any more, Player mode) | « Vous ne pouvez plus supprimer ces données. » + « Fermer »; a player's or non-member's address: « Page introuvable. » |
| long content | 14 000 conceptions; a 80-character universe name | counts with thin spaces (« 14 000 conceptions »); names wrap; the block scrolls beyond 6 universes with « … et N autres » |

## P-21 — Remove a tool

*Antor, GM, at a desk.*

1. E-20 of « Éneria »: he disables the designer. Ship sheets show « Caractéristiques » as text with « Outil désactivé »; the bar entry and the tool's addresses disappear for everyone.
2. Later he re-enables it: everything is there. Or « Supprimer les données de l'outil… »: the dialog says « 14 conceptions, 3 éléments locaux de catalogue seront effacés » and, at system level, adds the universes still using them.

*Failure*: a GM who is not the system's responsible does not see the deletion of system data. A concurrent change while the dialog is open: the dialog re-reads and asks again; nothing was erased.
