# AD-connexion-5 — The session carries its provider; the admin needs a principal session

## Status

In force.

## Context

The instance admin is obtained through Authelia only, and a guest sign-in must not remove the rights of « Administrateur » tokens. Completes AD-56.

## Decision

The session cookie carries `fournisseur` (`principal` or `second`; absent means `principal`, so existing sessions hold). A second-provider session stores no group whatever the provider sent, and does not touch `comptes.admin_vu_le`. `estAdminSession` requires a principal session and the `parents` group.

## Rejected options

Dropping the groups of a principal session seen from outside the house (where a request comes from is never read). Reading the provider from the admin stamp, which serves tokens, not sessions.

## Consequences

To act as admin, someone signed in by the second provider signs out and signs in through Authelia.
