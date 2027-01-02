# API recipes

Hand-run checks of the token API, in stub mode ([« Stub mode »](../socle/exploitation.md#stub-mode)). Commands are run from the root of the repository.

## API access recipe

Start the stub on a fresh database: `npm ci && npm run build:wasm && npm run build && rm -f /tmp/k.db* && PORT=3055 DB_PATH=/tmp/k.db KANEVAS_STUB=1 node dist/server.js` (`build:wasm` needs Rust, `docs/systemes/socle/rust.md`). (« Essai Kanka » is seeded: Antor GM, Léa player, and a « Jeton du bouchon » with fixed value `JETON_BOUCHON`, `src/bouchon/depart.ts`).

As `antor`, account menu ▸ « Mes jetons d'API » (E-23): create a token (one account-wide token, « all universes » or a list with read / read + write per universe), displayed only once; a read-only token gets 403 `lecture_seule` on any write; the instance admin lists and revokes tokens in E-5 « Jetons d'API ». E-18 (« Essai Kanka » ▸ « Accès par API ») keeps the batches and the base address. With it (or the stub token), the import API (AD-103, AD-104), on a fresh database (« Essai Kanka » is the 4th seeded universe, id 4; with `KANEVAS_SANS_SEMIS=1` neither it nor the stub token exists: create a universe and a token, the key is in the base address copyable on E-18):
```bash
JETON=kvs_bouchon_essai_Hq7Zr2LmX9cVt4Wd8KpNb3YsJf6Ga0Ue   # the stub token, or the one created on E-23
B=http://localhost:3055/api/v1/univers/4          # (key or id; the old prefix /api/import/v1/univers/4 is an alias of the same routes) no trailing slash; port 3055 as in the command above (3001 for `npm start` without PORT)
curl -H "Authorization: Bearer $JETON" $B                        # the contract: types, limits
curl -X POST -H "Authorization: Bearer $JETON" $B/lots            # opens (or resumes) a batch; copy the `lotId` field of the JSON response
curl -X PUT -H "Authorization: Bearer $JETON" -H 'content-type: application/json' "$B/fiches/lieu:port-sel?lot=<lotId>" \
  -d '{"type":"lieu","titre":"Port-Sel","sections":[{"cle":"desc","titre":"Description","contenu":"Un port.\n\n:::mj\nTenu en sous-main.\n:::","joueursLisent":true},{"cle":"verite","titre":"Vérité","contenu":"…"}]}'
```

A GM-only section omits `joueursLisent`. Response `creee`, then `inchangee` on replay; E-18 shows the batches. As `lea` (same server, same port as `B`; `curl -c /tmp/j -d compte=lea http://localhost:3055/connexion-bouchon`, then « `GET /api/univers/<id de l'univers>/fiches/<id rendu par le PUT>` » with `-b /tmp/j`), « Description » reads without « sous-main » (the GM block) and « Vérité » does not exist. Without `?lot=`, the write succeeds but no batch counts it. A field the endpoint does not handle is ignored without a warning, e.g. `fichiers` sent on the sheet instead of inside a section: nothing is attached, so put it in the section.

## Import sample acceptance

Start the stub application on a fresh database (`PORT=3055 DB_PATH=/tmp/k.db KANEVAS_STUB=1 npm start` after `npm ci && npm run build:wasm && npm run build`; the command below uses that port). « Essai Kanka » is universe 4 on a fresh
seed; the client needs no browser session, only that id and a token. In another terminal:

```bash
npm run import:echantillon -- http://localhost:3055 4 <token>
```

Use the public stub token `kvs_bouchon_essai_Hq7Zr2LmX9cVt4Wd8KpNb3YsJf6Ga0Ue` (`JETON_BOUCHON` in `src/bouchon/depart.ts`) or create a token in
« Mes jetons d'API » (E-23, from the account menu). The standalone client sends files, parent-first sheets (15 in the sample: 11 ordinary sheets plus the 2 campaigns and 2 scenarios, which are `aventure` sheets),
relations in a batch, closes it, and prints the counters and warning reasons. Note: in the import, the `campagne` field of a report names *any* adventure sheet (campaign or scenario) by its origin key; « Campagne » as a sub-type is only a label.
Tokens are passed as arguments and never written to disk. The sample comes from Éneria;
its source mapping and neutral JSON format are documented in `src/bouchon/echantillon/README.md`.
The database must be fresh (delete the file first) and the port free (`EADDRINUSE` shows only in the server log, and the client then talks to whatever else listens there): on a used base the first run reads like a replay. First run: 15 sheets (11 ordinary ones, and 4 `aventure` sheets for the campaigns and scenarios), 3 files and 3 relations created, one unknown-target
warning (the relation probe from `personnage:tenny-balla` to `lieu:absent`), zero refusals. The summary line « liens et références en attente : 2 » counts the whole universe: Nyx, plus the link already waiting in the stub seed. Rerun the command: no creations, 15 unchanged sheets. In E-13, check
April 18, March 3, February 10, 2021, newest first. In Éneria Prime, Base Éneria-1 resolves
and Nyx stays « en attente »; player mode hides the GM paragraph and image, the base and
Obscura, including in search. In « Aventures », open the campaign « Éneria », then its 60,000-character scenario (section « Scénario », GM only), and follow its
Éneria Prime link. The sample sends explicit adventure statuses: Éneria « En préparation »,
Prélude « Terminée », the long scenario « Prête » and the arrival scenario « Terminée ». Change
Éneria to « En cours » from its sheet’s status menu, then replay: the sample's status wins (« En préparation »), as the script's word is final on a replay (B-48 is retired); a script that must not
overwrite what was edited sends `If-Match` (see the [targeted writes recipe](#targeted-writes-recipe)). In E-18, the batch counts all four
adventures in « Fiches : 15 créées », with no campaign or scenario counter. The import base
(`GET /api/import/v1/univers/4`) lists the supported `statuts`; an omitted status defaults to
`en_preparation` at creation and leaves an existing status alone on replay.

To exercise incremental replay, copy the sample JSON **within its directory** (file paths are
relative to it), append a sheet with a fresh `cle`, then pass that JSON path as a fourth argument:
one created sheet and fifteen unchanged. Use the original file again for the baseline replay.
For the refusal case (one refusal, reason names the missing campaign, exit status 1):

```bash
npm run import:echantillon -- http://localhost:3055 4 <token> src/bouchon/echantillon/refus.json
```

Finally delete « Essai Kanka » in E-14, create a fresh universe and a token in E-23 that reaches it (the stub token only reaches « Essai Kanka »), and run
the original command with their id and token: the first-run counts must match. The stub
token's only access was the deleted universe, so it cannot reach the new one.

## Reads by token

Reads with a token (`$JETON` and `$B` of the [API access recipe](#api-access-recipe); B-80, B-81, B-90, B-91; the account's rights, a thousand per page, `suivant` is the next `?apres=`, no total): `curl -H "Authorization: Bearer $JETON" "$B/fiches?depuis=2026-01-01T00:00:00Z"` lists id, key, origin (`creee_via`), type, title, `empreinte`, `empreinte_entete`, `modifie_le`; `$B/fiches/lieu:anse-aux-sels` (the seeded sheet of « Essai Kanka »; `lieu:port-sel` exists only in universe 1 or after the import `PUT` of that recipe; a key or a former key, answered under the current key) and `$B/fiches/id/<id>` read one sheet in import form with a fingerprint per section, relation and header (the list is snake_case, the sheet camelCase: `creeeVia`, `modifieLe`, `empreinteEntete`; the fields are in `src/services/lecture-api.ts`); `$B/fichiers`, `$B/fichiers/<key or id>/contenu` (the bytes) and `$B/cartes` read the library and the maps. Two reads of an unchanged sheet give the same `empreinte`; a GM token reads the Markdown source, a player's the public text. A `PUT` of a file without `visibilite` keeps the visibility Kanevas holds.

## Export recipe

Export of the whole universe in one call (B-92, B-93, AD-148, detail AD-export-1; same token and `$B` as the [API access recipe](#api-access-recipe), `services/export.ts`, route in `routes/import.ts`): `curl -H "Authorization: Bearer $JETON" $B/export` answers `200 application/x-ndjson`, one JSON object per line: `entete` (universe, key, `genere_le`, `depuis`, the counts), every `fiche` (the read form of `$B/fiches/<key>`, fingerprints included), every `fichier` and `carte`, then `{"type":"fin","lignes":N}` — a stream without that line was cut. The stream reads one snapshot: a write made meanwhile is not in it. `?depuis=<ISO date>` keeps the sheets whose `modifie_le` is at or after it (files and maps are always all listed; a false alarm is possible, a miss is not); `?empreintes=1` gives the fingerprint list alone; a bad date is 400 `invalide` before any byte. The bytes of a file are never in the stream: `$B/fichiers/<key>/contenu`. In the seeded « Essai Kanka » (universe 4, one sheet) the stream is 3 lines: header, `lieu:anse-aux-sels`, `fin`. If port 3055 is already taken the server fails with `EADDRINUSE` and the `curl` reaches whatever else listens there: check the server log first.

## Targeted writes recipe

(B-107 to B-111, AD-138, AD-140, AD-146, E-18). Stub on a fresh seeded database as in the [API access recipe](#api-access-recipe), which defines `JETON` and `B`; open a batch (`POST $B/lots`, copy `lotId` into `LOT`) and create `lieu:port-sel` with the `PUT` shown there. The writes below take `?lot=$LOT` to be counted in E-18.
```bash
curl -H "Authorization: Bearer $JETON" $B/fiches/lieu:port-sel          # read: note `empreinteEntete` and each section's `empreinte`
curl -X PATCH -H "Authorization: Bearer $JETON" -H 'content-type: application/json' -H 'If-Match: "<empreinteEntete>"' \
  -d '{"titre":"Port-Sel (rebâti)"}' "$B/fiches/lieu:port-sel?lot=$LOT"  # 200; answers `empreinte` (the sheet's) and `empreinteEnTete`
```
The `PATCH` changes only the title; sections and relations are untouched. Change the title in the browser, then send the same request with the old fingerprint: 412 `empreinte_perimee`, nothing written, and E-18 unfolds « modifiée depuis la lecture » for the batch; without `If-Match` the write passes. `PUT $B/fiches/lieu:port-sel/sections/verite` (`{titre, contenu, joueursLisent, joueursEcrivent}`, `If-Match` = the section's `empreinte`) writes one section and answers `empreinte` (the section's) and `empreinteFiche`; `DELETE` removes it with its relations (the files stay in the library); a section managed by a tool is a 403 `section_geree`. `PATCH $B/relations/<id>` (`nature`, `qualificatif`) and `DELETE $B/relations/<id>` act on one relation (its `id` is in the answer of `POST $B/fiches/<key>/relations`). A full `PUT /fiches/<key or former key>` rewrites what it carries and removes nothing it does not name; `If-None-Match: *` makes it a creation only (412 on an existing sheet). The same two headers hold on `PUT /fichiers/<key>`. Error messages are in French (the interface language), the documentation in English.

## Tokens without a browser

A token can also be created without the browser, with a session cookie (as `antor`: `curl -c /tmp/j -d compte=antor http://localhost:3055/connexion-bouchon`, then `-b /tmp/j`): `POST /api/compte/jetons` with `{"nom":"Script","dureeJours":30,"acces":{"tous":true,"niveauTous":"lecture"}}` (every universe, read) or `{"nom":"Script","dureeJours":30,"acces":{"tous":false,"univers":[{"universId":4,"niveau":"ecriture"}]}}` (a list; `niveau` is `lecture` or `ecriture`, and `niveauTous` may also be `administrateur` for an instance administrator's session with `tous` true and no system — any other session gets 403 `niveau_insuffisant`; such a token opens `/api/v1/instance/…` (the [sound administration](../sons/recipes.md#sound-administration-recipe)), its guard is proved by `src/routes/jeton-administrateur.test.ts`, AD-jeton-admin-1; `dureeJours` is 7, 30, 90 or 365); the value `kvs_…` comes back once, in `valeur`. The permissions change afterwards with `PATCH /api/compte/jetons/<jid>` (`/api/instance/jetons/<jid>` for the admin): `{"contenu":true,"outils":["swn/galaxie"]}` (always both keys, the whole wanted set; `acces` is optional and keeps the accesses when absent); the value, name and expiry stay the same.

## Relations recipe

(`POST /fiches/:cle/relations`, `kanevas-fiches-liees-natures`, AD-134; the body is a bare JSON list of entries, `:cle` is the source sheet, `section` the origin key of one of its sections, `cible` the key of the target sheet; both sheets must already exist and are not in the stub seed (push them with `PUT /fiches/:cle` first, in an open batch, with the same body shape as in the [API access recipe](#api-access-recipe) — `type`, `titre`, one section —; a missing source sheet answers 404 « Page introuvable. », the target `lieu:port-sel` of that recipe and a `personnage:tenny-balla` with a section keyed `description`); an unknown target answers `etat: ignoree` with the warning « cible inconnue : <clé> », nothing written; the batch routes are `POST $B/lots`, `POST $B/lots/<lotId>/clore` and `GET $B/lots/<lotId>`; example: `curl -X POST -H "Authorization: Bearer $JETON" -H 'content-type: application/json' "$B/fiches/personnage:tenny-balla/relations?lot=<lotId>" -d '[{"section":"description","cible":"lieu:port-sel","nature":"se_situe","qualificatif":"explore"}]'`): each entry reads `{section, cible, nature?, qualificatif?}`. `nature` is one of `se_situe`, `membre`, `detient`, `allie`, `ennemi` (the closed list of `src/services/natures.ts`; the route `GET /api/univers/:id/natures` answers a session, not an import token); `qualificatif` (1 to 80 characters) is optional with a nature and required without one (a free relation). An unknown nature or one that does not fit the two sheet types answers `refusee`, `code: nature_incompatible`, `champ: nature`, counted « 1 refusée » in the batch, nothing written. `type` is **deprecated**: alone, it is read as `qualificatif` and the answer carries the warning « type est déprécié, utilisez qualificatif » (not counted in the batch); with `qualificatif` it is a refusal (`code: invalide`, no `champ`). A replay answers `inchangee`. `PUT /fiches/:cle` accepts `"type":"famille"`. The routes of the token API are listed in [API](../api.md#routes). Unhandled fields are ignored without a warning (`parent` (origin key) is handled, see « Tree recipe » in `docs/systemes/fiches/recipes.md`; `alias` and `etiquettes` are written, see « Search recipe » in `docs/systemes/fiches/recipes.md`). A `compte_rendu` is accepted with a known `campagne` (origin key); without it, or with an unknown key, it is refused (400, `champ: campagne`). Content is rendered as Markdown (AD-95); content containing `:::mj … :::` produces the same GM block as the screen (AD-114).

## File import recipe

(« the script » is the external import script that calls this API, kept outside this repository): with `$JETON` and `$B` from the [API access recipe](#api-access-recipe) (redefine `B` with the port the server was started on, e.g. `B=http://localhost:3055/api/import/v1/univers/4` for the port 3055 of that recipe; close any open batch first, or `POST $B/lots` resumes it), open a batch (`LOT=$(curl -s -X POST -H "Authorization: Bearer $JETON" $B/lots | node -pe 'JSON.parse(require("fs").readFileSync(0)).lotId')`; or copy the `lotId` by hand), make a small PDF (`printf '%%PDF-1.4\n' > tarifs.pdf` is enough; any real PDF works), then send `curl -X PUT -H "Authorization: Bearer $JETON" -F "nom=Tarifs du port" -F "fichier=@tarifs.pdf" "$B/fichiers/doc:tarifs?lot=$LOT"` (`nom` is required, a missing one is a 400). A closed batch refuses any further `PUT` (409 `lot_clos`). The response is `creee`; close the batch with `POST $B/lots/<lotId>/clore`. Replaying in a new batch returns `inchangee`; replacing the bytes returns `mise_a_jour`. Add `-F "visibilite=mj"` before `fichier` for GM-only files. Change the name or visibility on E-19, then replay: the script's name is written back, and so is its visibility when it sends one (B-48 is retired), with no warning. An empty file returns 400 with `champ: fichier`, counted as refused; a revoked token returns 401. `GET $B` exposes `limites.fichiersJointsParSection: 100`.

## File references recipe

(`kanevas-fichiers-references`): with the `$JETON`, `$B` and batch of the [file import recipe](#file-import-recipe), push a sheet first with `"illustration": "img:plan"`, `"fichiers": ["doc:tarifs"]` in a section, or `![](fichier:cle:img:quais)` in a text. Files not sent yet leave the sheet `creee` with one warning per key and the references counted « en attente » at the batch closing; the GM sees « Fichier en attente d'import : « img:quais ». » on the sheet, a player nothing. `PUT $B/fichiers/img:quais` (an image, `-F "nom=Quais" -F "fichier=@quais.png"`: `nom` is required) and `PUT $B/fichiers/doc:tarifs` (a PDF, `-F "nom=Tarifs"`), sent like in the [file import recipe](#file-import-recipe), then resolve them without a new version; replaying everything returns `inchangee`/`inchangé`. An `illustration` naming a document is a 400 `pas_une_image`; more than 100 `fichiers` in a section is a 400 `invalide`.

## Parents import recipe

(continuation of « Tree recipe » in `docs/systemes/fiches/recipes.md`). Through the import API with the stub token (`JETON` and `B` from the [API access recipe](#api-access-recipe), with this server's port 3055: `B=http://localhost:3055/api/import/v1/univers/4`; these sheets belong to « Essai Kanka », distinct from « Les Docks » in « Lame d'Ébène » of the tree recipe; open a batch with `curl -X POST -H "Authorization: Bearer $JETON" $B/lots`, copy its `lotId`, then put `?lot=<lotId>` on each `PUT` and close the batch to get the counts): « `PUT $B/fiches/lieu:les-docks` » with body « `{"type":"lieu","titre":"Les Docks","parent":"lieu:port-sel-absent"}` » (`type` and `titre` are required) writes the sheet without a parent and returns the warning « parent lieu:port-sel-absent inconnu : parent laissé tel quel » (on closing, the batch counts waiting links and parents across the **whole universe**, not only that batch); the `PUT` of `lieu:port-sel-absent` then replaying « Les Docks » sets the parent (`mise_a_jour`); a parent changed by hand is put back by the replay, with no warning (an unknown or cyclic parent leaves the parent as it is and warns « parent … inconnu : parent laissé tel quel »).
