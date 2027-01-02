# Importing characters with a script

A GM's script brings a catalogue, then characters, into an universe through the import API (kanevas-personnages-import, B-186, P-56). No screen is involved.

## Token

Create an API token for the universe as the GM, in the « Créer un jeton » box of the tokens screen (E-23): tick the tool `swn/personnages` and leave the content permission off (tick it too, or make a second token, if the script also pushes the images and the sheets; one token may carry both). In stub mode the tool is already on for « Éneria d'essai » (universe 5), but no stub token is seeded for it: create one there as `mira` or `antor`; the `$B` of the example then reads `http://localhost:3001/api/v1/univers/5` (the port of « Without Authelia: stub mode »). The token's access is the lesser of its own and the account's **current** role: if the account is no longer a GM when the request arrives, the answer is 403 `refuse` and nothing is written or counted. A content token or a token of another tool (`swn/vaisseaux`) gets 401 `jeton_invalide` and opens no batch. Another universe is 404.

## Order

1. Open a batch: `POST /api/v1/univers/:id/lots?outil=swn/personnages`.
2. Push the catalogue, **before** the characters: `PUT /api/v1/univers/:id/outils/swn/personnages/catalogue?niveau=univers&lot=N` with a file `{ "catalogue": "swn/personnages", "version": "…", "<nature>": [ … ] }`. Nine natures: `competences`, `origines`, `classes`, `talents`, `disciplines`, `techniques`, `equipement`, `especes`, `progression`. The last has one element, `{ "cle": "progression", "nom": "…", "donnees": { "table_xp": […], "xp_par_niveau_suivant": …, "cout_competence": […], "cout_attribut_table": […], "niveaux_talents": […] } }`, all five fields required ([personnages.md](personnages.md), « The level progression »); without it at the system's or the universe's level, every character is refused. The answer counts `ajoutes`, `modifies`, `inchanges`, `refuses` per nature; a faulty element is refused with its key and its field. Pushed again, a catalogue counts « 0 ajouté, 0 modifié ». What an object says of its price and of a mod (`prix`, `categorie`, `cible`, `sans_mod`): `AD-personnages-equiper-3` in [personnages-equiper.md](personnages-equiper.md).
3. Only if the characters name a `portrait` or a `fiche`: push those images and sheets first (« An element » below).
4. Push the characters: `PUT /api/v1/univers/:id/outils/swn/personnages/personnages?lot=N`.
5. Close the batch: `POST …/lots/N/clore`.

`/api/import/v1` is an alias of `/api/v1`: same handlers. `?lot=` is optional; without it the refusals leave no trace. A closed batch answers 409 `lot_clos`; a batch opened for another tool, 400 `invalide`. A disabled tool answers like an unknown path (404).

## An element

`{ "personnages": [ … ] }`, 100 elements at most (more is a 400 before any write; an unknown key of the body too). One element:

- `cle` — the character's own key (a letter at least, not digits only); the import names a character by it;
- `histoire` — the history, version 1, as in [personnages.md](personnages.md) (`swn_personnages`): `identite {nom, notes}`, `classe`, `partielles`, `creation` (a whole creation, or `methode: "import"` with its `instantane`), `niveaux` (20 at most), `equipement` (200 lines at most, each with a `ligne` below `ligne_suivante`);
- `xp`, `credits` — integers ≥ 0, default 0;
- `etat_jeu` — optional, the state of play, laid down at creation only;
- `portrait` — optional, the **key of a file** of the media library (the `:cle` it was pushed under by `PUT /fichiers/:cle`, for example `img:_images/maelle.png`), an image;
- `fiche` — optional, the reference of a **sheet of type `personnage`** of the universe: its key, a former key, or its id, resolved like every sheet reference of the API.

Push the images (`PUT /api/v1/univers/:id/fichiers/:cle`) and the sheets (`PUT …/fiches/:cle`) **before** the characters, with a token that has the content permission ([api/import.md](../api/import.md), « Files »), outside the characters' batch: an unknown reference is refused, never kept waiting. The import does not change the file's visibility: push the image with the visibility `joueurs`, or a player sees the initials in the list and on the character's page (the session table shows the character's own portrait to everyone, whatever the file's visibility).

Inside `histoire`, a prototype file's `identite.joueur`, `espece`, `monde`, `employeur`, `historique_libelle` and `portrait` are **ignored**, not refused: that `portrait` is a path of the prototype, the one the import reads is the element's own `portrait`, beside `cle`. Any other unknown field is refused with its name.

