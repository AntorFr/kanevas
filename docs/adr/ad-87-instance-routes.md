# AD-87 — Instance routes

## Status

In force.

## Context

Administration must not reveal its own existence to other accounts.

## Decision

`/api/instance/univers` (id, name, member count, nothing else) and `/api/instance/univers/:id/membres` (read, add, change role, remove) are the instance routes of the members. No instance route returns a content field. Without the group they answer 404 with the body of an unknown address, never 403. The universe routes do not change: the admin is an account like any other there.

## Rejected options

Opening the universe routes to the admin (a back door to content).

## Consequences

The same 404 rule covers every later instance route (settings, assistant token, engine connection, API tokens).
