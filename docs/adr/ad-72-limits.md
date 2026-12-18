# AD-72 — Limits

## Status

In force.

## Context

Binds: `services/cartes.ts`, E-11, `POST …/cartes/:cid/elements`.

Prevents: an unbounded map; a sheet from another universe on a map; a non-GM writing.

## Decision

A map carries at most 100 elements (`MAX_ELEMENTS_PAR_CARTE`), a sheet at most once per map, and there is no ceiling of maps per universe. Adding an element requires a sheet of the same universe; on an illustrated map it carries a position, on a graph it does not. Removing an element is a GM action that never touches the sheet. Only a GM outside Player mode creates a map, configures it, places, moves or removes an element.

## Consequences

The 101st element is refused (« Cette carte porte déjà 100 éléments. »).
