# Kanevas — architecture

Kanevas is a web application for preparing tabletop roleplaying sessions and keeping their memory: the universe lore shared
between the GM and the players with per-section visibility, campaigns, session reports, maps, game systems and tools, and an
assistant that works with the permissions of the person it talks to. This page is the map: the shape of the system, the
modules and how they talk, the fourteen subsystems and where each is described, and the rules that hold across all of them.
Everything else — needs, journeys, screens, data, routes, the invariants of one topic — is in the page of its subsystem
(`docs/systemes/`), and the reason behind a decision is in its record under `docs/adr/`.

## Overview

One Node process serves everything: the Fastify API, the built React application and the two token doors (`/api/v1` and
`/mcp`). One SQLite file holds all structured data; the bytes of files live beside it on the same volume. One pod, one image,
no other service. Sign-in is delegated to the instance's identity provider (OIDC), plus an optional second one for guests; who may do what
in a universe is read from the members table, never from a provider. The only network calls out of the process are these providers, the
assistant's model (Claude, with the subscription token) and the image engine (`codex`).

```
 browser (React, Vite)  ──cookie──┐
 script (Bearer kvs_… token) ─────┼──►  Fastify app  (src/app.ts)
 MCP client (Bearer token) ───────┘        │
                                           ├─ routes/      thin: parse, guard, call a service, answer
                                           ├─ services/    the only code that reads or writes the tables (AD-2)
                                           ├─ outils/      tool modules (SWN, battlemap, session) behind one declaration
                                           ├─ core/ + rust/  pure computation, Rust compiled to Wasm, loaded by both sides
                                           └─ db/          better-sqlite3, numbered migrations applied at startup
 volume /data: the database, session.key, claude/oauth-token, attachments/
```

## Modules and their links

| Module | Place | Role | Talks to |
|---|---|---|---|
| Application | `src/app.ts`, `src/app-socle.ts`, `src/server.ts`, `src/config/env.ts` | `buildApp` assembles the one Fastify instance through `monterApp`; `env.ts` reads the environment (the exceptions are read where they apply, such as `FRONTEND_DIR` and the host variables handed to child processes) | every route |
| Routes | `src/routes/` | HTTP surface; the session guard and the token scopes | services |
| Services | `src/services/` | rules, guards, transactions; the only SQL | `db/`, other services |
| Database | `src/db/` | opens the file, applies `src/db/migrations/` | services only |
| Assistant | `src/services/assistant/` | tool catalogue, transport, availability | services; the model transport |
| Tools | `src/outils/` | modules declared through `DeclarationModule` (routes, tools, sections, data) | services, the Rust core |
| Core | `rust/`, `src/wasm/`, `frontend/src/wasm/` | one crate per module, one artefact shared by the server and the browser | tools, the frontend |
| Frontend | `frontend/` | screens registered one per file; tokens and components in `frontend/src/ui/` | routes (`/api`) |
| Stub | `src/bouchon/`, `routes/bouchon.ts` | a seeded instance without the identity provider, for tests and demos | everything above |
| Harness | `scripts/`, `src/e2e/`, `.sdlc.yaml` | the attested suite and its levels | the whole repository |

Dependencies point one way: routes → services → database; tools → services; frontend → HTTP. `src/db/db.ts` also imports
from `services/` what the SQL functions of migrations are built on. A service never imports a route;
a route never carries SQL; a tool never reaches a table except through a service. Two modules talk through their functions
on the server and through the existing routes in the browser (AD-137), never through each other's tables.

## Subsystems

Each subsystem has one page, `docs/systemes/<name>.md`, with its sub-pages under `docs/systemes/<name>/`. A page holds the
needs (`B-n`), journeys (`P-n`), screens (`E-n`), data, routes and invariants of its perimeter, and an index of its
decisions.

