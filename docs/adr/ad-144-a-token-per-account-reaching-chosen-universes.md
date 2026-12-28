# AD-144 — A token per account, reaching chosen universes

Status: in force.

## Context

A key per universe is a juggling act; a token must never do more than its account; someone other than a GM must be able to stop it.

## Decision

- The owner is an account (any member). Its accesses are « tous » at one level, or a list of (universe, `lecture` | `ecriture`). With « tous », exception rows give a universe another level or `aucun`; a universe joined later follows « tous ».
- At each request the guard checks the token, the universe's access, **and the account's current role there**; the effective right is the lesser of the two. A player's `ecriture` token writes only what a player writes. `lecture` refuses every write with 403 `lecture_seule`.
- A lost role no longer refuses the token: it lowers it to what the account may, or to 404 where the account has no role.
- Writes are attributed to the account, naming the token.
- The owner (E-23) and the instance admin (E-5) revoke a token and change its accesses; a GM has no gesture on a token that reaches his universe.
- The value, hash and lifetime rules of AD-103 hold.

## Rejected options

- One token per universe.
- A GM's withdrawal of a token from his universe.
- Scopes by action (read / write by route).
- OAuth through Authelia (deferred: connectors).

## Consequences

See `docs/systemes/api/jetons.md`.
