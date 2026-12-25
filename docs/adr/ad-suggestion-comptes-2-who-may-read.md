# AD-suggestion-comptes-2 — Who may read a suggestion: whoever may add

## Status

In force.

## Context

A suggestion reveals which identifiers exist.

## Decision

Whoever may add to the target may read its suggestions, nobody else. `{univers}`: the GM of the universe (`exigerMJ`); `{instance}`: the instance admin (`exigerAdmin`); `{systeme}`: the instance admin. Refusals are those of the add itself, byte for byte: a player of the universe gets `refuse` (403), a GM of another universe or an unknown id gets `introuvable` (404), a non-admin on the instance routes gets 404 (AD-86). A GM already learns whether an identifier exists from the add's refusal, so a prefix read capped at 8 with nothing beyond the account id and the displayed name adds no new kind of information; the full list and a count are never returned.

## Consequences

Nobody sees a list they could not use.
