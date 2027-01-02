# kanevas — agent instructions

- Language (public repository): code, comments, README, `docs/` (the product's design docs
  included), ADRs and release notes in **English**; `.agent/*` stays French. Existing French
  docs are translated by a feature of their own, not rewritten in passing: new text is English.
- Attested tests: the suite is declared in `.sdlc.yaml` (`tests:`), and `attester --publier` plays it on the pushed
  commit and posts the `tests-complets` status when green — the only way to post it, never by hand. `npm run tests:attestes`
  is just the suite (typecheck, build, every test, two files at a time by default, `--concurrence N` to change it) and writes
  the per-test TAP report `resultats.tap` (git-ignored); it writes no report and posts no status. The image build (tag `v*`
  only) and the `main` rule require the status; no workflow plays a test or runs on a branch push or a pull request.
  Three more keys under `tests:` (not levels): `installation:` `npm ci && npm run build:wasm` (played once per extraction), `fichiers:` `node scripts/rejouer-tests.mjs --fichiers {tests}` (prints `name<TAB>file`, plays nothing) and `outillage:` `[scripts/tests-attestes.mjs, scripts/niveaux-tests.mjs, scripts/avancement-tests.mjs, scripts/rejouer-tests.mjs, scripts/playwright.mjs]` (only the scripts that judge, taken from `origin/main`; never `package.json`, a directory or an install/build script, AD-outillage-1); `ecrans:` and `rejouer:` start no `npm ci` and pass `--installe` after their argument (`tests-attestes.mjs --ecrans {base} --installe`, `rejouer-tests.mjs {tests} --installe`), which skips only `build:wasm`.
  Two more commands, declared together (not levels; R37, AD-socle-1 to 10): `socle_liste:` `… node scripts/niveaux-tests.mjs --liste socle {base}` (the test files `{base}..HEAD` can reach, common files reduced (AD-temoin-1), one per line, no build) and `jouer:` `npm ci && node scripts/tests-attestes.mjs --jouer {fichiers}` (`{fichiers}` = the path of a list; plays those files only after `build:wasm`, `typecheck`, `build`; an empty list is `1..0`, exit 0, `build:wasm` and `typecheck` only; an invalid line exits 2).
  Progress (rule R38, AD-avancement-1 to 5): `avancement: resultats-avancement.tap` (git-ignored, never the `rapport:` file) is written by `scripts/avancement-tests.mjs` (a test reporter, listed under `outillage:`) and by `tests-attestes.mjs`, which plays one `node --test` per file and notes `# en jeu : <file>`; a killed run keeps the finished files' blocks. `--faits {faits}` (after the other arguments, in `commande:` and `fiche:` only) is the path of a list of files not to play again; nothing left: `1..0`, exit 0, no build.
  Five levels in `.sdlc.yaml` (and `ecrans_liste:` `npm ci --ignore-scripts --loglevel=error >/dev/null && node scripts/niveaux-tests.mjs --liste ecrans {base}`, not a level: it names the screen tests `ecrans:` would play, with no build, no Playwright and no test): `commande:` (the whole suite, above, about 37 min), `fiche:` `npm ci && node scripts/tests-attestes.mjs --fiche {base}` (the suite minus the screen
  tests the change does not touch), `ecrans:` `node scripts/tests-attestes.mjs --ecrans {base} --installe` (only the chosen screen tests), `local:` `npm ci && node scripts/tests-attestes.mjs --local` (every file but
  `src/e2e/`, no `build`, no Playwright; about 4 min) and `rejouer:` `node scripts/rejouer-tests.mjs {tests} --installe` (the whole file of each named
  test, neighbours included, no name filter; names `describe > test` as in `resultats.tap`, one argument per name, titles compared by their literal value, AD-rejeu-1 to 3; non-zero for a name no file declares as a literal test title). A screen test declares its screens on its first line (`// ecrans: a, b`);
  read a choice without playing it: `node scripts/niveaux-tests.mjs --liste ecrans|fiche|socle <base>`; durations measured in the README. The `tests-complets` status says its level (description starting with « niveau »), the tag build refuses one that does not. Test choice logic: `scripts/niveaux-tests.mjs`.
