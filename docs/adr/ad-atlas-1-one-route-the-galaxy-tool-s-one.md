# AD-atlas-1 — One route, the galaxy tool's, one request per system

## Status

In force.

## Context

See the Decision.

## Decision

`PUT /api/import/v1/univers/:id/outils/swn/galaxie/galaxies/:gid/systemes/:cle/atlas` (`config.portee: 'outil'`), beside the galaxy import (T-9): the token carries `swn/galaxie` and the creator is still a GM (`verifierJeton`); a content token opens nothing here (K-6), and no new kind of scope is created. The sentence « content scope only » of the plan is read as « no token of another tool, and no agent-only route »: the only tool token that opens it is the one that already writes the galaxy. `:cle` names a system of the galaxy **that already has its row** (sent by the galaxy import's `systemes`, T-9; a defined system, so « anchored » is the row itself, AD-141): an unknown `cle` is refused `systeme_inconnu` (field `systeme`), a drawn hexagon is not addressable by `cle`. Query `?lot=` as everywhere (a closed batch: 409 `lot_clos`; a batch of another tool: `invalide`).

## Rejected options

a content route with the galaxy in the body — it would open the galaxy to a token that cannot write it (K-6); a route per nature — one system is one unit, a body's moons and ring must be consistent.

## Consequences

The rule is written in the page of the spatial map that cites this decision.
