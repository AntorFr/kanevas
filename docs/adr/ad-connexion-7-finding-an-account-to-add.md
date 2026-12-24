# AD-connexion-7 — Finding an account to add: login, then mail, then displayed name

## Status

In force.

## Context

A guest has no login, and a GM must not read other accounts' mails.

## Decision

The text typed is looked up as a login, then a mail, then a displayed name (case-insensitive); a displayed name shared by several accounts is refused. A suggestion matches a prefix of the login or the displayed name, never of the mail, and returns `{compteId, nom}`; the add then carries the `compteId`.

## Rejected options

Suggestions by mail prefix (any GM could list every mail). No add by displayed name (the GM may not know a guest's mail).

## Consequences

A mail appears in a suggestion only when it is the displayed name. Inviting by mail someone who never signed in is not built.
