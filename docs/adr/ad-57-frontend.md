# AD-57 — Frontend

## Status

In force.

## Context

The product is a set of screens behind the session.

## Decision

React and Vite in `frontend/`, one build served by the Fastify application: `@fastify/static` for `/assets/`, `index.html` as the fallback of any other GET, all behind the session guard. `npm run build` builds both the server and `dist/public`. No server rendering, except the pages that cannot follow the session: the test-account selection, « Connexion refusée » and « Connexion indisponible ».

## Consequences

Tests of the built-app routes set `FRONTEND_DIR`; colours come only from `frontend/src/ui/tokens.css`.
