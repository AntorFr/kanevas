# AD-cr-aventure-2 — The import compares and writes the adventure like a header field

Status: in force.

## Context

The import carries the origin key of a report's adventure (`campagne`).

## Decision

The adventure is compared and written like a header field (B-47): sent and different, it is written through AD-cr-aventure-1 and counted in the batch; not sent, it is left; an unknown key or one that is not an adventure is refused before the transaction (`invalide`, `champ: campagne`, « campagne inconnue : <clé> »). The header fingerprint (AD-139) holds `campagne_id`, so a change of adventure is a change of header.

## Rejected options

A warning « campagne non modifiable, ignorée »: the import writes what it carries.

## Consequences

The export (`GET /export`) gives the new adventure of a moved report with no work of its own.
