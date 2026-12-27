# AD-cr-aventure-3 — The page of an adventure widens the filter of `listerComptesRendus`

Status: in force.

## Context

Filing a report under its scenario would make it disappear from its campaign's page.

## Decision

`listerComptesRendus({campagneId})` returns the reports of the adventure and of all its descendant scenarios, not a second function (AD-63). A scenario is a sheet of type `aventure` reached from the adventure through an unbroken chain of `aventure` sheets by `parent_id`, at any depth; an adventure filed under a sheet of another type is not a scenario of the adventure above it. The walk is its own bounded recursive query inside `listerComptesRendus` that tests, at each step, the reader's read of the node (`aventureLue`'s rule), so an unread scenario cuts off what is under it. `descendantsDe` is not the walker. The 50 levels of AD-115 cannot be exceeded, so no truncation is signalled. Each line keeps its own adventure.

## Rejected options

Widening to the direct scenarios only: a campaign filed Campaign, Arc, Step would find one level lower the defect that gave rise to the decision.

## Consequences

The route filter, the block of E-9 and E-13 share the widened result. Nothing else widens (the deletion count, the « Campagne » line, the bilan).
