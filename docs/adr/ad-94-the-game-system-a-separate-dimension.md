# AD-94 — The game system, a separate dimension

## Status

In force; its rights for the content are those of AD-152.

## Context

The game system became a dimension of its own rather than a sub-element of a universe: the breadcrumb « Lame d'Ébène › CoF Mini » and a sidebar in a universe's shell made the system part of it.

## Decision

A system has **its own address** `/systemes/:sid`, a place in the reduced sidebar and in the universe selector menu. Access is guarded by the account's attachment (read: a member of an attached universe; the content's writes are the system's GMs', AD-152); outside the guard the answer is a **404 with the body of an unknown id** (AD-22). `GET /api/systemes` lists the account's systems (`nbUnivers`, `mesUnivers` with role, `peutEcrire`), `GET /api/systemes/catalogue` keeps the catalogue (name pairs, a GM of at least one universe), `GET /api/systemes/:sid` the system. `:sid` is a strict integer; the static `catalogue` path takes priority. `GET /api/univers/:id` carries `systeme: {id, nom}` or `null`; `PUT …/systeme` and `POST …/systeme-nouveau` stay under the universe because they act on it; the address `/univers/:id/systeme` redirects.

## Rejected options

Keeping access through the universe (two addresses and two shells for the same content); `GET /api/systemes` keeping the catalogue meaning with a parameter (one route, two shapes and two permissions); naming a system's other universes (AD-84).

## Consequences

The security is the same (a guessed address answers like an unknown one); the extra query is a join on two small tables.
