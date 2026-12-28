# Managed sections

A section written and locked by a tool: the lock (`sections.gere_par`), the generator side of the contract, the state `a_jour` / `perime` / `desactive`, recalculation by gesture or by proposal, the banner on E-9 and the recalculation proposal on E-12. Code: `services/sections-gerees.ts` (the only caller of the lock), `services/sections-gerees-etat.ts`, `services/crochets-outils.ts`, `services/sections.ts`, `services/propositions.ts`, `frontend/src/outils/registre.ts`.

## Decisions

**AD-127 (managed section) — A section « managed by a tool » is a content lock, separate from the author.** Binds: B-66. Prevents two writers of the same section, a player writing beyond their permissions, a section unreadable without the tool. The section carries `gere_par`; only that tool's write function changes its content, going through the existing section write path (`ecrireContenu` with the read version); the editor and the section API refuse it to anyone else. The tool checks the use and the account's author role and writes **on behalf of the account**. Each tool section has structured content in the declared format, a display component supplied by the module (loaded only when a sheet contains one) and a **mandatory text version** (Markdown) placed in `contenu`: what search, the assistant, export and the sheet read when the tool is disabled. Authorship is per section, a sheet has no owner. *Rejected*: the sheet as the generated unit (a sheet mixes managed and free sections).

**AD-128 (stale result) — A source change rewrites nothing silently.** Binds: B-67. A computed result keeps the version of the catalogue and settings that produced it; when they differ from the current ones it is marked **stale** (state computed on read, never stored) and recalculated on an explicit action, or on a proposal (the mechanism of update proposals), according to what the tool declares. A validated turn is frozen.

## S-1 — Data

`sections` has `gere_par TEXT` (`module/outil/type`, null: free) and `source_version TEXT`, both nullable; a column `CHECK` keeps `gere_par` of the form `a/b/c`. That the two are null together or set together is held by the service. `propositions` has `cr_id` nullable and `source_version TEXT`, with `CHECK ((cr_id IS NULL) = (source_version IS NOT NULL))`: a proposal comes either from a session report or from a recalculation of a managed section. The unique index of pending proposals per (requester, section) stays. No table is added.

## S-2 — The lock, in one place

`ecrireContenu` (`services/sections.ts`) has an optional last parameter `geree?: { outil: string; sourceVersion: string }`. Without it, a section whose `gere_par` is set is refused with `refuse`, `detail: 'section_geree'`, « Cette section est gérée par un outil. », after the read check (a caller who cannot read the section still gets `introuvable`). With it, the write is accepted only if `geree.outil` is the section's `gere_par` prefix; it then runs the same path as any write (audience, `exigerSansBloc`, version, `preparerContenu`, `poserContenu`) and sets `source_version` in the same transaction. **Only `services/sections-gerees.ts` passes that parameter**; a source-scan test fails otherwise. `insererSection` has optional `gerePar` and `sourceVersion` for creation (it stays the only `INSERT INTO sections`).

Every other writer inherits the lock: the section API `PUT …/contenu` (403 `refuse`, `code: 'section_geree'`), the assistant's section-writing tool (same words), proposals applied from a session report (`creerProposition` refuses with `refuse`), and the import (`assurerFiche` refuses a file section whose key is the key of a managed section of the sheet: `invalide`, `champ: sections[i]`, `code: 'section_geree'`, before the transaction). The GM's other gestures stay: rename, reorder, audience, « Retirer la section ». The text goes through the audience rules, so a text with a `:::mj` block written for a non-GM account is refused: a generator that writes for a player produces no GM block; one that writes for a GM may, and `contenu_public` strips it.

## S-3 — The generator side of the contract

A `generateur` (or a `carte`) may declare `sections: SectionGeree[]`:

```
SectionGeree { type,                        // third part of gere_par
               libelle,
               usage: string,               // the declared usage the writer needs, e.g. 'concevoir'
               recalcul: 'geste' | 'proposition',
               composant?: boolean,         // the module ships a display component for this type
               versionSource(ctx): string,  // the current version of the sources (catalogue, settings): cheap, read-only
               produire(ctx): { contenu, sourceVersion, charge? },   // the text version and the version it was made with
               apresEcriture?(ctx, ecrit) } // runs in the transaction of every write of the section; an error rolls it back
ctx = { db, acteur, universId, ficheId, sectionId | null }
```

`verifierDeclaration` checks unique `type` per tool; the unit test of each module checks that `produire(ctx).sourceVersion === versionSource(ctx)` just after. The structured content and the display component belong to the module; the section holds only the text version and the lock. `produire` reads what the actor may read and never writes. The trial tool `essai/g` declares `caracteristiques` (`recalcul: 'geste'`) and `notes` (`recalcul: 'proposition'`), both `usage: 'concevoir'`; its text is « Marge d'essai : <valeur> % » (resp. « Notes — marge <valeur> % ») and its source version `reglages:<module univers>.<module systeme>/<outil univers>.<outil systeme>`, built from the four `version_reglages` (activation never moves it).

## S-4 — `services/sections-gerees.ts`

**Writes.** `poserSectionGeree(db, compteId, universId, e)` with `e = { ficheId, outil, type, titre?, sectionId?, audience?, contenu, sourceVersion, version? }` (`audience` = `{ joueursLisent?, joueursEcrivent?, auteurId?, auteurLit?, auteurEcrit? }`, read at creation only: an update never changes the audience, which stays the GM's gesture on E-9). It resolves the tool in the registry and refuses with `introuvable` when `accessible` is false (disabled, invisible to the role, unknown to the code: the answer of an absent address), with `refuse` when the account lacks the declared usage (`peutUsage`); then it writes on behalf of the account. Creation is a GM gesture like `ajouterSection`; an update needs the right to write the section (the GM, the author with « L'auteur l'écrit », or players when « Les joueurs l'écrivent ») and the read `version`. The account therefore never gets more than it has: the generator for a player without the usage is refused, and for a GM on a section a player authored it succeeds. A GM in Player mode has no write. An empty text is `invalide`.

**Reading.** `etatGere(db, acteur, universId, section)` returns the `geree` object of the section view, `null` for a free section:

```
geree: { outil: 'module/outil' | null, libelle: string | null, type, lien: string | null,
         etat: 'a_jour' | 'perime' | 'desactive', recalcul: 'geste' | 'proposition' | null,
         peutRecalculer: boolean, peutOuvrir: boolean, propositionId: number | null, composant: boolean }
```

`desactive` when the tool is disabled **or** unknown to the code: then `outil`, `libelle` and `lien` are null and nothing else is offered, so the name of a hidden tool leaks to nobody. A tool enabled but not visible to the reader's role gives `libelle: null` (« Générée par un outil »), no link, no state. Otherwise `etat` is `perime` iff `versionSource(ctx) !== source_version`, **computed at each read, never stored**. `peutRecalculer` is true for an account with the usage and the right to write the section, outside Player mode; `peutOuvrir` for the GM outside Player mode and the section's author; `lien` is the tool's sidebar path with `?fiche=<ficheId>`, which a tool may ignore. A view of a managed section never carries `contenu` (the source): only `html` rendered from the text version, and `peutEcrire` is false. Search, `lireSection` in `'markdown'` form for the assistant and the export read `contenu`.

## S-5 — Recalculating