- Before writing a screen test (`src/e2e/`): prove an effect (a row, a right, a status code, a count) through its door (`inject` in `src/routes/` or a service test), keep on screen only what the user sees; rule and inventory in `docs/guides/tests-ecran/README.md`, and every new screen test needs a line in a `docs/guides/tests-ecran/lot-*.md` or `src/scripts-tests/inventaire-ecrans.test.ts` fails.
- A new write route of the screens (any method but `GET`/`HEAD`/`OPTIONS`, outside `/api/v1`, its alias and `/mcp`) writes its census
  line in `docs/guides/gestes-api/lot-<name>.md` in the same commit, with its token door (`door`) or an `exception`, never
  `missing`: the list of gaps is closed (`docs/systemes/api/gestes-ecran.md`, AD-gestes-ecran-1 and 2; `src/routes/gestes-api.test.ts`
  names the route otherwise).
- Commit messages in French: subject, then the *why*. Explicit paths
  (`git add <path>...`, never `git add -A`/`.`), no AI attribution trailers —
  same convention as `k8s-home-lab`.
- Build and test in containers (reference). In a pod without Docker, Node >= 20 on the host runs the same commands
  (`npm ci && npm run build:wasm && npm run typecheck && npm test`), see the README. The Node-only image
  (`docker run --rm -v "$PWD":/src -w /src node:20-trixie-slim sh -c "npm ci && npm run typecheck && npm test"`)
  has no Rust: it only works once `rust/pkg/` exists (see the Rust → Wasm item below), and neither Playwright nor Chromium: the e2e tests **fail** without them (AD-harnais-4), so that route covers typecheck and the non-e2e tests only; the real loudness tests (`sons-mesures`) need `ffmpeg`/`ffprobe` on the host (the trixie image of the Dockerfile has them, `node:20-trixie-slim` alone does not) and step aside without them — green there does not mean they played; `npm ci && npm run tests:attestes` (which installs Playwright locally) plays everything.
- Rust → Wasm (`rust/`, AD-rust-1 to 10): the Node-only Docker command above is not enough any more, it has no Rust; `npm run build:wasm` (needs `cargo`, the wasm target and `wasm-bindgen`, see README « Rust / WebAssembly ») must have run before `typecheck`, `build` and `npm test`; `tests:attestes` runs it itself.
- `npm run typecheck` : `tsc --noEmit` on the API and on `frontend/`. `npm test` : `node --import tsx --test`
  on the files found by `find` in `src` and `frontend/src` — Node 20 (CI, image) does not expand globs
  itself, so never pass it a quoted `src/**` pattern; no extra test runner
  dependency.
- `package.json` carries no `version` field: the app's version is never read
  from it. The only source of truth is the `APP_VERSION` Docker build-arg
  (`Dockerfile`), which the CI derives from the pushed semver tag
  (`.github/workflows/docker-publish.yml`, `docker/metadata-action`). Do not
  reintroduce a version in `package.json` to "keep it in sync" — that is
  exactly the two-sources bug this socle was built to avoid.
- Release: `git tag vX.Y.Z && git push origin vX.Y.Z` builds and publishes
  `ghcr.io/antorfr/kanevas:X.Y.Z` (package public, `:latest` follows the highest version) once
  its content is attested; a GitHub Release carries the notes (`gh release create`). Deploying
  is a separate change in `k8s-home-lab` (chart version + image tag pinned there).
- No ORM: SQLite through `better-sqlite3` (Node 20 has no `node:sqlite`),
  numbered SQL migrations in `src/db/migrations/` applied at startup by
  `src/db/db.ts` (AD-14; `npm run build` copies them to `dist/`). Tables are
  those of `docs/systemes/socle/donnees.md`; only `src/services/` reads or writes them
  (AD-2) — routes and agent tools never carry SQL. A migration takes the next
  number when its slice merges (AD-51).
