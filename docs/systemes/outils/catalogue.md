# Tool catalogues

The catalogue a tool declares, its two levels (system, universe), the import (preview then application, by session and by token), the gestures on an element (hide, withdraw), the tool permission of an API token, the catalogue block of the E-20 card and its screens (import dialog, « Voir les éléments », the tool batches of E-18), and the journey P-20. Code: `services/catalogues.ts` (the only reader of a module's `StockageCatalogue`), `services/import-catalogue.ts`, `routes/outils.ts` (session routes), `routes/import-outils.ts` (token routes, guarded by `routes/import.ts`), `frontend/src/ecrans/outils/catalogue/`.

## K-1 — A catalogue belongs to a tool

A tool declares an optional `catalogue` (`DeclarationCatalogue`):

```
DeclarationCatalogue { natures: { nom, libelle, libellePluriel, schema: ZodStrictObject /* fields without cle */,
                                  resume(donnees): string }[],
                       stockage: StockageCatalogue,
                       verifier?(nature, donnees, ctx), conserve?(nature, donnees), preparer?(nature, champs) }
StockageCatalogue    { lister(db, cible, nature?, page?), lirePar(db, cible, nature, cle),
                       ecrire(db, cible, nature, { cle, donnees, versionCatalogue }): 'cree' | 'modifie' | 'inchange',
                       poserMasque(db, universId, nature, cle, masque, versionLue), retraits(db, universId),
                       poserRetrait(db, universId, nature, cle, retire),
                       compter(db, cible), effacer(db, cible) }          // the last two: see retrait.md
LigneCatalogue       { nature, cle, nom, donnees, masque, version }      // cible = { systemeId } | { universId }
```

The module owns its tables and every SQL statement on them (AD-123 (tool data in the database)); the core owns the algorithm. `verifier` is a cross-element check run after the nature's schema (an element may rely on the valid ones of the same file declared before it; `ctx` also carries the `cle` of the element being checked); `conserve` names the part of an element the storage keeps (the replay compares that form); `preparer` reads a file's element as the schema reads it. A tool without `catalogue` answers `introuvable` on every catalogue route, like an absent route.

## K-2 — The core resolves, once

`services/catalogues.ts` is the one place that knows the two levels. `resoudreElements(db, universId, outil, nature)` returns, for a key, the **universe row** if it exists (masked or not, even if the system key is withdrawn), else the **system row** unless a withdrawal of that key exists for the universe. Origins: `systeme`, `univers` (no system row with that key), `remplace` (universe row over a system key), `retire` (system row withdrawn, no universe row; listed to the GM only, with « Rétablir »). A module's computation reads the catalogue only through `resoudreElements` / `lireElement`.

A player's reading (an actor outside GM, or a GM in Player mode) drops every `masque` row and every `retire` entry and carries no field that says something was dropped: no count, no gap. `lireCatalogue` is the one read (screen, API, assistant): for a GM `{ nature, cle, nom, resume, origine, masque, version }`, for a player `{ nature, cle, nom, resume, donnees }`. Lists are 50 per page, `?nature=&curseur=` (the cursor is the last `cle`; order by `nom` then `cle`).

## K-3 — Import: parse, preview, apply, over the same function

`previsualiserCatalogue` and `appliquerCatalogue` share one pass (`importCatalogue`); the first never writes. `appliquerCatalogueParJeton` (`services/import-catalogue.ts`) wraps the application with the batch: it checks the open batch, then counts into it (`noterDansLot`) in the same transaction. The transport file (AD-130 (catalogue transport)):

```
{ "catalogue": "essai/g", "version": "2026-11-essai", "coques": [ { "cle": "…", "nom": "…", … } ], "armes": [ … ] }
```

One file per tool, one section per nature, each element carrying a `cle` (`^[a-z0-9][a-z0-9_-]{0,63}$`).

**An invalid file** is `invalide`, message « Ce fichier n'est pas un catalogue valide. », code `catalogue_invalide`, plus a `cause` (and a `champ` when it names one): `pas_un_objet`; `mauvais_outil` (`catalogue` is not the tool's key; the body carries `attendu` and `recu`); `version` (not a text of 1 to 40 characters); `section_inconnue` (a top-level key that is neither `catalogue`, `version` nor a declared nature); `section_non_liste`; `catalogue_trop_grand` beyond 5 000 elements in total (« Ce catalogue dépasse 5 000 éléments. »). Above 8 MiB the body limit answers 413 `fichier_trop_gros` (« Ce fichier est trop volumineux (8 Mio au plus). ») on every route that takes a file, session and token alike.

