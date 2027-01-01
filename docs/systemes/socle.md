# Socle

The product as a whole: who Kanevas is for, the needs and journeys no single subsystem owns, accounts, sign-in (OIDC, `routes/auth.ts`, session cookie `services/session.ts`), universes, members and roles (`services/univers.ts`, `membres.ts`, `droits.ts`), instance administration (E-5, `services/instance.ts`), the shell every screen shares (sidebar, top bar, `Cadre.tsx`, `Barre.tsx`, `frontend/src/registre.ts`, `menu.ts`), the navigation and the roles x screens x actions table, stub mode (`KANEVAS_STUB`, `src/bouchon/`), the brand files, security, configuration (`config/env.ts`), the Rust/WebAssembly core (`rust/`, `src/wasm/`), the Docker image, release and deployment.

## Pages

| Page | Covers |
|---|---|
| [acces.md](socle/acces.md) | Sign-in and the session, the sign-in page E-connexion-1, accounts, « Mon compte » E-connexion-2, the home page E-1, creating a universe E-2, members E-4, universe settings E-14, administration E-5 and its « Limites » panel, the suggestion of accounts, deleting a universe, journeys P-1, P-2 and P-42, the routes of accounts, universes and the instance |
| [donnees.md](socle/donnees.md) | The entities every subsystem shares, the tables `comptes`, `univers`, `membres` and `reglages_instance`, the twelve rules of right, schema evolution |
| [exploitation.md](socle/exploitation.md) | Deployment and the volume, configuration, the image and the release, the web archive published with each version (AD-web-publie-1 to 6), stub mode and its seed data, the threat table |
| [navigation.md](socle/navigation.md) | The universe menu E-42, the frames by nature of screen, the quick opening E-44, the annex panel E-43, the surface frame and the prepare / play switch, needs B-157 to B-174, journeys P-43 to P-49, AD-navigation-univers-1 to 10, AD-menu, AD-ouverture, AD-surfaces |
| [navigation-besoins.md](socle/navigation-besoins.md) | Needs B-157 to B-174 and journeys P-43 to P-49 of the navigation |
| [navigation-ecrans.md](socle/navigation-ecrans.md) | The frames, the nature of every screen, the new screens E-42 to E-44 |
| [navigation-surfaces.md](socle/navigation-surfaces.md) | The surface frame and the prepare / play switch |
| [navigation-ouverture-rapide.md](socle/navigation-ouverture-rapide.md) | The quick opening E-44 |
| [navigation-menu.md](socle/navigation-menu.md) | The universe menu E-42 and the documents frame |
| [navigation-cartes-rendu.md](socle/navigation-cartes-rendu.md) | The galaxy map E-21 and the system map E-23 as surfaces: « Explorer \| Éditer », « Voyage », « Contenu », the return, AD-cartes-rendu-1 to 6 |
| [interface.md](socle/interface.md) | The format, navigation and sidebar, the top bar and player mode, shared states and texts, the roles × screens × actions rules, the shell components, mockups |
| [rust.md](socle/rust.md) | Rust compiled to WebAssembly: the workspace, adding a module, the three test layers and their limits (AD-rust-1 to 10) |

## Audience

| Role | Who, when, where | Device |
|---|---|---|
| **GM** | prepares sessions in the evening or on Sundays at a desk; updates the world after a game; several GMs can manage the same universe, all equal | computer, mouse and keyboard |
| **Player** | rereads what they know between sessions, often on the bus or the couch; writes a session report the next day; maintains their character's story | phone for reading, computer for writing |
| **Instance admin** | creates the universes (AD-connexion-6); a last resort when a universe has no reachable GM, correcting membership without reading content | computer |
| **Agent** | a member's assistant: never a role of its own, always the permissions of the person talking to it | — |
| **Script** | a program outside Kanevas pushing through the token APIs; never a role of its own: it acts with an account's token, hence that account's permissions in the universes the token reaches | the author's machine |

Kanevas is for **preparing** tabletop roleplaying sessions and **keeping their memory** between sessions: universe lore shared between the GM and the players with fine-grained section permissions, campaigns, session reports, maps, and an assistant working with the permissions of the person it talks to. The table stays physical: Kanevas is not a live play tool.

Roles apply **per universe**: the same account can be GM in one universe and Player in another. Without a membership row an account sees nothing of the universe, not even its existence.

