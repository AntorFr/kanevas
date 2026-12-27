# AD-75 — One request, one response

## Status

In force.

## Context

Streaming would need resumption and cancellation, and AD-28 forbids server state.

## Decision

The client sends the message and the last 20 messages of the thread. Limits: 2,000 characters per message, 20 history messages, 12 agent turns, 120 seconds, one request at a time per account (an in-process lock, released on error and timeout). Errors: 400 (empty or too long message, history too long), 404 (account without a role, unknown universe), 429 `assistant_occupe`, 502 `assistant_erreur` (transport failure or timeout, no write announced), 503 `assistant_indisponible` (AD-77). A request with an image lasts at most 270 seconds (AD-90).

## Rejected options

SSE streaming (resumption, cancellation, for a display benefit).

## Consequences

Reopen if answers regularly exceed 30 seconds.