| Refused element | `champ` | `raison` |
|---|---|---|
| a `portrait` that is not a non-empty text (`null` included) | `portrait` | « Une clé de fichier est attendue. » |
| no file of the universe has this key | `portrait` | « Fichier inconnu : « img:_images/maelle.png ». » |
| the file is not an image | `portrait` | « Ce fichier n'est pas une image : « … ». » |
| a `fiche` that is not a non-empty text | `fiche` | « Une clé de fiche de la base est attendue. » |
| no sheet of the universe answers this reference | `fiche` | « Fiche de la base inconnue : « maelle ». » |
| the sheet has another type | `fiche` | « Cette fiche de la base n'est pas un personnage : « … ». » |
| another character already holds the sheet | `fiche` | « Cette fiche de la base est déjà reliée à un autre personnage : « … ». » |

A character is created « without player »; without `fiche` it has no sheet. Linking the player is done in Kanevas.

## Counters and refusals

The answer is `{ natures: { personnages: { creees, mises_a_jour, inchangees, refusees } }, refus: [{ cle, champ, raison }], refusTotal, avertissements: [{ cle, champ, raison }] }`; with a batch the same counters, one entry per refusal and one per warning enter the batch's report (« Accès par API », E-18, lists it among the warnings: the character's key, « personnages », then « champ `portrait` : Portrait gardé : il a été choisi à l'écran. »; a warning changes none of the four counters of the characters; the batch's row counts it, « 1 avertissement »). An element is checked whole, the calculation included, before anything is written: a refused one leaves nothing (for example an unknown skill of the catalogue is refused with its path under `histoire`), and the others of the request go through.

## Replaying

The key finds the character. Equal history, `xp` and `credits`: nothing is computed and `etat_jeu` is untouched; the element counts `inchangees`, or `mises_a_jour` when its `portrait` or its `fiche` was laid down. Different: `mises_a_jour` only if the stored levels are a prefix of the file's and the XP does not go down; otherwise it is refused (`histoire.niveaux`, `xp`) — the import never removes what was gained in Kanevas. The state of play, the player and the `libre` flag are never touched by a replay.

**`portrait` and `fiche` on a replay.** Absent from the element: the stored one stays, without a word. Present, each is compared with what the character holds and with what **the last import laid down**:

| The character holds | The import | The report |
|---|---|---|
| the file's value already | changes nothing, but records it as laid down by the import: a later value of the file replaces it | nothing |
| nothing, and the last import laid nothing down either | lays it down | counted `mises_a_jour` |
| what the last import laid down | replaces it | counted `mises_a_jour` |
| something else, chosen on the screen | **keeps it** | warning « Portrait gardé : il a été choisi à l'écran. » / « Fiche de la base gardée : elle a été reliée à l'écran. » |
| nothing, though the last import had laid one down: it was taken off on the screen | **keeps it empty** | warning « Portrait laissé vide : il a été retiré à l'écran. » / « Fiche de la base laissée vide : elle a été déliée à l'écran. » |

The warning (`champ` `portrait` or `fiche`) comes back at each replay as long as the two differ; the rest of the element goes through. To hand the choice back to the script, put on the screen the image (or the sheet) the file names. A file or a sheet deleted from the universe counts as none, and what the last import laid down goes with it if it was the deleted one: once the file names a key that exists (the image or the sheet pushed again, or another one), the replay lays it down (second line); a file that still names the deleted key has its whole element refused (« Fichier inconnu », « Fiche de la base inconnue »). If instead the deleted one had been chosen on the screen over a value the import laid down, which still exists, the character reads as emptied on the screen (last line). A character that already had a portrait before this field existed counts as chosen on the screen. An element whose history is refused is refused whole: its portrait is not laid down either.

## Example

Invented data, no text of any rulebook: `src/outils/swn/exemples/catalogue-essai-personnages.json` then `personnages-essai.json` (two characters: one created whole with a gained level and an equipment line with its state of play, one from an imported base with a level after it).

```sh
B=https://kanevas.example/api/v1/univers/5 ; H="authorization: Bearer $TOKEN"
LOT=$(curl -s -X POST -H "$H" "$B/lots?outil=swn/personnages" | jq .lotId)
curl -s -X PUT -H "$H" -H 'content-type: application/json' --data @src/outils/swn/exemples/catalogue-essai-personnages.json "$B/outils/swn/personnages/catalogue?niveau=univers&lot=$LOT"
curl -s -X PUT -H "$H" -H 'content-type: application/json' --data @src/outils/swn/exemples/personnages-essai.json "$B/outils/swn/personnages/personnages?lot=$LOT"
```

First run: 2 `creees`; the same again: 2 `inchangees`.
