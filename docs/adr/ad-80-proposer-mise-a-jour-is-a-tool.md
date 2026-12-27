# AD-80 — `proposer_mise_a_jour` is a tool of the GM catalogue only

## Status

In force.

## Context

The assistant needs a way to hand an update to the GM without writing it.

## Decision

Parameters: `section_id`, `cr_id`, `version` (as `lire_section` returns it) and `contenu`. The tool calls the proposal-creation service, which checks that the section belongs to the universe and that the report is a readable session-report sheet, refuses empty content or content over 100,000 characters, and refuses a stale `version` like `modifier_section`. The tool never writes into a section, and the catalogue has no apply tool (AD-48). On success a `proposition_creee` event (AD-76) targets the proposal and its label names the sheet and the section. The stub rule « mets à jour la section « S » de « F » d'après le compte-rendu « C » » calls `chercher`, `lire_section`, then `proposer_mise_a_jour` with the current content followed by a paragraph.

## Consequences

A recalculation after a setting change creates a proposal too, with the source `recalcul` and no report.