- Sounds search (AD-sons-classement-1): `listerSons` in `services/sons.ts` is the one search of the sounds, never a second; FTS5 (`recherche_sons`, `recherche_sons_notes`) only yields candidate ids and is written by triggers only, never by hand; a player's query uses `notes_public`, chosen by role in the service.
- Attachments (AD-7, AD-65; sounds too, `services/sons.ts`, AD-sons-2; the size limit is the one setting `fichiers_max_mo` for sounds, the media library (413 `fichier_trop_lourd`) and map backgrounds (413 `fond_trop_lourd`)): bytes under `<db dir>/attachments/` (`ATTACHMENTS_DIR`), written only through
  `services/stockage.ts` (tmp/ then rename; `tmp/` emptied at startup). `ajouterFichier` in
  `services/fichiers.ts` is the one upload function of the media library for the screens (AD-117: every file is a row of `fichiers`, its
  visibility deduced from where it is added, never sent by the client); the import API's `assurerFichier` (same service, `PUT /fichiers/:cle`, AD-104) is the only other writer: its visibility comes from the script (`joueurs` or `mj`; B-48 is retired, a replay without it leaves the file's), and it resolves `fichiers_attente`; `fichierLisible` is the one read rule; only
  `services/` writes `fichiers*`); map backgrounds
  (`services/cartes.ts`, AD-69) go through `stockage.ts` directly, never write the volume themselves. The type is sniffed from the bytes, never trusted.
- `frontend/` (React, Vite, `react-router`; AD-16, AD-57): `npm run build` also builds it into
  `dist/public`, located by `routes/frontend.ts` and served by `routes/session.ts` behind the session guard (`@fastify/static` for
  `/assets/`, `index.html` as the fallback of any other GET); the seven brand files of `frontend/public` (`favicon.ico`, `favicon.svg`, `apple-touch-icon.png`, `icon-192.png`, `icon-512.png`, `icon-maskable-512.png`, `site.webmanifest`) are served before the guard, without a session (AD-135). A screen is one file
  `frontend/src/ecrans/<nom>.tsx` exporting an `Ecran` (`registre.ts`) — never edit the router or
  the sidebar for the screens of a universe; the lines of the menu and of the outside-universe sidebar live in `frontend/src/menu.ts` (`lignesMenu` computes the universe menu) and show only when a registered screen answers
  their address. The outside-universe links (« Mes univers », « Systèmes de jeu », « Administration ») are `LIGNES_HORS_UNIVERS` in
  `menu.ts` (the sidebar `Barre.tsx` exists only outside a universe) and the « Changer d'univers » disclosure of the menu. Colours only through `frontend/src/ui/tokens.css` (`docs/charte.md`; two palettes of their own, § 6: the night map's `outils/swn/galaxie/carte-palette.css` and the session table's `outils/table/seance/ui/palette.css`, under `.ts-racine` only). Tests of the
  built-app routes set `FRONTEND_DIR` (under `NODE_ENV=test` no build is looked up otherwise).
- `services/llm/*` (transport.ts, anthropic-transport.ts,
  claude-agent-transport.ts) are reprised from `Antre-du-maitre` (AD-10) and
  unused by any route yet — kept compiling, not wired in. The admin
  setup-token window (`claude-token.ts` upstream) is rewritten as
  `services/assistant/connexion-claude.ts` (AD-112); the token is read only
  through `services/assistant/jeton.ts` (volume file `<data dir>/claude/oauth-token`
  first, then `CLAUDE_CODE_OAUTH_TOKEN`) — never read either elsewhere, never
  return, log or relay the token or the pasted code.
- `routes/auth.ts` authenticates the identity (OIDC login/callback) and opens
  the signed session cookie (`services/session.ts` signs it, `routes/session.ts` guards, AD-56), creating the account
  on first sign-in (AD-13). Universe roles never come from Authelia nor the
  session (AD-9): they are read from the members table at each request. Routes
  needing a session are registered in the guarded scope of
  `registerSessionRoutes` (AD-15). `KANEVAS_STUB=1` (AD-55) swaps Authelia for
  `/connexion-bouchon` and refuses to start if any `OIDC_*` variable is set.
