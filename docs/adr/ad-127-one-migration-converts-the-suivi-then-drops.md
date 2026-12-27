# AD-127 — One migration converts the follow-up, then drops its tables

Status: in force.

## Context

Campaigns and scenarios had to become sheets (AD-122) without two sources for one campaign.

## Decision

One script, migration 0017, played at start-up after backup (AD-51), first line `-- migrate: sans-cles-etrangeres`, `foreign_key_check` before commit:

1. Each campaign becomes a sheet (`type='aventure'`, `sous_type='Campagne'`, status mapped, `active` to `en_cours`) with one empty « Présentation » section, open to the players only when the campaign was active or finished.
2. Each scenario becomes a sheet (`sous_type='Scénario'`, `en_preparation`, `parent_id` its campaign) with one « Scénario » section closed to the players carrying its text. `contenu_public` is the text when it holds no `:::` and empty otherwise, so no GM block leaks until the next write recomputes it.
3. `taches_preparation.campagne_id` becomes `fiche_id` (table rebuilt); reports' `campagne_id` is rewritten to the sheet id.
4. `campagnes` and `scenarios` are dropped; origin keys are kept, prefixed `campagne:` or `scenario:` on collision.
5. Checks: as many adventures as campaigns plus scenarios, every task has a sheet, every report charge points to an adventure, `foreign_key_check` is empty.

The old addresses answer « Page introuvable. ».

## Rejected options

- A transition period with both models as a steady state: two readers of one notion is the defect removed.
- A redirection table from the old addresses: nobody has them bookmarked.

## Consequences

Binds the migration mechanism (AD-51) and the stub seed. The start-up log says the counts converted.
