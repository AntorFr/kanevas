# Reach of a server test

How a server test (`src/`, outside `src/e2e/`) keeps its reach to the subsystem it tests, so that the socle of a change ([niveaux.md](niveaux.md), « The socle ») plays what the change can really reach. Decisions [AD-sous-systeme-1](../../adr/ad-sous-systeme-1-an-application-literal-is-a-read-only-in-a-path.md) to [AD-sous-systeme-8](../../adr/ad-sous-systeme-8-a-core-file-imports-no-character-service.md).

## What a server test mounts

- **Routes**: `monterApp(parts)` (`src/app-socle.ts`) mounts the database, the decorations, the cookie, the error handler, the health route, the session guard and the token guard of `/api/v1`, with only the registrars it receives. A test imports `monterApp` and the registrar modules of its subsystem (`routes/fiches.ts`, `routes/cartes.ts`, an import registrar of `routes/import*.ts`); a tool module's own routes are not registrars: pose the module and give `registerOutilsRoutes` (`routes/outils.ts`) in `gardees`. A new route is added to the list of its scope in `buildApp`. `buildApp` (`src/app.ts`) is `monterApp` with every part, the only mount of production and of the stub; a test imports it only when the whole application is its subject ([AD-sous-systeme-3](../../adr/ad-sous-systeme-3-a-server-test-mounts-the-routes-it-exercises.md)).
- **Tools**: `src/outils/registre.ts` imports no module. `buildApp` poses the one list `TOUS_LES_MODULES` (`src/outils/modules.ts`); a test poses the modules it exercises with `poserModules([…])`, or none, which reads as every tool disabled when nothing else posed one (posing adds up in the process: `semerBouchon` poses the whole list, the shared helpers pose the trial module); `semerEssai`, `semerSwn` and `semerBattlemap` pose their own module ([AD-sous-systeme-2](../../adr/ad-sous-systeme-2-the-tool-registry-is-posed-not-imported.md)).
- **Stub data**: the starting world is seeded by subsystem, one file per subsystem under `src/bouchon/semis/` (`comptes.ts` first: accounts, universes, members, systems). A test calls `semerComptes(db)`, which returns the `monde` (ids, universes) that the seeds of its subsystem take, such as `semerFiches(db, monde)` (a direct call needs no transaction), or `semerMonde(db, {essai, apresEssai})` (`routes/monde-semis.ts`: the trial world unless `essai: false`), which composes them as `semerBouchon` does (inside `differerEspaces` and a transaction, then `creerEspacesManquants`); a test that needs illustrations calls `semerIllustrations` of `routes/monde-illustrations.ts` after its world, sheets included (`semerFiches`; not the one of `depart.ts`); `semerBouchon` (`src/bouchon/depart.ts`), then `semerIllustrations` (files, maps, table notes, battle map), compose them in one order for the stub server and the screen tests, and that world is unchanged ([AD-sous-systeme-4](../../adr/ad-sous-systeme-4-the-stub-world-is-seeded-by-subsystem.md)).
- **Shared outillages**: a helper shared by several test files (`src/routes/monde-*.ts`, `src/outils/monde-outils.ts`, `src/outils/semis-outils.ts`, `src/routes/serveur-lot-vaisseaux.ts`) carries nothing of the star map by default: the import registrar of the star map is apart from the catalogue's, and a test that exercises it gives the helper its module, its parts and its seed. A helper may pose the trial module or the battle-map module, and the helper of the map tests (`monde-lot-cartes.ts`), whose subject is the star map, mounts it. A test of the star map takes these from `src/outils/swn/monde-carte-spatiale.ts` (`avecCarteSpatiale`, `monterOutilsSwn`, `semerMondeOutilsSwn`, `SEMIS_CARTE_SPATIALE`, `PARTIES_CARTE_SPATIALE`). Lots of screen-like route tests share `routes/monde-lot-{aventures,cartes,ecrans,mediatheque}.ts` and `routes/serveur-lot-vaisseaux.ts`. The other helpers: `monterApi(plus)` and `semerMondeApi(db, {apresEssai})` (`routes/monde-routes-api.ts`), `monterInstance(plus)` (`routes/monde-routes-instance.ts`: adds sounds and the battle map), `monterOutils(module, plus)` (`outils/monde-outils.ts`) and `semerMondeOutils(db, module)` (`outils/semis-outils.ts`). `plus` has the shape of the parts of `monterApp` (`PartiesApp`: `modules`, `ouvertes`, `api`, `instance`, `gardees`); a test that signs in mounts `registerBouchonRoutes` in `ouvertes` (the helpers do) and posts the form field `compte` (`antor`, `lea`, `teo`, `mira` or `admin`) to `/connexion-bouchon`. The `module` of `monterOutils` is `'battlemap'` or a module declaration, the one of `semerMondeOutils` is `'battlemap'` or a seed such as `semerSwn` (the battle map's own data is `semerBattlemap`, called apart); the star map's import registrar is `enregistrerImportCarteSpatiale` (`routes/import-carte-spatiale.ts`) ([AD-sous-systeme-7](../../adr/ad-sous-systeme-7-a-shared-outillage-carries-no-tool-subsystem.md)).
- **Environment**: `env` is read at import, so a test sets `process.env` (`NODE_ENV=test`, `KANEVAS_STUB=1`, `ATTACHMENTS_DIR`, no `DB_PATH`) first and then loads the application or the helper by `await import(…)`; `ATTACHMENTS_DIR` is a fresh `mkdtempSync` folder when the test writes files. `env.ts` also loads a `.env` at the root, which can bring `DB_PATH` or `OIDC_*` back: run the tests without one. The shared outillages are the branch's own code, not the judging scripts of `tests.outillage`.
- **Core files**: a service outside `src/services/swn/`, and `src/routes/import.ts`, import nothing from the character service (`src/services/swn/personnages.ts`; the guard checks this whenever the file is present): a read that needs its guard lives with the tool ([AD-sous-systeme-8](../../adr/ad-sous-systeme-8-a-core-file-imports-no-character-service.md)).
- **Files of the repository**: a test that reads, lists or runs them names them, or the folder its computed paths stay under, by a literal ([AD-sous-systeme-5](../../adr/ad-sous-systeme-5-a-test-reads-the-repository-by-a-literal.md)). No off-screen test is in doubt. The helpers of `src/routes/fichiers-temporaires.ts` read only the temporary directory, `/proc` and `node_modules`, and fail at run time elsewhere: a test that reads the repository calls `node:fs` itself, with a literal path.