- Hierarchy (AD-99, AD-115): `parent_id` is written only by `deplacerFiche` in `services/fiches.ts` (the `PATCH {parent}` route and the import both call it), except the lifting of children when their parent goes (`supprimerFiche`, `supprimerUnivers`, AD-119); ancestors, « Contient » and the tree return readable fiches only and never a count of hidden ones.
- Update `.agent/status.md` in the same commit as the work it reflects — except in a task of a chain feature, which leaves it alone: the feature's assembly writes it once (two tasks both adding to it conflict at integration).
- `src/services/{preparation,comptes_rendus}.ts` (`kanevas-scenarios-suivi`): campaigns and scenarios are `aventure` sheets
  (migration 0017, AD-127; `campagnes` and `scenarios` no longer exist). Preparation tasks take an **adventure sheet id and no
  universe id** — the GM guard is evaluated on the adventure's own universe (`exigerMJDeAventure`, AD-47), and a player, a foreign GM,
  an unknown id or a sheet that is not an adventure all get `introuvable`; the routes (`/fiches/:fid/taches`) also check the path's
  universe. Never add a `universId` parameter to the service. `creerCompteRendu` is the only non-GM creation of a sheet (AD-61) and
  names an adventure the caller reads (`aventureLue`, `droits.ts`); a report's adventure leaves the API only for a reader of it
  (`campagneId`/`campagneNom`, `campagneDuCompteRendu`), `campagneSupprimee` only for a GM when the id matches no sheet — a closed
  and a deleted adventure are the same silence for anyone else, `charge.campagne_id` included. A sheet's title is written only by
  `renommerFiche` (AD-119); sheets and universes are deleted only by `supprimerFiche` and
  `supprimerUnivers` (AD-119; the bilan of an adventure adds `taches`, `scenarios`, `comptesRendus`); a compte-rendu is deleted as a sheet.
- Search and relations (`kanevas-relier-chercher`): search is `listerFiches({recherche})`, never a second
  function (AD-63). The FTS5 indexes (migration 0005) only deliver candidate ids and are kept by SQL
  triggers (AD-21) — never write to `recherche_*` from code. A relation is read under both guards
  (`lireRelations`: carrying section and target sheet readable, AD-64); do not add a count or a
  placeholder for hidden ones. The `cible` of a relation carries `charge: {pj}` for a personnage and no other charge key (the badge reads only that; more would leak data of the target sheet; `chargeDeCible`). Refusal codes: `auto_relation` and `nature_incompatible` (invalide), `relation_existante` and
  `limite_relations` (conflit) : the service puts the code in `ErreurService.detail`, the route sends it as `code` in the body.
- Maps (`kanevas-cartes-graphes`, migration 0007): `src/services/cartes.ts` (plus `src/services/import-cartes.ts`, the import `PUT /cartes/:cle`, which writes `cartes` itself inside `avecContexte`, origin `import`, with the same guards and `ecrireFond`/`stockage.ts` for the background). `lireCarte` is the only read
  of a map, elements and graph links included (AD-68); the browser filters nothing. Graph links are never
  stored (AD-41): they come from `lireRelations` per readable section, so the two guards of AD-64 apply.
  Reads: no role, unknown id and hidden map for a non-GM are the same `introuvable`; a GM in player mode on
  a hidden map gets `refuse` with `detail: 'mode_joueur'`. Writes (GM outside player mode only): `introuvable`
  if the caller cannot read the map, else `refuse`. Refusal codes in `ErreurService.detail`: `fond_invalide`,
  `fond_trop_lourd`, `position_invalide`, `fiche_inconnue` (invalide), `fiche_deja_placee`, `carte_pleine`
  (conflit); `champ: fiche` and `champ: texte` (invalide: unknown sheet, text over 5,000 characters), `carte_modifiee` (conflit: the text version moved).
  Migration 0041 adds to a map its attached sheet (`cartes.fiche_id`), its text with a public copy (GM blocks removed) and its `version`; the import writes the text without a version check (AD-142). The route answers `fond_trop_lourd` with 413. A background goes through `stockage.ts` only and `ouvrirFond` takes no mode.

- Assistant tools (`kanevas-assistant-membre`, `src/services/assistant/`): `catalogueDe(db, compteId,
  universId, {porte, niveau, images})` is the only door — for the assistant and for the MCP door (`routes/mcp.ts`, `outils-ecriture-mcp.ts`, `docs/systemes/assistant/mcp.md`) — with one exception: the seven library tools of the administrator token (`outils-agentique-mcp.ts`, AD-portes-1) are never in `catalogueDe`, only on bare `/mcp`, and read `niveauTous === 'administrateur'` and `estAdministrateurJeton` at each request — the server picks the catalogue from the role read in `membres` (no role →
  `introuvable`, AD-26); a tool is `{nom, description, schema (zod strictObject), executer}`, neutral of any
  transport. Account, universe and role are closed over, **never a tool parameter**; the actor is
  `{compteId}` with no player mode. Tools only compose service functions (AD-27, no SQL): refusals come
  back as `{ok:false, erreur}` with the interface's words ("Introuvable.", …) and **no event**; only a
  successful write returns an `evenement` (AD-76).
