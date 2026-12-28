# Importing characters with a script

A GM's script brings a catalogue, then characters, into an universe through the import API (kanevas-personnages-import, B-186, P-56). No screen is involved.

## Token

Create an API token for the universe as the GM, in the « Créer un jeton » box of the tokens screen (E-23): tick the tool `swn/personnages` and leave the content permission off. In stub mode the tool is already on for « Éneria d'essai » (universe 5), but no stub token is seeded for it: create one there as `mira` or `antor`; the `$B` of the example then reads `http://localhost:3001/api/v1/univers/5` (the port of « Without Authelia: stub mode »). The token's access is the lesser of its own and the account's **current** role: if the account is no longer a GM when the request arrives, the answer is 403 `refuse` and nothing is written or counted. A content token or a token of another tool (`swn/vaisseaux`) gets 401 `jeton_invalide` and opens no batch. Another universe is 404.

## Order

1. Open a batch: `POST /api/v1/univers/:id/lots?outil=swn/personnages`.
2. Push the catalogue, **before** the characters: `PUT /api/v1/univers/:id/outils/swn/personnages/catalogue?niveau=univers&lot=N` with a file `{ "catalogue": "swn/personnages", "version": "…", "<nature>": [ … ] }`. Nine natures: `competences`, `origines`, `classes`, `talents`, `disciplines`, `techniques`, `equipement`, `especes`, `progression`. The last has one element, `{ "cle": "progression", "nom": "…", "donnees": { "table_xp": […], "xp_par_niveau_suivant": …, "cout_competence": […], "cout_attribut_table": […], "niveaux_talents": […] } }`, all five fields required ([personnages.md](personnages.md), « The level progression »); without it at the system's or the universe's level, every character is refused. The answer counts `ajoutes`, `modifies`, `inchanges`, `refuses` per nature; a faulty element is refused with its key and its field. Pushed again, a catalogue counts « 0 ajouté, 0 modifié ».
3. Push the characters: `PUT /api/v1/univers/:id/outils/swn/personnages/personnages?lot=N`.
4. Close the batch: `POST …/lots/N/clore`.

`/api/import/v1` is an alias of `/api/v1`: same handlers. `?lot=` is optional; without it the refusals leave no trace. A closed batch answers 409 `lot_clos`; a batch opened for another tool, 400 `invalide`. A disabled tool answers like an unknown path (404).

## An element

`{ "personnages": [ … ] }`, 100 elements at most (more is a 400 before any write; an unknown key of the body too). One element:

- `cle` — the character's own key (a letter at least, not digits only); the import names a character by it;
- `histoire` — the history, version 1, as in [personnages.md](personnages.md) (`swn_personnages`): `identite {nom, notes}`, `classe`, `partielles`, `creation` (a whole creation, or `methode: "import"` with its `instantane`), `niveaux` (20 at most), `equipement` (200 lines at most, each with a `ligne` below `ligne_suivante`);
- `xp`, `credits` — integers ≥ 0, default 0;
- `etat_jeu` — optional, the state of play, laid down at creation only.

A prototype file's `identite.joueur`, `espece`, `monde`, `employeur`, `historique_libelle` and `portrait` are **ignored**, not refused. Any other unknown field is refused with its name.

A character is created « without player » and without sheet; linking is done in Kanevas.

## Counters and refusals

The answer is `{ natures: { personnages: { creees, mises_a_jour, inchangees, refusees } }, refus: [{ cle, champ, raison }] }`; with a batch the same counters and one entry per refusal enter the batch's report. An element is checked whole, the calculation included, before anything is written: a refused one leaves nothing (for example an unknown skill of the catalogue is refused with its path under `histoire`), and the others of the request go through.

## Replaying

The key finds the character. Equal to what is stored (portrait and columns apart): `inchangees`, nothing computed or written, `etat_jeu` untouched. Different: `mises_a_jour` only if the stored levels are a prefix of the file's and the XP does not go down; otherwise it is refused (`histoire.niveaux`, `xp`) — the import never removes what was gained in Kanevas. The stored portrait, the state of play, the player and the `libre` flag are never touched by a replay.

## Example

Invented data, no text of any rulebook: `src/outils/swn/exemples/catalogue-essai-personnages.json` then `personnages-essai.json` (two characters: one created whole with a gained level and an equipment line with its state of play, one from an imported base with a level after it).

```sh
B=https://kanevas.example/api/v1/univers/5 ; H="authorization: Bearer $TOKEN"
LOT=$(curl -s -X POST -H "$H" "$B/lots?outil=swn/personnages" | jq .lotId)
curl -s -X PUT -H "$H" -H 'content-type: application/json' --data @src/outils/swn/exemples/catalogue-essai-personnages.json "$B/outils/swn/personnages/catalogue?niveau=univers&lot=$LOT"
curl -s -X PUT -H "$H" -H 'content-type: application/json' --data @src/outils/swn/exemples/personnages-essai.json "$B/outils/swn/personnages/personnages?lot=$LOT"
```

First run: 2 `creees`; the same again: 2 `inchangees`.
