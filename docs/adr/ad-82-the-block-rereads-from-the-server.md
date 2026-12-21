# AD-82 — The block rereads from the server

## Status

In force.

## Context

The thread is not stored, but a proposal block may be on screen long after its creation.

## Decision

The thread keeps the `proposition_creee` event and its target, not the state. The `proposition` block of E-12 reads the proposal on display and after each action, so an old block says « appliquée », « périmée » or « n'existe plus » according to the database. « Actuel » and « Proposé » are rendered as Markdown by `rendreMarkdown` for the requesting GM, with a « Rendu / Source » toggle; the thread's own messages stay plain text, as they are not stored content. The assistant does not know the current screen: the session report is named in the request.