## Run one test, check its reach

After `npm run build:wasm`, `node --import tsx --test <file>` plays one server test file. The same command on `src/scripts-tests/socle-portee-lisible.test.ts` checks the reach; it judges the files git tracks, so `git add` a new test first; it reads `scripts/` at `HEAD`, so commit a change of the script first.

## How the script reads an application source

The script is `scripts/niveaux-tests.mjs`; `choisirSocle` is its choice of the socle.

In the application's own sources (`src/`, `frontend/src/`, tests, `src/e2e/` and `src/scripts-tests/` excepted), a string literal is an edge only when it builds a path that a read, a listing, a run or an `import()` receives: `join(import.meta.dirname, 'migrations')` is a read of `src/db/migrations/`, the attribute name `'src'` is not a read of `src/`, and `RE.exec(…)` of a regular expression is not a run ([AD-sous-systeme-1](../../adr/ad-sous-systeme-1-an-application-literal-is-a-read-only-in-a-path.md)). Tests, harness files and `scripts/` keep the rule of AD-socle-4.

## Ceilings

`src/scripts-tests/socle-portee-lisible.test.ts` measures on the head, with `choisirSocle`:

| Change | Off-screen tests chosen (the rows of « Played for every change » are not counted) |
|---|---|
| `src/services/swn/galaxies.ts` alone | at most 80, also not counted: the tests that exercise the star map |
| `src/services/swn/personnages.ts` alone, when the file is present | as `galaxies.ts` |
| one server test file alone | that file only |

A test exercises the star map when it imports, itself, a file of `src/outils/swn/`, of `src/services/swn/` or `src/bouchon/semis/swn.ts`: the change is its subject, however many such tests there are. The ceiling counts the tests that reach the star map through something else (a shared helper, a core service, a literal).

The README states the measured counts of these changes beside the durations.

## Played for every change

The title stands for the broad-reach tests to name: not every row is chosen by every change.

One row per test file that the socle chooses for any change of the build (served built), that imports `src/app.ts`, `src/bouchon/depart.ts` or `src/outils/modules.ts`, or that a change of another off-screen test file chooses (a broad reader of a folder holding other tests, by design), with its reason. A broad reader whose scan stays under a narrower folder names that folder and has no row. The guard test fails on a file missing here and on a row naming a file that no longer needs one ([AD-sous-systeme-6](../../adr/ad-sous-systeme-6-the-tests-played-for-every-change-are-named.md)). A test in doubt has no row: it is made readable.

