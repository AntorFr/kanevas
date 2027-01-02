# AD-56 — Session

## Status

In force; the cookie also names the provider that opened the session (AD-connexion-5).

## Context

A browser session must survive a restart and carry no role.

## Decision

A signed cookie (`HttpOnly`, `SameSite=Lax`, `Secure` outside stub mode and tests) carries the account id and groups for 7 days. The signing secret is `SESSION_SECRET` if set, otherwise created once in `session.key` beside the database (0600). `services/session.ts` signs; `routes/session.ts` guards. There is no revocable session: a removed member loses access at the next request because roles are not in the session (AD-9).

## Consequences

The `parents` group is read at sign-in and holds until the session expires (AD-86).
