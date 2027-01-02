# API

Access by token from outside the browser: the token API `/api/v1` (`routes/import.ts`, alias `/api/import/v1`), tokens (`services/jetons.ts`, levels, permissions, `niveauEffectif`), batches (`services/lots.ts`), the import of sheets, files and maps by key (`assurerFiche`, `assurerFichier`), the reads, fingerprints, targeted writes and export that make Kanevas the source of truth, the instance routes `/api/v1/instance/…`, and the screen E-18 « Accès par API ».

A script (an import from Kanka or Éneria's base, an agent) holds a token created by a member on E-23, reads and writes the universes the token reaches with its account's rights, and sees the result of an import in the batch report of E-18. The MCP door `/mcp` is the assistant's catalogue behind the same guard (assistant subsystem).

## Pages

| Page | Covers |
|---|---|
| [import](api/import.md) | the contract of the token API, `PUT` of sheets, files, relations and maps, batches, E-18, P-10 |
| [jetons](api/jetons.md) | tokens: accesses, permissions, the guard, the level Administrateur, E-23, the panel of E-5, P-11, P-jeton-unique-1 |
| [synchro](api/synchro.md) | reads, fingerprints, preconditions, targeted writes, export, the journey of an update from the base |
| [gestes-ecran](api/gestes-ecran.md) | the token door of every write route of the screens: the census, its form, its guard |
| [recipes](api/recipes.md) | hand-run recipes in stub mode: API access, import sample, reads, export, targeted writes, tokens, relations, files, parents |

## Needs

| Id | Need | Where |
|---|---|---|
| B-45 | any member creates a token (name, lifetime, universes), shown once | [jetons](api/jetons.md) |
| B-46 | the owner and the instance admin revoke; a GM has no gesture | [jetons](api/jetons.md) |
| B-47 | a replay by origin key creates, updates or leaves unchanged, with no duplicate | [import](api/import.md) |
| B-48 | retired: no protection of « what an import wrote »; the precondition does it (AD-138, AD-140) | [import](api/import.md) |
| B-49 | a GM reads the universe's batches on E-18 | [import](api/import.md) |
| B-50 | an imported sheet keeps its origin key and may carry its original creation date | [import](api/import.md) |
| B-90, B-91 | reads of the files and maps; a file's visibility is set at creation only | [synchro](api/synchro.md) |
| B-92 | a whole universe in one export call | [synchro](api/synchro.md) |
| B-94 | a member manages their own tokens on E-23 | [jetons](api/jetons.md) |
| B-95 | the instance admin sees, revokes and changes any token on E-5 | [jetons](api/jetons.md) |
| B-96 | everything a token writes is attributed to its account, naming the token | [jetons](api/jetons.md) |
| B-105, B-106 | the list of sheets and one sheet in import form, with fingerprints | [synchro](api/synchro.md) |
| B-107, B-108, B-109 | targeted writes: header fields, one section, one relation | [synchro](api/synchro.md) |
| B-110, B-111 | the precondition; nothing is removed by omission | [synchro](api/synchro.md) |
| B-jeton-1, B-jeton-2 | cumulable permissions, editable after creation | [jetons](api/jetons.md) |
| B-jeton-admin-1 | the level Administrateur, for the instance routes | [jetons](api/jetons.md) |
| B-sans-systeme-2 | the token box offers only what the chosen universes admit, and shows the server's refusal | [jetons](api/jetons.md) |
| B-gestes-ecran-1, B-gestes-ecran-2 | every write route of the screens has a token door, a written exception or a known gap; a new one without fails a test | [gestes-ecran](api/gestes-ecran.md) |

## Journeys

| Id | Journey | Where |
|---|---|---|
| P-10 | prepare then replay the Kanka import | [import](api/import.md) |
| P-11 | create and revoke an API token | [jetons](api/jetons.md) |
| P-jeton-unique-1 | one key for the galaxy and the sheets | [jetons](api/jetons.md) |
| P-sans-systeme-1 | a battle map in a universe without a system, then a token for it | [outils](outils.md) |
| — | change, share and cut a token (owner, admin) | [jetons](api/jetons.md) |
| — | bring Kanevas up to date from the base | [synchro](api/synchro.md) |

## Screens

| Id | Screen | Who | Where |
|---|---|---|---|
| E-18 | Accès par API: the universe's import batches | GM | [import](api/import.md) |
| E-23 | Mes jetons d'API: create, change, revoke one's tokens | every account | [jetons](api/jetons.md) |
| E-5 (panel) | « Jetons d'API »: every token of the instance | instance admin | [jetons](api/jetons.md) |

E-5 itself (administration) belongs to the root subsystem.

| Role | E-18 | E-23 | E-5 panel |
|---|---|---|---|
| GM | sees the batches | his own tokens | « Page introuvable. » |
| Player | « Page introuvable. » | his own tokens | « Page introuvable. » |
| GM in Player mode | as a Player | his own tokens | — |
| Instance admin | only as the GM of a universe | his own tokens; third level Administrateur | every token |

## Data

| Table | Holds | Written by |
|---|---|---|
| `jetons_api` | the token: owner, fingerprint of the value, expiry, revocation, last use, `tous`, `niveau_tous`, `contenu`, admin mark | `services/jetons.ts` |
| `jetons_univers` | the universes of a list, or the exceptions of « tous » | `services/jetons.ts` |
| `jetons_outils` | the tools a token may write | `services/jetons.ts` |
| `lots_import` | a batch: token, universe, opening, closing, counters per nature, warnings, pending, report (1,000 entries) | `services/lots.ts` |
| `fichiers_attente` | a file reference whose file is not yet there (`texte` \| `joint` \| `illustration`) | `services/fichiers.ts` |
| `comptes.admin_vu_le` | the time of the last sign-in as instance admin | `services/comptes.ts` (`poserEstampilleAdmin`) |

The model of tokens and batches is detailed in [jetons](api/jetons.md) and [import](api/import.md). An imported sheet's origin key is `fiches.cle`; a file's is `fichiers.cle_origine`.

## Invariants

1. The token is accepted **only** by the token routes (`/api/v1`, its alias `/api/import/v1`, `/mcp`); the session cookie is ignored there, and no other route reads `Authorization` (AD-103).
2. One hook guards the token routes: token, universe, token access, account role, then `lecture_seule`; an invalid token is the single 401 `jeton_invalide` and opens no batch; every out-of-reach universe is the same 404 (AD-jetons-1).
3. The effective right is the lesser of the token's level and the account's **current** role (AD-144).
4. Only `services/jetons.ts` and `services/lots.ts` read or write `jetons_api`, `jetons_univers`, `jetons_outils` and `lots_import`; write services count through `noterDansLot` (report capped at 1,000).
5. The clock of the token routes is `app.horloge()` (tests move it).
6. A write of the import calls the service of the screens' write (AD-2); `assurerFiche` (`services/import-fiches.ts`) composes `creerFiche`, `renommerFiche`, `changerTypeFiche` and the section services; `assurerFichier` (`services/fichiers.ts`) is the only writer of the media library besides `ajouterFichier`, and its visibility comes from the script at creation only.
7. Refusals are raised before the transaction (`ErreurService.champ`, sent as `champ` with code `invalide`).
8. The fingerprint is computed at read time; the precondition is checked in the write's transaction, after the rights (AD-139, AD-140).
9. A route of `/api/v1/instance/…` is registered through `app.routesInstance` with `config: { portee: 'instance' }`; the hook is its only guard (403 `niveau_insuffisant` unless a `tous` token of level `administrateur` whose account still is the admin); never a second guard in a route or a tool (AD-jeton-admin-1).
10. `comptes.admin_vu_le` is written only at a sign-in and read only by `estAdministrateurJeton`; a session never reads it.
11. No token value, hash or pasted code is returned, logged or relayed.
12. Every write route of the screens has one line in `docs/guides/gestes-api/lot-*.md`: a token door, an exception with its kind and reason, or a gap of the closed list (AD-gestes-ecran-1, AD-gestes-ecran-2).

## Routes

Token routes, under `/api/v1/univers/:u` (and the alias `/api/import/v1/univers/:id`), mounted by the parts `api` of `PARTIES` (`src/app.ts`) behind the guard of `routes/import.ts`:

| Family (`portee`) | Routes | Page |
|---|---|---|
| context | `GET /` | [import](api/import.md) |
| batches (`ouverture`, `lot`) | `POST /lots`, `GET /lots/:lid`, `POST /lots/:lid/clore` | [import](api/import.md) |
| writes (`contenu`) | `PUT`/`DELETE /fiches/:cle`, `POST /fiches/:cle/relations`, `PUT`/`DELETE /fichiers/:cle`, `PUT /cartes/:cle` | [import](api/import.md) |
| targeted writes (`contenu`) | `PATCH /fiches/:cle`, `PUT`/`DELETE /fiches/:cle/sections/:scle`, `PATCH`/`DELETE /relations/:rid` | [synchro](api/synchro.md) |
| reads (`contenu`) | `GET /fiches`, `/fiches/:cle`, `/fiches/id/:id`, `/fichiers`, `/fichiers/:cle/contenu`, `/cartes`, `/export`, `/historique` | [synchro](api/synchro.md) |
| tools (`outil`) | `…/outils/:module/:outil/…` (catalogue, galaxy, designs) | tools subsystem |
| instance (`instance`) | `/api/v1/instance/…` | [jetons](api/jetons.md) |

Session routes: `GET`/`POST /api/compte/jetons`, `PATCH`/`DELETE /api/compte/jetons/:jid`, `GET /api/instance/jetons`, `PATCH`/`DELETE /api/instance/jetons/:jid` (AD-149).

## Decisions

| Id | Decision | ADR | Status |
|---|---|---|---|
| AD-103 | **The API token** | `adr/ad-103-the-export-and-mcp.md` | in force |
| AD-104 | **The import API, generic and idempotent** | `adr/ad-104-the-import-api-generic-and-idempotent.md` | in force |
| AD-121 | **Session reports and relations through the import API** | `adr/ad-121-campaigns-scenarios-session-reports-and-relations-through.md` | in force |
| AD-125 | **The import pushes adventures through the sheets route** | `adr/ad-125-the-import-pushes-adventures-through-the-sheets.md` | in force |
| AD-138 | **Kanevas is the source of truth** | `adr/ad-138-kanevas-is-the-source-of-truth.md` | in force |
| AD-139 | **The fingerprint** | `adr/ad-139-the-fingerprint.md` | in force |
| AD-140 | **The precondition** | `adr/ad-140-the-precondition.md` | in force |
| AD-141 | **Targeted import writes** | `adr/ad-141-targeted-import-writes.md` | in force |
| AD-144 | **A token per account, reaching chosen universes** | `adr/ad-144-a-token-per-account-reaching-chosen-universes.md` | in force |
| AD-148 | **The export** | `adr/ad-148-the-export.md` | in force |
| AD-149 | **The token API: one prefix, and the session routes** | `adr/ad-149-the-token-api.md` | in force |
| AD-export-1 | **The shape of the export and its snapshot** | `adr/ad-export-1-the-shape-of-the-export-and-its.md` | in force |
| AD-jetons-1 | **The token guard: one hook, a request context** | `adr/ad-jetons-1-the-token-guard.md` | in force |
| AD-jeton-unique-1 | **One token, cumulable permissions** | `adr/ad-jeton-unique-1-one-token-cumulable-permissions.md` | in force |
| AD-sans-systeme-2 | **The token box knows every tool and greys by the server's rule; a refusal names its tools** | `adr/ad-sans-systeme-2-the-token-box-greys-by-the-servers-rule.md` | in force |
| AD-jeton-permissions-1 | **Permissions edited on the token, value untouched** | `adr/ad-jeton-permissions-1-permissions-edited-on-the-token-value-untouched.md` | in force |
| AD-jeton-admin-1 | **The level Administrateur of a token and the instance guard** | `adr/ad-jeton-admin-1-the-level-administrateur-of-a-token-and.md` | in force |
| AD-gestes-ecran-1 | **The census of the screen's write routes is documentation that a test reads** | `adr/ad-gestes-ecran-1-the-census-is-documentation-the-test-reads.md` | in force |
| AD-gestes-ecran-2 | **The list of known gaps is closed, an exception has a kind and a reason** | `adr/ad-gestes-ecran-2-the-list-of-gaps-is-closed.md` | in force |