- Assistant transport (`kanevas-am-transport`, `src/services/assistant/`): `repondre(db, compteId, universId,
  message, historique, deps?)` is the single entry point. Availability (`disponibilite.ts`, AD-77) is checked
  **first**: `KANEVAS_STUB=1` → `bouchon`, a token (`jetonEffectif()`: the posed file, else non-empty `CLAUDE_CODE_OAUTH_TOKEN`) → `claude-agent`, else
  `assistant_indisponible` and no adapter is built (never a silent stub fallback). `AgentTransport` (`transport.ts`)
  is the port; adapters `bouchon.ts` (AD-78 script calling the real catalogue tools) and `claude-agent.ts`
  (in-process MCP server `kanevas`, `tools: []`, `settingSources: []`, token only in the call's `env`).
  Events are collected by the orchestration around the tools, not by the adapters. Errors are `ErreurAssistant`
  with a fixed message — never the cause, which could quote the token. The text transport of `services/llm/*` is untouched.
- Assistant screen (`kanevas-am-ecran`, E-12): `frontend/src/ecrans/assistant.tsx` is the only mount — it mounts the
  floating button and panel in their own React root beside the router (no shell component edited; its registered path
  answers « Page introuvable. »). It therefore reads the address and navigates through `ecrans/assistant/adresse.ts`
  (history entry + `popstate`). The thread lives in memory in `assistant/fil.ts` (AD-28, never in browser storage);
  blocks under an answer are one line per event `type` in `assistant/blocs/registre.ts`. Never target `.principal`
  alone in CSS: it is also the primary button variant — use `main.principal`.
- Update proposals (`kanevas-monde`, `src/services/propositions.ts`, migration 0008, AD-79/AD-81): a proposal is
  read, applied and abandoned **only by its requester**, still a GM of the universe — anyone else gets
  `introuvable`. `etat` is computed at each read (`appliquee` first, then `perimee` if the section `version`
  moved, else `en_attente`), never stored. `appliquerProposition` writes through `ecrireContenu` with
  `version_origine` in the same transaction as the mark (`section_modifiee`, `proposition_appliquee` as
  `ErreurService.detail`, both `conflit`). Never write a section from here by another path (AD-48).
- Import API (`kanevas-import-fil`, migration 0010, AD-103/104): `routes/import.ts` is the scope `/api/v1` (`/api/import/v1` is its alias, same handlers; the universe is addressed by id or key), beside the
  session guard — only a `Bearer kvs_…` token opens it (`verifierJeton`: fingerprint, not revoked, not expired; it reads no role — the guard of `routes/import.ts` then takes the lesser of the token's access and the account's current role, `niveauEffectif`) — a `lecture` token gets 403 `lecture_seule` on anything but GET/HEAD, and a universe out of its reach is 404, like an unknown one, the cookie is ignored there and no other route reads `Authorization`. Refusal is always the same 401 `jeton_invalide`
  and opens no batch; another universe, or an account with no role in it, is 404. The clock is `app.horloge()` (tests move it). `services/jetons.ts` and
  `services/lots.ts` are the only readers/writers of `jetons_api` / `lots_import`; write services of later slices count
  through `noterDansLot` (counters per nature, report capped at 1 000).
- Markdown (AD-95, AD-113): the only renderer is `rendreMarkdown` in `services/markdown.ts` (`html: false`, links limited to http/https/mailto); a view returns `html` to everyone and the source `contenu` only to who may write it — never render elsewhere, never ship the source to a reader. The ceiling is 100 000 characters (`MAX_CONTENU_SECTION`).
- Import of sheets (`kanevas-fil-fiches`): `PUT /fiches/:cle` calls `assurerFiche` (`services/import-fiches.ts`), which composes
  `creerFiche`, `renommerFiche`, `changerTypeFiche` and the section services, plus a few direct updates of its own
  (`modifie_le`, `cle_origine` — bookkeeping only; content still goes through the services). Refusals are validated **before** the transaction
  (`ErreurService.champ`, sent as `champ` with code `invalide`); with `?lot=` they count « 1 refusée » in the batch, without it they leave
  no trace; a closed batch answers 409 `lot_clos`. The stub token is `JETON_BOUCHON` (`bouchon/depart.ts`), seeded in « Essai Kanka ».
- Public content (feature `kanevas-import-secrets`, migration 0011, AD-114): `sections.contenu_public` is `contenu` without its `:::mj` blocks,
  computed by the pure `contenuPublic` (`services/markdown.ts`, from the `map` of the container tokens). Only `insererSection` and
  `poserContenu` in `services/sections.ts` write `contenu` of a section — creation, `ecrireContenu`, proposals, reports and the
  import all go through them; never add another `INSERT INTO sections` / `UPDATE sections SET contenu`. `rendreMarkdown(source,
  {nature})` knows the container only for `nature: 'section'`; scenarios and system entries keep `:::mj` as text.
- Aliases and labels (`kanevas-import-recherche`, migration 0014, AD-118): `src/services/etiquettes.ts` is the only reader/writer of `fiche_alias`, `etiquettes` and `fiche_etiquettes`; `recherche_fiches.alias` is kept by triggers, never written by hand. The all-types search is `listerFiches` (no second search function); the assistant's `chercher` calls it.
- Links (`kanevas-liens-ecriture`, migration 0012, AD-116): `src/services/liens.ts` is the only writer of `liens`;
  `extraireLiens` (`markdown.ts`, pure) reads `[[…]]` from the engine's tokens, never by pattern. `poserContenu`
  and `insererSection` replace a section's rows; `preparerContenu` (bare `[[<id>]]` → `[[<id>|<titre>]]` or
  `lien_illisible`, known `[[cle:…]]` → id) runs before each write, the import's replay comparison included
  (AD-104). `resoudreClesEnAttente` rewrites waiting texts at the creation of a keyed sheet without moving
  `version` / `modifie_le`.