| Subsystem | Page | Perimeter |
|---|---|---|
| socle | [socle.md](docs/systemes/socle.md) | the product as a whole: accounts, sign-in, universes, members, instance administration, the shell, the stub, deployment, security, Rust → Wasm, the image |
| fiches | [fiches.md](docs/systemes/fiches.md) | sheets, types, hierarchy, sections and their visibility, Markdown, links, mentions, relations, search, aliases, keys, history |
| aventures | [aventures.md](docs/systemes/aventures.md) | campaigns and scenarios as sheets, preparation tasks, session reports |
| mediatheque | [mediatheque.md](docs/systemes/mediatheque.md) | files, storage, attachments, illustrations, the image engine |
| cartes | [cartes.md](docs/systemes/cartes.md) | maps of a universe and the graph of relations |
| assistant | [assistant.md](docs/systemes/assistant.md) | the member's assistant, the tool catalogue, the MCP door, update proposals, the agentic library |
| api | [api.md](docs/systemes/api.md) | the token API, tokens and levels, batches, import by key, reads and export, instance routes |
| outils | [outils.md](docs/systemes/outils.md) | the tools framework, catalogues, managed sections, deletion of a tool's data |
| seance | [outils/seance.md](docs/systemes/outils/seance.md) | the session of play: preparation, journal and states, game screen, players' screen, play without a connection |
| systemes-jeu | [systemes-jeu.md](docs/systemes/systemes-jeu.md) | game systems, their elements, customisation, the system space |
| carte-spatiale | [carte-spatiale.md](docs/systemes/carte-spatiale.md) | the galaxy tool: hexes, systems, bodies, elements, settings, sky, rendering |
| vaisseaux | [vaisseaux.md](docs/systemes/vaisseaux.md) | the ship designer and the rules it carries |
| battlemap | [battlemap.md](docs/systemes/battlemap.md) | the battlemap tool: asset library, generation, editor, table play |
| sons | [sons.md](docs/systemes/sons.md) | the sound library, classification, loudness, sounds at the table |
| harnais | [harnais.md](docs/systemes/harnais.md) | the attested suite, its levels, the choice of screen tests, the reach of a server test (a test mounts its subsystem, [portee.md](docs/systemes/harnais/portee.md)) |

The product's screens are illustrated by `docs/maquettes/` (one HTML mockup per screen, plus the before / after boards of render changes — `carte-normes.md`, `crateres/`, `comete-pose/` — made by `scripts/planche-*.mjs` when a render decision is proven, not kept up to date afterwards), the visual direction is
`docs/charte.md`, and the rule for writing a screen test with the inventory of all of them is the guide
`docs/guides/tests-ecran/`. A screen is numbered `E-n` across the pages; a need `B-n`, a journey `P-n`, a decision `AD-n`
(or `AD-<topic>-n`).

## Invariants across the product

1. **One path to data** (AD-2). Only `src/services/` reads or writes tables; routes and agent tools carry no SQL. An agent
   tool composes the same service functions as a route, so no door has weaker guards than another.
2. **Roles are read at each request** (AD-9). The identity provider says who; the `membres` table says what. No role comes
   from the session or from a token.
3. **What a reader cannot read does not exist for them.** An unreadable resource answers like an unknown address; no count or
   placeholder of hidden things is ever given; a refusal never confirms existence.