## Map

- `src/server.ts`, `src/app.ts`: startup and assembly of the one Fastify application (`buildApp`), where every route registers (AD-4), through `monterApp` (`src/app-socle.ts`: the base and the two guards). `src/config/env.ts` reads the environment.
- `src/routes/`: thin routes. `health.ts` (`GET /healthz`), `auth.ts` with `services/oidc.ts` (OIDC login and callback), `session.ts` (the guard and the brand files), `frontend.ts` (the build behind the guard), `erreurs.ts` (service errors into HTTP answers), `pages.ts` (the server's HTML pages: sign-in, refusal, unavailability, and the stub's), `bouchon.ts` (stub mode), `univers.ts`, `instance.ts`, `groupe-admin.ts` (who is the admin of a session, who may create a universe).
- `src/services/`: the only code that reads or writes data (AD-2): `comptes`, `univers`, `membres`, `instance`, `droits`, `session`, `cles`, `historique`, `nom-plie` (the comparison of account names), plus the services of each subsystem.
- `src/db/`: opening the SQLite file and the numbered migrations applied at startup (AD-14).
- `frontend/`: the React and Vite application (AD-57). The shell is `Cadre.tsx` and `Barre.tsx`; screens register in `registre.ts`; the universe menu's lines are computed by `menu.ts` (`cadre/`, [navigation.md](socle/navigation.md)); tokens and components are in `frontend/src/ui/`.
- `src/bouchon/`: the stub's seed (`depart.ts`, which composes the seeds of `semis/`, one per subsystem) and the import sample (`exploitation.md`).
- `rust/`, `src/wasm/`: the Rust core and its loaders (`rust.md`).
- `Dockerfile`, `.github/workflows/docker-publish.yml`: the image and its publication (`exploitation.md`).
- `src/e2e/`: screen tests, a real server in stub mode driven by a browser (Playwright; a missing one fails these files).

The volume `/data` holds the database, `session.key`, `claude/oauth-token` and `attachments/`.

## Needs

- **B-1** — The first sign-in creates an account with access to no universe. *(P-1, `socle/acces.md`)*
- **B-2** — Creating a universe, the instance admin's alone (AD-connexion-6), makes the creator its GM. *(P-1)*
- **B-3** — A GM adds an account by its login, mail or displayed name (AD-connexion-7), as GM or Player. *(P-2)*
- **B-4** — An account that loses its last role in a universe gets the answer of an unknown universe. *(P-2)*
- **B-5** — A universe keeps at least one GM. *(P-2)*
- **B-6** — The instance admin sees names and members, never content. *(P-2)*
- **B-12** — A GM switches to Player mode to see what a player sees. *(`socle/interface.md`)*
- **B-28** — Every page requires sign-in; `/healthz` states only the name and the version. *(P-1)*
- **B-29** — Each screen has its six states. *(`socle/interface.md`)*
- **B-41** — A GM deletes a universe by typing its name. *(`socle/acces.md`)*
- **B-89** — The largest file is an instance setting changed on E-5. *(`socle/acces.md`; the identifier also numbers a modification target in `../vaisseaux.md` and the body illustrations in `../carte-spatiale.md`)*
- **B-156** — The three « add an account » fields suggest existing accounts. *(P-42)*
- **B-connexion-8** — No account can take another's login or pseudo, whatever the case. *(`socle/acces.md`)*
- **B-connexion-9** — A login or mail that signed someone in stays reserved for their account until 30 days have passed since they left it and since they last used it. *(`socle/acces.md`)*
- **B-connexion-10** — The instance admin releases a former login or mail at once. *(`socle/acces.md`)*
- **B-connexion-11** — A pseudo holds no line break nor control character. *(`socle/acces.md`)*

Each need is stated in full in the page that serves it.

## Journeys

- **P-1** — Get started: a new account signs in, then gives its identifier to a GM; the instance admin creates a universe. [acces.md](socle/acces.md)
- **P-2** — Gather the table: a GM adds, changes and removes members; the admin repairs membership as a last resort. [acces.md](socle/acces.md)
- **P-42** — Add someone without remembering their identifier. [acces.md](socle/acces.md)

## Screens

