# AD-tableau-liens-2 — One migration recomputes the links of the tables already saved

## Status

In force.

## Context

The rendering of a link is decided at read time (AD-116): a saved table reads right without being written again. « Mentionnée dans » and the wait for a key read the `liens` rows, computed when a text is saved: for a table saved while its links were not recognised, the rows are missing.

## Decision

A numbered data migration (AD-14, AD-51) recomputes the `liens` rows of the sections whose text holds a `[[` form and a `|`, as a save would (same targets, same waiting keys, same `dans_bloc_mj`). It reads the text through a pure SQL function registered by `openDb`, built on `extraireLiens`, as migration 0037 does for the keys. It writes `liens` only: neither `contenu`, `contenu_public`, `version` nor `modifie_le`, and no `historique` line. A `[[cle:<clé>|…]]` whose sheet exists gets a row that points at that sheet; the text keeps its key, which the rendering resolves at read time, until a save by an author who reads that sheet rewrites it. A section whose links are all known already ends with the same rows.

## Rejected options

- Waiting for the next save of each text: the link shows and the target does not say so, for months.
- A pass at every start: a permanent cost for a single event.
- Rewriting the texts: a machine edit in the history, and versions that move under an open editor.

## Consequences

Binds AD-14, AD-51, AD-100, AD-116.
