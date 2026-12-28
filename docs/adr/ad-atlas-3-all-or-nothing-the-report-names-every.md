# AD-atlas-3 — All or nothing, the report names every path; idempotent, never overwriting

## Status

In force.

## Context

See the Decision.

## Decision

One request is one transaction (AD-145, P-25: « nothing is half written »). Validation of the shape and bounds comes first, **before the transaction**: it collects every refusal (path `corps[2].lunes[0].orbite`, field, reason; at most 1 000 kept, the rest only counted, as the galaxy's) and, if any, **writes nothing** and answers 200 `{appliquee: false, natures, refus, refusTotal}`; with `?lot=` the refusals enter the batch afterwards (`noterDansLot`, « refusée »), nothing else does. The application then runs in the transaction: for each item by `cle` in the order stars, bodies, moons, points, zones: no row → create through the `-edition` function, `version_importee = version` (the marks `cle` and `importee` travel in a separate `marques` argument given by the import, never in the entry: a screen's body cannot carry them); a row equal to the normalised item → « inchangée » (no write, `version` does not move); a row that differs and whose `version = version_importee` → update through the edition function, `version_importee = version`; a row that differs and was changed in Kanevas since (`version <> version_importee`) → refused `hors_synchro` (the galaxy's message « Modifié dans Kanevas depuis le dernier import. »), which, found during the application, **rolls the whole request back** and is reported like a validation refusal. An unknown `:cle` is such a refusal too, checked before the body is read, so it is the only refusal then (path `systeme`, code `systeme_inconnu`, 200 `appliquee: false`, counted in the batch); an unknown `:gid` is 404 `introuvable`, as the galaxy import. Absent items are never deleted, a body the file no longer lists stays. A second identical request is therefore all « inchangée ». The counters (`noterDansLot`) are the nature names added to the galaxy tool's declared list (`NATURES_GALAXIE`): `etoiles`, `corps` (planets and moons), `points`, `formations`, and `systemes` for the change of `transition` alone; `appliquee: true` carries the same shape. The acting account is the token's, the GM guard and the written values are those of the screen's functions (the actor never has more rights than the screen's GM). Write side-effects of the screen (the recalculation proposal of the document, `apresEcriture`) are called once per request.

## Rejected options

per-item savepoints as the galaxy import — a half-taken system (a planet without its moons) is the failure P-25 forbids.

## Consequences

The rule is written in the page of the spatial map that cites this decision.
