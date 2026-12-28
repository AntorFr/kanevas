# AD-103 — The API token

Status: in force (refined by AD-144, AD-jetons-1, AD-jeton-unique-1).

## Context

A script outside the browser (an import, an agent) must write to Kanevas with the rights of a person, without a session and without opening the interface.

## Decision

- A token is `kvs_` followed by 32 random bytes in base64url, shown **once** at creation. The database keeps its SHA-256 (unique `jetons_api (empreinte)`); the value is never readable afterwards, in the database or in the logs.
- It lives 7, 30 (default), 90 or 365 days; there is no token without an expiry.
- At each request the guard (`verifierJeton`) checks a known fingerprint, not revoked, not expired. Otherwise the answer is the single 401 `{message: "Jeton invalide.", code: "jeton_invalide"}`; the reason is never told.
- The token is accepted **only** by the token routes (`/api/v1`, its alias `/api/import/v1`, and `/mcp`), a separate Fastify scope beside the session guard; the session cookie is not accepted there, and no other route reads the `Authorization` header.
- The universes a token reaches and its level (`lecture`, `ecriture`) are those of AD-144; the guard keeps the lesser of the token's level and the account's current role.
- `dernier_usage_le` is written at most once a minute.
- The owner (E-23) or the instance admin (E-5) revokes a token; a GM has no gesture on it.

## Rejected options

- One token opening the whole API: the interface does not need it and every route would carry two guards.
- A token without expiry: one forgotten on a laptop stays valid forever.
- An OAuth / Authelia token: Authelia issues no machine access token for this application, and permissions are per universe (AD-9).

## Consequences

A stolen token is bounded by its lifetime, its revocation, its universes and the account's own rights. See `docs/systemes/api/jetons.md`.