**An element** is checked alone: `cle`, then the nature's schema, then the tool's `verifier`. An element that fails is refused with `{ nature, cle, champ, raison }` and the rest goes through; a repeated key refuses its second occurrence (`champ: 'cle'`, « clé en double dans le fichier »). The reason is built from the schema issue: `nombre attendu` / `texte attendu` / `oui ou non attendu` / `liste attendue` / `objet attendu` (also for a missing field), `entier attendu`, `au moins N`, `au plus N`, `valeur attendue : a, b`, `champ inconnu`. For each valid element, `lirePar` on the **target level** decides `ajoute` (no row at that level), `modifie` (the canonical JSON of `donnees` or `nom` differs) or `inchange`.

**Two passes.** An import reads the shapes of the whole file, then its references (the tool's `verifier`, which receives the elements of the file that passed the first pass), whatever their order. An element refused takes with it those that name it; the field of an unknown key is its full path (`donnees.coque.pv`). `signalements` (absent when empty) says what was noticed without being refused.

The result:

```
{ version, apercu: boolean, natures: { [nature]: { ajoutes, modifies, inchanges, refuses } },
  remplacements,   // universe import only: added elements whose key exists in the system catalogue
  absents,         // rows of this level whose key is not in the file: kept, only counted
  refus: [ { nature, cle, champ, raison } ],   // at most 1 000, `refusTotal` says the true count
  versionCatalogue }                           // the one now in force
```

**The application is one transaction**: the whole file or nothing. A failure inside (a storage adapter throwing) rolls back every write, including `version_catalogue`, and answers 500 `erreur_serveur`. The catalogue version changes **only when at least one element was added or modified**: an identical replay stays « 0 ajouté, 0 modifié », and a changed label alone never makes a result stale (AD-128 (stale result)). It is written through `poserVersionCatalogue` of `services/outils.ts`, which creates the row when missing as resolution reads a missing row and touches no other column. An element removed from the file is not deleted. **A human gesture is never overwritten**: an import writes neither `masque` nor withdrawals; `ecrire` updates `nom`, `donnees` and `version_catalogue`, and bumps the element's `version` only when something changed. When an import changes a catalogue, `signalerSourceModifiee` files the recalculation proposals of the tool's `proposition` sections for the GM concerned ([sections-gerees.md](sections-gerees.md)).

## K-4 — Two catalogues, two guards

- **System level**: `exigerResponsable` ([cadre.md](cadre.md)). A GM of an attached universe who is not the responsible gets `refuse`; a player or a foreigner `introuvable`.
- **Universe level**: `exigerMJ` of the universe, not in Player mode, and the tool must **apply** to the universe (`portee`, [cadre.md](cadre.md)); it need not be enabled, so a GM prepares a catalogue before enabling. A tool that does not apply: `introuvable`. A universe with no game system has the universe level alone: elements resolve from its own rows, `?niveau=systeme` is `introuvable`, and withdrawing (a system key) has no object (B-sans-systeme-1).
- **Reading** needs the tool `accessible`: a hidden or disabled tool is `introuvable`. A GM configuring on E-20 reads through `lireCatalogueGestion`, which checks applicability instead, so that « Voir les éléments » works on a disabled tool.

## K-5 — Gestures on an element (AD-129 (protected edits), B-64)

- `masquerElement(db, acteur, universId, outil, nature, cle, { masque, version })` applies to a **universe** row only (origin `univers` or `remplace`); a system-origin or `retire` key is `invalide` (`champ: 'cle'`, code `element_systeme`): **no gesture hides a system element**. The `version` is the element's, read with the list; a stale one is `conflit`, code `donnee_modifiee`, « Cet élément a changé depuis que vous l'avez ouvert. »; a change bumps the version.
- `retirerElement(…, { retire })` applies to a **system** key with no universe row of that key (`invalide`, code `element_remplace`, otherwise). It is idempotent: withdrawing a withdrawn key, or restoring a present one, succeeds and changes nothing; a withdrawal has no `version`.
- A withdrawal changes nothing for a result already carrying the element (that is the tool's rule); the core guarantees that no read returns it.

## K-6 — Tool permission of an API token (B-65)

A token carries the content permission (`jetons_api.contenu`) and zero or more tools (`jetons_outils (jeton_id, outil)`), cumulable; it carries at least one of the two (`invalide`, `champ: permissions`, « Cochez au moins une permission. »). In `routes/import.ts` each route declares `config: { portee: 'contenu' | 'outil' | … }`; after `verifierJeton`, the `onRequest` hook answers the usual 401 `jeton_invalide` (no batch, nothing else said) when a content route meets a token without the content permission, when a tool route meets a token without that tool, or when the tool key is unknown; `POST /lots` answers the same without the tool of `?outil=`, or without the content permission when `outil` is absent. Another universe is 404.

- Catalogue routes: `PUT /api/v1/univers/:id/outils/:module/:outil/catalogue?niveau=univers|systeme&lot=` (the file as JSON body; default `niveau=univers`) and `POST …/catalogue/apercu` (same body, never writes); `/api/import/v1` is the same scope under its alias. `niveau=systeme` needs the token's account to be the responsible **at that moment** (read at every use): a GM who is not, 403 `refuse`; an account with no role left, 404.
- Other tool routes of the scope (galaxies, atlases, designs) are documented by their tool.
- `POST /lots?outil=module/outil` opens a tool batch (`lots_import.outil`); `noterDansLot` accepts, for a tool batch, the natures the tool declares (`catalogue.natures` and `importation.natures`), otherwise it throws. Counters per nature are `creees`, `mises_a_jour`, `inchangees`, `refusees`; each refusal enters the report (`objet` = the nature, `cle`, `raison`, with the field in the reason text). A closed batch answers 409 `lot_clos`. Without `?lot=` an import leaves no trace but its response.
- `creerJeton` takes `outils?: string[]`: each must be a tool a token may carry (`catalogue`, `importation` or `parJeton`) that applies to a universe the token reaches and of which the owner is a GM, else `invalide`, `champ: 'outils'`, with the names of the tools refused: « Indisponible dans les univers choisis : Génération, Cartes. » (AD-sans-systeme-2). The tool need not be enabled there. `GET /api/compte/jetons` returns each token with its `outils` (keys) and `outilsOffrables` (`[{ cle, libelle, libelleModule, module, type, univers, demande }]`): **every** tool a token may carry when the account is a GM of one universe, otherwise only those its own tokens carry, revoked and expired ones included (their lines name their tools), `univers` being the ids where it is available (possibly none) and `demande` what it needs (`null`: nothing; `[]`: any game system; names: one of these systems); `GET …/lots` returns for a tool batch `outil: { cle, libelle }` and `natures: [{ nom, libelle }]`, so that the screen labels the counters without knowing the tool.

## K-7 — Session routes

Session guard; the screen goes through the same functions as the API.

| Route | Who | Gives |
|---|---|---|
| `POST /api/univers/:id/outils/:module/:outil/catalogue/apercu` · `…/application` | GM (K-4) | the report of K-3; the body is the file; limit 8 MiB |
| `POST /api/systemes/:id/outils/:module/:outil/catalogue/apercu` · `…/application` | the responsible | same, system level |
| `GET /api/univers/:id/outils/:module/:outil/catalogue?nature=&curseur=` | any member, tool accessible | the K-2 list (player or GM shape) |
| `GET …/catalogue/gestion?nature=&curseur=` | GM | the GM list, on a tool that may be disabled |
| `GET /api/systemes/:id/outils/:module/:outil/catalogue?nature=&curseur=` | GM of an attached universe | the system's own rows, read only |
| `PUT /api/univers/:id/outils/:module/:outil/catalogue/:nature/:cle/masque` | GM | K-5 `{ masque, version }` |
| `PUT …/catalogue/:nature/:cle/retrait` | GM | K-5 `{ retire }` |

The list of tools (`GET …/outils`, [cadre.md](cadre.md)) gains, for a tool that declares a catalogue, `catalogue: { natures: [{ nom, libelle }], systeme: { version, comptes }, univers: { version, comptes } }` (`comptes`: rows per nature at that level; `version` null when none was imported).

## K-8 — The trial catalogue

`essai/g` declares two natures: `coques` (`nom`, `masse` number ≥ 0, `cout` integer ≥ 0) and `armes` (the same plus `portee` `courte` / `longue`), stored in `essai_catalogue_elements` and `essai_catalogue_retraits` ([outils.md](../outils.md), Data). The invented file `src/outils/essai/exemples/catalogue-essai.json` carries 12 valid elements, version `2026-11-essai` — `coques`: `corvette`, `cargo`, `fregate`, `patrouilleur`; `armes`: `laser`, `laser-lourd`, `canon-leger`, `mitrailleuse`, `torpille`, `missile`, `brouilleur`, `harpon` — and fixes these keys for every test; a test derives its faulty variant from it (an arme without `masse`, key `laser-lourd`). Nothing of Éneria or of a rulebook is in it (AD-131 (nothing from Éneria in the public repository)).

## The catalogue block of the E-20 card

Only a tool that declares a catalogue shows it. Content: « Catalogue du système · version 2026-11-essai · 4 coques · 8 armes » and, on the universe level, « Catalogue de l'univers · version 2026-12-orak · 1 arme » (each count is the rows of that level; « aucun catalogue importé » when the version is empty), then the buttons « Importer un catalogue… » and « Voir les éléments ». The import dialog says its level in its title: « Importer le catalogue du système » / « Importer le catalogue de l'univers ».

| Role | System level | Universe level |
|---|---|---|
| responsible (or any GM when none) | line, « Importer un catalogue… », « Voir les éléments » (read) | the GM row |
| GM of an attached universe, not the responsible | line and « Voir les éléments », no import (the button is absent; the sentence « Seul le responsable du système importe le catalogue. » explains) | import and every element action for the universe, even when the tool is disabled |
| GM in Player mode | tab hidden, as for a player | no panel, no import, no action; « Page introuvable. » by address |
| player, foreigner, administrator with no role | tab absent, « Page introuvable. » | tab absent, « Page introuvable. » |

### The import dialog

Opened by « Importer un catalogue… »: a header with the title and « Fermer » (disabled while an application runs), a file field (« Choisir un fichier JSON », `.json`), « Annuler ». Choosing the file reads it in the browser, sends it to the preview route and shows, before anything is written:

1. « Fichier : catalogue-essai.json · version 2026-11-essai ».
2. A summary sentence: « 11 ajoutés, 0 modifié, 1 refusé » (singular for 0 and 1, plural otherwise), then « N inchangés » when non-zero and, on the universe level, « dont N remplacent un élément du système » when non-zero.
3. A table by nature (Nature · Ajouté · Modifié · Inchangé · Refusé), natures labelled by the tool.
4. The refusals, 50 at most, one line each: « Arme « laser-lourd », champ `masse` : nombre attendu. Cet élément n'est pas appliqué. » (key and field in monospace); beyond 50, « 237 autres refus… » and a « Voir tout » button; the server sends at most 1 000 and past that the line reads « … et N autres ».
5. « Les éléments qui ne sont plus dans le fichier restent dans le catalogue. » and, when non-zero, « N éléments du catalogue ne sont pas dans ce fichier. ».
6. « Appliquer (11 éléments) » (added plus modified; disabled at 0 with « Rien à appliquer. ») and « Annuler ».

« Appliquer » sends the same file to the application route; the button reads « Application… » and the dialog cannot be closed. The result replaces the preview: « Catalogue appliqué · version 2026-11-essai » with the summary of the application, « Fermer »; the card's line refreshes. A replay of the same file reads « 0 ajouté, 0 modifié, 11 inchangés » and the version does not change.

| State | What the user sees | Text |
|---|---|---|
| empty | no file chosen | « Choisissez un fichier de catalogue (JSON). » |
| loading | the preview is computed | « Lecture du fichier… » (buttons but « Annuler » disabled) |
| invalid file | not JSON, wrong tool, no version, unknown section, over 5 000 elements | « Ce fichier n'est pas un catalogue valide. » + the cause in small text + « Choisir un autre fichier »; over 8 MiB: « Ce fichier est trop volumineux (8 Mio au plus). » |
| error | the call does not answer (network, 5xx) | « L'action n'a pas abouti. Rien n'est appliqué. » + « Réessayer » (replays with the file already chosen, kept in memory until « Fermer ») |
| connection lost | during the preview: banner « Connexion perdue. », « Appliquer » disabled, file kept; during the application: the preview stays and « Appliquer » is enabled again | « Connexion perdue pendant l'application. Rien n'est appliqué à moitié : relancez l'aperçu pour voir l'état du catalogue. » |
| changed meanwhile | the application's counts differ from the previewed ones (another import, another GM) | the result shows the counts under « Le catalogue a changé depuis l'aperçu : voici ce qui a été appliqué. »; no « Recharger », the import being by key |
| refusal | the role was lost meanwhile | « Vous ne pouvez plus importer ce catalogue. » |
| long content | 300 refusals; a 80-character key; a 200-character reason | 50 shown + « 250 autres refus… » + « Voir tout »; keys and reasons wrap, no horizontal scroll |

Below 760 px the dialog is a full-height sheet, tables become stacked rows, buttons are 44 px targets.

### « Voir les éléments »

A panel titled « Éléments · <tool> » under the card, loaded when opened, listing the resolved catalogue (K-2): a segmented control of the tool's natures (« Coques · 4 », « Armes · 8 »; counts of what the user may see), then rows of 50 with « Afficher la suite ». A row shows the name, the key in monospace, the tool's one-line summary (« masse 12 · coût 4 »; a mass with a decimal reads « masse 0,5 », a whole one « masse 8 ») and an origin chip.

- **Chips (GM only)**: « Système », « Univers », « Remplacé pour l'univers », « Retiré de l'univers » (a withdrawn system element, dimmed; it appears only to a GM); on an « Univers » or « Remplacé » row a visibility chip « Visible des joueurs » or « MJ seul ».
- **Actions, universe level, GM outside Player mode**: on an « Univers » or « Remplacé » row « Masquer aux joueurs » (when visible) / « Rendre visible » (when « MJ seul »); on a « Système » row « Retirer de cet univers »; on a « Retiré » row « Rétablir ». A « Remplacé » row has no withdrawal. No action hides a system element. None asks for confirmation (each is undone by its opposite); the row's button is disabled while it runs.
- **System level, and any read-only view**: the same list with « Système » chips only, no action, and under the title « Lecture seule : seul le responsable importe. ».
- **A player** has no panel; the same lists feed the tool's own choice lists, with neither chip.

| State | Text |
|---|---|
| empty | « Aucun élément dans ce catalogue. » (+ « Importer un catalogue… » for who may); a nature with none: « Aucun élément de ce type. » |
| loading | « Chargement des éléments… » |
| error | « Impossible de charger les éléments. » + « Réessayer »; a failed action: « L'action n'a pas abouti. » and the row returns to its previous chip |
| connection lost | « Connexion perdue. », the displayed list stays, actions disabled |
| refusal | the action answers « Vous ne pouvez plus gérer ce catalogue. » and the panel reloads as a player's read; forcing the catalogue route as a player returns 404 |
| conflict | « Cet élément a changé depuis que vous l'avez ouvert. » + « Recharger » |
| long content | 50 per page; a 120-character name wraps and the chips stay visible |

**Reading rules.** A universe weapon hidden by the GM is nowhere for a player, with no count or gap; the GM reads it « MJ seul » with « Rendre visible ». A result already carrying a hidden element keeps it, shows it to its readers and saves again without alert; the element is absent from a player's choice list. A system element replaced for the universe then hidden is neither the replacement nor the system's for the player. A withdrawn system element is read by nobody in that universe, while another universe attached to the system reads it as « Système »; « Rétablir » brings it back. Importing again a file that contains a hidden element leaves it hidden.

## E-18 — Tool permission and tool batches

The tools a token may carry are checkboxes of the token box (E-23 and E-5, « Ce que le jeton peut faire »): which boxes, their labels, the greyed ones and their reasons, the refusals and the lost connection are said once, in [../api/jetons.md](../api/jetons.md). The script's import receives 401 once the token lacks the tool.

A **tool batch** (E-18's batches panel, [../api/import.md](../api/import.md)) is titled with its tool — « Essai G » — instead of the date alone, and its counters read by the tool's natures: « Coques : 4 créés · Armes : 7 créés, 1 refusé ». Like a content batch, the line closes with the pending and warning counts when nonzero (« 1 avertissement »). Its warnings and refusals expand like the others, each key preceded by its nature; the refusals' group is titled « 1 refusé », « 3 refusés » (nature, key, reason with the field: « armes · laser-lourd : champ `masse` : nombre attendu »), 200 shown then « … et N autres ». Content batches are unchanged. A GM in Player mode is treated as a player on E-18 (absent from the sidebar, « Page introuvable. » by address).

## P-20 — Migrate Éneria's current tools

*Monsieur, a Saturday, on his Mac with the private repository. His current files (map, ships) remain usable until he switches over.*

1. In `AntorFr/eneria` (private), a script converts the files to the module format (`_outils/kanevas/`); the converted output and the reference values are versioned alongside (B-79).
2. With an API token carrying the tools `swn/galaxie` then `swn/vaisseaux` (E-23), he pushes batches; E-18 shows created, updated and refused counts, each refusal with its field.
3. He replays: no duplicates. Tests on real data (every route and every example ship of the sources) run in pods, which read `eneria`; the public CI stays synthetic. The replay is green only with no gap left open: when the data says something the format cannot, the format grows before the conversion.

*Failure*: a malformed element is refused with its field and the rest goes through; a token lacking the tool's permission is refused (401 `jeton_invalide`, K-6) and nothing is written.
