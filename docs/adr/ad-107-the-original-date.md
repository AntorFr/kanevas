# AD-107 — The original date

Status: in force.

## Context

The import creates reports that already have a date. Thirty-six imported session reports dated on the import day would lose their order.

## Decision

The import API may supply `creeLe` (and `modifieLe`) for a sheet at its creation. It is the sheet's own date, with no extra column. It is never in the future (refused). The interface never sets it. E-13 orders by that date and shows it.

## Rejected options

A separate original-date column beside `cree_le`: two dates, only one orders, and the screen would have to choose which to show.

## Consequences

Editing a report does not move it in E-13 (B-20).
