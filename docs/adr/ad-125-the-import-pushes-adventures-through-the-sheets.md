# AD-125 — The import pushes adventures through the sheets route

Status: in force.

## Context

Campaigns and scenarios are `aventure` sheets. A second import contract for them would drift from the sheets one.

## Decision

- `PUT /fiches/:cle` accepts `type: aventure` with `sousType`, `parent` (origin key), sections and `statut` (optional; `en_preparation` at creation; an omitted `statut` leaves the status alone on replay; any other value, or `statut` on another type, is 400 `invalide`).
- A session report keeps `campagne: <key>`, the key of the adventure it names (AD-121).
- There are no routes for campaigns and scenarios and no counters for them: the batch counts adventures among the sheets, and `GET /` says the types and limits.

## Rejected options

- Aliases of the old routes: a second path to write the same row, for a script that has one author.
- A generic `charge` field in the import: it would open the whole JSON to the script; `pj` and `statut` are named, validated fields.

## Consequences

One contract for every sheet type. See `docs/systemes/api/import.md`.
