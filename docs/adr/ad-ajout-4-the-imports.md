# AD-ajout-4 — The imports

## Status

In force.

## Context

An import targets one universe or one system and carries an audience.

## Decision

`PUT …/imports/univers/:uid` with `{visibilite}` is an upsert on (element, universe): created is 201, audience changed is 200, same audience is 200 unchanged. An unknown element, a delivered one (`element_livre`, checked first) or a universe the administrator cannot name is `introuvable`; a global element is `element_global`. `DELETE` of an import that does not exist is `introuvable`, never a silent 204. The universe's existence is checked with the instance-level read of E-5, with no membership needed. The system routes mirror these (AD-sourcesys-2).
