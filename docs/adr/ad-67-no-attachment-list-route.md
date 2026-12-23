# AD-67 — No attachment list route

## Status

In force.

## Context

A list route would let a reader count or probe files they cannot read.

## Decision

Attached files travel with the sheet, per section, already filtered by the reader's guard and mode. A reader learns neither the count nor the existence of what they cannot read. The file route takes no mode parameter: it uses the account's actual permission, player mode only changes what the sheet shows. An account that cannot read the file gets 404 with the body of an unknown id; someone who reads a section without writing it gets 403 on add and remove. The limit refusal never states the number to the API; the screen tells only the GM.

## Consequences

The media library list (E-19) is the only list, and it lists what `fichierLisible` opens.
