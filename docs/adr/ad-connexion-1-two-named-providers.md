# AD-connexion-1 — Two named providers, the second all or nothing

## Status

In force.

## Context

Guests sign in without the home network: a second OIDC provider sits beside Authelia, on the same address. The provider will change later by configuration alone.

## Decision

`services/oidc.ts` knows two providers by name, `principal` (`OIDC_*`) and `second` (`OIDC_SECOND_*`), each with its scopes, matching key and button label. The four identity variables of the second go together (a partial set counts as absent, with a warning naming the missing variables) and it requires the principal one. Both use standard OIDC only (discovery, Authorization Code with PKCE S256, `client_secret_basic`, userinfo); the sign-in code names no vendor (the page saying the main provider does not answer still names Authelia). Without the second provider, sign-in is that of one provider.

## Rejected options

Choosing the provider by the request's Host (one address serves everyone). Provider-specific code. Refusing to start on a half-set second provider (a half-set principal one already counts as absent).

## Consequences

Stub mode refuses any `OIDC_*` variable, the second's included (AD-55). The variables are described in `docs/systemes/socle/exploitation.md` and `.env.example`.
