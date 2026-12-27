# AD-systemes-api-3 — Token creation, change and list

## Status

In force.

## Context

Tokens choose their levels on systems on E-23 and E-5.

## Decision

`systemes: [{id, niveau}]` is accepted by `POST /api/compte/jetons`, `PATCH /api/compte/jetons/:jid` and the admin's `PATCH /api/instance/jetons/:jid`, validated before any write (`invalide`, `champ: 'systemes'`). On `PATCH` a missing key leaves the rows untouched, `[]` removes them. The lists carry `systemes: [{id, nom, niveau, plusLecteur}]`; the choices come from `GET /api/systemes` and, for the admin, `systemesChoisissables`. Revoking a token or an account leaving a system changes no row.

## Consequences

Ties `services/jetons.ts`, `routes/jetons.ts`, E-23, E-5.
