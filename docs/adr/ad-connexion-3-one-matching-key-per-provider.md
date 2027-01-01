# AD-connexion-3 — An account is found by its provider's key only

## Status

In force.

## Context

A provider may send no `preferred_username`, and no provider must reach an account through another provider's field. Completes AD-13.

## Decision

Each provider has a matching key `<claim>:login` or `<claim>:mail` (defaults `preferred_username:login` and `email:mail`). The claim is read from userinfo, else from the ID token; a mail is ignored as soon as userinfo or the ID token marks `email_verified: false` (boolean or text), whichever of the two the address is read from, except that a source naming another address (compared ignoring case) does not speak of this one; a flag absent from both is accepted; the `login` key is not concerned; no value refuses the sign-in. `assurerCompteOidc` returns the account whose field equals the value, else the account for which the value is reserved (a former login or mail that signed it in, AD-connexion-10), else creates one with that field alone, plus a numbered pseudo when its name is already another account's (AD-connexion-9). For a login the order is: the login exactly, a reserved login exactly, then a login and last a reserved login as `plierNom` compares names; the exact match comes first so that « Marie » and « marie », both kept by an upgrade, each find their own account after one of them changed. It never writes another field of a found account: signing in by a former value does not put it back.

## Rejected options

Matching by mail then by name (conflicts between two accounts, and a race at the first sign-in). Filling the mail at every sign-in (it would overwrite what the person wrote in « Mon compte »). A freely configured column (the account has two unique identifiers).

## Consequences

Two accounts of one person are possible; no screen merges them.
