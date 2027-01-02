# Map recipes

Hand-run checks, in stub mode ([« Stub mode »](../socle/exploitation.md#stub-mode)). Commands are run from the root of the repository. On a fresh clone, run `npm ci && npm run build:wasm` once first (`build:wasm` needs Rust, [rust.md](../socle/rust.md)). The default server is `npm run build && rm -f /tmp/k.db* && PORT=3055 DB_PATH=/tmp/k.db KANEVAS_STUB=1 node dist/server.js`: fresh seeded database, `http://localhost:3055`, stopped with Ctrl-C. The ids in these recipes are those of a fresh seed.

## Maps import recipe

B-112, B-88, B-89, AD-142, AD-143, E-5, E-9, E-11, E-18. Fresh seeded database. `JETON` and `B` are those of the [API access recipe](../api/recipes.md#api-access-recipe):

```bash
JETON=kvs_bouchon_essai_Hq7Zr2LmX9cVt4Wd8KpNb3YsJf6Ga0Ue   # the stub token, or the one created on E-23
B=http://localhost:3055/api/v1/univers/4                    # « Essai Kanka »; key or id, no trailing slash
```

`LOT` is the `lotId` answered by `curl -X POST -H "Authorization: Bearer $JETON" $B/lots`, and `lieu:port-sel` is created by the `PUT` of that recipe. `PUT $B/cartes/<key>?lot=$LOT` is a multipart form whose fields (`titre`, `visible`, `fiche` = origin key of a sheet, `texte` = Markdown, possibly with a `:::mj` block) come **before** the `fond` file part; the `titre` is required on every `PUT`, replay included; any other field left out leaves the map's value, an empty `fiche` detaches it, and a new map starts hidden. The code is `src/services/import-cartes.ts` (`assurerCarte`, the only importer of maps; the map model and the background are `services/cartes.ts` and `stockage.ts`).
```bash
curl -X PUT -H "Authorization: Bearer $JETON" -F titre='Port-Sel, vue du large' -F visible=true -F fiche=lieu:port-sel \
  -F texte='Le port.' -F fond=@/chemin/vers/carte.png "$B/cartes/port-sel?lot=$LOT"   # answers `etat` creee and `empreinte`
curl -X PUT -H "Authorization: Bearer $JETON" -F titre='Port-Sel, vue du large' "$B/cartes/port-sel?lot=$LOT"      # replay without `fond`: `inchangee`, the background stays
```
In the browser as `lea` (player), « Port-Sel » shows a « Cartes » block with the map and its text without the GM block; as `antor`, E-11 changes the text and the attached sheet, and E-18 counts « cartes » for the batch. A background above `fichiers_max_mo` (formerly `fond_carte_max_mo`) (75 MB by default) is a 413 `fond_trop_lourd` with the limit; as the instance admin raise it on E-5 « Limites » (1 to 500 MB), then the same request passes. An unknown sheet key, a text over 5 000 characters or a missing title is a 400 and counts « 1 refusée »; `If-Match` / `If-None-Match: *` hold as on a sheet (412). The migration is `0041-cartes-rattachement.sql`.

## Maps recipe

The seed contains only a graph, « Carte de la côte », not visible to players, and no illustrated map. As « antor », open « Cartes » in « Lame d'Ébène », create « La ville de Brume » (illustrated map, with a background image), add a sheet, then « Rendre visible »; sign back in as « lea »: the map is in her list, with only tokens of sheets she can read. A graph is created the same way (form « Graphe »). Antor's Player mode shows what Léa sees.
