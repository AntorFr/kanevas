# AD-recherche-2 — The filter is an address, not a stored setting

## Status

In force.

## Context

« Masquer les éléments du système » is off by default and must survive a reload.

## Decision

Screens carry `?sans-systeme=1` and send `origine=univers`; the route knows only `origine`. The setting is kept per screen, by history replacement, and does not travel from E-17 to E-8.

## Rejected options

A per-account setting (a table for a checkbox); the browser's storage (a shared device would carry one account's choice to another; the assistant's thread already refuses it, AD-28).

## Consequences

Nothing to delete, nothing to leak between accounts.
