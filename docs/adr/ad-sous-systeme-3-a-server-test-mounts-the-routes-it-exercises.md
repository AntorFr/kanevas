# AD-sous-systeme-3 — A server test mounts the routes it exercises, through the same composition as the application

## Status

In force. Keeps AD-4 (one Fastify application in production) and AD-15 (every guarded route behind the session).

## Context

`buildApp` (`src/app.ts`) registers every route, and `registerSessionRoutes` and `registerImportRoutes` import every route module of their scope. 294 of the 608 server tests called `buildApp`: each reached every route, service and tool of the server, whatever it tested.

## Decision

`src/app-socle.ts` exports `monterApp(parts)`: the database (opened and migrated), the decorations, the cookie, the error handler, the health route and the two scopes (the session guard, the token guard of `/api/v1`) — and, in each scope, only the registrars it receives (`{ gardees: [registerFichesRoutes, …], api: [registerImportFiches, …], instance: […], modules: […] }`). It imports no route module and no tool module. `registerSessionRoutes` and `registerImportRoutes` take their list of registrars instead of importing them; `buildApp` is `monterApp` with every part, in the order of today, and stays the only mount of production and of the stub (`server.ts`). A server test imports `monterApp` and the registrar modules of the subsystem it exercises, never `src/app.ts`, except the tests whose subject is the whole application (its startup, its route table, its purge timer), which are named (AD-sous-systeme-6).

## Rejected options

A second application builder for tests only (two compositions drift; the guards would be proven on a mount production never uses). Keeping `buildApp` and making the script read which routes a test calls (a URL in a request is not an import; the script would guess). One mount per route file kept by hand in the tests (the guard and the scopes would be copied in each).

## Consequences

The guards stay proven by the tests of `routes/session.ts` and `routes/import.ts`, which mount their scope with one registrar of their own. A route test that called another subsystem's route for its setup either mounts that registrar too (its reach grows honestly) or prepares through the service.
