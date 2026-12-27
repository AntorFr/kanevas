# AD-battlemap-assistant-7 — « Demander à l'assistant »

## Status

In force.

## Context

Decision of the battlemap tool about the assistant tools and skills of the battle map. The rule it sets is stated in `docs/systemes/battlemap/editeur.md`; this record keeps the detail and the options that were rejected.

## Decision

E-26's button opens the E-12 panel with a **prefilled request** (not sent): the panel exposes `ouvrirAssistant({message})` in `assistant/adresse.ts`' sibling, `assistant/ouverture.ts` (an event on the panel's own root, the same mechanism as the link, no shell edited); the person sends or edits it. The button is enabled whenever the assistant is available. The prefilled texts: E-26 empty « Propose une direction artistique pour cet univers. », with a text « Améliore la direction artistique en gardant son esprit. »; E-27 does not get this button (not promised).

## Consequences

Code and screens follow this rule; a change of it is a new decision that supersedes this one, not an edit of this file.