- `recalculerSection(db, compteId, universId, ficheId, sectionId, version)` (`recalcul: 'geste'`): the checks above, then `produire`, written through the lock. A section already up to date answers the unchanged view without moving `version`. On a `'proposition'` type it is `invalide` (`code: 'recalcul_sur_proposition'`).
- `proposerRecalcul(db, compteId, universId, sectionId)` (GM, `'proposition'` type, section stale, else `conflit` / `a_jour`) files a proposal (`cr_id` null, `source_version` = what `produire` returns, `version_origine` = the section's `version`) that replaces the requester's pending one.
- `appliquerProposition` branches on `source_version`: set, it calls the managed write with that `sourceVersion` (same checks: usage, tool enabled; a section changed since is `section_modifiee`). Abandoning is as for any proposal. A proposal is read, applied and abandoned only by its requester (see the assistant page, update proposals).
- **Who files them without a gesture.** `signalerSourceModifiee(db, compteId, universId, cle)`, called by `poserReglages` at **universe** level inside its transaction (through the hook of `crochets-outils.ts`, which avoids an import cycle) and by a catalogue import, files a proposal for the GM who wrote on every stale `'proposition'` section of the universe whose tool belongs to `cle` (a module or a tool). The `'geste'` sections only become stale on read. A **system**-level write files nothing (it would write in universes on behalf of GMs who did nothing): the stale state shows in each attached universe and its GM files the proposal with « Proposer un recalcul ».

## S-6 — Routes

Thin, in the guarded scope. `POST /api/univers/:id/fiches/:fid/sections/:sid/recalcul` `{ version }` → the section view; `POST …/sections/:sid/recalcul/proposition` → the proposal view (201). The section view of `GET …/fiches/:fid` and of the existing section routes carries `geree`. The trial module's own route behind `garde('essai/g')`, `POST /api/univers/:id/outils/essai/g/sections` `{ ficheId, type, sectionId?, auteurId?, version? }`, creates or rewrites the trial section through `poserSectionGeree`; it exists only where the `essai` module does. Refusal `code`s: `section_geree`, `recalcul_sur_proposition`, `a_jour`; the others are those of the section and proposal services.

## S-7 — The browser

`frontend/src/outils/registre.ts` maps `module/outil/type` to a lazy `import()` of a display component `({ universId, ficheId, sectionId, html, etat }) => JSX`. E-9 requests the component **only for a managed section whose view says `composant: true`**, so a sheet with no managed section, and a disabled tool, load nothing. The component fetches its structured data by its module's routes; when it fails or is absent, E-9 shows the text version (`html`) with « Mise en forme indisponible — version texte affichée. ». The trial tool has a tiny component for `caracteristiques` (`data-testid="composant-essai"`), `notes` has none.

## E-9 — A managed section

The section panel is a panel like the others: its title, its audience badge (« MJ seul » for the GM), then, above the text, a **banner** of one line (wrapping on a phone) and the content. There is **never an editor**: no « Modifier », for the GM either; the audience controls, « Monter », « Descendre » and « Retirer la section » stay (the audience is the GM's, the content is the tool's). The content is the rendered text version; when `geree.composant` is true the component replaces the text. A sheet mixes managed and free sections; the free ones remain editable beside a managed one.

**Banner** (`.bandeau-gere`, a violet-tinted band, neutral grey when the tool is disabled; `<div role="group" aria-label="Section gérée par un outil">`):

- **Name**: « Générée par <libellé de l'outil> », a link to the tool's entry (`geree.lien`) when the reader can open the tool; « Générée par un outil » (no link) when the tool exists but is not visible to the reader's role; « Outil désactivé » (no name, no link) when the tool is disabled or unknown.
- **State**, to the right of the name when the tool is open to the reader: nothing when up to date; « Calculée avec d'anciens réglages. » (amber, `role="status"`) when stale; the text and `version` have not moved. The words carry the state, never the amber alone.
- **Actions**: « Ouvrir dans l'outil » (a link styled as a button; GM outside Player mode, and the section's author); « Recalculer » when stale, of type `geste`, for who has the tool's usage and the right to write the section; for a `proposition` section « Voir la proposition » (the GM who requested it; leads to the proposal on E-12) or « Proposer un recalcul » (a GM with no pending proposal; another GM's proposal is invisible to them). Keyboard order: name link, buttons, content.

