# AD-connexion-2 — A sign-in page and one route pair per provider

## Status

In force.

## Context

A code obtained from one provider must not be redeemed by the other, and the principal's redirect URI, known to Authelia, must not move.

## Decision

The principal keeps `/api/auth/oidc/{login,callback}`; the second has `/api/auth/oidc/second/{login,callback}`, registered only when configured. The signed transaction cookie carries the provider, and a callback refuses a transaction opened for the other one before any call to a provider. With both configured, `GET /connexion` is a server-rendered page, outside the session guard, with one link per provider, and `urlConnexion()` points to it.

## Rejected options

One shared callback telling providers apart by the cookie alone. A React screen for the choice (the frontend is behind the session guard, AD-57). A `?fournisseur=` parameter on the principal's login.

## Consequences

The server pages stay outside the design system's components.