- **E-0** — names no screen: a typing slip of an earlier text. [interface.md](socle/interface.md)
- **E-connexion-1 Sign-in page** — one button per provider, when two are configured; mockup `docs/maquettes/econnexion-1-connexion.html`. [acces.md](socle/acces.md)
- **E-connexion-2 Mon compte** — pseudo, login and mail of one's account; mockup `docs/maquettes/econnexion-2-mon-compte.html`. [acces.md](socle/acces.md)
- **E-1 Home** — the account's universes as cards, with its role in each; « Créer un univers » for who may. [acces.md](socle/acces.md) (the card illustration: `../mediatheque/illustrations.md`)
- **E-2 Create a universe** — name and description; the creator becomes GM. [acces.md](socle/acces.md)
- **E-4 Members (GM)** — list, add by login, mail or displayed name with suggestion, change role, remove. [acces.md](socle/acces.md)
- **E-5 Administration** — the instance's universes and their members, the assistant token, the image engine, API tokens, the file size limit, the former logins and mails; instance admin only. [acces.md](socle/acces.md)
- **E-14 Universe settings (GM)** — identity, game system, sheet types, tools, deletion. [acces.md](socle/acces.md)
- The sidebar, the top bar, the account menu and the shell states: [interface.md](socle/interface.md).

## Data

The socle owns `comptes`, `cles_connexion` (the reserved logins and mails, written by `services/comptes.ts` only, unrelated to the keys of `services/cles.ts`), `univers`, `membres` and `reglages_instance`; the entities every subsystem shares and the rules of right are in [donnees.md](socle/donnees.md).

## Invariants