| Who | Sees |
|---|---|
| GM outside Player mode, tool open to them | banner, state, « Ouvrir dans l'outil »; when stale « Recalculer » (`geste`) or « Proposer un recalcul » / « Voir la proposition » (`proposition`), if the usage allows it |
| GM in Player mode | what a player sees; no action (absent from the DOM) |
| author (player) who can open the tool | banner, state, « Ouvrir dans l'outil »; « Recalculer » only with the usage and « L'auteur l'écrit » |
| player who is not the author | banner and state only, no action |
| author or player without the tool's usage | banner and state; « Ouvrir dans l'outil » for the author; no « Recalculer » |
| reader whose role cannot see the tool | « Générée par un outil », no link, no state, no action, « Ouvrir dans l'outil » included, even for the author |
| tool disabled, for everyone (the GM too) | « Outil désactivé », the text, no action |
| reader of a GM-only managed section | nothing: the section does not exist for them |
| account with no role | « Page introuvable. » as for any sheet |

An action a role cannot take is **absent from the DOM**; the server refuses it anyway (`refuse`, or `introuvable` when the reader cannot see the section).

| State | Text and behaviour |
|---|---|
| up to date | the banner with the name only |
| stale | « Calculée avec d'anciens réglages. » + the action of the role; the text stays |
| recalculating | the button reads « Recalcul… », disabled; the text stays until the answer; focus stays on the button |
| recalculated | text and state update in place; a polite live region says « Section recalculée. » |
| proposal filed | « Voir la proposition » replaces « Proposer un recalcul »; the text is unchanged until the proposal is applied |
| tool disabled | « Outil désactivé »; the text version only; no action, no regeneration |
| error | under the banner « Le recalcul n'a pas abouti. Réessayez. » (`role="alert"`), the button back |
| conflict | « La section a changé depuis que vous l'avez ouverte. Rechargez-la pour voir la nouvelle version. » with « Recharger la section » |
| usage lost | « Vous ne pouvez plus recalculer cette section. », the button removed |
| offline | « Connexion perdue. », « Recalculer » and « Proposer un recalcul » disabled; the stale state shown may be out of date |
| component unavailable | the text version with « Mise en forme indisponible — version texte affichée. » |
| loading the component | the text version shows at once; the component replaces it when loaded |
| long content | the text scrolls with the page (up to 100 000 characters); a 80-character tool label wraps; a wide or tall component scrolls inside its own area; from 760 px down the banner is one column with full-width 44 px buttons (360 px is the checked width) |
| error reading the sheet | the E-9 error « Impossible de charger cette fiche. » + « Réessayer »; the banner is never shown alone |
| empty text | not a state: a managed write refuses an empty text |

## E-12 — A proposal that recalculates

For a proposal that comes from a recalculation (`source_version` set, no report) the proposal screen shows « Recalcul proposé après un changement de réglage — <libellé de l'outil> » where a report proposal shows « Depuis le compte-rendu … », then the same side-by-side view and « Appliquer » / « Ignorer ». « Appliquer » on a disabled tool gives « Introuvable. » and the proposal stays. Applying updates the text and the banner's source.

## Behaviour to hold

- Given a managed section, `PUT …/contenu` answers `refuse` with `code: 'section_geree'` whatever the role.
- Given a player reading a sheet, the managed section shows its banner and no « Modifier »; the view carries no source.
- Given the GM changing « Marge d'essai », a reader who reloads sees « Calculée avec d'anciens réglages. » and the same text; the GM's « Recalculer » updates the text and the state disappears.
- Given the generator disabled, the banner reads « Outil désactivé », the text stays and a write is `introuvable`.
- Given a `proposition` section and the GM changing the setting, « Voir la proposition » appears for that GM only; « Ignorer » leaves the text, « Appliquer » replaces it; a second setting write replaces the pending proposal.
