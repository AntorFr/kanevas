# Outils

The tools framework (`src/outils/`, `services/outils.ts`, `routes/outils.ts`, `DeclarationModule`), tool catalogues and their import (`services/catalogues.ts`), managed sections (`services/sections-gerees.ts`), the deletion of a tool's data (`services/outils-donnees.ts`), and the tools screen E-20.

## Pages

| Page | Covers |
|---|---|
| [cadre.md](outils/cadre.md) | The module declaration and the registry, the three tool types, resolution system → universe, who writes where (the system's responsible), the common routes, the assistant's tools, the sidebar and the tool screen shell, the trial module `essai`, E-20, P-17, the decisions AD-121 to AD-137 |
| [catalogue.md](outils/catalogue.md) | The catalogue of a tool at two levels, its import (preview, application, by session and by token), hiding and withdrawing an element, the token permission of a tool, the catalogue block of E-20, « Voir les éléments », the tool batches of E-18, P-20 |
| [retrait.md](outils/retrait.md) | Disabling versus deleting a tool's data, the deletion dialog of E-20, the release of managed sections, the deletion of a universe, P-21 |
| [sections-gerees.md](outils/sections-gerees.md) | The lock of a section written by a tool, the generator contract, the states `a_jour` / `perime` / `desactive`, recalculation, the banner of E-9, the recalculation proposal of E-12 |
| [navigation.md](outils/navigation.md) | The navigation of a universe: the menu E-42, the four frames by nature of screen, the annex panel, prepare / play; B-157 to B-174, P-43 to P-49, `AD-navigation-univers-1` to `10` |
| [navigation-menu.md](outils/navigation-menu.md) | The universe menu E-42 and the shell (documents frame, top bar, broadcast): screen details, `AD-menu-1` to `7` |
| [navigation-ouverture.md](outils/navigation-ouverture.md) | The quick opening E-44: screen details, `AD-ouverture-1` to `6` |
| [personnages.md](outils/personnages.md) | The character sheet of `swn/personnages`: needs B-175 to B-197 and B-217, journeys P-50 to P-57, data and rights R-1 to R-14 |
| [personnages-ecrans.md](outils/personnages-ecrans.md) | Screens E-45 (sheet) and E-46 (creation) of the characters, the stub seed |
| [personnages-jeu.md](outils/personnages-jeu.md) | E-45 in play: the controls of play, « Derniers jets », roles and states |
| [personnages-monter.md](outils/personnages-monter.md) | E-45 levelling: the level-up banner, purchases, talent cards, the level's hit points, roles and states |
| [personnages-creer.md](outils/personnages-creer.md) | E-46 (creation), the « Création » tab of E-45, the imported base, the house rule and the drafts: parts, roles, states; `AD-personnages-creer-1` to `10` |
| [personnages-equiper.md](outils/personnages-equiper.md) | E-45 equipment: the inventory, the catalogue one buys or adds from, the credits, roles and states; `AD-personnages-equiper-1` to `6` |
| [personnages-imprimer.md](outils/personnages-imprimer.md) | E-45 printed: « Imprimer… », the blocks of the front and of the back, roles and states; `AD-personnages-imprimer-1` to `4` |
| [personnages-assistant.md](outils/personnages-assistant.md) | The characters by the assistant and the MCP door: the twenty-two tools, roles, blocks under an answer; `AD-personnages-assistant-1` to `7` |
| [personnages-conception.md](outils/personnages-conception.md) | The framing of the characters: `AD-personnages-1` to `17`, `AD-personnages-allure-1` and `2`, interfaces, security |
| [personnages-progression.md](outils/personnages-progression.md) | The level progression loaded with the catalogue: `AD-personnages-progression-1` to `5`, the sheet without one |
| [personnages-tranches.md](outils/personnages-tranches.md) | The characters' slices: `AD-personnages-socle-1` to `9` (read-only object), `AD-personnages-jouer-1` to `7` (play), `AD-personnages-import-1` to `6` (import door) and `AD-personnages-monter-1` to `9` (levelling) |
| [personnages-gerer.md](outils/personnages-gerer.md) | The characters' management slice: `AD-personnages-gerer-1` to `6` (the GM's gestures, portrait, base link, departure hooks, history lines, seed) |
| [personnages-import.md](outils/personnages-import.md) | The import of characters and of their catalogue by token: the request, the history format, the report |

## Needs