- Links on read (`kanevas-liens-lecture`, AD-116, AD-100): `resolveurLiens` (`services/droits.ts`) is the one query that resolves all
  the `[[…]]` of a text for a reader; the rendering is decided by the target, never by the `liens` table, and `rendreMarkdown` takes the
  resolver in `options.liens` (without it a `[[…]]` stays as written). `nature: 'scenario'` has the links without the `:::mj` container;
  a system entry (`texte`) has neither. `vueSection` / `lireFiche` / `lireSection` take the form `'markdown'` for the assistant
  (`[texte](fiche:<id>)`). « Mentionnée dans » is `services/mentions.ts` (`mentionsDe`), read-only, 50 per page, the page rides with `lireFiche`.
- Sheet types (`kanevas-import-types`, `src/services/types-fiche.ts`, AD-120; the feature's plan numbered it AD-113, which `docs/adr/` gives to the Markdown renderer): the single list of
  types; `TYPES_FICHE`, `TypeFiche` and the payload schemas (`CHARGES`) derive from it, never copy them. `fiches.type` has no
  `CHECK` (migration 0013): `creerFiche` is the guard ("Type de fiche inconnu."). A migration whose first line is
  `-- migrate: sans-cles-etrangeres` runs with foreign keys off and `foreign_key_check` before commit (`db.ts`).
- Image engine (`kanevas-images`, `src/services/images/`): `choisirAdaptateur()` (AD-88) picks `bouchon` with
  `KANEVAS_STUB=1`, else `codex` if an executable `codex` is on the `PATH` and `$CODEX_HOME/auth.json` exists
  (existence only, never read), else `aucun` — never a silent stub. `CODEX_HOME` and the scratch root are read in
  `config/env.ts` only. A result must have an inline-served image signature (`typeParSignature`, AD-66) or it is
  an `ErreurGeneration`, whose message is fixed: engine output and errors may quote `auth.json`, so the child runs
  with `stdio: 'ignore'` and nothing of it is logged. The `codex` adapter lists `generated_images/` before and
  after (one engine at a time: `verrou.ts`), deletes the new file(s) and its scratch directory, 150 s deadline
  (AD-90). The Dockerfile pins `@openai/codex` (`CODEX_VERSION`).
- Tools API (`kanevas-outils-cadre`, `routes/outils.ts`, C-5): in the guarded scope only, never in the import scope. A tool the caller
  cannot use (disabled, hidden from the role, unknown) answers `reply.callNotFound()`, byte for byte like an unregistered path — never a
  service `introuvable` JSON. Module routes are registered by `DeclarationModule.routes(app, garde)`; `catalogueDe` appends
  `outilsAssistant` of every accessible tool of `modulesActifs()` without naming any.
- Catalogues (`kanevas-outils-catalogue`, migration 0021, K-1 to K-8 in `docs/systemes/outils/catalogue.md`): only `services/catalogues.ts` reads a module's
  `StockageCatalogue` and resolves the two levels (never a module's computation on its own tables); an import (preview or application, one
  transaction) never writes `masque` nor the withdrawals (B-48) and changes the catalogue version only when an element is added or modified;
  no gesture hides a system element. A token with no `jetons_outils` row opens no tool route, a token without the `contenu` permission (`jetons_api.contenu`, AD-jeton-unique-1) opens no content route
  (`config.portee` of each route in `routes/import.ts`).
- Session of play (`docs/systemes/outils/seance.md`, AD-seance-1 to 5): tools `table/seance` and `swn/seance`. What
  `src/outils/table/seance/` and `src/outils/swn/seance/` mark as pure also runs in the page: one set of rules, never a copy
  (AD-seance-4), and the core names no game system. A journal entry is never deleted alone (a trigger). A token prepares, reads
  back and reports; it never opens, plays or closes. The stub world seeds its session universe last, « Les Confins d'essai »
  (`src/bouchon/semis/seance.ts`).
- Managed sections (`kanevas-outils-sections-gerees`, migration 0020, AD-127/128): a section with `gere_par` (`module/outil/type`) is written
  only by its tool. `ecrireContenu` refuses it (`refuse`, `detail: 'section_geree'`) unless its last parameter `geree` is passed — and
  **only `services/sections-gerees.ts` passes it** (`poserSectionGeree`, on behalf of the account, never more rights than it has;
  a source-scan test fails otherwise). `source_version` is written in that branch, same transaction; never a new `INSERT INTO sections` /
  `UPDATE sections SET contenu`. The state is `etatGere` (`a_jour` / `perime` / `desactive`), **computed at each read, never stored**; a
  disabled or unknown tool gives no name, a tool not visible to the reader gives `libelle: null`. A view of a managed section never carries
  `contenu` (the source) — `vueSection` gives `peutEcrire: false` — except the assistant's `'markdown'` form. `creerProposition` and the
  import (`code: 'section_geree'`, before the transaction) refuse a managed section too.
- Sheet visibility (`kanevas-fiche-mj-seul`, B-57, rule 11 of `docs/systemes/fiches.md`): a sheet has none of its own. `visibleJoueurs` is computed in the query (`SQL_VISIBLE_JOUEURS`, `services/fiches.ts`) from `sections.joueurs_lisent` and given to the GM outside player mode only; never store it in a column, never recompute it in the browser, never count the author's right of a player as « visible ».
- System writes (`kanevas-carte-spatiale-edition`, AD-edition-1): `services/swn/ecriture-systeme.ts` is the only writer of `swn_astres` and `swn_formations` (anchoring included, one transaction per call); a source-scan test fails on any other `INSERT`/`UPDATE`/`DELETE` of these tables.
- Settings (`kanevas-carte-spatiale-reglages`, AD-reglages-1 to 8): `services/swn/reglages.ts` is the only reader and writer of `swn_reglages` and `swn_aspects`, and `services/swn/catalogue-aspects.ts` (`aspectEffectif`) the only merge of aspects; the defaults live in the core, never in a table; `ecriture-systeme.ts` never calls `reglagesDe` (a source-scan test fails otherwise) and the draw of stars takes no `valeurs`. The word « réglages » also names the tool's universe-level settings (`…/outils/swn/reglages`): another route, another table.
- Map elements (`kanevas-carte-spatiale-elements`, AD-elements-1, B-96): `services/swn/ecriture-elements.ts` is the only writer of `swn_elements` (the import included, by `importerElement`); reads of `swn_elements.secret` for a reader go through `lisibilite.ts` only (`sqlElementLisible` for lists and the sheet block, `elementLisibleAuNiveau` for rows already read; `elementLisible(db, acteur, elementId)` for one id), and a source-scan test fails on any other file of `src/services/` except `ecriture-elements.ts` (its writes and the import's comparison, GM level); an element on a body stores no orbit and no hour; a Player never gets a count of elements, only the GM's removal dialog counts them (`elementsDuCorps`).
- Customisation (`kanevas-systemes-jeu-surcharge`, AD-153, AD-158, `AD-surcharge-1` to `5`): `services/surcharge.ts` is the only code that sets or clears `fiches.surcharge_de` (a source-scan test fails on any other write); `supprimerFiche` on an element of a system space, and the detaching or change of an universe's system, detach the copies through it in their own transaction; the lists, the reading of a sheet and the link resolver go through `copiesDeUnivers` (`services/droits.ts`), never a second join.
- System visibility (`kanevas-carte-spatiale-masquer`, AD-masquer-1, B-97): `services/swn/lisibilite.ts` (`systemeLisible`, `lisibleAuNiveau`, `sqlSystemeLisible`, `hexagonesMasques`) is the only place that decides whether a reader may see a system; no other read reads `swn_systemes.secret`, and a source-scan test (`lisibilite.test.ts`) fails on any file of `src/services/` that names it outside six listed whole-file exceptions: `lisibilite.ts` (also `estMasque`, `niveauLecture`), `ecriture-systeme.ts` (the writes and the GM's state read `etatMasque`), `ecriture-carte.ts`, `import-galaxie.ts`, `document-source.ts` (GM level) and `galaxies.ts` (row types, trial galaxies, zones' filter).
- Tool data deletion (`kanevas-outils-retrait`, D-1 to D-8): `services/outils-donnees.ts` is the only caller of a module's `donnees` and of the catalogue port's `compter` / `effacer`; `libererSections` (`sections-gerees.ts`) is the only way to free a lock when data go (sheets and their text are never deleted); the `…/suppression` routes sit beside `garde(...)` (they answer for a disabled tool); no assistant tool and no import route deletes tool data. Disabling erases nothing.
- Keys (`kanevas-synchro-cles`, migration 0037, AD-146): `src/services/cles.ts` is the only place that draws, changes and resolves keys, and the only reader/writer of `cles_anciennes` and `univers_cles_anciennes` (a creation stores the key drawn there, the import the key it carries; nothing else writes `univers.cle`, `fiches.cle` or `sections.cle`); the creation of a sheet, section or universe draws its key there (`tirerCle*`), `insererSection` never receives a key from a caller, and only `creerFiche` receives the import's (the import sets a section's key afterwards by an `UPDATE`). A key is changed only by `changerCleFiche` / `changerCleUnivers` (the former one keeps resolving), resolved by `resoudreFiche` / `resoudreUnivers` (digits only = an id). `fiches.cle_origine` and `sections.cle_origine` no longer exist (`fichiers.cle_origine` does); the pure shapes are in `cles-forme.ts`, whose SQL twins `openDb` registers for the migration.
- History (`kanevas-synchro-historique`, migration 0039, AD-147): triggers on `fiches`, `sections`, `relations`, `fiche_alias`, `fiche_etiquettes` and `fichiers_sections` set `modifie_le` and write the `historique` line from the write context `contexte_ecriture`; never write `fiches.modifie_le` by hand. Every write service runs inside `ecrire(db, compteId, fn)` (`services/historique.ts`; `ecrireSysteme` for a link resolution or a cache rewrite, which writes no line; `avecContexte` is their low level); a new writer of those tables is added to `ECRIVAINS` in `src/services/inventaire-ecritures.test.ts`, or it files under « inconnu ».
- Token level « administrateur » and the instance guard (`kanevas-jeton-administrateur-main`, migration 0063, AD-jeton-admin-1): `comptes.admin_vu_le` is written only at a sign-in (`poserEstampilleAdmin`) and read only by `estAdministrateurJeton` (`services/comptes.ts`); a session never reads it. A route of `/api/v1/instance/…` is registered through `app.routesInstance` with `config: { portee: 'instance' }` and the hook of `routes/import.ts` is its only guard (403 `niveau_insuffisant` unless a `tous` token of level `administrateur` whose account still is the admin) — never a second guard in a route or a tool. Elsewhere that level is `ecriture`.
