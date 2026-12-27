# AD-10 — A new repository, selective reuse

## Status

In force.

## Context

Kanevas starts from the experience of an earlier application, `Antre-du-maitre`, whose domain and database layer do not fit.

## Decision

Kanevas is a repository of its own. It reuses the Fastify bootstrap, the OIDC client, the LLM transports, the Dockerfile pattern and the publishing pipeline; it takes neither Prisma nor the business domain. The repository is public under the MIT licence, and the published image is a public package.

## Rejected options

Forking the earlier application (its domain and ORM would have to be removed); a private repository (a pull secret and manual updates for no confidentiality need).

## Consequences

`services/llm/*` is kept compiling and is wired to nothing; the administrator's setup-token window is rewritten as `services/assistant/connexion-claude.ts` (AD-112).
