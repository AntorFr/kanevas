# AD-ecrans-ui-7 — The interface-library choice is measured on real changes and said in the README

## Status

In force.

## Context

The narrowing must be shown on changes that exist.

## Decision

« Screens touched » of the README has rows for each case, each a line changed on the feature tip as the base, with `--liste ecrans` and `fiche` counted and nothing played: a `package.json` `name`, a re-export of a module no page uses in `ui/index.ts`, a rule of one screen's class in `ui.css`, the body of a component few screens use and of one almost all show in `composants.tsx`. The row of a shared `package.json` change uses a dependency key (every screen).

## Consequences

The README states the measure; the design does not.
