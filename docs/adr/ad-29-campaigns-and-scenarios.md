# AD-29 — Campaigns and scenarios live in their own tables

Status: replaced by AD-122.

## Context

The first design of the follow-up kept campaigns and scenarios outside the sheets, in two tables of their own, with their own services.

## Decision

A campaign and a scenario are rows of `campagnes` and `scenarios`, not sheets.

## Rejected options

None recorded.

## Consequences

A scenario receives no incoming link, no image, no relation and no tree, and every sheet function would have to exist twice. AD-122 makes an adventure a sheet; the two tables are dropped (AD-127).
