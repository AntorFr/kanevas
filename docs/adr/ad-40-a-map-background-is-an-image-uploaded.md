# AD-40 — A map background is an image uploaded to the map, stored on disk like an attachment and served by a route that rechecks map readability

## Status

In force. Its limits and storage are made precise by AD-69.

## Context

Binds: E-10, E-11, `services/cartes.ts`, `services/stockage.ts`.

Prevents: a background reachable by address by someone who may not read the map.

## Decision

The background of an illustrated map is an image sent to the map. The bytes live on disk under the attachments directory, written through `stockage.ts`; the database keeps the file name and the detected type. A route serves it and rechecks, on every request, that the caller may read the map.

## Consequences

The background address of a hidden map answers 404 to a player. Size, type and replacement are AD-69.
