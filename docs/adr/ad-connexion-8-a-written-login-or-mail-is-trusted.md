# AD-connexion-8 — A login or mail written by its owner is trusted (accepted risk)

## Status

In force.

## Context

Anyone signed in may set, in « Mon compte », a login or a mail that no account holds or keeps reserved (AD-connexion-10).

## Decision

No verification: someone who writes the login of a relative who never signed in, or the mail of a guest before their first sign-in, receives that person's next sign-in into their own account. A pseudo taken before its owner's first sign-in stays with the one who took it (AD-connexion-9). Accepted for a family and listed guests, filtered by the access control in front of the public address. The guards are the screen's warning and the uniqueness refusals.

The acceptance covers people who have never signed in by that value, and no one else: a value that has signed someone in stays with their account when they change it (AD-connexion-10). One case remains after it: a value released, by the admin or once 30 days have passed since it was left and last used, is free again. If the provider still sends it afterwards, the person enters a new account, or the account of whoever wrote it meanwhile.

## Rejected options

Verification by mail (Kanevas sends no mail). Restricting the login to Authelia sessions.

## Consequences

To be reconsidered before opening the instance to unknown people. When someone received a relative's sign-in into their own account, the value then stays reserved to that account once its field is changed: the admin releases it (AD-connexion-10) and the relative's next sign-in creates their own account.
