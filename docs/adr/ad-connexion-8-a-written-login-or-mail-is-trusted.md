# AD-connexion-8 — A login or mail written by its owner is trusted (accepted risk)

## Status

In force.

## Context

Anyone signed in may set, in « Mon compte », a login or a mail no account holds yet.

## Decision

No verification: someone who writes the login of a relative who never signed in, or the mail of a guest before their first sign-in, receives that person's next sign-in into their own account. A pseudo taken before its owner's first sign-in stays with the one who took it (AD-connexion-9). Accepted for a family and listed guests, filtered by the access control in front of the public address. The guards are the screen's warning and the uniqueness refusals.

## Rejected options

Verification by mail (Kanevas sends no mail). Restricting the login to Authelia sessions.

## Consequences

To be reconsidered before opening the instance to unknown people.
