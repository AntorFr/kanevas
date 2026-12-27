# AD-4 — Every HTTP route in the single Fastify application

## Status

In force.

## Context

Several surfaces exist: the screens' `/api`, the token APIs, the stub pages, the tools. Separate servers would each need a guard.

## Decision

Every HTTP route is registered in the one Fastify application (`buildApp`, `src/app.ts`), started by `src/server.ts`. A new surface is a new scope of that application.

## Consequences

One listener, one error translation (`routes/erreurs.ts`), one place where guards are wired (AD-15).