1. **One path to data** (AD-2). Only `src/services/` reads or writes the tables (`src/db/` opens and migrates them); routes and agent tools carry no SQL. An agent tool composes service functions a route also calls, so no door has weaker guards than another.
2. **Every route is guarded by the session** (AD-15) except `/healthz`, `/api/auth/*`, the seven brand files (AD-135), `/connexion` (with two providers), the token scopes (`/api/import/v1/*`, `/api/v1/*`, `/mcp`, which open only with a Bearer token and ignore the cookie), the files of an animated display of a session (`/api/affichages/*`, AD-seance-5: a signed ticket whose account's rights are read again at each file) and, in stub mode, `/connexion-bouchon`. Under `/api` a missing session answers 401. Routes needing a session are registered in the guarded scope of `registerSessionRoutes`, from the `gardees` list of `buildApp` (`src/app.ts`).
3. **Roles are read at each request** (AD-9). The OIDC callback authenticates an identity, by Authelia or by the second provider (AD-connexion-1), and opens a session carrying the account id, the groups and the provider; no universe role comes from a provider or from the session. Without the four `OIDC_*` variables login and callback answer 404; an empty or invalid value, or a complete `OIDC_SECOND_*` set without them, stops the startup. Stub mode (`KANEVAS_STUB=1`) swaps Authelia for `/connexion-bouchon` and refuses to start if any `OIDC_*` variable is set (AD-55).
4. **What a reader cannot read does not exist** for them. An unreadable resource answers like an unknown address (404 with the same body); a count of hidden things is never given; a refusal never confirms existence.
5. **The version has a single source**: the Docker build argument `APP_VERSION`, derived from the pushed semver tag. `package.json` has no `version` field. `/healthz` answers `kanevas <version>` with no data and is public.
6. **No ORM** (AD-5, AD-14): SQLite through `better-sqlite3`, the numbered migrations of `src/db/migrations/` applied at startup. A migration takes the next number when its slice merges (AD-51).
7. **Only one route calls a model: the assistant** (AD-73), with the subscription token; no `ANTHROPIC_API_KEY` is deployed. `services/llm/*` is kept compiling and wired to nothing.
8. **Every action a human initiates has a screen** (AD-53): the agent is a second path, never the only one.
9. **Player mode can only restrict** (AD-39), and is computed by the service, never by the browser.
10. **Membership administration touches members only** (AD-86, AD-87): its functions read nothing of sheets, sections or files (removing or promoting a member only resets the author rights of their sections, as when the GM does it); without the group every session route under `/api/instance` answers 404 with the body of an unknown address, never 403; no membership route of the instance returns a content field.
11. **One frontend router, one registry** (AD-16, AD-57): a screen is a file of `frontend/src/ecrans/` registered in `registre.ts`; menu lines live in `menu.ts` and show only when a registered screen answers; colours come only from `ui/tokens.css`; the application bundles its fonts and icons (AD-92); the built application is served behind the session guard, with the brand files as the one public exception.
12. **Settings of the instance are data** (AD-143): a limit the admin must change lives in `reglages_instance`, not in the environment.
13. **Rust is compiled by one script** (AD-rust-3) and nothing of Rust runs in the image (AD-rust-5).
14. **Everything is attested before it ships**: the image and the web archive of a tag exist only when the tagged content carries the `tests-complets` status; the pipeline plays no test.

## Decisions

Each decision is stated in the invariants above and in the page of its topic, with what it rejects. The ADR files are in `docs/adr/`. The numbers AD-135 and AD-143 also number a decision of `../outils.md` and of `../carte-spatiale/systeme.md`; the rows below are the socle's.

| Decision | Title | ADR | Status |
|---|---|---|---|
| AD-1 | **Nothing from Adestia's engine stores or serves data** | `adr/ad-1-nothing-from-adestia-s-engine-to-store.md` | in force |
| AD-2 | **A single path to data** | `adr/ad-2-a-single-path-to-data.md` | in force |
| AD-3 | **Everything in TypeScript on Node** | `adr/ad-3-everything-in-typescript-on-node.md` | in force |
| AD-4 | **Every HTTP route in the single Fastify application** | `adr/ad-4-every-http-route-in-the-single-fastify.md` | in force |
| AD-5 | **All structured data in the single SQLite file** | `adr/ad-5-all-structured-data-in-the-single-sqlite.md` | in force |
| AD-9 | **Authelia says who, the members table says what** | `adr/ad-9-authelia-says-who.md` | in force (identity completed by AD-connexion-1 and 3) |
| AD-10 | **A new repository, selective reuse** | `adr/ad-10-new-repository.md` | in force |
| AD-13 | **An account is created at the first authentication** | `adr/ad-13-account-created-on-first-authentication.md` | in force |
| AD-14 | **Migrations: numbered SQL files applied at startup** | `adr/ad-14-migrations.md` | in force |
| AD-15 | **Every route is guarded by the session** | `adr/ad-15-every-route-guarded-by-the-session.md` | in force |
| AD-16 | **A single frontend router** | `adr/ad-16-a-single-frontend-router-react-router.md` | in force |
| AD-39 | **A GM's player mode can only restrict** | `adr/ad-39-a-gm-s-player-mode-can-only.md` | in force |
| AD-51 | **A migration gets its number when its slice merges** | `adr/ad-51-a-migration-gets-its-number-when-its.md` | in force |
| AD-53 | **Every action a human initiates has a screen** | `adr/ad-53-every-action-a-human-initiates-has-a.md` | in force |
| AD-55 | **Stub mode** | `adr/ad-55-stub-mode.md` | in force |
| AD-56 | **Session** | `adr/ad-56-session.md` | in force |
| AD-57 | **Frontend** | `adr/ad-57-frontend.md` | in force |
| AD-86 | **Instance admin** | `adr/ad-86-instance-admin.md` | in force |
| AD-87 | **Instance routes** | `adr/ad-87-instance-routes.md` | in force |
| AD-92 | **Bundled fonts and icons** | `adr/ad-92-bundled-fonts-and-icons.md` | in force |
| AD-135 | **The brand files are public static files of the server** | `adr/ad-135-the-brand-files-are-public-static-files.md` | in force |
| AD-143 | **Instance settings** | `adr/ad-143-instance-settings.md` | in force |
| AD-connexion-1 | **Two named providers, the second all or nothing** | `adr/ad-connexion-1-two-named-providers.md` | in force |
| AD-connexion-2 | **A sign-in page and one route pair per provider** | `adr/ad-connexion-2-one-route-pair-per-provider.md` | in force |
| AD-connexion-3 | **An account is found by its provider's key only** | `adr/ad-connexion-3-one-matching-key-per-provider.md` | in force |
| AD-connexion-4 | **Login, mail, pseudo, and one displayed name computed by the database** | `adr/ad-connexion-4-login-mail-pseudo-displayed-name.md` | in force |
| AD-connexion-5 | **The session carries its provider; the admin needs a principal session** | `adr/ad-connexion-5-admin-needs-a-principal-session.md` | in force |
| AD-connexion-6 | **Creating a universe is the instance admin's** | `adr/ad-connexion-6-only-the-admin-creates-a-universe.md` | in force |
| AD-connexion-7 | **Finding an account to add: by login, mail or displayed name, never when the text names two accounts** | `adr/ad-connexion-7-finding-an-account-to-add.md` | in force |
| AD-connexion-8 | **A login or mail written by its owner is trusted (accepted risk)** | `adr/ad-connexion-8-a-written-login-or-mail-is-trusted.md` | in force |
| AD-connexion-9 | **A login or a pseudo designates one account, whatever its case** | `adr/ad-connexion-9-a-name-designates-one-account.md` | in force |
| AD-connexion-10 | **A value that signed someone in stays reserved for their account until 30 days after it was left and last used** | `adr/ad-connexion-10-a-value-that-signed-in-stays-reserved.md` | in force |
| AD-readme-1 | **The README is a front door; recipes live with their subsystem** | `adr/ad-readme-1-the-readme-is-a-front-door.md` | in force |
| AD-rust-1 | **One Cargo workspace in `rust/`, one crate per module** | `adr/ad-rust-1-one-cargo-workspace-in-rust-one-crate.md` | in force |
| AD-rust-2 | **`wasm-bindgen --target web`, one artefact shared by both sides** | `adr/ad-rust-2-wasm-bindgen-target-web-one.md` | in force |
| AD-rust-3 | **`npm run build:wasm` is the only way Rust gets compiled** | `adr/ad-rust-3-npm-run-build.md` | in force |
| AD-rust-4 | **The server loads a module through `src/wasm/charger.ts`** | `adr/ad-rust-4-the-server-loads-a-module-through-src.md` | in force |
| AD-rust-5 | **Nothing of Rust at runtime** | `adr/ad-rust-5-nothing-of-rust-at-runtime.md` | in force |
| AD-rust-6 | **Three layers of test, all in the attested suite** | `adr/ad-rust-6-three-layers-of-test-all-in-the.md` | in force |
| AD-rust-7 | **The browser proof page is not a product screen** | `adr/ad-rust-7-the-browser-proof-page-is-not-a.md` | in force |
| AD-rust-8 | **The example module has no product function** | `adr/ad-rust-8-the-example-module.md` | in force |
| AD-rust-9 | **No global browser policy to extend** | `adr/ad-rust-9-no-global-browser-policy-to-extend.md` | in force |
| AD-rust-10 | **The chain's pods carry the toolchain, not this repository** | `adr/ad-rust-10-the-chain-s-pods-carry-the-toolchain.md` | in force |
| AD-suggestion-comptes-1 | **One service function, `suggererComptes`** | `adr/ad-suggestion-comptes-1-one-service-function-suggerercomptes.md` | in force |
| AD-suggestion-comptes-2 | **Who may read a suggestion: whoever may add** | `adr/ad-suggestion-comptes-2-who-may-read.md` | in force |
| AD-suggestion-comptes-3 | **Routes beside the add routes, same guards** | `adr/ad-suggestion-comptes-3-routes-beside-the-add-routes-same-guards.md` | in force |
| AD-suggestion-comptes-4 | **One component, `ChampCompte`** | `adr/ad-suggestion-comptes-4-one-component-champcompte-in-frontend-src.md` | in force |
| AD-suggestion-comptes-5 | **Proof of the suggestion** | `adr/ad-suggestion-comptes-5-proof.md` | in force |
| AD-web-publie-1 | **The artefact is one archive per version** | `adr/ad-web-publie-1-the-artefact-is-one-archive-per-version.md` | in force |
| AD-web-publie-2 | **The archive holds what the stub needs, built** | `adr/ad-web-publie-2-the-archive-holds-what-the-stub-needs.md` | in force |
| AD-web-publie-3 | **`lancer-bouchon.mjs` starts the stub with Node alone** | `adr/ad-web-publie-3-lancer-bouchon.md` | in force |
| AD-web-publie-4 | **The archive is assembled by `scripts/assembler-web.mjs`** | `adr/ad-web-publie-4-the-archive-is-assembled-by-scripts-assembler.md` | in force |
| AD-web-publie-5 | **Same gate as the image, one more job** | `adr/ad-web-publie-5-same-gate-as-the-image-one-more.md` | in force |
| AD-web-publie-6 | **One test, no Docker, no network in the suite** | `adr/ad-web-publie-6-one-test-no-docker-no-network-in.md` | in force |