| Test file | Reason |
|---|---|
| `frontend/src/barre-titres.test.ts` | `frontend/src/outils/registre.ts`, which it reaches, names a folder that holds `frontend/src/outils/swn/galaxie/adresse-astre-besoin.test.ts`. |
| `frontend/src/cadre-besoin.test.ts` | It names a folder that holds `frontend/src/sons/lecteur-gain.test.ts`. |
| `frontend/src/cadre-sources.test.ts` | Serves the built application: every change of the build chooses it; it also reads sources of `frontend/src/`, whose literals reach other tests. |
| `frontend/src/cadre/annexe-panneau.test.ts` | Serves the built application: every change of the build chooses it; it also reads sources of `frontend/src/`, whose literals reach other tests. |
| `frontend/src/cadre/menu-univers-echap.test.ts` | It names a folder that holds `frontend/src/outils/swn/galaxie/adresse-astre-besoin.test.ts`. |
| `frontend/src/cadre/menu-univers.test.ts` | Serves the built application: every change of the build chooses it; it also reads sources of `frontend/src/`, whose literals reach other tests. |
| `frontend/src/cadre/modes-controle.test.ts` | Serves the built application: every change of the build chooses it; it also reads sources of `frontend/src/`, whose literals reach other tests. |
| `frontend/src/cadre/ouverture-cadre.test.ts` | Scans every source of `frontend/src/`: narrowing it would weaken what it proves. |
| `frontend/src/cadre/ouverture.test.ts` | It names a folder that holds `frontend/src/outils/swn/galaxie/adresse-astre-besoin.test.ts`. |
| `frontend/src/cadre/retour-barre.test.ts` | Serves the built application: every change of the build chooses it; it also reads sources of `frontend/src/`, whose literals reach other tests. |
| `frontend/src/cadre/surface-besoin.test.ts` | It names a folder that holds `frontend/src/barre-titres.test.ts`. |
| `frontend/src/cadre/surface-centre.test.ts` | Serves the built application: every change of the build chooses it; it also reads sources of `frontend/src/`, whose literals reach other tests. |
| `frontend/src/ecrans/carte/annexe-source.test.ts` | It names a folder that holds `frontend/src/ecrans/acces-api/lots-outil.test.ts`. |
| `frontend/src/ecrans/systeme-parametres.test.ts` | Serves the built application: every change of the build chooses it. |
| `frontend/src/menu.test.ts` | It names a folder that holds `frontend/src/outils/battlemap/annexe-source.test.ts`. |
| `frontend/src/outils/battlemap/annexe-source.test.ts` | It names a folder that holds `frontend/src/outils/battlemap/cartes/dessin.test.ts`. |
| `frontend/src/outils/battlemap/flux.test.ts` | It names a folder that holds `frontend/src/outils/battlemap/table/logique.test.ts`. |
| `frontend/src/outils/swn/galaxie/halo-retire-source.test.ts` | It names a folder that holds `frontend/src/barre-titres.test.ts`. |
| `frontend/src/outils/swn/galaxie/mode-besoin.test.ts` | It names a folder that holds `frontend/src/outils/swn/galaxie/adresse-astre-besoin.test.ts`. |
| `frontend/src/outils/swn/personnages/allure-source.test.ts` | It names a folder that holds `frontend/src/outils/swn/personnages/allure-composants.test.ts`. |
| `frontend/src/outils/swn/personnages/lecture-seule-besoin.test.ts` | It names a folder that holds `frontend/src/barre-titres.test.ts`. |
| `frontend/src/outils/swn/seance/carte/carte-dom.test.ts` | Serves the sources of the whole frontend with vite, to a real browser: every change of a screen or a shared component may turn it red; its folder also holds `frontend/src/barre-titres.test.ts`. |
| `frontend/src/outils/swn/seance/catalogues/bout-en-bout.test.ts` | Serves the sources of the whole frontend with vite, to a real browser: every change of a screen or a shared component may turn it red; its folder also holds `frontend/src/barre-titres.test.ts`. |
| `frontend/src/outils/swn/seance/preparation/bout-en-bout.test.ts` | Serves the sources of the whole frontend with vite, to a real browser: every change of a screen or a shared component may turn it red; its folder also holds `frontend/src/barre-titres.test.ts`. |
| `frontend/src/outils/swn/seance/course/course-dom.test.ts` | Serves the sources of the whole frontend with vite, to a real browser: every change of a screen or a shared component may turn it red; the test beside it lists its folder. |
| `frontend/src/outils/swn/seance/course/vue-joueurs-dom.test.ts` | Serves the sources of the whole frontend with vite, to a real browser: every change of a screen or a shared component may turn it red; the test beside it lists its folder. |
| `frontend/src/outils/swn/seance/entites/entites-dom.test.ts` | Serves the sources of the whole frontend with vite, to a real browser: every change of a screen or a shared component may turn it red; the test beside it lists its folder. |
| `frontend/src/outils/swn/seance/espace/espace-dom.test.ts` | Serves the sources of the whole frontend with vite, to a real browser: every change of a screen or a shared component may turn it red; the test beside it lists its folder. |
| `frontend/src/outils/swn/seance/sol/sol-dom.test.ts` | Serves the sources of the whole frontend with vite, to a real browser: every change of a screen or a shared component may turn it red; the test beside it lists its folder. |
| `frontend/src/outils/table/seance/artefacts/cadre-dom.test.ts` | Serves the sources of the whole frontend with vite, to a real browser, in front of the real routes of the displays: every change of a screen or a shared component may turn it red; its folder also holds `frontend/src/barre-titres.test.ts`. |
| `frontend/src/outils/table/seance/coquille/coquille-dom.test.ts` | Serves the built application: every change of the build chooses it; it also reads sources of `frontend/src/`, whose literals reach other tests. |
| `frontend/src/outils/table/seance/donnees/ecrans.test.ts` | Renders the screens the addresses of the session answer with, through the whole registry of the screens: it names a folder that holds `frontend/src/barre-titres.test.ts`. |
| `frontend/src/outils/table/seance/donnees/source.test.ts` | It names a folder that holds `frontend/src/outils/table/seance/donnees/contrat.test.ts`. |
| `frontend/src/outils/table/seance/joueurs/joueurs-dom.test.ts` | Serves the sources of the whole frontend with vite, to a real browser: every change of a screen or a shared component may turn it red; it also reads the example session, whose literals reach `src/outils/table/seance/appliquer.test.ts`. |
| `frontend/src/outils/table/seance/joueurs/vue.test.ts` | Loads the sources of the players' screen through vite, from the root of the frontend: every change of a component it draws may turn it red; its folder also holds `frontend/src/barre-titres.test.ts`. |
| `frontend/src/outils/table/seance/notes/notes-dom.test.ts` | Serves the sources of the whole frontend with vite, to a real browser: every change of a screen or a shared component may turn it red; its folder also holds `frontend/src/barre-titres.test.ts`. |
| `frontend/src/outils/table/seance/preparer/bout-en-bout.test.ts` | Serves the sources of the whole frontend with vite, to a real browser: every change of a screen or a shared component may turn it red; its folder also holds `frontend/src/barre-titres.test.ts`. |
| `frontend/src/outils/table/seance/regie/regie-dom.test.ts` | Serves the sources of the whole frontend with vite, to a real browser: every change of a screen or a shared component may turn it red; the test beside it (`regie.test.ts`) lists its folder. |
| `frontend/src/outils/table/seance/report/report-dom.test.ts` | Serves the sources of the whole frontend with vite, to a real browser: every change of a screen or a shared component may turn it red; its folder also holds `frontend/src/barre-titres.test.ts`. |
| `frontend/src/registre-chemins.test.ts` | It names a folder that holds `frontend/src/outils/swn/galaxie/adresse-astre-besoin.test.ts`. |
| `frontend/src/registre-declaration.test.ts` | It names a folder that holds `frontend/src/outils/swn/galaxie/adresse-astre-besoin.test.ts`. |
| `frontend/src/saisie-en-cours.test.ts` | `frontend/src/outils/registre.ts`, which it reaches, names a folder that holds `frontend/src/outils/swn/galaxie/adresse-astre-besoin.test.ts`. |
| `frontend/src/systeme-regles.test.ts` | `frontend/src/outils/registre.ts`, which it reaches, names a folder that holds `frontend/src/outils/swn/galaxie/adresse-astre-besoin.test.ts`. |
| `frontend/src/ui/composants-e24.test.ts` | It names a folder that holds `frontend/src/ui/avatar-initiales.test.ts`. |
| `frontend/src/ui/fondations.test.ts` | Serves the built application: every change of the build chooses it. |
| `frontend/src/ui/jeux-composants.test.ts` | It names a folder that holds `frontend/src/ui/avatar-initiales.test.ts`. |
| `frontend/src/ui/ouverture-rapide.test.ts` | It names a folder that holds `frontend/src/ui/avatar-initiales.test.ts`. |
| `frontend/src/ui/toast-action.test.ts` | Serves the built application: every change of the build chooses it. |
| `src/bouchon/depart-natures.test.ts` | The whole stub world is its subject: imports `src/bouchon/depart.ts`. |
| `src/bouchon/depart-vidage.test.ts` | The whole stub world is its subject: imports `src/bouchon/depart.ts`. |
| `src/bouchon/depart.test.ts` | The whole stub world is its subject: imports `src/bouchon/depart.ts`. |
| `src/bouchon/jeton-administrateur-bouchon-review.test.ts` | The whole stub world is its subject: imports `src/app.ts`, `src/bouchon/depart.ts`. |
| `src/controle-langue.test.ts` | Runs `scripts/controle-langue.mjs`, which opens whatever document it is given or links to: no folder bounds it. |
| `src/doc-anglais-code-en-ligne.test.ts` | Reads `src/doc-anglais.test.ts`, the rule it checks. |
| `src/outils/declaration.test.ts` | The list of tool modules and the application run as the image runs it are its subject: imports `src/outils/modules.ts`. |
| `src/outils/production-ensemble-besoin.test.ts` | It names a folder that holds `src/outils/swn/apercus-ensemble-besoin.test.ts`. |
| `src/outils/registre-pose.test.ts` | It names a folder that holds `src/outils/swn/apercus-ensemble-besoin.test.ts`. |
| `src/outils/swn/assistant-ecriture.test.ts` | It names a folder that holds `src/outils/swn/apercus-ensemble-besoin.test.ts`. |
| `src/outils/swn/assistant-lecture.test.ts` | It names a folder that holds `src/outils/swn/apercus-ensemble-besoin.test.ts`. |
| `src/outils/swn/carte-modes-memoire-ecran-besoin.test.ts` | Imports `src/e2e/harnais.test.ts`, which walks `src/` to judge the build it serves. |
| `src/outils/swn/carte-systeme-edition-ecran.test.ts` | Imports `src/e2e/harnais.test.ts`, which walks `src/` to judge the build it serves. |
| `src/outils/swn/carte-systeme-palette-besoin-ecran.test.ts` | Imports `src/e2e/harnais.test.ts`, which walks `src/` to judge the build it serves. |
| `src/outils/swn/carte/purete.test.ts` | It names a folder that holds `src/outils/swn/carte/lecteur.test.ts`: it follows every import of the pure map. |
| `src/outils/swn/galaxie-etoiles-systemes-verification-ecran.test.ts` | Imports `src/e2e/harnais.test.ts`, which walks `src/` to judge the build it serves. |
| `src/outils/swn/liens-ensemble-besoin.test.ts` | It names a folder that holds `src/outils/swn/carte/lecteur.test.ts`: a word `carte` of its texts reads as the folder `src/outils/swn/carte/`. |
| `src/outils/swn/personnages/source.test.ts` | It names a folder that holds `src/outils/swn/personnages/calcul.test.ts`. |
| `src/outils/swn/regles/ecriture.test.ts` | It names a folder that holds `src/outils/swn/regles/forme.test.ts`. |
| `src/outils/swn/regles/regles.test.ts` | It names a folder that holds `src/outils/swn/regles/ecriture.test.ts`. |
| `src/outils/swn/routes-carte.test.ts` | It names a folder that holds `src/outils/swn/carte/lecteur.test.ts`: the end `/carte` of the address reads as the folder `src/outils/swn/carte/`. |
| `src/outils/swn/routes-personnages-gerer-besoin.test.ts` | It names a folder that holds `src/outils/swn/personnages/calcul.test.ts`. |
| `src/outils/swn/routes-personnages-gerer-verif.test.ts` | It names a folder that holds `src/outils/swn/personnages/calcul.test.ts`. |
| `src/outils/swn/routes-personnages.test.ts` | It names a folder that holds `src/outils/swn/personnages/calcul.test.ts`. |
| `src/outils/table/assistant.test.ts` | It names a folder that holds `src/outils/table/seance/appliquer.test.ts`: the word `seance` of a tool parameter reads as the folder `src/outils/table/seance/`. |
| `src/outils/table/seance/source.test.ts` | It names a folder that holds `src/outils/table/seance/contrat.test.ts`. |
| `src/routes/agentique-livres-ensemble-besoin.test.ts` | Proves that `semerBouchon` does not seed twice: imports `src/bouchon/depart.ts`. |
| `src/routes/cles-api.test.ts` | Serves the built application: every change of the build chooses it. |
| `src/routes/cles-besoin.test.ts` | Serves the built application: every change of the build chooses it. |
| `src/routes/cles-verification-besoin.test.ts` | Serves the built application: every change of the build chooses it. |
| `src/routes/contenu-public.test.ts` | Scans every source of `src/`: narrowing it would weaken what it proves. |
| `src/routes/demo-composants.test.ts` | Serves the built application: every change of the build chooses it. |
| `src/routes/frontend.test.ts` | Serves the built application: every change of the build chooses it. |
| `src/routes/gestes-api.test.ts` | The write routes of the whole application are its subject, so that a new one is seen wherever it is added: imports `src/app.ts`, `src/outils/modules.ts`. |
| `src/routes/galaxie-etoiles-systemes-ensemble-besoin.test.ts` | Imports `src/e2e/harnais.test.ts`, which walks `src/` to judge the build it serves. |
| `src/routes/galaxie-etoiles-systemes-verification-besoin.test.ts` | Imports `src/e2e/harnais.test.ts`, which walks `src/` to judge the build it serves. |
| `src/routes/import-fiches-rejeu.test.ts` | Scans every source of `src/`: narrowing it would weaken what it proves. |
| `src/routes/liens-ecriture-besoin.test.ts` | Scans every source of `src/`: narrowing it would weaken what it proves. |
| `src/routes/liens-profonds-ensemble-besoin.test.ts` | Imports `src/e2e/harnais.test.ts`, which walks `src/` to judge the build it serves. |
| `src/routes/marque-lot-ecrans.test.ts` | Serves the built application: every change of the build chooses it. |
| `src/routes/marque.test.ts` | Serves the built application: every change of the build chooses it. |
| `src/routes/pellicule-ensemble-besoin.test.ts` | Seeds the whole stub world, or mounts the whole application: imports `src/app.ts`, `src/bouchon/depart.ts`. |
| `src/routes/pellicule-jetons-ensemble-besoin.test.ts` | Seeds the whole stub world, or mounts the whole application: imports `src/app.ts`, `src/bouchon/depart.ts`. |
| `src/routes/suggestion-comptes-instance-review.test.ts` | Scans every source of `src/`: narrowing it would weaken what it proves. |
| `src/routes/surcharge-detachement.test.ts` | Scans every source of `src/`: narrowing it would weaken what it proves. |
| `src/routes/surcharge-socle.test.ts` | Scans every source of `src/services/`: narrowing it would weaken what it proves. |
| `src/routes/systemes-elements-lien.test.ts` | Serves the built application: every change of the build chooses it. |
| `src/scripts-tests/archive-web.test.ts` | A test of the harness: it reads or runs `scripts/`, whose literals name `src/`. |
| `src/scripts-tests/avancement-coupure.test.ts` | Runs the selection of the scripts over the files of the repository (`git ls-files`). |
| `src/scripts-tests/avancement-ensemble-besoin.test.ts` | Runs the selection of the scripts over the files of the repository (`git ls-files`). |
| `src/scripts-tests/avancement-lanceur-refus.test.ts` | A test of the harness: it runs `scripts/` in a throw-away repository whose literals name `src/` and the build step: every change of the build chooses it. |
| `src/scripts-tests/declarations-ecrans.test.ts` | Runs the selection of the scripts over the files of the repository (`git ls-files`). |
| `src/scripts-tests/duree-tests-ecran.test.ts` | A test of the harness: it reads or runs `scripts/`, whose literals name `src/`. |
| `src/scripts-tests/ecrans-liste-declaration.test.ts` | A test of the harness: it reads or runs `scripts/`, whose literals name `src/`. |
| `src/scripts-tests/ecrans-liste-ensemble-besoin.test.ts` | Runs the selection of the scripts over the files of the repository (`git ls-files`). |
| `src/scripts-tests/ecrans-ui-ensemble-besoin.test.ts` | Runs the selection of the scripts over the files of the repository (`git ls-files`). |
| `src/scripts-tests/fichiers-communs-inventaire-besoin.test.ts` | Clones the repository and runs the selection of the scripts on the clone; it lists `docs/` with `git ls-files`. |
| `src/scripts-tests/gestes-api-garde-ensemble-besoin.test.ts` | Plays the guard of the screen gestures on a copy of `src/`, `scripts/` and `docs/` in which routes are added: the whole application is its subject, as for `src/routes/gestes-api.test.ts`. |
| `src/scripts-tests/harnais-attentes-fixes.test.ts` | Scans every test source of `src/`, `frontend/src/` and `scripts/` for fixed waits. |
| `src/scripts-tests/installation-declaree-besoin.test.ts` | A test of the harness: it reads or runs `scripts/`, whose literals name `src/`. |
| `src/scripts-tests/inventaire-ecrans.test.ts` | A test of the harness: it reads or runs `scripts/`, whose literals name `src/`. |
| `src/scripts-tests/jouer-liste.test.ts` | A test of the harness: it reads or runs `scripts/`, whose literals name `src/`. |
| `src/scripts-tests/niveau-local-ensemble.test.ts` | A test of the harness: it reads or runs `scripts/`, whose literals name `src/`. |
| `src/scripts-tests/niveaux-base-refusee.test.ts` | A test of the harness: it reads or runs `scripts/`, whose literals name `src/`. |
| `src/scripts-tests/niveaux-ecrans-choix.test.ts` | A test of the harness: it reads or runs `scripts/`, whose literals name `src/`. |
| `src/scripts-tests/niveaux-ensemble-besoin.test.ts` | Runs the selection of the scripts over the files of the repository (`git ls-files`). |
| `src/scripts-tests/niveaux-tests.test.ts` | A test of the harness: it reads or runs `scripts/`, whose literals name `src/`. |
| `src/scripts-tests/niveaux-ui-css.test.ts` | A test of the harness: it reads or runs `scripts/`, whose literals name `src/`. |
| `src/scripts-tests/niveaux-ui-declarations.test.ts` | A test of the harness: it reads or runs `scripts/`, whose literals name `src/`. |
| `src/scripts-tests/niveaux-ui-index.test.ts` | A test of the harness: it reads or runs `scripts/`, whose literals name `src/`. |
| `src/scripts-tests/outillage-isole-ensemble-besoin.test.ts` | A test of the harness: it reads or runs `scripts/`, whose literals name `src/`. |
| `src/scripts-tests/planche-carte-comparer.test.ts` | Runs `scripts/planche-carte.mjs`, which names the build it serves: every change of the build chooses it. |
| `src/scripts-tests/planche-carte-ensemble.test.ts` | Runs `scripts/planche-carte.mjs`, which names the build it serves: every change of the build chooses it. |
| `src/scripts-tests/registre-outils-lecteurs.test.ts` | Runs the selection of the scripts over the files of the repository (`git ls-files`). |
| `src/scripts-tests/rejouer-chemin-faux.test.ts` | A test of the harness: it reads or runs `scripts/`, whose literals name `src/`. |
| `src/scripts-tests/rejouer-fichier-entier-ensemble-besoin.test.ts` | A test of the harness: it reads or runs `scripts/`, whose literals name `src/`. |
| `src/scripts-tests/rejouer-meme-titre.test.ts` | A test of the harness: it reads or runs `scripts/`, whose literals name `src/`. |
| `src/scripts-tests/rejouer-rapport.test.ts` | A test of the harness: it reads or runs `scripts/`, whose literals name `src/`. |
| `src/scripts-tests/rejouer-sans-etat-garde.test.ts` | A test of the harness: it reads or runs `scripts/`, whose literals name `src/`. |
| `src/scripts-tests/rejouer-titres-decodes.test.ts` | A test of the harness: it reads or runs `scripts/`, whose literals name `src/`. |
| `src/scripts-tests/sdlc-declaration-socle-jouer.test.ts` | Runs the selection of the scripts over the files of the repository (`git ls-files`). |
| `src/scripts-tests/sdlc-niveaux-declares.test.ts` | A test of the harness: it reads or runs `scripts/`, whose literals name `src/`. |
| `src/scripts-tests/serveurs-vite-cache.test.ts` | Scans every test source of `frontend/src/` for a Vite dev server without its own `cacheDir`. |
| `src/scripts-tests/socle-choix.test.ts` | A test of the harness: it reads or runs `scripts/`, whose literals name `src/`. |
| `src/scripts-tests/socle-jouer-ensemble-besoin.test.ts` | Runs the selection of the scripts over the files of the repository (`git ls-files`). |
| `src/scripts-tests/socle-lecture-applicative-formes.test.ts` | A test of the harness: it reads or runs `scripts/`, whose literals name `src/`. |
| `src/scripts-tests/socle-lecture-applicative.test.ts` | A test of the harness: it reads or runs `scripts/`, whose literals name `src/`. |
| `src/scripts-tests/socle-lecture-exec.test.ts` | A test of the harness: it reads or runs `scripts/`, whose literals name `src/`. |
| `src/scripts-tests/socle-portee-lisible.test.ts` | This guard: it reads every test file of `src/` and `frontend/src/`. |
| `src/scripts-tests/socle-sous-systeme-ensemble-besoin.test.ts` | Clones the repository and runs the selection of the scripts on the clone (`git ls-files`). |
| `src/scripts-tests/socle-temoins.test.ts` | A test of the harness: it reads or runs `scripts/`, whose literals name `src/`. |
| `src/scripts-tests/temoins-ecrans.test.ts` | Runs the selection of the scripts over the files of the repository (`git ls-files`). |
| `src/scripts-tests/tests-hors-ecran-besoin.test.ts` | A test of the harness: it reads or runs `scripts/`, whose literals name `src/`. |
| `src/scripts-tests/tests-hors-ecran-portes-besoin.test.ts` | A test of the harness: it reads or runs `scripts/`, whose literals name `src/`. |
| `src/scripts-tests/touches-precis-ensemble-besoin.test.ts` | Runs the selection of the scripts over the files of the repository (`git ls-files`). |
| `src/scripts-tests/web-publie-besoin.test.ts` | A test of the harness: it reads or runs `scripts/`, whose literals name `src/`. |
| `src/services/assistant/elements-source-scan.test.ts` | Scans every source of `src/`: narrowing it would weaken what it proves. |
| `src/services/assistant/outils-sons.test.ts` | It names a folder that holds `src/services/assistant/agents-bouchon-review.test.ts`. |
| `src/services/battlemap-assets.test.ts` | It names a folder that holds `src/services/table/donnees.test.ts`: the word `table` of a text or of a query reads as the folder `src/services/table/`. |
| `src/services/battlemap-cartes.test.ts` | It names a folder that holds `src/services/table/donnees.test.ts`: the word `table` of a text or of a query reads as the folder `src/services/table/`. |
| `src/services/battlemap-direction-annuler.test.ts` | It names a folder that holds `src/services/assistant/agents-bouchon-review.test.ts`. |
| `src/services/battlemap-tables.test.ts` | It names a folder that holds `src/services/table/donnees.test.ts`: the word `table` of a text or of a query reads as the folder `src/services/table/`. |
| `src/services/cles.test.ts` | It names a folder that holds `src/services/assistant/agents-bouchon-review.test.ts`. |
| `src/services/comptes-admin-vu.test.ts` | Scans every source of `src/`: narrowing it would weaken what it proves. |
| `src/services/fichiers-droits.test.ts` | It names a folder that holds `src/services/images/connexion-codex.test.ts`. |
| `src/services/fichiers.test.ts` | Scans every source of `src/`: narrowing it would weaken what it proves. |
| `src/services/historique-contexte.test.ts` | It names a folder that holds `src/services/assistant/agents-bouchon-review.test.ts`. |
| `src/services/historique.test.ts` | It names a folder that holds `src/services/assistant/agents-bouchon-review.test.ts`. |
| `src/services/inventaire-ecritures.test.ts` | Scans every source of `src/services/`: narrowing it would weaken what it proves. |
| `src/services/jetons-systemes-source.test.ts` | Scans every source of `src/`: narrowing it would weaken what it proves. |
| `src/services/jetons.test.ts` | It names a folder that holds `src/services/table/donnees.test.ts`: the word `table` of a text or of a query reads as the folder `src/services/table/`. |
| `src/services/markdown-pellicule.test.ts` | Seeds the whole stub world, or mounts the whole application: imports `src/bouchon/depart.ts`. |
| `src/services/outils-assistant-lot-outils.test.ts` | It names a folder that holds `src/services/assistant/agents-bouchon-review.test.ts`. |
| `src/services/outils-retrait.test.ts` | It names a folder that holds `src/services/table/donnees.test.ts`: the word `table` of a text or of a query reads as the folder `src/services/table/`. |
| `src/services/propositions.test.ts` | It names a folder that holds `src/services/table/donnees.test.ts`: the word `table` of a text or of a query reads as the folder `src/services/table/`. |
| `src/services/references-fichier.test.ts` | It names a folder that holds `src/services/images/connexion-codex.test.ts`. |
| `src/services/sons-ecrivain.test.ts` | Scans every source of `src/services/`: narrowing it would weaken what it proves. |
| `src/services/sons-mesures.test.ts` | Scans every source of `src/services/`: narrowing it would weaken what it proves. |
| `src/services/swn/catalogue-aspects.test.ts` | Scans every source of `src/`: narrowing it would weaken what it proves. |
| `src/services/swn/catalogue-combat.test.ts` | Scans every source of `src/`: narrowing it would weaken what it proves. |
| `src/services/swn/catalogue-seance.test.ts` | Scans every source of `src/`: narrowing it would weaken what it proves. |
| `src/services/swn/catalogue-vaisseaux.test.ts` | Scans every source of `src/`: narrowing it would weaken what it proves. |
| `src/services/swn/ecriture-carte.test.ts` | Scans every source of `src/`: narrowing it would weaken what it proves. |
| `src/services/swn/ecriture-elements.test.ts` | Scans every source of `src/`: narrowing it would weaken what it proves. |
| `src/services/swn/ecriture-systeme.test.ts` | Scans every source of `src/`: narrowing it would weaken what it proves. |
| `src/services/swn/elements-amas-serveur.test.ts` | Seeds the whole stub world: imports `src/bouchon/depart.ts`. |
| `src/services/swn/illustration-bornes.test.ts` | Seeds the whole stub world: imports `src/bouchon/depart.ts`. |
| `src/services/swn/illustration-fiche.test.ts` | Scans `src/services/swn/` and `src/outils/swn/`, which hold the tests of the star map. |
| `src/services/swn/lisibilite.test.ts` | Scans every source of `src/services/`: narrowing it would weaken what it proves. |
| `src/services/swn/personnages.test.ts` | It names a folder that holds `src/app-socle.test.ts`. |
| `src/services/swn/reglages.test.ts` | Scans every source of `src/`: narrowing it would weaken what it proves. |
| `src/services/swn/table-personnages.test.ts` | Scans every source of `src/`: no file outside the module `swn` names the adaptor. |
| `src/services/swn/table-vaisseaux.test.ts` | Scans every source of `src/`: narrowing it would weaken what it proves. |
| `src/services/table/journal.test.ts` | Scans every source of `src/services/table/`: narrowing it would weaken what it proves. |
| `src/services/table/seances.test.ts` | It names a folder that holds `src/services/table/elements.test.ts`: it reads every service of the session to say who writes each table. |
| `src/wasm/battlemap-regles.test.ts` | Scans every source of `src/` and `frontend/src/`. |
| `src/wasm/coeur.test.ts` | Serves the built application: every change of the build chooses it. |
| `src/wasm/essai-construite.test.ts` | Serves the built application: every change of the build chooses it. |
| `src/wasm/essai-hors-production.test.ts` | Serves the built application: every change of the build chooses it. |
| `src/wasm/exemple.test.ts` | Serves the built application: every change of the build chooses it. |
| `src/wasm/image.test.ts` | Serves the built application: every change of the build chooses it. |
| `src/wasm/rendu.test.ts` | Serves the built application: every change of the build chooses it. |
| `src/wasm/scripts.test.ts` | Serves the built application: every change of the build chooses it. |
| `src/wasm/verifier.test.ts` | Serves the built application: every change of the build chooses it. |
