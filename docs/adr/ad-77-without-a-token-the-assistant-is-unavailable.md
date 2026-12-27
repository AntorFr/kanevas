# AD-77 — Without a token, the assistant is unavailable and says so

## Status

In force.

## Context

The assistant needs a model credential that may be absent.

## Decision

Availability is checked first (`disponibilite.ts`): `bouchon` when `KANEVAS_STUB=1`; `claude-agent` when a token exists (`jetonEffectif()`: the file set through administration, else a non-empty `CLAUDE_CODE_OAUTH_TOKEN`); otherwise none. The availability route answers `disponible: false`, sending answers 503 `assistant_indisponible`, and neither the stub nor the SDK is called. The variable is optional in deployment: a missing secret breaks neither OIDC nor startup.

## Rejected options

A silent fallback to the stub.

## Consequences

The panel says « L'assistant n'est pas disponible pour le moment. ».