- **B-157** to **B-174** — the universe menu, the four frames, quick opening, annex consultation, return, prepare / play, phone and tablet: [navigation.md](outils/navigation.md).
- **B-175** to **B-197**, **B-217** — the character as an object of its own, its history, playing, levelling up, creating, equipment, printing, the GM's menu, import, assistant, rights and journal, the level progression loaded as a datum: [personnages.md](outils/personnages.md).

- **B-57** — A game system has an **owner**, the responsible: its creator by default, a role transferable to another GM of an attached universe (a system with none: any GM of an attached universe acts as the responsible). Only the responsible, at system level, enables or disables a tool, imports or edits the system catalogue, sets base settings and deletes system data; any other GM of an attached universe reads all this without editing it. Within their universe every GM keeps full freedom (B-58, B-60, B-62). The instance administrator does not intervene (no content access). *(P-17)*
- **B-58** — An **« Outils »** tab (E-20) sits in universe settings (E-14) and, for a system, as a block of « Paramètres » (E-15). It lists the tools applicable to the system (a specific game system, or all); the system enables each or not, and the universe follows the system or overrides to « Activé » or « Désactivé ». A tool declares its dependencies: the screen refuses to enable one without the other and explains why (the mechanism is exercised with the trial module). *(P-17, P-21)*
- **B-59** — Each tool has **visibility by role** (GM, player), declaring its default, which E-20 configures at system then universe level. Players only see the entry points of tools that are enabled and visible to them, and what their permissions allow; a tool an account cannot use is **not found** for it (unknown address, absent from the bar, search and assistant). Each tool also declares its **uses** (view, design, propose…: who may create, who may only read), which it enforces itself, down to the data row. *(P-17)*
- **B-60** — Each tool declares its **settings** and their shape; E-20 displays them without a screen specific to the tool. The system sets the base value, the universe overrides it (this is where house rules belong). A setting too rich for a form stays in the tool. A **protected** setting (a galaxy's seed) requires a confirmation stating what it moves. *(P-17)*
- **B-61** — The responsible imports a **catalogue** (a JSON file, one section per kind of element) from E-20: Kanevas checks the file, shows a **preview** (added, modified, refused, each refusal with its field), then applies on confirmation. Each element has a **key**: reimporting updates without duplicates; an element removed from the file is not silently deleted; the catalogue carries a version. A GM does the same for their universe's catalogue. *(P-17)*
- **B-62** — Tool data has **two levels**: system (shared by its universes) and universe (a campaign). A universe sees its system's data plus its own; a universe entry adds an element, **replaces** one using the same key, or **removes** it (the system element does not exist in that universe; restoring it brings it back). Every system element is readable by anyone who sees the tool; a universe element is too by default, and the GM may **hide it from players** (GM-readable only, absent for a player without a trace of hiding) then make it visible. A result containing a **removed** element keeps its text and, reopened in its tool, is blocked until the element is replaced; nothing recalculates without an action. A **hidden** element disappears only from a player's choice list; a result already containing it keeps it. A universe element replacing a system element replaces it entirely: the system element never applies again in that universe. *(P-17)*
- **B-63** — **Disabling** a tool keeps and hides its data; **deleting** data is a separate, explicit, restricted action whose confirmation states what will be erased; deleting system data states which universes, local elements and results still use it. Disabled tools leave their sections readable as text with an « outil désactivé » banner; deleting a universe erases its tools' data. *(P-21)*
- **B-64** — A write to editable tool data based on a stale version is **refused** with the same response as a section, and the screen explains it with a way to reload (on the tool's own screens and in the « Voir les éléments » panel; the catalogue import dialog has no reload: it says the data changed meanwhile and shows what was applied). No live collaborative editing. *(P-17)*
- **B-65** — An API token has a **permission per tool**; the import API accepts a tool's data (catalogue, and what the tool declares: placed systems, routes, zones, designs): one key per element, replay without duplicates, batch report, shape checked by the module. *(P-20)*
- **B-66** — A **tool-managed section** is written only by that tool (the editor and the API refuse anyone else); all the rest of Kanevas reads it normally. It carries the version of the source that produced it, a « Générée par <outil> » banner linking to the tool, and a **text version** (Markdown) for search, the assistant and display when the tool is disabled. A sheet mixes managed and free sections. The tool writes **on behalf of the account**, after checking its usage permissions and its authorship of the section. *(P-17)*
- **B-67** — Changing a setting or a catalogue **silently rewrites nothing**: a result signals « Calculée avec d'anciens réglages » and offers recalculation; a managed section regenerates itself or on proposal, according to what the tool declares. *(P-17)*
- **B-68** — A **shareable link** leads to stored content (a map system, a ship's sheet) and is read according to the opener's permissions; no content is encoded in the address. *(P-17)*
- **B-69** — Each tool may expose its **capabilities to the assistant**: the assistant receives them when the tool is enabled and visible to the account's role, with the same permissions as that account. *(P-17)*
- **B-70** — Each tool works on **phones and tablets** from its first version; its code loads only when used, never for an account without access. *(P-17)*
- **B-79** — Éneria's current data (map, catalogues, ships) is converted to the module format by a replayable script in the private `AntorFr/eneria` repository and imported through the API (B-65). None of that data (catalogues, rule sheets, expected values computed from them) enters the public repository. Nothing is left out of the conversion for want of a format: when the data says something the format cannot, the format grows before the conversion. *(P-20)*

## Journeys

- **P-43** to **P-49** — go from tool to tool, read a sheet beside the map, open anything by keyboard, work in a surface, use a phone, reach a rare function, work in several tabs: [navigation.md](outils/navigation.md).
- **P-50** to **P-57** — play, level up, create, equip, print, run the GM's menu, import Éneria's data, reach the character from the base and the assistant: [personnages.md](outils/personnages.md).

- **P-17** — Enable and configure a system's tools (Antor, GM owning the « SWN » system, then the « Éneria » universe): enable, base settings, system catalogue, universe overrides and catalogue, hide and withdraw elements, a token for the script. Told in [cadre.md](outils/cadre.md).
- **P-20** — Migrate Éneria's current tools (Monsieur, Saturday, Mac and private repository): convert, push batches with a tool-scoped token, replay without duplicates. Told in [catalogue.md](outils/catalogue.md).
- **P-21** — Remove a tool (Antor, GM): disable and re-enable, or delete the tool's data. Told in [retrait.md](outils/retrait.md).

## Screens

- **E-42** (universe menu), **E-43** (annex panel), **E-44** (quick opening): [navigation.md](outils/navigation.md), [navigation-menu.md](outils/navigation-menu.md), [navigation-ouverture.md](outils/navigation-ouverture.md). **E-45** (character sheet): [personnages-ecrans.md](outils/personnages-ecrans.md), its equipment [personnages-equiper.md](outils/personnages-equiper.md), its print [personnages-imprimer.md](outils/personnages-imprimer.md); **E-46** (creation): [personnages-creer.md](outils/personnages-creer.md).

- **E-20 Tools** — the « Outils » tab of E-14 (universe) and the « Outils » block of « Paramètres » of E-15 (`/systemes/:sid/parametres`, system), one component `PanneauOutils`; a card per tool with activation, visibility, settings, catalogue and deletion; the system's responsible and « Transférer la responsabilité ». [cadre.md](outils/cadre.md); catalogue block, import dialog and « Voir les éléments »: [catalogue.md](outils/catalogue.md); deletion dialog: [retrait.md](outils/retrait.md).
- **Sidebar « Outils » and the tool screen** `/univers/:id/outils/:module/:outil`: [cadre.md](outils/cadre.md).
- **E-9 — a managed section** (banner, states, actions): [sections-gerees.md](outils/sections-gerees.md).
- **E-12 — a proposal that recalculates**: [sections-gerees.md](outils/sections-gerees.md).
- **E-18 — the tool permission of a token and the tool batches**: [catalogue.md](outils/catalogue.md). The screen itself belongs to the API page.

Common states of every screen (loading, error with « Réessayer », connection lost banner, refusal « Page introuvable. ») are those of the first sheet. An action a role lacks is absent, never greyed out, except offline. Mockups: `docs/maquettes/e20-outils.html`, `e20-catalogue.html`, `e20-suppression.html`, `e09-section-geree.html`, `e18-portee-outil.html`; where a mockup and a page differ, the page wins.

## Data

Core tables (each module owns its prefixed tables, never read outside its functions; the module tables of `swn` and `battlemap` are described by their pages):

| Table | Columns (excluding keys) | Constraints |
|---|---|---|
| `outils_systeme` | `systeme_id`, `outil` (`module/outil`, or `module` alone for the settings shared by a module's tools, which has neither activation nor catalogue), `active`, `visibilite_mj`, `visibilite_joueur`, `reglages` (JSON of base values), `version_reglages` (integer, +1 on each settings write), `version_catalogue` (text, set by the import; null: no catalogue) | primary key `(systeme_id, outil)`; → `systemes_jeu`; `outil` validated by the service against the registry; a value outside the declared shape is refused by the service |
| `outils_univers` | `univers_id`, `outil`, `active` (null: follows), `visibilite_mj`, `visibilite_joueur` (null: follow), `reglages` (JSON of overridden values only), `version_reglages`, `version_catalogue` (for the universe's catalogue) | primary key `(univers_id, outil)`; → `univers`; null follows the system |
| `systemes_jeu` | `responsable_id` | → `comptes` `ON DELETE SET NULL`; null: no responsible; set to the creator at creation |
| `sections` | `gere_par` (`module/outil/type`, null: free), `source_version` | column `CHECK` on the form; both null or both set, held by the service; `contenu` is always the text version |
| `propositions` | `cr_id` nullable, `source_version` | `CHECK ((cr_id IS NULL) = (source_version IS NOT NULL))` |
| `jetons_outils` | `jeton_id`, `outil` | primary key `(jeton_id, outil)`; → `jetons_api` `ON DELETE CASCADE`; no row: no tool |
| `jetons_api` | `contenu` | `INTEGER NOT NULL DEFAULT 1 CHECK (contenu IN (0, 1))`: 1 opens the content routes; at least one of `contenu` or a tool is the service's rule (`permissionsVoulues`) |
| `lots_import` | `outil` | null for a content batch, else the `module/outil` whose natures the counters carry |
| `essai_catalogue_elements` | `niveau` (`systeme`/`univers`), `systeme_id` or `univers_id`, `nature` (`coques`/`armes`), `cle`, `nom`, `masse`, `cout`, `portee` (`courte`/`longue`, null for a hull), `masque`, `version`, `version_catalogue` | exactly one owner column (`CHECK`), two partial unique indexes `(systeme_id, nature, cle)` and `(univers_id, nature, cle)`; `CHECK (masse >= 0 AND cout >= 0)`; `CHECK (niveau = 'univers' OR masque = 0)`: a system element is never masked; → `systemes_jeu`, → `univers` `ON DELETE CASCADE` |
| `essai_catalogue_retraits` | `univers_id`, `nature`, `cle` (of a system element) | primary key `(univers_id, nature, cle)`; → `univers` `ON DELETE CASCADE`; deleting the row restores the element |

The two `essai_*` tables exist in every database and stay empty outside the tests and the stub. Disabling deletes no row; only the deletion action does, in a transaction.

**What the database does not express and the service enforces**: the responsible is a GM of an attached universe (it spans two tables); the shape of settings and catalogues (declared by the module); the override key of a universe element (the same `cle` as the system's); the permissions of each row.

**Permissions, one sentence each.** A catalogue is read by any member for whom the tool is visible: the whole system catalogue, and the universe catalogue except its `masque` elements, which the GM alone reads; a withdrawn element is read by nobody in that universe; masking, making visible, withdrawing and restoring are actions of a universe GM. A tool is read if it is enabled, visible to the role and the account can use it. A setting is read by members, written by the responsible (system base) or by any universe GM (universe override).

## Invariants

1. A tool is identified by `module/outil` in the **code list** (`src/outils/modules.ts`, posed in `src/outils/registre.ts` at startup, AD-sous-systeme-2); a setting row exists only for a tool of that list, at most one per (system, tool) and per (universe, tool). The core imports no module by name (AD-121 (module declaration)).
2. No row: the system has the tool disabled (the default the tool declares) and the universe follows its system.
3. A tool the actor cannot use (disabled, hidden from the role, unknown, not applicable) is **not found**, byte for byte like an unregistered path (`reply.callNotFound()`), never a service `introuvable` JSON. Tool routes are in the guarded session scope, never in the import scope.
4. `services/outils.ts` is the only reader and writer of `outils_systeme`, `outils_univers` and `systemes_jeu.responsable_id`. The responsible writes system level; a GM writes universe level; the administrator as such does nothing.
5. `services/catalogues.ts` is the only reader of a module's `StockageCatalogue` and resolves the two levels; a module's computation never reads its own tables for it. An import (preview or application, one transaction) never writes `masque` nor withdrawals and changes the catalogue version only when an element is added or modified. No gesture hides a system element.
6. A reader outside GM (or a GM in Player mode) gets no field, count or gap that says an element, a map system or a tool was hidden.
7. A section with `gere_par` is written only by its tool: `ecrireContenu` refuses it (`section_geree`) unless its last parameter is passed, and **only `services/sections-gerees.ts` passes it**; a source-scan test fails otherwise. Its state `etatGere` is computed at each read, never stored; a managed section's view never carries its `contenu`.
8. `services/outils-donnees.ts` is the only caller of a module's `donnees` and of the catalogue port's `compter` / `effacer`; `libererSections` is the only way to free a lock when data go; sheets and their text are never deleted by it. The `…/suppression` routes sit beside `garde(...)`; no assistant tool and no import route deletes tool data. Disabling erases nothing.
9. A token's tool permission comes from `jetons_outils`; a token without the content permission opens no content route and a token without a tool opens no route of that tool (401 `jeton_invalide`, no batch opened). System-level catalogue writes by token need the account to be the responsible at that moment.
10. One module list: a module is excluded from production only by `reserveBouchon: true` (the trial module alone).
11. Nothing from Éneria enters the public repository, tests included (AD-131 (nothing from Éneria in the public repository)).

## Decisions

The decisions AD-121 to AD-136 of the tools framework are stated, with the options they reject, in [cadre.md](outils/cadre.md) and in the pages of their topic ([catalogue.md](outils/catalogue.md), [retrait.md](outils/retrait.md), [sections-gerees.md](outils/sections-gerees.md)); they have no ADR file of their own, their numbers being shared with decisions of other subsystems.

| ID | Decision | ADR | Status |
|---|---|---|---|
| AD-121 (module declaration) to AD-136 | **The framework decisions** (declaration, contracts, two-level data, common API, resolution, two permission levels, managed section, stale result, protected edits, catalogue transport, no Éneria data, map blocks, lazy code, shareable link, disable then delete, assistant capabilities) | [cadre.md](outils/cadre.md) | in force |
| AD-137 | **Two modules talk through their functions, on a declared dependency** | `../adr/ad-137-two-modules-talk-through-their-functions-on.md` | in force |
| AD-modules-production-1 | **One module list; the trial module is the only one declared stub-only** | `../adr/ad-modules-production-1-one-module-list.md` | in force |
| AD-navigation-univers-1 to 10, AD-menu-1 to 7, AD-ouverture-1 to 6 | **Navigation of a universe**: a screen declares its nature, the menu is read from registries, quick opening composes the search; stated with their rejections in [navigation.md](outils/navigation.md), [navigation-menu.md](outils/navigation-menu.md), [navigation-ouverture.md](outils/navigation-ouverture.md) | — | in force |
| AD-personnages-1 to 17, AD-personnages-allure-1 and 2 | **The characters**: one pure module computes, the history is stored, one guard function, one import door; stated in [personnages-conception.md](outils/personnages-conception.md) | — | in force |
| AD-personnages-socle-1 to 9, AD-personnages-jouer-1 to 7, AD-personnages-import-1 to 6, AD-personnages-monter-1 to 9 | **The characters' slices**: the read-only object, play, the import door and levelling up; stated in [personnages-tranches.md](outils/personnages-tranches.md) | — | in force |
| AD-personnages-creer-1 to 10 | **The characters' creation**: a pure edit that drops what it breaks, the draft, « Créer » in one transaction, the house rule judged at every replay; stated in [personnages-creer.md](outils/personnages-creer.md) | — | in force |
| AD-personnages-equiper-1 to 6 | **The characters' equipment**: an action on the history and the credits, the offer run by the browser with the server's check, codes of a price and of a mod, the journal in words; stated in [personnages-equiper.md](outils/personnages-equiper.md) | — | in force |
| AD-personnages-assistant-1 to 7 | **The characters by the assistant and the MCP door**: a tool per route, the screen's guard, the server's dice, the page behind read again; stated in [personnages-assistant.md](outils/personnages-assistant.md) | — | in force |
| AD-personnages-imprimer-1 to 4 | **The characters' print**: a component fed by the view, a measured front, a back cut into windows, an even count of pages; stated in [personnages-imprimer.md](outils/personnages-imprimer.md) | — | in force |
| AD-personnages-gerer-1 to 6 | **The characters' management**: gestures, portrait, base link, departure hooks, history lines; stated in [personnages-gerer.md](outils/personnages-gerer.md) | — | in force |
