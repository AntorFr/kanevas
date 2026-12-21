# AD-121 — Session reports and relations through the import API

Status: in force for session reports and relations; campaigns and scenarios go through the sheets route (AD-125).

## Context

The import must carry session reports (which need an adventure) and relations between sections and sheets without a second write path.

## Decision

- A session report is `type: compte_rendu` on `PUT /fiches/:cle`. Its `campagne` (the origin key of an adventure sheet of the universe) is **required**: absent or unknown, the sheet is refused (400 `invalide`, `champ: campagne`, « campagne inconnue : <clé> »), nothing is written, the batch counts a refusal.
- Creation goes through the single creation function of reports (AD-61), the actor being the token's GM, hence no author; the first imported section becomes the initial « Compte-rendu » section, the next ones are ordinary sections.
- A replay with another `campagne` key moves the report to that adventure (id, relations and links stay); a key that is no adventure of the universe is a counted refusal. `creeLe` acts at creation only; a replay with a different value warns.
- `POST /fiches/:cle/relations` ensures each entry through the existing relation function: `auto_relation` and `limite_relations` are counted refusals with their code, `relation_existante` is `inchangee`, an entry with an unknown section or target yields a warning. One transaction per entry, never per request: a refusal does not cancel its neighbours.

## Rejected options

- A campaign created implicitly by a report: the script pushes adventures first.
- An original-date column: `cree_le` serves.

## Consequences

The response of the relations route is an array of `{section, cible, type, etat, avertissements}` with `id` on creation and `code` / `raison` on refusal. See `docs/systemes/api/import.md`.