4. **Every route is behind the session** (AD-15) except the health check, sign-in, the brand files (AD-135), the token
   scopes, which open only with a Bearer token and ignore the cookie, and the files of an animated display of a session
   (`/api/affichages/*`, AD-seance-5: a signed ticket whose account's rights are read again at each file). Stub mode (`KANEVAS_STUB=1`, AD-55) replaces the
   identity provider and refuses to start with an `OIDC_*` variable set.
5. **Player mode can only restrict** (AD-39) and is computed by the service, never in the browser.
6. **Every action a human initiates has a screen** (AD-53); the assistant and the token APIs are second paths, never the only one.
7. **A model is called by one route only, the assistant** (AD-73), with the subscription token read through `jeton.ts`; the
   token and the pasted code are never returned, logged or relayed.
8. **Markdown has one renderer** (AD-95, AD-113): `rendreMarkdown`, `html: false`, links limited to http, https and mailto; a
   view returns the HTML to everyone and the source only to who may write it.
9. **One writer per kind of data**: a file's bytes go through `services/stockage.ts`; a parent through `deplacerFiche`; a
   key through `services/cles.ts`; a section's content through `insererSection` and `poserContenu`; every write runs inside
   `ecrire` so that the history line is written (AD-147). Each subsystem page names its own writers and a source-scan test
   fails on any other.
10. **No ORM** (AD-5, AD-14): SQLite through `better-sqlite3`, numbered SQL migrations applied at startup; a migration takes
    the next number when its slice merges (AD-51).
11. **One router, one registry in the frontend** (AD-16, AD-57): a screen is a file of `frontend/src/ecrans/` registered in
    `registre.ts`; menu entries live in `menu.ts`; colours come only from `ui/tokens.css`, but for the night map and the session of play, which have their own palettes; the application bundles its
    fonts and icons (AD-92).
12. **Visibility is computed, never stored**: a sheet has none of its own; the state of a managed section, of a proposal, of a
    system's readability is derived at each read.
13. **The version has one source**: the `APP_VERSION` build argument, derived from the pushed semver tag; `package.json` has
    no `version` field. `/healthz` answers the name and the version only.
14. **Rust is compiled by one script** (AD-rust-3) and nothing of Rust runs in the image (AD-rust-5); the browser and the
    server load the same artefact.
15. **Everything is attested before it ships**: the image of a tag exists only when its content carries the `tests-complets`
    status; no pipeline plays a test.

## Boundaries

- **Browser ↔ server**: JSON over `/api`, the session cookie, and the built application served behind the session guard.
- **Token doors** (`/api/v1`, alias `/api/import/v1`, and `/mcp`): a Bearer `kvs_…` token whose access is the lesser of the
  token's and the account's current role (`niveauEffectif`); a refused token always gets the same 401 and opens no batch (under `/api/v1`, a level too low is a 403 and a universe out of reach a 404; an MCP tool answers with an error result). Instance
  routes (`/api/v1/instance/…`) need a token of level « administrateur » whose account is still the administrator. Every
  write route of the screens is listed in `docs/guides/gestes-api/` with its token door, its exception or its gap, and a
  test fails on a route with no line ([gestes-ecran.md](docs/systemes/api/gestes-ecran.md)).
- **Identity providers**: OIDC login and callback only, the main one and an optional second one for guests; an identity, never a role, and only the main one's groups count.
- **Model and image engine**: reached through ports (`AgentTransport`, the image adapters), each with a stub for tests and
  an explicit « unavailable » state — never a silent fallback to the stub.
- **Volume**: the database file, the session key, the model token file and `attachments/` (written only through
  `stockage.ts`, its `tmp/` emptied at startup).
- **Tools**: a module registers through its declaration; the framework answers an unusable tool exactly like an unregistered
  path, and a tool's data are deleted only through `services/outils-donnees.ts`.
- **Rust core**: a pure function over values, no database, no clock; the TypeScript side validates, stores and serves.

## Cross-cutting concerns

- **Security**: sessions are signed cookies; tokens are stored as fingerprints; an instance admin sees membership, never
  content; a file's type is sniffed from its bytes, never trusted; engine output and errors are never logged where they could
  quote a credential. The threat table is in [socle/exploitation.md](docs/systemes/socle/exploitation.md).
- **Errors**: services raise `ErreurService` (`introuvable`, `refuse`, `invalide`, `conflit`) with a `detail` or `champ`;
  routes map them to HTTP, tools to `{ok: false, erreur}` with the interface's words and no event.
- **Concurrency**: a section, a map text, a galaxy row carry a `version`; a stale write answers `conflit`.
- **Session of play**: every roll is kept in the journal (AD-seance-2); in the app a session is played without a
  connection (AD-seance-3), the page running the same pure rules as the server (AD-seance-4).
- **History and keys**: every write is attributed and recorded (`historique`); keys of universes, sheets and sections are
  drawn and changed in `services/cles.ts` only (AD-146).
- **Language**: the public repository is in English (code, comments, README, `docs/`, ADRs, release notes); interface labels
  stay in French between « ». `.agent/` stays in French.
- **Deployment**: one image built from the `Dockerfile` on a `v*` tag, published to `ghcr.io/antorfr/kanevas`; the chart and
  the pinned tag live in `k8s-home-lab`. Configuration is environment variables read in `src/config/env.ts`; limits an
  administrator must change are data (`reglages_instance`, AD-143). Details: [socle/exploitation.md](docs/systemes/socle/exploitation.md).
- **Testing**: the suite is declared in `.sdlc.yaml`; the harness page [harnais.md](docs/systemes/harnais.md) states the
  levels, the choice of screen tests and the proof a change must carry. A screen test shows what the user sees; an effect is
  proved through its door (`docs/guides/tests-ecran/`).
- **Documentation**: one page per subsystem, in the present tense and without history; the why is in an ADR; plans and the
  deferred live outside the repository.

## Decisions

Every decision `AD-n` that binds the repository has a record in `docs/adr/` (status, context, decision, rejected options, consequences) and a line in
the `Decisions` index of the page of its subsystem, which also states the rule it imposes. The identifiers that name a
decision of one topic (`AD-rendu-n`, `AD-sons-n`, `AD-battlemap-n`, …) are indexed the same way.
